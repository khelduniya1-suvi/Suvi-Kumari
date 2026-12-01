package com.suvi.assistant

import android.Manifest
import android.app.SearchManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.hardware.camera2.CameraAccessException
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.provider.AlarmClock
import android.provider.CalendarContract
import android.provider.ContactsContract
import android.util.Log
import androidx.core.content.ContextCompat

/**
 * DeviceActionHandler
 *
 * Executes real native Android device actions triggered by Suvi commands:
 * - Real Battery percentage via BatteryManager
 * - Real Contacts lookup via ContactsContract
 * - Real Phone calling via ACTION_CALL / ACTION_DIAL with confirmation
 * - Timers & Alarms (Clock app integration)
 * - Reminders & Calendar events
 * - Opening installed applications (YouTube, WhatsApp, Camera, Maps, Spotify, etc.)
 * - Torch / Flashlight control via Camera2 API
 * - Web search & URLs
 */
class DeviceActionHandler(private val context: Context) {

    enum class DeviceActionStatus {
        SUCCESS,
        FAILED,
        PERMISSION_REQUIRED,
        UNAVAILABLE
    }

    data class ActionResult(
        val success: Boolean,
        val feedbackSpeech: String,
        val feedbackDisplay: String,
        val status: DeviceActionStatus = if (success) DeviceActionStatus.SUCCESS else DeviceActionStatus.FAILED
    )

    data class ContactInfo(
        val displayName: String,
        val phoneNumber: String
    )

    /**
     * Read actual Android battery percentage and charging state from BatteryManager.
     */
    fun getBatteryStatus(): ActionResult {
        return try {
            val iFilter = IntentFilter(Intent.ACTION_BATTERY_CHANGED)
            val batteryStatus = context.registerReceiver(null, iFilter)
            val level = batteryStatus?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
            val scale = batteryStatus?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
            val batteryPct = if (level >= 0 && scale > 0) ((level.toFloat() / scale.toFloat()) * 100).toInt() else 0
            val status = batteryStatus?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
            val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
            val chargePlug = when (batteryStatus?.getIntExtra(BatteryManager.EXTRA_PLUGGED, -1)) {
                BatteryManager.BATTERY_PLUGGED_USB -> "USB"
                BatteryManager.BATTERY_PLUGGED_AC -> "AC Charger"
                BatteryManager.BATTERY_PLUGGED_WIRELESS -> "Wireless"
                else -> "Not Plugged"
            }
            val speech = if (isCharging) {
                "Boss, battery $batteryPct% hai aur phone charge ho raha hai."
            } else {
                "Boss, battery $batteryPct% hai."
            }
            ActionResult(
                success = true,
                feedbackSpeech = speech,
                feedbackDisplay = "🔋 Battery: $batteryPct% (${if (isCharging) "Charging ⚡ ($chargePlug)" else "Discharging"})"
            )
        } catch (t: Throwable) {
            Log.e(TAG, "BatteryManager error", t)
            ActionResult(false, "Battery status read karne mein dikkat aayi.", "Battery read error")
        }
    }

    /**
     * Find a contact from native Android Contacts provider.
     */
    fun findContact(name: String): ContactInfo? {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            Log.w(TAG, "READ_CONTACTS permission not granted.")
            return null
        }
        val cleanName = name.trim().lowercase()
        return try {
            val cursor = context.contentResolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                arrayOf(
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
                ),
                "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} LIKE ?",
                arrayOf("%$cleanName%"),
                null
            )
            cursor?.use {
                if (it.moveToFirst()) {
                    val displayName = it.getString(it.getColumnIndexOrThrow(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME))
                    val number = it.getString(it.getColumnIndexOrThrow(ContactsContract.CommonDataKinds.Phone.NUMBER))
                    ContactInfo(displayName, number)
                } else null
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error querying contacts", e)
            null
        }
    }

    /**
     * Call contact by name with safety confirmation.
     */
    fun callContact(name: String, confirmed: Boolean = false): ActionResult {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            return ActionResult(
                success = false,
                feedbackSpeech = "Boss, call permission chahiye.",
                feedbackDisplay = "⚠️ READ_CONTACTS permission required",
                status = DeviceActionStatus.PERMISSION_REQUIRED
            )
        }
        val contact = findContact(name)
        if (contact == null) {
            return ActionResult(
                success = false,
                feedbackSpeech = "Boss, phone mein '$name' naam ka contact nahi mila.",
                feedbackDisplay = "❌ Contact not found: $name"
            )
        }
        if (!confirmed) {
            return ActionResult(
                success = true,
                feedbackSpeech = "Boss, ${contact.displayName} (${contact.phoneNumber}) ko call karun?",
                feedbackDisplay = "📞 Call Confirmation: ${contact.displayName} (${contact.phoneNumber})"
            )
        }
        return callNumber(contact.phoneNumber, confirmed = true, contactName = contact.displayName)
    }

    /**
     * Place real native phone call using ACTION_CALL (or fallback to ACTION_DIAL).
     */
    fun callNumber(number: String, confirmed: Boolean = false, contactName: String? = null): ActionResult {
        val cleanNum = number.replace(Regex("[^0-9+]"), "")
        if (cleanNum.isEmpty()) {
            return ActionResult(false, "Boss, valid phone number nahi mila.", "Invalid number")
        }
        val label = contactName ?: cleanNum
        if (!confirmed) {
            return ActionResult(
                success = true,
                feedbackSpeech = "Boss, $label par call karun?",
                feedbackDisplay = "📞 Confirmation needed: Call $label ($cleanNum)?"
            )
        }
        return try {
            val hasCallPermission = ContextCompat.checkSelfPermission(context, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED
            val intentAction = if (hasCallPermission) Intent.ACTION_CALL else Intent.ACTION_DIAL
            val callIntent = Intent(intentAction, Uri.parse("tel:$cleanNum")).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(callIntent)
            ActionResult(
                success = true,
                feedbackSpeech = "Ji Boss, $label ko call mila rahi hoon.",
                feedbackDisplay = "📞 Calling $label ($cleanNum)..."
            )
        } catch (t: Throwable) {
            Log.e(TAG, "Call placement error", t)
            ActionResult(false, "Call connect karne mein error aaya.", "Call failed: ${t.localizedMessage}")
        }
    }

    /**
     * Read aggregated real device status (battery, volume, ringer).
     */
    fun getDeviceStatus(): ActionResult {
        val batteryRes = getBatteryStatus()
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        val currentVolume = audioManager?.getStreamVolume(AudioManager.STREAM_MUSIC) ?: 0
        val maxVolume = audioManager?.getStreamMaxVolume(AudioManager.STREAM_MUSIC) ?: 15
        val volumePct = if (maxVolume > 0) ((currentVolume.toFloat() / maxVolume.toFloat()) * 100).toInt() else 0
        val speech = "${batteryRes.feedbackSpeech} Volume $volumePct% par hai."
        val display = "${batteryRes.feedbackDisplay} | 🔊 Volume: $volumePct%"
        return ActionResult(true, speech, display)
    }

    /**
     * Set a countdown timer in seconds.
     */
    fun setTimer(durationSeconds: Int, label: String = "Suvi Timer"): ActionResult {
        return try {
            val intent = Intent(AlarmClock.ACTION_SET_TIMER).apply {
                putExtra(AlarmClock.EXTRA_LENGTH, durationSeconds)
                putExtra(AlarmClock.EXTRA_MESSAGE, label)
                putExtra(AlarmClock.EXTRA_SKIP_UI, false)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
            val minutes = durationSeconds / 60
            val secs = durationSeconds % 60
            val timeDesc = if (minutes > 0 && secs > 0) {
                "$minutes minute $secs second"
            } else if (minutes > 0) {
                "$minutes minute"
            } else {
                "$secs second"
            }
            ActionResult(
                success = true,
                feedbackSpeech = "Ji Boss, $timeDesc ka timer laga diya hai.",
                feedbackDisplay = "⏱️ Timer set for $timeDesc ($label)"
            )
        } catch (t: Throwable) {
            Log.e(TAG, "Failed to set timer", t)
            ActionResult(
                success = false,
                feedbackSpeech = "Boss, timer set karne mein dikkat aayi.",
                feedbackDisplay = "Failed to set timer: ${t.localizedMessage}"
            )
        }
    }

    /**
     * Set an alarm for hour and minute (24h format).
     */
    fun setAlarm(hour: Int, minute: Int, message: String = "Suvi Alarm"): ActionResult {
        return try {
            val intent = Intent(AlarmClock.ACTION_SET_ALARM).apply {
                putExtra(AlarmClock.EXTRA_HOUR, hour)
                putExtra(AlarmClock.EXTRA_MINUTES, minute)
                putExtra(AlarmClock.EXTRA_MESSAGE, message)
                putExtra(AlarmClock.EXTRA_SKIP_UI, true)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
            val formattedTime = String.format("%02d:%02d", hour, minute)
            ActionResult(
                success = true,
                feedbackSpeech = "Ji Boss, $formattedTime baje ka alarm set kar diya hai.",
                feedbackDisplay = "⏰ Alarm set for $formattedTime"
            )
        } catch (t: Throwable) {
            Log.e(TAG, "Failed to set alarm", t)
            ActionResult(
                success = false,
                feedbackSpeech = "Boss, alarm set karne mein samasya aayi.",
                feedbackDisplay = "Alarm failed: ${t.localizedMessage}"
            )
        }
    }

    /**
     * Add a reminder or calendar event.
     */
    fun createReminder(title: String, timeInMillis: Long = System.currentTimeMillis() + 3600000L): ActionResult {
        return try {
            val intent = Intent(Intent.ACTION_INSERT).apply {
                data = CalendarContract.Events.CONTENT_URI
                putExtra(CalendarContract.Events.TITLE, title)
                putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, timeInMillis)
                putExtra(CalendarContract.Events.DESCRIPTION, "Created by Suvi Assistant")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
            ActionResult(
                success = true,
                feedbackSpeech = "Ji Boss, reminder create kar diya hai: $title.",
                feedbackDisplay = "📅 Reminder saved: $title"
            )
        } catch (t: Throwable) {
            Log.e(TAG, "Failed to create reminder", t)
            ActionResult(
                success = false,
                feedbackSpeech = "Boss, calendar reminder add nahi ho paya.",
                feedbackDisplay = "Reminder failed: ${t.localizedMessage}"
            )
        }
    }

    /**
     * Open an installed app by human readable name (e.g. "YouTube", "WhatsApp", "Chrome", "Camera").
     */
    fun openApp(appNameOrPackage: String): ActionResult {
        val pm = context.packageManager
        val query = appNameOrPackage.trim().lowercase()

        // 1. Direct package check
        var launchIntent = pm.getLaunchIntentForPackage(query)

        // 2. Search common aliases
        if (launchIntent == null) {
            val knownPackages = mapOf(
                "youtube" to "com.google.android.youtube",
                "whatsapp" to "com.whatsapp",
                "spotify" to "com.spotify.music",
                "chrome" to "com.android.chrome",
                "maps" to "com.google.android.apps.maps",
                "camera" to "com.google.android.GoogleCamera",
                "gmail" to "com.google.android.gm",
                "settings" to "com.android.settings",
                "clock" to "com.google.android.deskclock"
            )
            val matchedPackage = knownPackages[query]
            if (matchedPackage != null) {
                launchIntent = pm.getLaunchIntentForPackage(matchedPackage)
            }
        }

        // 3. Search all installed applications
        if (launchIntent == null) {
            val installedApps = pm.getInstalledApplications(PackageManager.GET_META_DATA)
            for (app in installedApps) {
                val label = pm.getApplicationLabel(app).toString().lowercase()
                if (label.contains(query) || query.contains(label)) {
                    launchIntent = pm.getLaunchIntentForPackage(app.packageName)
                    if (launchIntent != null) break
                }
            }
        }

        // 4. Fallback: Search Play Store or Web
        return if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(launchIntent)
            ActionResult(
                success = true,
                feedbackSpeech = "Ji Boss, $appNameOrPackage khol rahi hoon.",
                feedbackDisplay = "🚀 Opening $appNameOrPackage"
            )
        } else {
            // Web search fallback
            openWebSearch(appNameOrPackage)
        }
    }

    /**
     * Search the web for a query.
     */
    fun openWebSearch(query: String): ActionResult {
        return try {
            val intent = Intent(Intent.ACTION_WEB_SEARCH).apply {
                putExtra(SearchManager.QUERY, query)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
            ActionResult(
                success = true,
                feedbackSpeech = "Ji Boss, search kar rahi hoon: $query.",
                feedbackDisplay = "🔍 Searching: $query"
            )
        } catch (t: Throwable) {
            Log.e(TAG, "Web search failed", t)
            ActionResult(
                success = false,
                feedbackSpeech = "Boss, search open nahi ho paya.",
                feedbackDisplay = "Search failed: ${t.localizedMessage}"
            )
        }
    }

    /**
     * Toggle device flashlight / torch.
     */
    fun setFlashlight(turnOn: Boolean): ActionResult {
        return try {
            val cameraManager = context.getSystemService(Context.CAMERA_SERVICE) as? CameraManager
            if (cameraManager == null) {
                return ActionResult(false, "Camera hardware uplabdh nahi hai.", "Torch unavailable")
            }

            var cameraIdToUse: String? = null
            for (id in cameraManager.cameraIdList) {
                val chars = cameraManager.getCameraCharacteristics(id)
                val flashAvailable = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) ?: false
                if (flashAvailable) {
                    cameraIdToUse = id
                    break
                }
            }

            if (cameraIdToUse != null) {
                cameraManager.setTorchMode(cameraIdToUse, turnOn)
                val stateText = if (turnOn) "ON" else "OFF"
                val speech = if (turnOn) "Flashlight chalu kar di hai Boss." else "Flashlight band kar di hai Boss."
                ActionResult(true, speech, "💡 Flashlight $stateText")
            } else {
                ActionResult(false, "Boss, device mein flashlight nahi mili.", "No torch found")
            }
        } catch (t: Throwable) {
            Log.e(TAG, "Torch control error", t)
            ActionResult(false, "Flashlight control karne mein dikkat aayi.", "Torch error: ${t.localizedMessage}")
        }
    }

    companion object {
        private const val TAG = "DeviceActionHandler"
    }
}
