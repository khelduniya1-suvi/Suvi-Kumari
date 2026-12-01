package com.suvi.assistant

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Log
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference
import kotlin.concurrent.thread

/**
 * SingleMicrophoneEngine
 *
 * Owns and encapsulates exactly ONE hardware AudioRecord instance for the entire app.
 * Guarantees:
 * - Thread-safe state machine (IDLE, STARTING, ACTIVE, STOPPING, ERROR)
 * - Single source of truth for microphone audio capture
 * - Delivers 16,000 Hz, 16-bit Mono Linear PCM bytes directly compatible with Gemini Live
 * - Never starts automatically on instantiation
 * - Safely stops and releases hardware handles without resource leaks or duplicate starts
 */
class SingleMicrophoneEngine private constructor() {

    enum class State {
        IDLE,
        STARTING,
        ACTIVE,
        STOPPING,
        ERROR
    }

    interface StateListener {
        fun onStateChanged(newState: State, message: String? = null)
    }

    interface AudioDataListener {
        fun onAudioChunk(pcmChunk: ByteArray, bytesRead: Int)
    }

    interface AudioLevelListener {
        fun onAudioLevel(level: Float)
    }

    private val currentState = AtomicReference(State.IDLE)
    private val isRecording = AtomicBoolean(false)
    private val lock = Any()
    private val audioListeners = java.util.concurrent.CopyOnWriteArrayList<AudioDataListener>()

    @Volatile
    private var audioRecord: AudioRecord? = null

    @Volatile
    private var recordingThread: Thread? = null

    @Volatile
    private var audioDataListener: AudioDataListener? = null

    @Volatile
    private var audioLevelListener: AudioLevelListener? = null

    @Volatile
    private var stateListener: StateListener? = null

    val state: State
        get() = currentState.get()

    fun setStateListener(listener: StateListener?) {
        this.stateListener = listener
    }

    fun setAudioDataListener(listener: AudioDataListener?) {
        this.audioDataListener = listener
    }

    fun addAudioDataListener(listener: AudioDataListener) {
        if (!audioListeners.contains(listener)) {
            audioListeners.add(listener)
        }
    }

    fun removeAudioDataListener(listener: AudioDataListener) {
        audioListeners.remove(listener)
    }

    fun setAudioLevelListener(listener: AudioLevelListener?) {
        this.audioLevelListener = listener
    }

    /**
     * Start microphone recording session.
     * Thread-safe and prevents duplicate starts.
     */
    @SuppressLint("MissingPermission")
    fun start(): Result<Unit> = synchronized(lock) {
        val current = currentState.get()
        if (current == State.ACTIVE || current == State.STARTING) {
            Log.w(TAG, "Microphone start requested, but already in state: $current")
            return Result.success(Unit)
        }

        transitionState(State.STARTING)

        return try {
            val minBufferSize = AudioRecord.getMinBufferSize(
                SAMPLE_RATE_HZ,
                CHANNEL_CONFIG,
                AUDIO_FORMAT
            )

            if (minBufferSize == AudioRecord.ERROR || minBufferSize == AudioRecord.ERROR_BAD_VALUE) {
                val errorMsg = "Invalid buffer size computed for 16kHz PCM audio record."
                Log.e(TAG, errorMsg)
                transitionState(State.ERROR, errorMsg)
                return Result.failure(IllegalStateException(errorMsg))
            }

            // Buffer size allocation (recommended at least 2x minBufferSize)
            val bufferSize = (minBufferSize * 2).coerceAtLeast(CHUNK_SIZE_BYTES * 2)

            val record = AudioRecord(
                AUDIO_SOURCE,
                SAMPLE_RATE_HZ,
                CHANNEL_CONFIG,
                AUDIO_FORMAT,
                bufferSize
            )

            if (record.state != AudioRecord.STATE_INITIALIZED) {
                record.release()
                val errorMsg = "AudioRecord failed to initialize. Microphone hardware may be busy or unavailable."
                Log.e(TAG, errorMsg)
                transitionState(State.ERROR, errorMsg)
                return Result.failure(IllegalStateException(errorMsg))
            }

            audioRecord = record
            record.startRecording()
            isRecording.set(true)
            transitionState(State.ACTIVE)

            // Start dedicated low-latency read thread
            recordingThread = thread(
                start = true,
                name = "Suvi-SingleMicrophoneReader",
                priority = Thread.MAX_PRIORITY
            ) {
                readAudioLoop(record)
            }

            Log.i(TAG, "SingleMicrophoneEngine successfully started.")
            Result.success(Unit)
        } catch (t: Throwable) {
            val errorMsg = t.message ?: "Unknown error while starting microphone"
            Log.e(TAG, "Exception during microphone start", t)
            releaseInternal()
            transitionState(State.ERROR, errorMsg)
            Result.failure(t)
        }
    }

    /**
     * Stop microphone recording session and release handles.
     */
    fun stop(): Result<Unit> = synchronized(lock) {
        val current = currentState.get()
        if (current == State.IDLE || current == State.STOPPING) {
            return Result.success(Unit)
        }

        transitionState(State.STOPPING)
        isRecording.set(false)

        try {
            recordingThread?.join(500)
            recordingThread = null
        } catch (e: InterruptedException) {
            Log.w(TAG, "Interrupted while waiting for microphone thread shutdown")
        }

        releaseInternal()
        transitionState(State.IDLE)
        Log.i(TAG, "SingleMicrophoneEngine stopped and handles released.")
        Result.success(Unit)
    }

    private fun readAudioLoop(record: AudioRecord) {
        val buffer = ByteArray(CHUNK_SIZE_BYTES)

        while (isRecording.get()) {
            val bytesRead = record.read(buffer, 0, buffer.size)

            if (bytesRead > 0) {
                val chunk = buffer.copyOf(bytesRead)

                // Deliver PCM copy to legacy listener
                audioDataListener?.onAudioChunk(chunk, bytesRead)

                // Deliver to registered audio listeners
                if (audioListeners.isNotEmpty()) {
                    for (listener in audioListeners) {
                        try {
                            listener.onAudioChunk(chunk, bytesRead)
                        } catch (t: Throwable) {
                            Log.w(TAG, "Exception in AudioDataListener", t)
                        }
                    }
                }

                // Compute RMS audio amplitude if level listener is active
                audioLevelListener?.let { levelListener ->
                    var sumSquare = 0.0
                    val sampleCount = bytesRead / 2
                    for (i in 0 until sampleCount) {
                        val sample = ((buffer[i * 2 + 1].toInt() shl 8) or (buffer[i * 2].toInt() and 0xFF)).toShort()
                        sumSquare += sample * sample
                    }
                    val rms = kotlin.math.sqrt(sumSquare / sampleCount.coerceAtLeast(1))
                    // Normalize to 0.0 - 1.0 with soft knee
                    val normalized = (rms / 8000.0).toFloat().coerceIn(0f, 1f)
                    levelListener.onAudioLevel(normalized)
                }
            } else if (bytesRead == AudioRecord.ERROR_INVALID_OPERATION || bytesRead == AudioRecord.ERROR_BAD_VALUE) {
                Log.e(TAG, "Error reading from AudioRecord: $bytesRead")
                if (isRecording.get()) {
                    transitionState(State.ERROR, "AudioRecord read error: $bytesRead")
                }
                break
            }
        }
    }

    private fun releaseInternal() {
        try {
            audioRecord?.apply {
                if (recordingState == AudioRecord.RECORDSTATE_RECORDING) {
                    stop()
                }
                release()
            }
        } catch (t: Throwable) {
            Log.w(TAG, "Error releasing AudioRecord instance", t)
        } finally {
            audioRecord = null
        }
    }

    private fun transitionState(newState: State, message: String? = null) {
        currentState.set(newState)
        stateListener?.onStateChanged(newState, message)
    }

    companion object {
        private const val TAG = "SingleMicEngine"

        // Gemini Live Audio Specifications: 16kHz, 16-bit mono Linear PCM
        const val SAMPLE_RATE_HZ = 16000
        const val CHANNEL_CONFIG = AudioFormat.CHANNEL_IN_MONO
        const val AUDIO_FORMAT = AudioFormat.ENCODING_PCM_16BIT
        const val AUDIO_SOURCE = MediaRecorder.AudioSource.VOICE_RECOGNITION

        // 512 samples = 1024 bytes (512 * 2 bytes per 16-bit sample = 32ms frames)
        const val CHUNK_SIZE_BYTES = 1024

        @Volatile
        private var instance: SingleMicrophoneEngine? = null

        fun getInstance(): SingleMicrophoneEngine {
            return instance ?: synchronized(this) {
                instance ?: SingleMicrophoneEngine().also { instance = it }
            }
        }
    }
}
