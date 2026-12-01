# Suvi Native Android Assistant Architecture

## 1. Overview
Suvi has been upgraded into a production-ready Native Android Assistant with a Siri-style holographic floating overlay.

When activated (via "Hey Suvi" wake word or quick action), Suvi displays a compact holographic floating capsule **above whatever app the user is currently using**, without opening the full-screen app.

---

## 2. Component Architecture

```
                                  ┌────────────────────────┐
                                  │   Hardware Mic (16kHz) │
                                  └───────────┬────────────┘
                                              │ (Single instance)
                                              ▼
                                 ┌─────────────────────────┐
                                 │ SingleMicrophoneEngine  │
                                 └────────────┬────────────┘
                                              │
                      ┌───────────────────────┴───────────────────────┐
                      ▼                                               ▼
         [Standby Listening Mode]                        [Active Voice Capture Mode]
         ┌───────────────────────┐                       ┌─────────────────────────┐
         │   WakeWordDetector    │                       │  GeminiLiveAudioEngine  │
         │ ("Hey Suvi" Cadence)  │                       │   (WebSocket /api/live) │
         └────────────┬──────────┘                       └────────────┬────────────┘
                      │ (Wake Trigger)                                │
                      ▼                                               ▼
     ┌───────────────────────────────────┐               ┌─────────────────────────┐
     │         SuviVoiceService          │               │    NativeAudioPlayer    │
     │  (Foreground Microphone Service)  │               │   (24kHz Linear PCM)    │
     └────────────────┬──────────────────┘               └────────────┬────────────┘
                      │                                               │
                      ▼                                               ▼
         ┌─────────────────────────┐                     ┌─────────────────────────┐
         │   SuviOverlayService    │◄────────────────────┤    SuviHologramView     │
         │ (WindowManager Overlay) │                     │ (60 FPS Native Canvas)  │
         └────────────┬────────────┘                     └─────────────────────────┘
                      │
                      ▼
         ┌─────────────────────────┐
         │   DeviceActionHandler   │ ──► [Timer, Alarm, Reminders, Apps, Torch]
         └─────────────────────────┘
```

### Components
1. **`SingleMicrophoneEngine.kt`**:
   - Strictly owns **ONE** hardware `AudioRecord` instance (16,000 Hz, 16-bit Mono Linear PCM).
   - Feeds PCM frames to multiple listeners (`WakeWordDetector`, `GeminiLiveAudioEngine`, and real-time RMS audio level meter) with zero duplicate hardware allocations.

2. **`WakeWordDetector.kt`**:
   - Low-power acoustic keyword detector running on 16kHz PCM audio buffers.
   - Analyzes Voice Activity Detection (VAD), syllable cadence, and high-frequency zero-crossing rates for "Hey Suvi".
   - Seamlessly triggers voice activation without touching the screen.

3. **`SuviOverlayService.kt`**:
   - WindowManager overlay (`TYPE_APPLICATION_OVERLAY`) with floating bottom capsule gravity.
   - Houses `SuviHologramView` (recreating Suvi's electric blue cyan neon orb on native Android `Canvas` at 60 FPS).
   - Features sleek transcript & response card, touch dismissal, and auto-dismiss after assistant finishes speaking.

4. **`SuviVoiceService.kt`**:
   - Android Foreground Service with `foregroundServiceType="microphone"`.
   - Manages state transitions: `STANDBY_LISTENING` -> `ACTIVE_VOICE_CAPTURE` -> `PROCESSING` -> `SPEAKING` -> `STANDBY_LISTENING`.

5. **`GeminiLiveAudioEngine.kt`**:
   - OkHttp WebSocket client connecting to `/api/live`.
   - Handles real-time streaming, barge-in interruption, and server-side turn completion.

6. **`SuviApiClient.kt`**:
   - Communicates with `/api/chat` for text reasoning, memory sync, and `/api/tts` for 24kHz female voice synthesis.

7. **`NativeAudioPlayer.kt`**:
   - Low-latency `AudioTrack` player operating at 24kHz 16-bit Mono Linear PCM.

8. **`DeviceActionHandler.kt`**:
   - Executes real device actions: Timers (`AlarmClock.ACTION_SET_TIMER`), Alarms (`AlarmClock.ACTION_SET_ALARM`), Calendar Reminders (`CalendarContract.Events`), Opening apps (`PackageManager`), and Flashlight (`CameraManager.setTorchMode`).

---

## 3. Production Backend Configuration (`SuviConfig.kt`)

The Android project does **not** depend on localhost for production. All network components (`SuviApiClient`, `GeminiLiveAudioEngine`, `SuviVoiceService`) obtain the backend host from:

```
android/app/src/main/java/com/suvi/assistant/SuviConfig.kt
```

```kotlin
object SuviConfig {
    // Replace with your production backend domain
    const val BACKEND_BASE_URL: String = "https://YOUR-BACKEND-DOMAIN"
}
```

---

## 4. How to Build APK

### Command Line (Linux / macOS / Windows Terminal)
From the `android/` directory:

```bash
# Generate Debug APK
./gradlew assembleDebug

# Output APK path:
# android/app/build/outputs/apk/debug/app-debug.apk
```

### In Android Studio
1. Open **Android Studio** (Koala, Ladybug, Iguana, Hedgehog or newer).
2. Choose **Open an Existing Project** and select the `/android` directory.
3. Allow Gradle to sync.
4. Select **Build > Build Bundle(s) / APK(s) > Build APK(s)** or run directly on device via **Run 'app'**.

---

## 5. Required Android Permissions
- `android.permission.RECORD_AUDIO`: Single-microphone 16kHz audio capture for wake word & Live streaming.
- `android.permission.INTERNET`: Backend REST and WebSocket streaming.
- `android.permission.ACCESS_NETWORK_STATE`: Network availability monitoring.
- `android.permission.FOREGROUND_SERVICE`: Background execution for hands-free assistant.
- `android.permission.FOREGROUND_SERVICE_MICROPHONE`: Microphone foreground service type (Android 14+ / API 34).
- `android.permission.POST_NOTIFICATIONS`: Foreground service status notifications (Android 13+ / API 33).
- `android.permission.SYSTEM_ALERT_WINDOW`: Siri-style compact holographic overlay drawn above other apps.
- `android.permission.VIBRATE`: Haptic feedback upon "Hey Suvi" wake word detection.
- `com.android.alarm.permission.SET_ALARM`: Clock timer and alarm native device actions.
- `android.permission.CAMERA`: Optional torch / flashlight toggle support.

---

## 6. Testing & Verification

- **Preview & Web Verification**:
  - The web application continues to compile and run with 0 regressions.
  - All existing routes (`/api/chat`, `/api/live`, `/api/tts`, `/api/history`) are untouched and operational.

- **Native Android Device Verification**:
  - `SYSTEM_ALERT_WINDOW` permission must be granted once via Settings.
  - `RECORD_AUDIO` and `POST_NOTIFICATIONS` permissions must be granted at runtime.
  - Background microphone continuous capture on Android 12–15 requires the foreground microphone service (`SuviVoiceService`), which is fully implemented in the manifest.
