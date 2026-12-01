package com.suvi.assistant

import android.annotation.SuppressLint
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Binder
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

/**
 * SuviOverlayService
 *
 * Siri-style compact holographic overlay service.
 * Features:
 * - Hosts SuviHologramView inside orbContainer
 * - Non-fullscreen bottom capsule floating smoothly over any active app
 * - Siri-style spring entrance and graceful fade-scale dismissal animations
 * - Live audio reactivity driven by existing speech events without extra audio captures
 * - Dynamic transcript / response bubble for streaming speech or assistant reply
 * - Auto-dismiss standby return after assistant finishes speaking
 * - Tap hologram to toggle voice capture; tap outside or '✕' to dismiss
 */
class SuviOverlayService : Service() {

    enum class OverlayState {
        HIDDEN,
        LISTENING,
        THINKING,
        SEARCHING,
        SPEAKING,
        ERROR
    }

    inner class LocalBinder : Binder() {
        fun getService(): SuviOverlayService = this@SuviOverlayService
    }

    private val binder = LocalBinder()
    private val mainHandler = Handler(Looper.getMainLooper())
    private var windowManager: WindowManager? = null
    private var overlayRootView: View? = null
    private var statusTextView: TextView? = null
    private var transcriptContainer: LinearLayout? = null
    private var transcriptTextView: TextView? = null
    private var orbContainer: FrameLayout? = null
    private var hologramView: SuviHologramView? = null

    @Volatile
    private var currentState: OverlayState = OverlayState.HIDDEN

    private val autoDismissRunnable = Runnable {
        Log.i(TAG, "Auto-dismiss triggered after conversation turn.")
        hideOverlay()
    }

    val state: OverlayState
        get() = currentState

    override fun onCreate() {
        super.onCreate()
        activeInstance = this
        windowManager = getSystemService(Context.WINDOW_SERVICE) as? WindowManager
        Log.i(TAG, "SuviOverlayService created.")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_SHOW_OVERLAY -> {
                val stateName = intent.getStringExtra(EXTRA_STATE) ?: OverlayState.LISTENING.name
                val targetState = try {
                    OverlayState.valueOf(stateName)
                } catch (e: Exception) {
                    OverlayState.LISTENING
                }
                showOverlay(targetState)
            }
            ACTION_UPDATE_STATE -> {
                val stateName = intent.getStringExtra(EXTRA_STATE) ?: OverlayState.LISTENING.name
                val targetState = try {
                    OverlayState.valueOf(stateName)
                } catch (e: Exception) {
                    OverlayState.LISTENING
                }
                setOverlayState(targetState)
            }
            ACTION_UPDATE_AUDIO_LEVEL -> {
                val level = intent.getFloatExtra(EXTRA_AUDIO_LEVEL, 0f)
                setAudioLevel(level)
            }
            ACTION_UPDATE_TRANSCRIPT -> {
                val text = intent.getStringExtra(EXTRA_TRANSCRIPT_TEXT) ?: ""
                val isUser = intent.getBooleanExtra(EXTRA_IS_USER, false)
                setTranscript(text, isUser)
            }
            ACTION_SCHEDULE_AUTO_DISMISS -> {
                val delayMs = intent.getLongExtra(EXTRA_AUTO_DISMISS_DELAY, 3500L)
                scheduleAutoDismiss(delayMs)
            }
            ACTION_HIDE_OVERLAY -> {
                hideOverlay()
            }
        }
        return START_NOT_STICKY
    }

    override fun onBind(intent: Intent?): IBinder = binder

    override fun onDestroy() {
        cancelAutoDismiss()
        activeInstance = null
        hideOverlayImmediate()
        super.onDestroy()
        Log.i(TAG, "SuviOverlayService destroyed.")
    }

    /**
     * Show or update the floating overlay with a Siri-style smooth scale/alpha entrance.
     */
    @SuppressLint("ClickableViewAccessibility")
    fun showOverlay(initialState: OverlayState = OverlayState.LISTENING): Boolean {
        cancelAutoDismiss()

        if (!Settings.canDrawOverlays(this)) {
            Log.w(TAG, "Cannot show overlay: SYSTEM_ALERT_WINDOW permission missing.")
            return false
        }

        if (overlayRootView == null) {
            val root = buildOverlayView()
            overlayRootView = root

            val layoutParams = WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                } else {
                    @Suppress("DEPRECATION")
                    WindowManager.LayoutParams.TYPE_PHONE
                },
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                        WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
                y = dpToPx(32) // Floating offset from bottom screen edge
            }

            // Outside tap dismisses the overlay safely
            root.setOnTouchListener { _, event ->
                if (event.action == MotionEvent.ACTION_OUTSIDE) {
                    Log.d(TAG, "Outside touch detected, dismissing overlay.")
                    hideOverlay()
                    true
                } else {
                    false
                }
            }

            // Siri-style initial transform
            root.alpha = 0f
            root.scaleX = 0.72f
            root.scaleY = 0.72f
            root.translationY = dpToPx(40).toFloat()

            try {
                windowManager?.addView(root, layoutParams)
            } catch (t: Throwable) {
                Log.e(TAG, "Failed to attach overlay window to WindowManager", t)
                overlayRootView = null
                return false
            }

            // Siri-Style Entrance Animation
            root.animate()
                .alpha(1f)
                .scaleX(1f)
                .scaleY(1f)
                .translationY(0f)
                .setDuration(280)
                .setInterpolator(DecelerateInterpolator(1.8f))
                .start()
        }

        setOverlayState(initialState)
        return true
    }

    /**
     * Smooth Siri-style exit animation before removing from WindowManager.
     */
    fun hideOverlay() {
        cancelAutoDismiss()
        val root = overlayRootView ?: return
        currentState = OverlayState.HIDDEN

        root.animate()
            .alpha(0f)
            .scaleX(0.75f)
            .scaleY(0.75f)
            .translationY(dpToPx(30).toFloat())
            .setDuration(220)
            .setInterpolator(AccelerateInterpolator(1.6f))
            .withEndAction {
                hideOverlayImmediate()
            }
            .start()
    }

    private fun hideOverlayImmediate() {
        overlayRootView?.let { view ->
            try {
                windowManager?.removeView(view)
            } catch (t: Throwable) {
                Log.w(TAG, "Error removing overlay view", t)
            }
            overlayRootView = null
            statusTextView = null
            transcriptContainer = null
            transcriptTextView = null
            orbContainer = null
            hologramView = null
        }
        currentState = OverlayState.HIDDEN
    }

    /**
     * Updates visual state across HUD labels and the native Hologram.
     */
    fun setOverlayState(newState: OverlayState) {
        currentState = newState

        if (newState == OverlayState.LISTENING || newState == OverlayState.THINKING) {
            cancelAutoDismiss()
        }

        val statusText = when (newState) {
            OverlayState.HIDDEN -> "Idle"
            OverlayState.LISTENING -> "● LISTENING..."
            OverlayState.THINKING -> "○ THINKING..."
            OverlayState.SEARCHING -> "🔍 SEARCHING..."
            OverlayState.SPEAKING -> "🔊 SUVI SPEAKING..."
            OverlayState.ERROR -> "⚠️ OFFLINE"
        }

        val statusColor = when (newState) {
            OverlayState.LISTENING -> Color.parseColor("#00F0FF")
            OverlayState.THINKING -> Color.parseColor("#80E9FF")
            OverlayState.SEARCHING -> Color.parseColor("#38BDF8")
            OverlayState.SPEAKING -> Color.parseColor("#67E8F9")
            OverlayState.ERROR -> Color.parseColor("#F43F5E")
            OverlayState.HIDDEN -> Color.GRAY
        }

        mainHandler.post {
            statusTextView?.apply {
                text = statusText
                setTextColor(statusColor)
            }

            val hologramState = when (newState) {
                OverlayState.HIDDEN -> SuviHologramView.State.HIDDEN
                OverlayState.LISTENING -> SuviHologramView.State.LISTENING
                OverlayState.THINKING -> SuviHologramView.State.THINKING
                OverlayState.SEARCHING -> SuviHologramView.State.SEARCHING
                OverlayState.SPEAKING -> SuviHologramView.State.SPEAKING
                OverlayState.ERROR -> SuviHologramView.State.ERROR
            }

            hologramView?.setState(hologramState)
        }
    }

    /**
     * Display live speech-to-text transcript or Suvi's reply.
     */
    fun setTranscript(text: String, isUser: Boolean = false) {
        mainHandler.post {
            if (text.isBlank()) {
                transcriptContainer?.visibility = View.GONE
                return@post
            }

            transcriptContainer?.visibility = View.VISIBLE
            val prefix = if (isUser) "Boss: " else "Suvi: "
            val formatted = "$prefix$text"
            transcriptTextView?.apply {
                this.text = formatted
                setTextColor(if (isUser) Color.parseColor("#94A3B8") else Color.parseColor("#E0F2FE"))
            }
        }
    }

    /**
     * Updates the holographic audio reaction smoothly.
     */
    fun setAudioLevel(level: Float) {
        hologramView?.setAudioLevel(level)
    }

    /**
     * Schedules auto-dismiss after assistant speaking finishes.
     */
    fun scheduleAutoDismiss(delayMs: Long = 3500L) {
        cancelAutoDismiss()
        mainHandler.postDelayed(autoDismissRunnable, delayMs)
    }

    fun cancelAutoDismiss() {
        mainHandler.removeCallbacks(autoDismissRunnable)
    }

    /**
     * Constructs the Siri-style capsule housing the Suvi Hologram Orb and Transcript card.
     */
    private fun buildOverlayView(): View {
        val rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dpToPx(16), dpToPx(10), dpToPx(16), dpToPx(10))

            // Dark glassy cyan background with subtle glowing border
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#EB030816")) // 92% opacity deep space navy
                cornerRadius = dpToPx(28).toFloat()
                setStroke(dpToPx(1), Color.parseColor("#4000F0FF"))
            }
            elevation = dpToPx(18).toFloat()
        }

        // Header Title / Status Bar + Close Button
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        val titleView = TextView(this).apply {
            text = "SUVI"
            setTextColor(Color.parseColor("#00F0FF"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            letterSpacing = 0.12f
        }

        statusTextView = TextView(this).apply {
            text = "● LISTENING..."
            setTextColor(Color.parseColor("#00F0FF"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(dpToPx(8), 0, 0, 0)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }

        val closeButton = TextView(this).apply {
            text = "✕"
            setTextColor(Color.parseColor("#64748B"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(dpToPx(8), dpToPx(2), dpToPx(8), dpToPx(2))
            setOnClickListener {
                hideOverlay()
            }
        }

        header.addView(titleView)
        header.addView(statusTextView)
        header.addView(closeButton)
        rootLayout.addView(header)

        // Holographic Orb Container housing native SuviHologramView
        orbContainer = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(dpToPx(160), dpToPx(130)).apply {
                topMargin = dpToPx(2)
                bottomMargin = dpToPx(2)
            }
        }

        // Native Suvi Hologram View embedded into container
        hologramView = SuviHologramView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            // Tap hologram toggles voice interaction
            setOnClickListener {
                Log.i(TAG, "Hologram tapped by user.")
                if (currentState == OverlayState.LISTENING || currentState == OverlayState.SPEAKING) {
                    SuviVoiceService.stop(this@SuviOverlayService)
                } else {
                    SuviVoiceService.start(this@SuviOverlayService)
                }
            }
        }
        orbContainer?.addView(hologramView)
        rootLayout.addView(orbContainer)

        // Small transcript/answer card area
        transcriptContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            setPadding(dpToPx(12), dpToPx(8), dpToPx(12), dpToPx(8))
            layoutParams = LinearLayout.LayoutParams(
                dpToPx(230),
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dpToPx(4)
            }
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#660A1329"))
                cornerRadius = dpToPx(14).toFloat()
                setStroke(dpToPx(1), Color.parseColor("#2600F0FF"))
            }
        }

        transcriptTextView = TextView(this).apply {
            text = ""
            setTextColor(Color.parseColor("#E0F2FE"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            maxLines = 4
            ellipsize = android.text.TextUtils.TruncateAt.END
        }
        transcriptContainer?.addView(transcriptTextView)
        rootLayout.addView(transcriptContainer)

        // Subtitle / Dismiss hint
        val hintView = TextView(this).apply {
            text = "Tap orb to toggle • Tap outside to dismiss"
            setTextColor(Color.parseColor("#64748B"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
        }
        rootLayout.addView(hintView)

        return rootLayout
    }

    private fun dpToPx(dp: Int): Int {
        return (dp * resources.displayMetrics.density).toInt()
    }

    companion object {
        private const val TAG = "SuviOverlayService"

        const val ACTION_SHOW_OVERLAY = "com.suvi.assistant.action.SHOW_OVERLAY"
        const val ACTION_HIDE_OVERLAY = "com.suvi.assistant.action.HIDE_OVERLAY"
        const val ACTION_UPDATE_STATE = "com.suvi.assistant.action.UPDATE_STATE"
        const val ACTION_UPDATE_AUDIO_LEVEL = "com.suvi.assistant.action.UPDATE_AUDIO_LEVEL"
        const val ACTION_UPDATE_TRANSCRIPT = "com.suvi.assistant.action.UPDATE_TRANSCRIPT"
        const val ACTION_SCHEDULE_AUTO_DISMISS = "com.suvi.assistant.action.SCHEDULE_AUTO_DISMISS"

        const val EXTRA_STATE = "com.suvi.assistant.extra.STATE"
        const val EXTRA_AUDIO_LEVEL = "com.suvi.assistant.extra.AUDIO_LEVEL"
        const val EXTRA_TRANSCRIPT_TEXT = "com.suvi.assistant.extra.TRANSCRIPT_TEXT"
        const val EXTRA_IS_USER = "com.suvi.assistant.extra.IS_USER"
        const val EXTRA_AUTO_DISMISS_DELAY = "com.suvi.assistant.extra.AUTO_DISMISS_DELAY"

        @Volatile
        private var activeInstance: SuviOverlayService? = null

        fun getInstance(): SuviOverlayService? = activeInstance

        fun show(context: Context, state: OverlayState = OverlayState.LISTENING) {
            val inst = activeInstance
            if (inst != null) {
                inst.showOverlay(state)
            } else {
                val intent = Intent(context, SuviOverlayService::class.java).apply {
                    action = ACTION_SHOW_OVERLAY
                    putExtra(EXTRA_STATE, state.name)
                }
                context.startService(intent)
            }
        }

        fun updateState(context: Context, state: OverlayState) {
            val inst = activeInstance
            if (inst != null) {
                inst.setOverlayState(state)
            } else {
                val intent = Intent(context, SuviOverlayService::class.java).apply {
                    action = ACTION_UPDATE_STATE
                    putExtra(EXTRA_STATE, state.name)
                }
                context.startService(intent)
            }
        }

        fun updateTranscript(context: Context, text: String, isUser: Boolean = false) {
            val inst = activeInstance
            if (inst != null) {
                inst.setTranscript(text, isUser)
            } else {
                val intent = Intent(context, SuviOverlayService::class.java).apply {
                    action = ACTION_UPDATE_TRANSCRIPT
                    putExtra(EXTRA_TRANSCRIPT_TEXT, text)
                    putExtra(EXTRA_IS_USER, isUser)
                }
                context.startService(intent)
            }
        }

        fun updateAudioLevel(context: Context, level: Float) {
            val inst = activeInstance
            if (inst != null) {
                inst.setAudioLevel(level)
            }
        }

        fun scheduleAutoDismiss(context: Context, delayMs: Long = 3500L) {
            val inst = activeInstance
            if (inst != null) {
                inst.scheduleAutoDismiss(delayMs)
            } else {
                val intent = Intent(context, SuviOverlayService::class.java).apply {
                    action = ACTION_SCHEDULE_AUTO_DISMISS
                    putExtra(EXTRA_AUTO_DISMISS_DELAY, delayMs)
                }
                context.startService(intent)
            }
        }

        fun hide(context: Context) {
            val inst = activeInstance
            if (inst != null) {
                inst.hideOverlay()
            } else {
                val intent = Intent(context, SuviOverlayService::class.java).apply {
                    action = ACTION_HIDE_OVERLAY
                }
                context.startService(intent)
            }
        }
    }
}
