package com.suvi.assistant

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.util.Base64
import android.util.Log
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference
import kotlin.concurrent.thread

/**
 * NativeAudioPlayer
 *
 * Low-latency streaming player for Gemini Live 24,000 Hz 16-bit Mono Linear PCM audio.
 * Guarantees:
 * - Exactly ONE AudioTrack instance in STREAM mode
 * - Starts playback immediately upon arrival of the very first PCM chunk
 * - Thread-safe state machine (IDLE, PLAYING, STOPPING, ERROR)
 * - Immediate flush & stop for user barge-in / interruption
 * - Clean resource release without blocking main UI thread
 */
class NativeAudioPlayer private constructor() {

    enum class State {
        IDLE,
        PLAYING,
        STOPPING,
        ERROR
    }

    interface StateListener {
        fun onPlaybackStateChanged(state: State, message: String? = null)
        fun onPlaybackFinished()
    }

    private val currentState = AtomicReference(State.IDLE)
    private val isWriting = AtomicBoolean(false)
    private val audioQueue = ConcurrentLinkedQueue<ByteArray>()
    private val lock = Any()

    @Volatile
    private var audioTrack: AudioTrack? = null

    @Volatile
    private var playbackThread: Thread? = null

    @Volatile
    private var listener: StateListener? = null

    val state: State
        get() = currentState.get()

    fun setStateListener(listener: StateListener?) {
        this.listener = listener
    }

    /**
     * Enqueue and stream Base64-encoded 24kHz PCM chunk.
     * Decodes and begins hardware playback immediately.
     */
    fun enqueueChunkBase64(base64Chunk: String) {
        try {
            val pcmBytes = Base64.decode(base64Chunk, Base64.DEFAULT)
            if (pcmBytes != null && pcmBytes.isNotEmpty()) {
                enqueueChunk(pcmBytes)
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to decode base64 audio chunk", e)
        }
    }

    /**
     * Enqueue raw 24kHz PCM byte array.
     */
    fun enqueueChunk(pcmBytes: ByteArray) = synchronized(lock) {
        if (currentState.get() == State.ERROR) {
            Log.w(TAG, "AudioPlayer is in ERROR state; reinitializing AudioTrack.")
            releaseInternal()
            currentState.set(State.IDLE)
        }

        ensureAudioTrackInitialized()

        audioQueue.offer(pcmBytes)

        if (currentState.get() != State.PLAYING) {
            startPlaybackLoop()
        }
    }

    /**
     * Immediately halts playback and purges queued buffers (user barge-in / interruption).
     */
    fun stopPlayback(): Result<Unit> = synchronized(lock) {
        audioQueue.clear()

        val current = currentState.get()
        if (current == State.IDLE || current == State.STOPPING) {
            return Result.success(Unit)
        }

        transitionState(State.STOPPING)
        isWriting.set(false)

        try {
            audioTrack?.apply {
                if (playState == AudioTrack.PLAYSTATE_PLAYING) {
                    pause()
                    flush()
                }
            }
            playbackThread?.interrupt()
            playbackThread = null
        } catch (t: Throwable) {
            Log.w(TAG, "Error pausing/flushing AudioTrack", t)
        }

        transitionState(State.IDLE)
        Log.i(TAG, "NativeAudioPlayer playback stopped.")
        Result.success(Unit)
    }

    /**
     * Release hardware resources.
     */
    fun release() = synchronized(lock) {
        stopPlayback()
        releaseInternal()
    }

    private fun ensureAudioTrackInitialized() {
        if (audioTrack != null && audioTrack?.state == AudioTrack.STATE_INITIALIZED) {
            return
        }

        releaseInternal()

        val minBufferSize = AudioTrack.getMinBufferSize(
            SAMPLE_RATE_HZ,
            CHANNEL_OUT_CONFIG,
            AUDIO_FORMAT
        )

        val bufferSize = (minBufferSize * 2).coerceAtLeast(4096)

        val track = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            val attributes = AudioAttributes.Builder()
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .setUsage(AudioAttributes.USAGE_ASSISTANT)
                .build()

            val format = AudioFormat.Builder()
                .setEncoding(AUDIO_FORMAT)
                .setSampleRate(SAMPLE_RATE_HZ)
                .setChannelMask(CHANNEL_OUT_CONFIG)
                .build()

            AudioTrack(
                attributes,
                format,
                bufferSize,
                AudioTrack.MODE_STREAM,
                AudioManager.AUDIO_SESSION_ID_GENERATE
            )
        } else {
            @Suppress("DEPRECATION")
            AudioTrack(
                AudioManager.STREAM_VOICE_CALL,
                SAMPLE_RATE_HZ,
                CHANNEL_OUT_CONFIG,
                AUDIO_FORMAT,
                bufferSize,
                AudioTrack.MODE_STREAM
            )
        }

        if (track.state != AudioTrack.STATE_INITIALIZED) {
            track.release()
            val errorMsg = "AudioTrack failed initialization at 24kHz."
            Log.e(TAG, errorMsg)
            transitionState(State.ERROR, errorMsg)
            return
        }

        audioTrack = track
    }

    private fun startPlaybackLoop() {
        val track = audioTrack ?: return
        if (track.state != AudioTrack.STATE_INITIALIZED) return

        try {
            if (track.playState != AudioTrack.PLAYSTATE_PLAYING) {
                track.play()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start AudioTrack playback", e)
            transitionState(State.ERROR, e.message)
            return
        }

        isWriting.set(true)
        transitionState(State.PLAYING)

        playbackThread = thread(
            start = true,
            name = "Suvi-NativeAudioPlayer",
            priority = Thread.MAX_PRIORITY
        ) {
            var consecutiveEmptyLoops = 0

            while (isWriting.get()) {
                val chunk = audioQueue.poll()

                if (chunk != null) {
                    consecutiveEmptyLoops = 0
                    var bytesWritten = 0
                    while (bytesWritten < chunk.size && isWriting.get()) {
                        val result = track.write(
                            chunk,
                            bytesWritten,
                            chunk.size - bytesWritten
                        )

                        if (result > 0) {
                            bytesWritten += result
                        } else if (result < 0) {
                            Log.e(TAG, "AudioTrack.write error code: $result")
                            if (isWriting.get()) {
                                transitionState(State.ERROR, "Write error: $result")
                            }
                            break
                        }
                    }
                } else {
                    // Queue empty: wait briefly for next streaming packet
                    try {
                        Thread.sleep(15)
                    } catch (e: InterruptedException) {
                        break
                    }
                    consecutiveEmptyLoops++
                    // If no audio chunks arrive for 300ms, stream has concluded
                    if (consecutiveEmptyLoops > 20 && audioQueue.isEmpty()) {
                        break
                    }
                }
            }

            if (isWriting.get()) {
                transitionState(State.IDLE)
                listener?.onPlaybackFinished()
            }
        }
    }

    private fun releaseInternal() {
        try {
            audioTrack?.apply {
                if (playState == AudioTrack.PLAYSTATE_PLAYING) {
                    stop()
                }
                release()
            }
        } catch (t: Throwable) {
            Log.w(TAG, "Error releasing AudioTrack", t)
        } finally {
            audioTrack = null
        }
    }

    private fun transitionState(newState: State, message: String? = null) {
        currentState.set(newState)
        listener?.onPlaybackStateChanged(newState, message)
    }

    companion object {
        private const val TAG = "NativeAudioPlayer"

        // Gemini Live Output Format: 24,000 Hz, 16-bit Mono Linear PCM
        const val SAMPLE_RATE_HZ = 24000
        const val CHANNEL_OUT_CONFIG = AudioFormat.CHANNEL_OUT_MONO
        const val AUDIO_FORMAT = AudioFormat.ENCODING_PCM_16BIT

        @Volatile
        private var instance: NativeAudioPlayer? = null

        fun getInstance(): NativeAudioPlayer {
            return instance ?: synchronized(this) {
                instance ?: NativeAudioPlayer().also { instance = it }
            }
        }
    }
}
