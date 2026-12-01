package com.suvi.assistant

import android.util.Base64
import android.util.Log
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * GeminiLiveAudioEngine
 *
 * Native Android transport layer communicating with Suvi's /api/live WebSocket proxy.
 * Responsibilities:
 * - Maintains exactly ONE WebSocket connection to /api/live
 * - Receives 16kHz PCM chunks from SingleMicrophoneEngine and transmits them as base64 audio_input
 * - Receives 24kHz PCM chunks from Gemini Live and routes them immediately to NativeAudioPlayer
 * - Supports barge-in interruption, transcription, and turn completion events
 * - State machine: DISCONNECTED, CONNECTING, CONNECTED, STREAMING, STOPPING, ERROR
 */
class GeminiLiveAudioEngine private constructor() : SingleMicrophoneEngine.AudioDataListener {

    enum class State {
        DISCONNECTED,
        CONNECTING,
        CONNECTED,
        STREAMING,
        STOPPING,
        ERROR
    }

    interface EngineListener {
        fun onStateChanged(state: State, message: String? = null)
        fun onTranscriptionReceived(text: String)
        fun onTextChunkReceived(text: String)
        fun onTurnComplete()
        fun onInterrupted()
        fun onError(error: String)
    }

    private val currentState = AtomicReference(State.DISCONNECTED)
    private val isStreaming = AtomicBoolean(false)
    private val micEngine = SingleMicrophoneEngine.getInstance()
    private val audioPlayer = NativeAudioPlayer.getInstance()
    private val lock = Any()

    @Volatile
    private var webSocket: WebSocket? = null

    @Volatile
    private var listener: EngineListener? = null

    @Volatile
    private var currentServerUrl: String = DEFAULT_SERVER_URL

    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS) // Indefinite for live WebSockets
        .writeTimeout(10, TimeUnit.SECONDS)
        .pingInterval(15, TimeUnit.SECONDS)
        .build()

    val state: State
        get() = currentState.get()

    fun setListener(listener: EngineListener?) {
        this.listener = listener
    }

    /**
     * Connects to the /api/live WebSocket endpoint.
     * Prevents duplicate connections if already connected or connecting.
     */
    fun connect(serverBaseUrl: String = DEFAULT_SERVER_URL): Result<Unit> = synchronized(lock) {
        val current = currentState.get()
        if (current == State.CONNECTED || current == State.CONNECTING || current == State.STREAMING) {
            Log.w(TAG, "Already connected or connecting to Gemini Live ($current).")
            return Result.success(Unit)
        }

        currentServerUrl = serverBaseUrl
        transitionState(State.CONNECTING)

        val wsUrl = resolveWsUrl(serverBaseUrl)
        Log.i(TAG, "Connecting to Gemini Live WebSocket: $wsUrl")

        return try {
            val request = Request.Builder()
                .url(wsUrl)
                .build()

            webSocket = httpClient.newWebSocket(request, object : WebSocketListener() {
                override fun onOpen(webSocket: WebSocket, response: Response) {
                    Log.i(TAG, "WebSocket connected successfully to /api/live")
                    transitionState(State.CONNECTED)
                }

                override fun onMessage(webSocket: WebSocket, text: String) {
                    handleServerMessage(text)
                }

                override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                    Log.i(TAG, "WebSocket closing: code=$code, reason=$reason")
                }

                override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                    Log.i(TAG, "WebSocket closed: code=$code, reason=$reason")
                    transitionState(State.DISCONNECTED, reason)
                }

                override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                    val code = response?.code ?: 0
                    val errorMsg = when (code) {
                        401, 403 -> "Authentication failed on /api/live (HTTP $code)"
                        429 -> "Gemini quota limit reached (HTTP 429)"
                        503 -> "Gemini Live service temporarily unavailable (HTTP 503)"
                        else -> t.message ?: "WebSocket connection failure"
                    }
                    Log.e(TAG, "WebSocket failure ($code): $errorMsg", t)
                    audioPlayer.stopPlayback()
                    transitionState(State.ERROR, errorMsg)
                    listener?.onError(errorMsg)
                }
            })

            Result.success(Unit)
        } catch (t: Throwable) {
            Log.e(TAG, "Exception creating WebSocket to $wsUrl", t)
            transitionState(State.ERROR, t.message)
            Result.failure(t)
        }
    }

    /**
     * Begins active streaming of 16kHz microphone audio to Gemini Live.
     * Hooks into SingleMicrophoneEngine without creating a secondary MediaStream.
     */
    fun startStreaming(): Result<Unit> = synchronized(lock) {
        if (isStreaming.get()) {
            return Result.success(Unit)
        }

        if (currentState.get() != State.CONNECTED) {
            Log.w(TAG, "startStreaming called while not connected; attempting connection first.")
            connect(currentServerUrl)
        }

        isStreaming.set(true)
        micEngine.setAudioDataListener(this)
        micEngine.start()
        transitionState(State.STREAMING)
        Log.i(TAG, "GeminiLiveAudioEngine started streaming.")
        Result.success(Unit)
    }

    /**
     * Halts microphone streaming to Gemini Live.
     */
    fun stopStreaming(): Result<Unit> = synchronized(lock) {
        if (!isStreaming.get()) {
            return Result.success(Unit)
        }

        isStreaming.set(false)
        micEngine.setAudioDataListener(null)
        micEngine.stop()

        if (currentState.get() == State.STREAMING) {
            transitionState(State.CONNECTED)
        }
        Log.i(TAG, "GeminiLiveAudioEngine stopped streaming.")
        Result.success(Unit)
    }

    /**
     * Disconnects the WebSocket session and releases resources safely.
     */
    fun disconnect() = synchronized(lock) {
        stopStreaming()
        audioPlayer.stopPlayback()

        val ws = webSocket
        if (ws != null) {
            transitionState(State.STOPPING)
            try {
                ws.close(1000, "Client disconnect")
            } catch (e: Exception) {
                Log.w(TAG, "Error closing WebSocket", e)
            }
            webSocket = null
        }
        transitionState(State.DISCONNECTED)
        Log.i(TAG, "GeminiLiveAudioEngine disconnected.")
    }

    // --- AudioDataListener: Receives 16kHz PCM chunk from SingleMicrophoneEngine ---
    override fun onAudioChunk(pcmChunk: ByteArray, bytesRead: Int) {
        if (!isStreaming.get()) return
        val ws = webSocket ?: return

        try {
            val base64 = Base64.encodeToString(pcmChunk, 0, bytesRead, Base64.NO_WRAP)
            val json = JSONObject().apply {
                put("type", "audio_input")
                put("audio", base64)
            }
            ws.send(json.toString())
        } catch (e: Exception) {
            Log.e(TAG, "Error transmitting audio chunk to Gemini Live", e)
        }
    }

    private fun handleServerMessage(jsonText: String) {
        try {
            val msg = JSONObject(jsonText)
            val type = msg.optString("type", "")

            when (type) {
                "connected" -> {
                    val model = msg.optString("model", "Gemini Live")
                    Log.i(TAG, "Server acknowledged Gemini Live connection: $model")
                    transitionState(State.CONNECTED, model)
                }
                "audio_chunk" -> {
                    val base64Audio = msg.optString("audio", "")
                    if (base64Audio.isNotEmpty()) {
                        // Immediately stream chunk to 24kHz NativeAudioPlayer without waiting for complete response
                        audioPlayer.enqueueChunkBase64(base64Audio)
                    }
                }
                "transcription" -> {
                    val transcription = msg.optString("text", "")
                    if (transcription.isNotEmpty()) {
                        listener?.onTranscriptionReceived(transcription)
                    }
                }
                "text_chunk" -> {
                    val text = msg.optString("text", "")
                    if (text.isNotEmpty()) {
                        listener?.onTextChunkReceived(text)
                    }
                }
                "interrupted" -> {
                    Log.i(TAG, "Server signal: user interrupted assistant speech.")
                    audioPlayer.stopPlayback()
                    listener?.onInterrupted()
                }
                "turn_complete" -> {
                    Log.d(TAG, "Server signal: turn_complete")
                    listener?.onTurnComplete()
                }
                "error" -> {
                    val errorMsg = msg.optString("message", "Unknown Gemini Live server error")
                    Log.e(TAG, "Server error event: $errorMsg")
                    listener?.onError(errorMsg)
                }
                "session_closed" -> {
                    Log.i(TAG, "Server signal: session_closed")
                    transitionState(State.DISCONNECTED, "Session closed by server")
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to parse incoming WebSocket message: $jsonText", e)
        }
    }

    private fun resolveWsUrl(baseUrl: String): String {
        return SuviConfig.getLiveWebSocketUrl(baseUrl)
    }

    private fun transitionState(newState: State, message: String? = null) {
        currentState.set(newState)
        listener?.onStateChanged(newState, message)
    }

    companion object {
        private const val TAG = "GeminiLiveEngine"

        // Production backend base URL configuration placeholder (defined in SuviConfig)
        const val DEFAULT_SERVER_URL = SuviConfig.BACKEND_BASE_URL

        @Volatile
        private var instance: GeminiLiveAudioEngine? = null

        fun getInstance(): GeminiLiveAudioEngine {
            return instance ?: synchronized(this) {
                instance ?: GeminiLiveAudioEngine().also { instance = it }
            }
        }
    }
}
