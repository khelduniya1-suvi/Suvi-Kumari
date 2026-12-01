package com.suvi.assistant

import android.content.Context
import android.util.Log

/**
 * ModeManager
 *
 * Central Native Controller for Suvi operational modes:
 * - NORMAL (Default companion mode)
 * - STUDY (Educational step-by-step guidance)
 * - FOCUS (Distraction-free, concise productivity)
 * - STEADY (Measured, calm, structured pacing)
 * - HANDS_FREE (Continuous background voice listening)
 * - SILENT (Text/overlay only, speech muted)
 *
 * Core Guarantee:
 * - SUVI OFF -> AUTOMATIC NORMAL MODE.
 * - When restarted, always begins in NORMAL MODE.
 */
class ModeManager private constructor() {

    enum class Mode {
        NORMAL,
        STUDY,
        FOCUS,
        STEADY,
        HANDS_FREE,
        SILENT
    }

    data class ModeResult(
        val mode: Mode,
        val speechReply: String,
        val displayBadge: String,
        val isOff: Boolean = false
    )

    interface OnModeChangeListener {
        fun onModeChanged(newMode: Mode, prevMode: Mode, speechReply: String, displayBadge: String)
        fun onSuviTurnedOff()
    }

    @Volatile
    private var currentMode: Mode = Mode.NORMAL

    @Volatile
    private var isTurnedOff: Boolean = false

    private val listeners = mutableListOf<OnModeChangeListener>()

    val activeMode: Mode
        get() = currentMode

    val isOff: Boolean
        get() = isTurnedOff

    fun addListener(listener: OnModeChangeListener) {
        synchronized(listeners) {
            if (!listeners.contains(listener)) {
                listeners.add(listener)
            }
        }
    }

    fun removeListener(listener: OnModeChangeListener) {
        synchronized(listeners) {
            listeners.remove(listener)
        }
    }

    /**
     * Set active mode immediately.
     */
    fun setMode(mode: Mode, ownerTitle: String = "Boss"): ModeResult {
        val prev = currentMode
        currentMode = mode
        isTurnedOff = false

        val reply = when (mode) {
            Mode.NORMAL -> if (prev != Mode.NORMAL) "Normal Mode on, $ownerTitle." else "Ready, $ownerTitle."
            Mode.STUDY -> "Study Mode on, $ownerTitle."
            Mode.FOCUS -> "Focus Mode on, $ownerTitle."
            Mode.STEADY -> "Steady Mode on, $ownerTitle."
            Mode.HANDS_FREE -> "Hands-free Mode on, $ownerTitle."
            Mode.SILENT -> "Silent Mode on, $ownerTitle."
        }

        val badge = when (mode) {
            Mode.NORMAL -> "✨ NORMAL"
            Mode.STUDY -> "📚 STUDY"
            Mode.FOCUS -> "🎯 FOCUS"
            Mode.STEADY -> "⚖️ STEADY"
            Mode.HANDS_FREE -> "🎙️ HANDS-FREE"
            Mode.SILENT -> "🔇 SILENT"
        }

        notifyModeChange(mode, prev, reply, badge)
        return ModeResult(mode, reply, badge)
    }

    /**
     * SUVI OFF -> AUTOMATIC NORMAL MODE
     * 1. Sets activeMode = NORMAL
     * 2. Clears temporary modes
     * 3. Signals listeners to hide hologram overlay and enter low-power standby
     */
    fun turnOffSuvi(ownerTitle: String = "Boss"): ModeResult {
        val prev = currentMode
        currentMode = Mode.NORMAL
        isTurnedOff = true

        val speech = "Suvi off. Normal Mode standby, $ownerTitle."
        val badge = "💤 SUVI OFF (NORMAL)"

        synchronized(listeners) {
            for (l in listeners) {
                try {
                    l.onSuviTurnedOff()
                    l.onModeChanged(Mode.NORMAL, prev, speech, badge)
                } catch (t: Throwable) {
                    Log.e(TAG, "Error in mode listener", t)
                }
            }
        }

        return ModeResult(Mode.NORMAL, speech, badge, isOff = true)
    }

    /**
     * Turn on / wake Suvi. Always starts in NORMAL MODE.
     */
    fun turnOnSuvi(ownerTitle: String = "Boss"): ModeResult {
        return setMode(Mode.NORMAL, ownerTitle)
    }

    /**
     * Parse natural voice commands for Mode activation / deactivation.
     */
    fun parseVoiceCommand(text: String, ownerTitle: String = "Boss"): ModeResult? {
        val lower = text.lowercase().trim()

        // Check for Suvi OFF commands
        if (lower.contains("suvi off") || lower.contains("turn off suvi") ||
            lower.contains("stop suvi") || lower.contains("bye suvi") || lower.contains("alvida suvi")) {
            return turnOffSuvi(ownerTitle)
        }

        // Check for Suvi ON commands
        if (lower.contains("suvi on") || lower.contains("turn on suvi") || lower.contains("wake up suvi")) {
            return turnOnSuvi(ownerTitle)
        }

        // STUDY MODE
        if (lower.contains("study mode") || lower.contains("padhai mode") || lower.contains("studying mode")) {
            val turnOff = lower.contains("off") || lower.contains("band") || lower.contains("stop") || lower.contains("deactivate")
            return if (turnOff) {
                setMode(Mode.NORMAL, ownerTitle)
            } else {
                setMode(Mode.STUDY, ownerTitle)
            }
        }

        // FOCUS MODE
        if (lower.contains("focus mode") || lower.contains("dhyan mode")) {
            val turnOff = lower.contains("off") || lower.contains("band") || lower.contains("stop")
            return if (turnOff) {
                setMode(Mode.NORMAL, ownerTitle)
            } else {
                setMode(Mode.FOCUS, ownerTitle)
            }
        }

        // STEADY MODE
        if (lower.contains("steady mode")) {
            val turnOff = lower.contains("off") || lower.contains("band") || lower.contains("stop")
            return if (turnOff) {
                setMode(Mode.NORMAL, ownerTitle)
            } else {
                setMode(Mode.STEADY, ownerTitle)
            }
        }

        // HANDS-FREE MODE
        if (lower.contains("hands-free mode") || lower.contains("handsfree mode")) {
            val turnOff = lower.contains("off") || lower.contains("band") || lower.contains("stop")
            return if (turnOff) {
                setMode(Mode.NORMAL, ownerTitle)
            } else {
                setMode(Mode.HANDS_FREE, ownerTitle)
            }
        }

        // SILENT MODE
        if (lower.contains("silent mode") || lower.contains("mute mode")) {
            val turnOff = lower.contains("off") || lower.contains("band") || lower.contains("stop")
            return if (turnOff) {
                setMode(Mode.NORMAL, ownerTitle)
            } else {
                setMode(Mode.SILENT, ownerTitle)
            }
        }

        // NORMAL MODE
        if (lower.contains("normal mode") || lower.contains("standard mode")) {
            return setMode(Mode.NORMAL, ownerTitle)
        }

        // ERROR HANDLING: If a voice command with "mode" is not understood:
        // "Sorry Boss, mode samajh nahi aaya."
        // Do not silently activate the wrong mode.
        if (lower.contains("mode")) {
            val activationKeywords = listOf("on", "off", "chalu", "band", "activate", "deactivate", "start", "enable", "disable", "karo", "lagao", "turn on", "turn off")
            if (activationKeywords.any { lower.contains(it) }) {
                return ModeResult(
                    mode = currentMode,
                    speechReply = "Sorry $ownerTitle, mode samajh nahi aaya.",
                    displayBadge = "⚠️ Mode Not Recognized"
                )
            }
        }

        return null
    }

    private fun notifyModeChange(newMode: Mode, prevMode: Mode, speechReply: String, displayBadge: String) {
        synchronized(listeners) {
            for (l in listeners) {
                try {
                    l.onModeChanged(newMode, prevMode, speechReply, displayBadge)
                } catch (t: Throwable) {
                    Log.e(TAG, "Error notifying mode change", t)
                }
            }
        }
    }

    companion object {
        private const val TAG = "ModeManager"

        @Volatile
        private var instance: ModeManager? = null

        fun getInstance(): ModeManager {
            return instance ?: synchronized(this) {
                instance ?: ModeManager().also { instance = it }
            }
        }
    }
}
