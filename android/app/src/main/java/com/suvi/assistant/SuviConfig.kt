package com.suvi.assistant

/**
 * SuviConfig
 *
 * Centralized production backend configuration for Suvi Native Android Assistant.
 *
 * Used by:
 * - SuviApiClient (/api/chat, /api/tts)
 * - GeminiLiveAudioEngine (/api/live WebSocket)
 * - SuviVoiceService (Master voice foreground service)
 *
 * Guarantees that the native Android client does NOT depend on localhost for production builds.
 */
object SuviConfig {

    /**
     * Production backend base URL configuration.
     * Deployed Suvi backend Cloud Run endpoint.
     *
     * In Android Studio / production release:
     * - Rest endpoints (/api/chat, /api/tts) use HTTPS.
     * - Real-time Gemini Live audio streaming (/api/live) uses WSS.
     */
    const val BACKEND_BASE_URL: String = "https://ais-pre-2ooxmod42vhwhc54nyouwx-443181721758.asia-east1.run.app"

    /**
     * Resolves the WebSocket URL for Gemini Live streaming based on BACKEND_BASE_URL.
     */
    fun getLiveWebSocketUrl(baseUrl: String = BACKEND_BASE_URL): String {
        val trimmed = baseUrl.trim()
            .removePrefix("https://")
            .removePrefix("http://")
            .removePrefix("wss://")
            .removePrefix("ws://")
            .removeSuffix("/api/live")
            .removeSuffix("/")

        val protocol = if (baseUrl.startsWith("http://") || baseUrl.startsWith("ws://")) "ws" else "wss"
        return "$protocol://$trimmed/api/live"
    }

    /**
     * Resolves the REST API base URL for /api/chat and /api/tts endpoints.
     */
    fun getRestBaseUrl(baseUrl: String = BACKEND_BASE_URL): String {
        return baseUrl.trim()
            .replace(Regex("^wss://"), "https://")
            .replace(Regex("^ws://"), "http://")
            .replace(Regex("/api/live/?$"), "")
            .replace(Regex("/api/chat/?$"), "")
            .replace(Regex("/api/tts/?$"), "")
            .replace(Regex("/+$"), "")
    }
}
