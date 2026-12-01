package com.suvi.assistant

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

/**
 * MainActivity
 *
 * Developer control panel & setup dashboard for Suvi Native Assistant:
 * - Checks & requests runtime permissions (Audio, Notifications, System Overlay)
 * - Toggles SuviVoiceService foreground execution (Standby vs Active Voice)
 * - Tests the Siri-style compact hologram overlay over other apps
 * - Tests native "Hey Suvi" wake-word activation and local device actions
 * - Reflects live microphone and service status without auto-starting capture on launch
 */
class MainActivity : AppCompatActivity(), SuviVoiceService.VoiceServiceListener, SingleMicrophoneEngine.StateListener {

    private var voiceService: SuviVoiceService? = null
    private var isServiceBound = false

    private lateinit var statusVoiceService: TextView
    private lateinit var statusMicrophone: TextView
    private lateinit var statusWakeWord: TextView
    private lateinit var statusOverlay: TextView
    private lateinit var transcriptPreview: TextView
    private lateinit var btnToggleVoiceService: Button
    private lateinit var btnTestOverlay: Button
    private lateinit var btnSimulateWakeWord: Button
    private lateinit var btnTestTimerAction: Button
    private lateinit var btnTestOpenApp: Button
    private lateinit var btnGrantOverlay: Button

    private val micEngine = SingleMicrophoneEngine.getInstance()
    private val wakeWordDetector = WakeWordDetector.getInstance()

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        updatePermissionStatus()
    }

    private val overlayPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
        updatePermissionStatus()
    }

    private val serviceConnection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
            val binder = service as? SuviVoiceService.LocalBinder
            voiceService = binder?.getService()
            isServiceBound = true
            voiceService?.setVoiceServiceListener(this@MainActivity)
            updateUiState()
        }

        override fun onServiceDisconnected(name: ComponentName?) {
            voiceService?.setVoiceServiceListener(null)
            voiceService = null
            isServiceBound = false
            updateUiState()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(buildDashboardView())

        micEngine.setStateListener(this)
        requestBasicPermissions()
    }

    override fun onStart() {
        super.onStart()
        val intent = Intent(this, SuviVoiceService::class.java)
        bindService(intent, serviceConnection, Context.BIND_AUTO_CREATE)
    }

    override fun onResume() {
        super.onResume()
        updatePermissionStatus()
        updateUiState()
    }

    override fun onStop() {
        super.onStop()
        if (isServiceBound) {
            voiceService?.setVoiceServiceListener(null)
            unbindService(serviceConnection)
            isServiceBound = false
        }
    }

    override fun onDestroy() {
        micEngine.setStateListener(null)
        super.onDestroy()
    }

    private fun requestBasicPermissions() {
        val permissions = mutableListOf<String>()
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            permissions.add(Manifest.permission.RECORD_AUDIO)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                permissions.add(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        if (permissions.isNotEmpty()) {
            permissionLauncher.launch(permissions.toTypedArray())
        }
    }

    private fun requestOverlayPermission() {
        if (!Settings.canDrawOverlays(this)) {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            overlayPermissionLauncher.launch(intent)
        }
    }

    private fun updatePermissionStatus() {
        val hasOverlay = Settings.canDrawOverlays(this)
        val hasAudio = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

        statusOverlay.text = if (hasOverlay) "Granted (Ready)" else "Missing (Required for Siri Overlay)"
        statusOverlay.setTextColor(if (hasOverlay) Color.parseColor("#34D399") else Color.parseColor("#FB7185"))
        btnGrantOverlay.isEnabled = !hasOverlay

        val micStatus = if (hasAudio) "Granted" else "Denied"
        statusMicrophone.text = "$micStatus [Engine: ${micEngine.state}]"
        statusMicrophone.setTextColor(if (hasAudio) Color.parseColor("#38BDF8") else Color.parseColor("#F43F5E"))
    }

    private fun updateUiState() {
        val currentState = voiceService?.currentState ?: SuviVoiceService.VoiceLifecycleState.IDLE
        val isRunning = currentState != SuviVoiceService.VoiceLifecycleState.IDLE

        statusVoiceService.text = if (isRunning) {
            "Active ($currentState)"
        } else {
            "Stopped (Idle)"
        }
        statusVoiceService.setTextColor(if (isRunning) Color.parseColor("#00F0FF") else Color.parseColor("#94A3B8"))

        val isDetectingWakeWord = wakeWordDetector.isDetecting()
        statusWakeWord.text = if (isDetectingWakeWord) "Listening for 'Hey Suvi'..." else "Inactive"
        statusWakeWord.setTextColor(if (isDetectingWakeWord) Color.parseColor("#34D399") else Color.parseColor("#64748B"))

        btnToggleVoiceService.text = if (isRunning) "Stop Voice Assistant" else "Start Hands-Free Assistant"
    }

    // --- VoiceServiceListener Callbacks ---
    override fun onLifecycleStateChanged(state: SuviVoiceService.VoiceLifecycleState, message: String?) {
        runOnUiThread {
            updateUiState()
            if (message != null) {
                transcriptPreview.text = "Status: $message"
            }
        }
    }

    override fun onAudioLevel(amplitude: Float) {
        // Can be wired to on-screen volume bars
    }

    override fun onTranscription(text: String) {
        runOnUiThread {
            transcriptPreview.text = "Transcript: $text"
        }
    }

    // --- SingleMicrophoneEngine.StateListener Callback ---
    override fun onStateChanged(newState: SingleMicrophoneEngine.State, message: String?) {
        runOnUiThread { updatePermissionStatus() }
    }

    private fun buildDashboardView(): ScrollView {
        val root = ScrollView(this).apply {
            setBackgroundColor(Color.parseColor("#030712")) // Deep dark background
        }

        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dpToPx(20), dpToPx(36), dpToPx(20), dpToPx(36))
        }

        // Header Title
        val header = TextView(this).apply {
            text = "SUVI VOICE ASSISTANT"
            setTextColor(Color.parseColor("#00F0FF"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            letterSpacing = 0.05f
        }
        content.addView(header)

        val subtitle = TextView(this).apply {
            text = "Siri-Style Android Hologram Overlay & Voice Core"
            setTextColor(Color.parseColor("#64748B"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(0, dpToPx(4), 0, dpToPx(20))
        }
        content.addView(subtitle)

        // Status Card
        val statusCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dpToPx(16), dpToPx(16), dpToPx(16), dpToPx(16))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#0B132B"))
                cornerRadius = dpToPx(16).toFloat()
                setStroke(dpToPx(1), Color.parseColor("#1E293B"))
            }
        }

        val statusHeader = TextView(this).apply {
            text = "SYSTEM ARCHITECTURE STATUS"
            setTextColor(Color.parseColor("#94A3B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            letterSpacing = 0.1f
            setPadding(0, 0, 0, dpToPx(10))
        }
        statusCard.addView(statusHeader)

        statusVoiceService = createStatusRow(statusCard, "Voice Service:")
        statusMicrophone = createStatusRow(statusCard, "Microphone Engine:")
        statusWakeWord = createStatusRow(statusCard, "Wake Word Detector:")
        statusOverlay = createStatusRow(statusCard, "System Overlay Permission:")

        transcriptPreview = TextView(this).apply {
            text = "Waiting for activation..."
            setTextColor(Color.parseColor("#67E8F9"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setPadding(0, dpToPx(10), 0, 0)
        }
        statusCard.addView(transcriptPreview)

        content.addView(statusCard)

        // Spacing
        val spacer = LinearLayout(this).apply { layoutParams = LinearLayout.LayoutParams(1, dpToPx(20)) }
        content.addView(spacer)

        // Master Service Toggle
        btnToggleVoiceService = Button(this).apply {
            text = "Start Hands-Free Assistant"
            setTextColor(Color.BLACK)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#00F0FF"))
                cornerRadius = dpToPx(12).toFloat()
            }
            setOnClickListener {
                val isRunning = voiceService != null && voiceService?.currentState != SuviVoiceService.VoiceLifecycleState.IDLE
                if (isRunning) {
                    SuviVoiceService.stop(this@MainActivity)
                } else {
                    SuviVoiceService.startStandby(this@MainActivity)
                }
            }
        }
        content.addView(btnToggleVoiceService)

        val btnSpacer1 = LinearLayout(this).apply { layoutParams = LinearLayout.LayoutParams(1, dpToPx(10)) }
        content.addView(btnSpacer1)

        // Test Siri-Style Hologram Overlay
        btnTestOverlay = Button(this).apply {
            text = "Show Hologram Overlay"
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#1E293B"))
                cornerRadius = dpToPx(12).toFloat()
                setStroke(dpToPx(1), Color.parseColor("#38BDF8"))
            }
            setOnClickListener {
                if (Settings.canDrawOverlays(this@MainActivity)) {
                    SuviOverlayService.show(this@MainActivity, SuviOverlayService.OverlayState.LISTENING)
                    SuviOverlayService.updateTranscript(this@MainActivity, "Ji Boss, boliye!", isUser = false)
                } else {
                    requestOverlayPermission()
                }
            }
        }
        content.addView(btnTestOverlay)

        val btnSpacer2 = LinearLayout(this).apply { layoutParams = LinearLayout.LayoutParams(1, dpToPx(10)) }
        content.addView(btnSpacer2)

        // Simulate Wake Word Activation
        btnSimulateWakeWord = Button(this).apply {
            text = "Simulate 'Hey Suvi' Wake Word"
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#0F172A"))
                cornerRadius = dpToPx(12).toFloat()
                setStroke(dpToPx(1), Color.parseColor("#00F0FF"))
            }
            setOnClickListener {
                SuviVoiceService.triggerWakeWord(this@MainActivity)
            }
        }
        content.addView(btnSimulateWakeWord)

        val btnSpacer3 = LinearLayout(this).apply { layoutParams = LinearLayout.LayoutParams(1, dpToPx(10)) }
        content.addView(btnSpacer3)

        // Action Testing: Timer
        btnTestTimerAction = Button(this).apply {
            text = "Test Action: Set 1-Minute Timer"
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#0F172A"))
                cornerRadius = dpToPx(12).toFloat()
                setStroke(dpToPx(1), Color.parseColor("#475569"))
            }
            setOnClickListener {
                SuviVoiceService.executeCommand(this@MainActivity, "Set a 1 minute timer")
            }
        }
        content.addView(btnTestTimerAction)

        val btnSpacer4 = LinearLayout(this).apply { layoutParams = LinearLayout.LayoutParams(1, dpToPx(10)) }
        content.addView(btnSpacer4)

        // Action Testing: Open App
        btnTestOpenApp = Button(this).apply {
            text = "Test Action: Open YouTube"
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#0F172A"))
                cornerRadius = dpToPx(12).toFloat()
                setStroke(dpToPx(1), Color.parseColor("#475569"))
            }
            setOnClickListener {
                SuviVoiceService.executeCommand(this@MainActivity, "Open YouTube")
            }
        }
        content.addView(btnTestOpenApp)

        val btnSpacer5 = LinearLayout(this).apply { layoutParams = LinearLayout.LayoutParams(1, dpToPx(10)) }
        content.addView(btnSpacer5)

        // Grant Overlay Permission
        btnGrantOverlay = Button(this).apply {
            text = "Grant SYSTEM_ALERT_WINDOW Permission"
            setTextColor(Color.parseColor("#94A3B8"))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#030712"))
                cornerRadius = dpToPx(12).toFloat()
                setStroke(dpToPx(1), Color.parseColor("#334155"))
            }
            setOnClickListener {
                requestOverlayPermission()
            }
        }
        content.addView(btnGrantOverlay)

        root.addView(content)
        return root
    }

    private fun createStatusRow(parent: LinearLayout, labelText: String): TextView {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dpToPx(3), 0, dpToPx(3))
        }
        val label = TextView(this).apply {
            text = labelText
            setTextColor(Color.parseColor("#94A3B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.2f)
        }
        val value = TextView(this).apply {
            text = "Checking..."
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            gravity = Gravity.END
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.8f)
        }
        row.addView(label)
        row.addView(value)
        parent.addView(row)
        return value
    }

    private fun dpToPx(dp: Int): Int {
        return (dp * resources.displayMetrics.density).toInt()
    }
}
