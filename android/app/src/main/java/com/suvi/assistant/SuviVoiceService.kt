package com.suvi.assistant

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Binder
import android.os.Build
import android.os.IBinder
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log
import androidx.core.app.NotificationCompat

/**
 * SuviVoiceService
 *
 * Master Android Foreground Service managing the assistant voice lifecycle.
 *
 * Pipeline & Invariants:
 * - SingleMicrophoneEngine (16kHz Linear PCM) -> ONLY hardware microphone instance
 * - WakeWordDetector -> Native low-power detector for "Hey Suvi" during standby
 * - GeminiLiveAudioEngine -> Real-time bidirectional streaming over WebSocket (/api/live)
 * - SuviApiClient -> Text reasoning (/api/chat) & High quality female voice TTS (/api/tts)
 * - DeviceActionHandler -> Native Android intents (Timers, Alarms, Reminders, Apps, Flashlight)
 * - NativeAudioPlayer -> 24kHz Linear PCM playback with instant barge-in support
 * - SuviOverlayService -> Siri-style compact floating hologram above other applications
 */
class SuviVoiceService : Service() {

    enum class VoiceLifecycleState {
        IDLE,
        STANDBY_LISTENING,
        ACTIVE_VOICE_CAPTURE,
        PROCESSING,
        SPEAKING,
        ERROR
    }

    interface VoiceServiceListener {
        fun onLifecycleStateChanged(state: VoiceLifecycleState, message: String? = null)
        fun onAudioLevel(amplitude: Float)
        fun onTranscription(text: String)
    }

    inner class LocalBinder : Binder() {
        fun getService(): SuviVoiceService = this@SuviVoiceService
    }

    private val binder = LocalBinder()
    private val micEngine = SingleMicrophoneEngine.getInstance()
    private val wakeWordDetector = WakeWordDetector.getInstance()
    private val geminiLiveEngine = GeminiLiveAudioEngine.getInstance()
    private val audioPlayer = NativeAudioPlayer.getInstance()
    private val apiClient = SuviApiClient.getInstance()
    private lateinit var deviceActionHandler: DeviceActionHandler

    @Volatile
    private var lifecycleState = VoiceLifecycleState.IDLE

    @Volatile
    private var serviceListener: VoiceServiceListener? = null

    @Volatile
    private var activeServerUrl: String = SuviConfig.BACKEND_BASE_URL

    val currentState: VoiceLifecycleState
        get() = lifecycleState

    fun setVoiceServiceListener(listener: VoiceServiceListener?) {
        this.serviceListener = listener
    }

    override fun onCreate() {
        super.onCreate()
        deviceActionHandler = DeviceActionHandler(this)
        Log.i(TAG, "SuviVoiceService created.")

        setupEngineListeners()
        setupAudioLevelMetering()
        setupWakeWordDetector()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        Log.i(TAG, "SuviVoiceService onStartCommand: action=${intent?.action}")

        val serverUrl = intent?.getStringExtra(EXTRA_SERVER_URL) ?: activeServerUrl
        activeServerUrl = serverUrl

        when (intent?.action) {
            ACTION_STOP_SERVICE -> {
                stopForegroundAndSelf()
                return START_NOT_STICKY
            }
            ACTION_START_STANDBY -> {
                startForegroundWithNotification()
                startStandbyListening()
            }
            ACTION_START_LISTENING -> {
                startForegroundWithNotification()
                startActiveVoiceCapture(serverUrl)
            }
            ACTION_TRIGGER_WAKE_WORD -> {
                wakeWordDetector.triggerWakeWord("Hey Suvi", 1.0f)
            }
            ACTION_EXECUTE_TEXT_COMMAND -> {
                val command = intent.getStringExtra(EXTRA_COMMAND_TEXT) ?: ""
                if (command.isNotBlank()) {
                    executeAssistantCommand(command)
                }
            }
            else -> {
                startForegroundWithNotification()
                startStandbyListening()
            }
        }

        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder = binder

    override fun onDestroy() {
        Log.i(TAG, "SuviVoiceService onDestroy called.")
        ModeManager.getInstance().turnOffSuvi("Boss")
        stopStandbyListening()
        stopActiveVoiceCapture()
        geminiLiveEngine.setListener(null)
        audioPlayer.setStateListener(null)
        transitionState(VoiceLifecycleState.IDLE)
        super.onDestroy()
    }

    /**
     * Put service in low-power standby mode listening for "Hey Suvi".
     */
    fun startStandbyListening(): Result<Unit> {
        if (lifecycleState == VoiceLifecycleState.STANDBY_LISTENING) {
            return Result.success(Unit)
        }

        Log.i(TAG, "Entering standby listening mode for 'Hey Suvi'...")
        geminiLiveEngine.stopStreaming()
        val wakeRes = wakeWordDetector.startDetection()
        transitionState(VoiceLifecycleState.STANDBY_LISTENING, "Listening for 'Hey Suvi'...")
        return wakeRes
    }

    /**
     * Halts wake word detector without killing the service.
     */
    fun stopStandbyListening() {
        wakeWordDetector.stopDetection()
    }

    /**
     * Activates active voice capture (shows Siri-style overlay and streams audio).
     */
    fun startActiveVoiceCapture(serverUrl: String = activeServerUrl): Result<Unit> {
        if (lifecycleState == VoiceLifecycleState.ACTIVE_VOICE_CAPTURE) {
            Log.d(TAG, "Already capturing voice.")
            return Result.success(Unit)
        }

        Log.i(TAG, "Starting active voice capture session...")
        wakeWordDetector.stopDetection()

        // Reveal Siri-style hologram overlay immediately
        SuviOverlayService.show(this, SuviOverlayService.OverlayState.LISTENING)
        SuviOverlayService.updateTranscript(this, "Listening to Boss...", isUser = true)

        transitionState(VoiceLifecycleState.ACTIVE_VOICE_CAPTURE, "Listening to Boss...")

        // Connect and start Gemini Live audio transport
        geminiLiveEngine.connect(serverUrl)
        val streamResult = geminiLiveEngine.startStreaming()

        return if (streamResult.isSuccess) {
            Result.success(Unit)
        } else {
            val error = streamResult.exceptionOrNull()?.message ?: "Failed to stream audio"
            Log.w(TAG, "Gemini Live stream error: $error. Falling back to HTTP reasoning.")
            Result.success(Unit)
        }
    }

    /**
     * Halts microphone streaming, audio playback, and returns to standby.
     */
    fun stopActiveVoiceCapture(): Result<Unit> {
        Log.i(TAG, "Stopping active voice capture...")
        geminiLiveEngine.stopStreaming()
        audioPlayer.stopPlayback()
        geminiLiveEngine.disconnect()
        startStandbyListening()
        return Result.success(Unit)
    }

    /**
     * Execute a voice/text command with reasoning and native device action routing.
     */
    fun executeAssistantCommand(commandText: String) {
        Log.i(TAG, "Executing assistant command: $commandText")
        transitionState(VoiceLifecycleState.PROCESSING, "Thinking...")
        SuviOverlayService.show(this, SuviOverlayService.OverlayState.THINKING)
        SuviOverlayService.updateTranscript(this, commandText, isUser = true)

        // 1. Check for Voice Mode controller commands ("Study Mode ON/OFF", "Suvi OFF", etc.)
        val modeManager = ModeManager.getInstance()
        val modeResult = modeManager.parseVoiceCommand(commandText, "Boss")
        if (modeResult != null) {
            if (modeResult.isOff) {
                SuviOverlayService.hide(this)
                stopActiveVoiceCapture()
                playVoiceResponse(modeResult.speechReply, "calm")
            } else {
                SuviOverlayService.show(this, SuviOverlayService.OverlayState.SPEAKING)
                SuviOverlayService.updateTranscript(this, "${modeResult.displayBadge}\n\n${modeResult.speechReply}", isUser = false)
                playVoiceResponse(modeResult.speechReply, "helpful")
            }
            return
        }

        // Check for immediate local device actions (Battery, Call, Timer, Flashlight, Open App)
        val lower = commandText.lowercase()
        if (lower.contains("timer") || lower.contains("alarm") || lower.contains("torch") || lower.contains("flashlight") ||
            lower.contains("battery") || lower.contains("charge") || lower.contains("call") || lower.contains("phone")) {
            handleFastLocalActions(commandText)
            return
        }

        // Call Suvi backend /api/chat
        apiClient.sendChatMessage(
            serverUrl = activeServerUrl,
            message = commandText,
            onSuccess = { chatRes ->
                Log.i(TAG, "Chat response received: intent=${chatRes.intent}")
                SuviOverlayService.updateTranscript(this, chatRes.displayText, isUser = false)

                // Check and execute device action if returned by AI
                executeDeviceActionIfPresent(chatRes)

                // Synthesize female voice speech asynchronously
                playVoiceResponse(chatRes.speechText, chatRes.emotion)
            },
            onError = { error ->
                Log.e(TAG, "Error from /api/chat: $error")
                val fallbackNotice = "Boss, network mein thodi samasya aayi."
                SuviOverlayService.updateTranscript(this, fallbackNotice, isUser = false)
                playVoiceResponse(fallbackNotice, "concerned")
            }
        )
    }

    private fun handleFastLocalActions(command: String) {
        val lower = command.lowercase()
        var actionExecuted = false
        var speechReply = ""

        if (lower.contains("battery") || lower.contains("charge kitna") || lower.contains("charging")) {
            val res = deviceActionHandler.getBatteryStatus()
            speechReply = res.feedbackSpeech
            actionExecuted = true
        } else if (lower.contains("call") || lower.contains("phone karo") || lower.contains("phone milao")) {
            // Check for explicit phone number: e.g. "9876543210 par call karo"
            val phoneRegex = Regex("""(\+?\d[\d\s-]{7,}\d)""")
            val phoneMatch = phoneRegex.find(command)
            if (phoneMatch != null) {
                val num = phoneMatch.value.replace(Regex("""[\s-]"""), "")
                val res = deviceActionHandler.callNumber(num, confirmed = false)
                speechReply = res.feedbackSpeech
                actionExecuted = true
            } else {
                // Contact name: "Mummy ko call karo", "Ritesh ko call karo", "Call Rahul"
                val contactName = command
                    .replace(Regex("""(?i)(call|karo|ko|par|milao|lagao|please|suvi|hey|kripya)"""), "")
                    .trim()
                if (contactName.isNotEmpty()) {
                    val res = deviceActionHandler.callContact(contactName, confirmed = false)
                    speechReply = res.feedbackSpeech
                    actionExecuted = true
                }
            }
        } else if (lower.contains("torch on") || lower.contains("flashlight on") || lower.contains("torch chalu") || lower.contains("torch jalao")) {
            val res = deviceActionHandler.setFlashlight(true)
            speechReply = res.feedbackSpeech
            actionExecuted = true
        } else if (lower.contains("torch off") || lower.contains("flashlight off") || lower.contains("torch band") || lower.contains("torch bujhao")) {
            val res = deviceActionHandler.setFlashlight(false)
            speechReply = res.feedbackSpeech
            actionExecuted = true
        } else if (lower.contains("timer")) {
            // Extract seconds or minutes
            val seconds = extractDurationSeconds(command)
            val res = deviceActionHandler.setTimer(seconds, "Suvi Timer")
            speechReply = res.feedbackSpeech
            actionExecuted = true
        }

        if (actionExecuted) {
            SuviOverlayService.updateTranscript(this, speechReply, isUser = false)
            playVoiceResponse(speechReply, "helpful")
        } else {
            // Forward to server reasoning
            apiClient.sendChatMessage(
                serverUrl = activeServerUrl,
                message = command,
                onSuccess = { chatRes ->
                    SuviOverlayService.updateTranscript(this, chatRes.displayText, isUser = false)
                    executeDeviceActionIfPresent(chatRes)
                    playVoiceResponse(chatRes.speechText, chatRes.emotion)
                },
                onError = {
                    playVoiceResponse("Boss, action execute nahi ho paya.", "concerned")
                }
            )
        }
    }

    private fun extractDurationSeconds(text: String): Int {
        val minMatch = Regex("(\\d+)\\s*(?:min|minute|minutes|minut)", RegexOption.IGNORE_CASE).find(text)
        if (minMatch != null) {
            val mins = minMatch.groupValues[1].toIntOrNull() ?: 1
            return mins * 60
        }
        val secMatch = Regex("(\\d+)\\s*(?:sec|second|seconds|sakand)", RegexOption.IGNORE_CASE).find(text)
        if (secMatch != null) {
            return secMatch.groupValues[1].toIntOrNull() ?: 30
        }
        return 60 // Default 1 minute
    }

    private fun executeDeviceActionIfPresent(chatRes: SuviApiClient.ChatResponse) {
        when (chatRes.intent.uppercase()) {
            "TIMER" -> {
                val duration = chatRes.actionData?.optInt("durationSeconds", 60) ?: 60
                val label = chatRes.actionData?.optString("label", "Suvi Timer") ?: "Suvi Timer"
                deviceActionHandler.setTimer(duration, label)
            }
            "ALARM" -> {
                val hour = chatRes.actionData?.optInt("hour", 7) ?: 7
                val minute = chatRes.actionData?.optInt("minute", 0) ?: 0
                deviceActionHandler.setAlarm(hour, minute)
            }
            "REMINDER" -> {
                val title = chatRes.actionData?.optString("title", "Important Task") ?: "Important Task"
                deviceActionHandler.createReminder(title)
            }
            "OPEN_APP" -> {
                val appName = chatRes.actionData?.optString("appName", "") ?: ""
                if (appName.isNotBlank()) {
                    deviceActionHandler.openApp(appName)
                }
            }
            "FLASHLIGHT" -> {
                val state = chatRes.actionData?.optBoolean("state", true) ?: true
                deviceActionHandler.setFlashlight(state)
            }
        }
    }

    private fun playVoiceResponse(speechText: String, emotion: String) {
        transitionState(VoiceLifecycleState.SPEAKING, "Speaking...")
        SuviOverlayService.updateState(this, SuviOverlayService.OverlayState.SPEAKING)

        apiClient.synthesizeSpeech(
            serverUrl = activeServerUrl,
            text = speechText,
            emotion = emotion,
            onSuccess = { audioBase64 ->
                audioPlayer.enqueueBase64Chunk(audioBase64)
            },
            onError = {
                Log.w(TAG, "TTS audio synthesis skipped: $it")
                // Graceful fallback to timer without audio
                SuviOverlayService.scheduleAutoDismiss(this, 3000L)
                transitionState(VoiceLifecycleState.STANDBY_LISTENING)
            }
        )
    }

    private fun setupWakeWordDetector() {
        wakeWordDetector.setListener(object : WakeWordDetector.Listener {
            override fun onWakeWordDetected(keyword: String, confidence: Float) {
                Log.i(TAG, "Wake word trigger received: $keyword (confidence: $confidence)")
                triggerHapticFeedback()
                startActiveVoiceCapture(activeServerUrl)
            }

            override fun onSoundLevelChanged(rmsLevel: Float) {
                // Standby background monitoring
            }
        })
    }

    private fun setupAudioLevelMetering() {
        micEngine.setAudioLevelListener(object : SingleMicrophoneEngine.AudioLevelListener {
            override fun onAudioLevel(level: Float) {
                if (lifecycleState == VoiceLifecycleState.ACTIVE_VOICE_CAPTURE ||
                    lifecycleState == VoiceLifecycleState.SPEAKING
                ) {
                    SuviOverlayService.updateAudioLevel(this@SuviVoiceService, level)
                    serviceListener?.onAudioLevel(level)
                }
            }
        })
    }

    private fun setupEngineListeners() {
        geminiLiveEngine.setListener(object : GeminiLiveAudioEngine.EngineListener {
            override fun onStateChanged(state: GeminiLiveAudioEngine.State, message: String?) {
                when (state) {
                    GeminiLiveAudioEngine.State.CONNECTING -> {
                        transitionState(VoiceLifecycleState.PROCESSING, "Connecting to Gemini Live...")
                    }
                    GeminiLiveAudioEngine.State.CONNECTED -> {
                        if (lifecycleState != VoiceLifecycleState.ACTIVE_VOICE_CAPTURE) {
                            transitionState(VoiceLifecycleState.STANDBY_LISTENING, "Gemini Live Ready")
                        }
                    }
                    GeminiLiveAudioEngine.State.STREAMING -> {
                        transitionState(VoiceLifecycleState.ACTIVE_VOICE_CAPTURE, "Listening...")
                    }
                    GeminiLiveAudioEngine.State.ERROR -> {
                        transitionState(VoiceLifecycleState.ERROR, message)
                    }
                    GeminiLiveAudioEngine.State.DISCONNECTED -> {
                        if (lifecycleState != VoiceLifecycleState.IDLE) {
                            transitionState(VoiceLifecycleState.STANDBY_LISTENING)
                        }
                    }
                    GeminiLiveAudioEngine.State.STOPPING -> {}
                }
            }

            override fun onTranscriptionReceived(text: String) {
                serviceListener?.onTranscription(text)
                SuviOverlayService.updateTranscript(this@SuviVoiceService, text, isUser = false)
            }

            override fun onTextChunkReceived(text: String) {
                Log.d(TAG, "Live text chunk: $text")
            }

            override fun onTurnComplete() {
                Log.i(TAG, "Gemini Live turn complete.")
                if (audioPlayer.state != NativeAudioPlayer.State.PLAYING) {
                    SuviOverlayService.scheduleAutoDismiss(this@SuviVoiceService, 3500L)
                    transitionState(VoiceLifecycleState.STANDBY_LISTENING)
                }
            }

            override fun onInterrupted() {
                Log.i(TAG, "Barge-in: speech interrupted by user.")
                audioPlayer.stopPlayback()
                transitionState(VoiceLifecycleState.ACTIVE_VOICE_CAPTURE, "Listening...")
            }

            override fun onError(error: String) {
                transitionState(VoiceLifecycleState.ERROR, error)
            }
        })

        audioPlayer.setStateListener(object : NativeAudioPlayer.StateListener {
            override fun onPlaybackStateChanged(state: NativeAudioPlayer.State, message: String?) {
                if (state == NativeAudioPlayer.State.PLAYING) {
                    transitionState(VoiceLifecycleState.SPEAKING)
                }
            }

            override fun onPlaybackFinished() {
                Log.i(TAG, "Audio playback finished. Scheduling auto-dismiss...")
                SuviOverlayService.scheduleAutoDismiss(this@SuviVoiceService, 3500L)
                startStandbyListening()
            }
        })
    }

    private fun triggerHapticFeedback() {
        try {
            val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator?.vibrate(VibrationEffect.createOneShot(45, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                vibrator?.vibrate(45)
            }
        } catch (t: Throwable) {
            Log.w(TAG, "Vibrator exception", t)
        }
    }

    private fun transitionState(newState: VoiceLifecycleState, message: String? = null) {
        lifecycleState = newState
        serviceListener?.onLifecycleStateChanged(newState, message)
        updateNotification(newState)

        // Seamlessly sync with Siri-style Holographic Overlay
        when (newState) {
            VoiceLifecycleState.ACTIVE_VOICE_CAPTURE -> {
                SuviOverlayService.show(this, SuviOverlayService.OverlayState.LISTENING)
            }
            VoiceLifecycleState.STANDBY_LISTENING -> {
                // Keep overlay hidden during low-power background standby
            }
            VoiceLifecycleState.PROCESSING -> {
                SuviOverlayService.updateState(this, SuviOverlayService.OverlayState.THINKING)
            }
            VoiceLifecycleState.SPEAKING -> {
                SuviOverlayService.updateState(this, SuviOverlayService.OverlayState.SPEAKING)
            }
            VoiceLifecycleState.ERROR -> {
                SuviOverlayService.updateState(this, SuviOverlayService.OverlayState.ERROR)
            }
            VoiceLifecycleState.IDLE -> {
                SuviOverlayService.hide(this)
            }
        }
    }

    private fun startForegroundWithNotification() {
        val notification = buildServiceNotification("Suvi Voice Assistant is running")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                SuviApplication.NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            )
        } else {
            startForeground(SuviApplication.NOTIFICATION_ID, notification)
        }
    }

    private fun updateNotification(state: VoiceLifecycleState) {
        val contentText = when (state) {
            VoiceLifecycleState.IDLE -> "Suvi is in standby"
            VoiceLifecycleState.STANDBY_LISTENING -> "Say 'Hey Suvi' or tap overlay"
            VoiceLifecycleState.ACTIVE_VOICE_CAPTURE -> "Listening to Boss..."
            VoiceLifecycleState.PROCESSING -> "Suvi is thinking..."
            VoiceLifecycleState.SPEAKING -> "Suvi is speaking..."
            VoiceLifecycleState.ERROR -> "Voice service issue encountered"
        }
        val notification = buildServiceNotification(contentText)
        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as? android.app.NotificationManager
        notificationManager?.notify(SuviApplication.NOTIFICATION_ID, notification)
    }

    private fun buildServiceNotification(contentText: String): Notification {
        val openAppIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, SuviApplication.CHANNEL_ID)
            .setContentTitle("Suvi Voice Assistant")
            .setContentText(contentText)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setContentIntent(pendingIntent)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun stopForegroundAndSelf() {
        stopActiveVoiceCapture()
        stopStandbyListening()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        stopSelf()
    }

    companion object {
        private const val TAG = "SuviVoiceService"

        const val ACTION_START_STANDBY = "com.suvi.assistant.action.START_STANDBY"
        const val ACTION_START_LISTENING = "com.suvi.assistant.action.START_LISTENING"
        const val ACTION_STOP_SERVICE = "com.suvi.assistant.action.STOP_SERVICE"
        const val ACTION_TRIGGER_WAKE_WORD = "com.suvi.assistant.action.TRIGGER_WAKE_WORD"
        const val ACTION_EXECUTE_TEXT_COMMAND = "com.suvi.assistant.action.EXECUTE_TEXT_COMMAND"

        const val EXTRA_SERVER_URL = "com.suvi.assistant.extra.SERVER_URL"
        const val EXTRA_COMMAND_TEXT = "com.suvi.assistant.extra.COMMAND_TEXT"

        fun startStandby(context: Context, serverUrl: String = SuviConfig.BACKEND_BASE_URL) {
            val intent = Intent(context, SuviVoiceService::class.java).apply {
                action = ACTION_START_STANDBY
                putExtra(EXTRA_SERVER_URL, serverUrl)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun startListening(context: Context, serverUrl: String = SuviConfig.BACKEND_BASE_URL) {
            val intent = Intent(context, SuviVoiceService::class.java).apply {
                action = ACTION_START_LISTENING
                putExtra(EXTRA_SERVER_URL, serverUrl)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun triggerWakeWord(context: Context) {
            val intent = Intent(context, SuviVoiceService::class.java).apply {
                action = ACTION_TRIGGER_WAKE_WORD
            }
            context.startService(intent)
        }

        fun executeCommand(context: Context, command: String) {
            val intent = Intent(context, SuviVoiceService::class.java).apply {
                action = ACTION_EXECUTE_TEXT_COMMAND
                putExtra(EXTRA_COMMAND_TEXT, command)
            }
            context.startService(intent)
        }

        fun stop(context: Context) {
            val intent = Intent(context, SuviVoiceService::class.java).apply {
                action = ACTION_STOP_SERVICE
            }
            context.startService(intent)
        }
    }
}
