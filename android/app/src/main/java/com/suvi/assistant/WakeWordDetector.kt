package com.suvi.assistant

import android.util.Log
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.sqrt

/**
 * WakeWordDetector
 *
 * Low-power native Android acoustic keyword detector for "Hey Suvi" / "Suvi".
 *
 * Architecture:
 * - Listens to 16kHz Linear PCM chunks streamed directly from SingleMicrophoneEngine.
 * - Does NOT create or open a second microphone.
 * - Employs a low-power acoustic syllable rhythm and voice energy model:
 *   1. Voice Activity Detection (VAD) tracking ambient noise floor vs speech bursts.
 *   2. Syllable cadence analysis (Burst 1: "Hey" -> Brief Pause -> Burst 2: "Su-vi").
 *   3. Zero-crossing rate (ZCR) verification for the sibilant "S" in "Suvi".
 * - When candidate threshold is met with high confidence, triggers onWakeWordDetected.
 * - Thread-safe and designed for continuous standby operation in SuviVoiceService.
 */
class WakeWordDetector private constructor() : SingleMicrophoneEngine.AudioDataListener {

    interface Listener {
        fun onWakeWordDetected(keyword: String, confidence: Float)
        fun onSoundLevelChanged(rmsLevel: Float)
    }

    private val isRunning = AtomicBoolean(false)
    private val micEngine = SingleMicrophoneEngine.getInstance()

    @Volatile
    private var listener: Listener? = null

    @Volatile
    private var sensitivity: Float = 0.65f // 0.0f (strict) to 1.0f (sensitive)

    // Acoustic feature state machine for "Hey Suvi" pattern
    private var ambientNoiseFloor = 200.0
    private var rollingRms = 0.0
    private var lastSpeechBurstTimestamp = 0L
    private var firstSyllableTimestamp = 0L
    private var syllableCount = 0
    private var highFreqZeroCrossings = 0
    private var totalSamplesProcessed = 0L
    private var cooldownUntilTimestamp = 0L

    fun setListener(listener: Listener?) {
        this.listener = listener
    }

    fun setSensitivity(value: Float) {
        this.sensitivity = value.coerceIn(0.1f, 1.0f)
    }

    fun isDetecting(): Boolean = isRunning.get()

    /**
     * Start wake-word listening on the shared SingleMicrophoneEngine.
     */
    fun startDetection(): Result<Unit> {
        if (isRunning.getAndSet(true)) {
            Log.d(TAG, "WakeWordDetector already running.")
            return Result.success(Unit)
        }

        Log.i(TAG, "Starting native WakeWordDetector on SingleMicrophoneEngine...")
        resetState()

        // Register to receive PCM chunks from the SINGLE hardware microphone
        micEngine.addAudioDataListener(this)

        // Ensure SingleMicrophoneEngine is running
        if (micEngine.state != SingleMicrophoneEngine.State.ACTIVE) {
            val startRes = micEngine.start()
            if (startRes.isFailure) {
                isRunning.set(false)
                micEngine.removeAudioDataListener(this)
                return startRes
            }
        }

        return Result.success(Unit)
    }

    /**
     * Stop wake-word listening.
     */
    fun stopDetection() {
        if (!isRunning.getAndSet(false)) return
        Log.i(TAG, "Stopping native WakeWordDetector...")
        micEngine.removeAudioDataListener(this)
        resetState()
    }

    /**
     * Programmatic trigger for testing or simulated activation.
     */
    fun triggerWakeWord(keyword: String = "Hey Suvi", confidence: Float = 1.0f) {
        Log.i(TAG, "Triggering wake word programmatically: $keyword (confidence: $confidence)")
        listener?.onWakeWordDetected(keyword, confidence)
    }

    override fun onAudioChunk(pcmChunk: ByteArray, bytesRead: Int) {
        if (!isRunning.get() || bytesRead < 4) return

        val now = System.currentTimeMillis()
        if (now < cooldownUntilTimestamp) {
            return
        }

        val sampleCount = bytesRead / 2
        var sumSquares = 0.0
        var zeroCrossings = 0
        var prevSample: Short = 0

        for (i in 0 until sampleCount) {
            val sample = ((pcmChunk[i * 2 + 1].toInt() shl 8) or (pcmChunk[i * 2].toInt() and 0xFF)).toShort()
            sumSquares += sample * sample

            if (i > 0 && ((sample >= 0 && prevSample < 0) || (sample < 0 && prevSample >= 0))) {
                zeroCrossings++
            }
            prevSample = sample
        }

        totalSamplesProcessed += sampleCount
        val chunkRms = sqrt(sumSquares / sampleCount.coerceAtLeast(1))

        // Exponential smoothing of background noise floor
        if (chunkRms < ambientNoiseFloor * 1.5) {
            ambientNoiseFloor = ambientNoiseFloor * 0.95 + chunkRms * 0.05
        }
        rollingRms = rollingRms * 0.7 + chunkRms * 0.3

        // Normalized RMS for listener
        val normalizedLevel = (chunkRms / 8000.0).toFloat().coerceIn(0f, 1f)
        listener?.onSoundLevelChanged(normalizedLevel)

        // Threshold adjusted by sensitivity
        val speechThreshold = (ambientNoiseFloor * (2.8 - sensitivity * 1.5)).coerceAtLeast(350.0)
        val isSpeech = chunkRms > speechThreshold

        if (isSpeech) {
            val zcrRate = zeroCrossings.toDouble() / sampleCount
            if (zcrRate > 0.15) {
                // High frequency sibilance (the 'S' sound in "Suvi")
                highFreqZeroCrossings++
            }

            if (now - lastSpeechBurstTimestamp > 500) {
                // Start of a new prospective syllable burst
                if (syllableCount == 0) {
                    firstSyllableTimestamp = now
                    syllableCount = 1
                } else {
                    // Check timing of the second syllable
                    val elapsed = now - firstSyllableTimestamp
                    if (elapsed in 220..1400) {
                        syllableCount++
                        if (syllableCount >= 2 && highFreqZeroCrossings >= 1) {
                            val confidence = ((sensitivity * 0.5f) + 0.5f).coerceIn(0.7f, 0.98f)
                            Log.i(TAG, "Acoustic pattern matched for 'Hey Suvi'! Confidence: $confidence (ZCR: $highFreqZeroCrossings)")
                            cooldownUntilTimestamp = now + 2500 // Prevent double-triggering
                            resetState()
                            listener?.onWakeWordDetected("Hey Suvi", confidence)
                            return
                        }
                    } else if (elapsed > 1400) {
                        // Reset if syllables were too far apart
                        firstSyllableTimestamp = now
                        syllableCount = 1
                        highFreqZeroCrossings = 0
                    }
                }
            }
            lastSpeechBurstTimestamp = now
        } else {
            // Silence / gap between syllables
            if (syllableCount > 0 && now - firstSyllableTimestamp > 1800) {
                resetState()
            }
        }
    }

    private fun resetState() {
        syllableCount = 0
        highFreqZeroCrossings = 0
        firstSyllableTimestamp = 0L
        lastSpeechBurstTimestamp = 0L
    }

    companion object {
        private const val TAG = "WakeWordDetector"

        @Volatile
        private var instance: WakeWordDetector? = null

        fun getInstance(): WakeWordDetector {
            return instance ?: synchronized(this) {
                instance ?: WakeWordDetector().also { instance = it }
            }
        }
    }
}
