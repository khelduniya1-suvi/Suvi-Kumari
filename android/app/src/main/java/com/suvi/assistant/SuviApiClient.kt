package com.suvi.assistant

import android.util.Log
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * SuviApiClient
 *
 * Communicates with Suvi backend endpoints (/api/chat, /api/tts, /api/history).
 * Handles:
 * - Natural text reasoning & intent routing
 * - Female voice TTS audio fetch (24kHz Linear PCM base64)
 * - Conversation memory sync
 */
class SuviApiClient private constructor() {

    data class ChatResponse(
        val speechText: String,
        val displayText: String,
        val intent: String,
        val emotion: String,
        val currentTask: String,
        val actionData: JSONObject?,
        val suggestions: List<String>
    )

    private val client = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.SECONDS)
        .build()

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    /**
     * Send user message to Suvi /api/chat.
     */
    fun sendChatMessage(
        serverUrl: String = SuviConfig.BACKEND_BASE_URL,
        message: String,
        history: List<Pair<String, String>> = emptyList(),
        onSuccess: (ChatResponse) -> Unit,
        onError: (String) -> Unit
    ) {
        val baseUrl = SuviConfig.getRestBaseUrl(serverUrl)
        val endpoint = "$baseUrl/api/chat"

        try {
            val jsonPayload = JSONObject().apply {
                put("message", message)
                val histArray = JSONArray()
                for (item in history) {
                    val msgObj = JSONObject().apply {
                        put("sender", item.first)
                        put("text", item.second)
                    }
                    histArray.put(msgObj)
                }
                put("history", histArray)
                put("userPrefs", JSONObject().apply {
                    put("ownerTitle", "Boss")
                    put("ownerName", "Ritesh")
                })
            }

            val requestBody = jsonPayload.toString().toRequestBody(jsonMediaType)
            val request = Request.Builder()
                .url(endpoint)
                .post(requestBody)
                .build()

            client.newCall(request).enqueue(object : Callback {
                override fun onFailure(call: Call, e: IOException) {
                    Log.e(TAG, "Chat request failed: ${e.message}")
                    onError(e.message ?: "Network error connecting to Suvi server")
                }

                override fun onResponse(call: Call, response: Response) {
                    response.use { resp ->
                        if (!resp.isSuccessful) {
                            val err = "HTTP ${resp.code}: ${resp.message}"
                            Log.w(TAG, "/api/chat error: $err")
                            onError(err)
                            return
                        }

                        val bodyStr = resp.body?.string() ?: ""
                        try {
                            val json = JSONObject(bodyStr)
                            val speechText = json.optString("speechText", "Ji Boss, main sun rahi hoon.")
                            val displayText = json.optString("displayText", speechText)
                            val intent = json.optString("intent", "GENERAL_QUERY")
                            val emotion = json.optString("emotion", "helpful")
                            val currentTask = json.optString("currentTask", "Assisting Boss")
                            val actionData = json.optJSONObject("actionData")

                            val suggestions = mutableListOf<String>()
                            json.optJSONArray("suggestions")?.let { arr ->
                                for (i in 0 until arr.length()) {
                                    suggestions.add(arr.optString(i))
                                }
                            }

                            val chatRes = ChatResponse(
                                speechText = speechText,
                                displayText = displayText,
                                intent = intent,
                                emotion = emotion,
                                currentTask = currentTask,
                                actionData = actionData,
                                suggestions = suggestions
                            )
                            onSuccess(chatRes)
                        } catch (t: Throwable) {
                            Log.e(TAG, "Error parsing /api/chat JSON", t)
                            onError("Failed to parse response: ${t.localizedMessage}")
                        }
                    }
                }
            })
        } catch (t: Throwable) {
            Log.e(TAG, "Exception preparing /api/chat request", t)
            onError(t.localizedMessage ?: "Unknown client error")
        }
    }

    /**
     * Synthesize natural female voice speech via /api/tts.
     * Returns 24kHz Linear PCM base64 encoded audio string ready for NativeAudioPlayer.
     */
    fun synthesizeSpeech(
        serverUrl: String = SuviConfig.BACKEND_BASE_URL,
        text: String,
        emotion: String = "helpful",
        onSuccess: (audioBase64: String) -> Unit,
        onError: (String) -> Unit
    ) {
        val baseUrl = SuviConfig.getRestBaseUrl(serverUrl)
        val endpoint = "$baseUrl/api/tts"

        try {
            val jsonPayload = JSONObject().apply {
                put("text", text)
                put("emotion", emotion)
                put("language", "hinglish")
            }

            val requestBody = jsonPayload.toString().toRequestBody(jsonMediaType)
            val request = Request.Builder()
                .url(endpoint)
                .post(requestBody)
                .build()

            client.newCall(request).enqueue(object : Callback {
                override fun onFailure(call: Call, e: IOException) {
                    Log.e(TAG, "TTS request failed: ${e.message}")
                    onError(e.message ?: "Failed to reach TTS endpoint")
                }

                override fun onResponse(call: Call, response: Response) {
                    response.use { resp ->
                        if (!resp.isSuccessful) {
                            onError("TTS HTTP ${resp.code}: ${resp.message}")
                            return
                        }
                        val bodyStr = resp.body?.string() ?: ""
                        try {
                            val json = JSONObject(bodyStr)
                            val audioBase64 = json.optString("audioBase64")
                            if (audioBase64.isNotEmpty()) {
                                onSuccess(audioBase64)
                            } else {
                                onError("Empty audio returned by TTS")
                            }
                        } catch (t: Throwable) {
                            onError("Failed to parse TTS response: ${t.localizedMessage}")
                        }
                    }
                }
            })
        } catch (t: Throwable) {
            onError("Exception during TTS call: ${t.localizedMessage}")
        }
    }

    private fun sanitizeBaseUrl(url: String): String {
        return url.trim()
            .replace(Regex("^wss://"), "https://")
            .replace(Regex("^ws://"), "http://")
            .replace(Regex("/api/live/?$"), "")
            .replace(Regex("/api/chat/?$"), "")
            .replace(Regex("/+$"), "")
    }

    companion object {
        private const val TAG = "SuviApiClient"

        @Volatile
        private var instance: SuviApiClient? = null

        fun getInstance(): SuviApiClient {
            return instance ?: synchronized(this) {
                instance ?: SuviApiClient().also { instance = it }
            }
        }
    }
}
