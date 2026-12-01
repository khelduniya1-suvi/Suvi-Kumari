/**
 * Gemini Live API WebSocket & Native Audio Stream Service
 * 
 * Provides a dedicated, low-latency connection to the Gemini Live API:
 * - WebSocket connection lifecycle to the secure backend proxy (/api/live)
 * - 16kHz PCM microphone audio chunk capture and streaming
 * - 24kHz PCM native audio playback via Web Audio API AudioContext with gapless queuing
 * - Real-time interruption & instant cancellation support (barge-in)
 * - Event callbacks for audio chunks, transcription, state changes, and detailed error handling
 */

export type LiveSessionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'interrupted'
  | 'turn_complete'
  | 'closed'
  | 'error';

export interface GeminiLiveCallbacks {
  onAudioChunk?: (base64Audio: string) => void;
  onTranscription?: (text: string) => void;
  onTextChunk?: (text: string) => void;
  onUserTranscription?: (text: string) => void;
  onStateChange?: (state: LiveSessionState) => void;
  onError?: (errorMessage: string, rawError?: any) => void;
  onInterrupted?: () => void;
  onTurnComplete?: () => void;
  onAudioLevel?: (level: number) => void;
}

export class GeminiLiveService {
  private ws: WebSocket | null = null;
  private audioContext: AudioContext | null = null;
  private micAudioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  
  private isConnected = false;
  private isStreamingMic = false;
  private isPlayingAudio = false;
  private lastErrorMessage = '';
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private reconnectTimer: any = null;

  private activeAudioSources: AudioBufferSourceNode[] = [];
  private nextStartTime = 0;
  private turnEndTimer: any = null;

  private callbacks: GeminiLiveCallbacks = {};

  /**
   * Get or initialize the unified 24kHz Web Audio context for native Gemini audio output
   */
  public getAudioContext(): AudioContext {
    if (!this.audioContext || this.audioContext.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioCtx({ sampleRate: 24000 });
    }
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }
    return this.audioContext;
  }

  /**
   * Convert Float32Array channel data from microphone to 16kHz 16-bit Linear PCM
   */
  private float32ToPCM16(input: Float32Array): ArrayBuffer {
    const buffer = new ArrayBuffer(input.length * 2);
    const view = new DataView(buffer);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); // Little-endian
    }
    return buffer;
  }

  /**
   * Convert raw ArrayBuffer to Base64 string for WebSocket transmission
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * Decode incoming 24kHz 16-bit PCM Base64 chunk into an AudioBuffer for gapless playback
   */
  private base64ToPCM24Buffer(ctx: AudioContext, base64: string): AudioBuffer {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const view = new DataView(bytes.buffer);
    const sampleCount = Math.floor(bytes.length / 2);
    const float32 = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      const int16 = view.getInt16(i * 2, true);
      float32[i] = int16 / (int16 < 0 ? 0x8000 : 0x7fff);
    }
    const audioBuffer = ctx.createBuffer(1, sampleCount, 24000);
    audioBuffer.copyToChannel(float32, 0);
    return audioBuffer;
  }

  /**
   * Initialize and connect WebSocket to Gemini Live backend proxy
   */
  public connect(callbacks: GeminiLiveCallbacks = {}) {
    this.callbacks = { ...this.callbacks, ...callbacks };

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.lastErrorMessage = '';
    this.callbacks.onStateChange?.('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/api/live`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.lastErrorMessage = '';
        this.callbacks.onStateChange?.('connected');
        console.log('[GeminiLiveService] WebSocket connected to Gemini Live proxy');
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'audio_chunk' && msg.audio) {
            this.callbacks.onAudioChunk?.(msg.audio);
            this.playAudioChunk(msg.audio);
          } else if (msg.type === 'text_chunk' && msg.text) {
            this.callbacks.onTextChunk?.(msg.text);
          } else if (msg.type === 'transcription' && msg.text) {
            this.callbacks.onTranscription?.(msg.text);
          } else if (msg.type === 'user_transcription' && msg.text) {
            this.callbacks.onUserTranscription?.(msg.text);
          } else if (msg.type === 'interrupted') {
            this.handleInterruption();
          } else if (msg.type === 'turn_complete') {
            this.callbacks.onTurnComplete?.();
            this.callbacks.onStateChange?.('turn_complete');
          } else if (msg.type === 'error') {
            const errorText = msg.message || 'Gemini Live encountered an error';
            this.lastErrorMessage = errorText;
            console.error('[GeminiLiveService] Backend Error:', errorText);
            this.callbacks.onError?.(errorText, msg);
            this.callbacks.onStateChange?.('error');
          }
        } catch (e) {
          console.error('[GeminiLiveService] Failed to parse message:', e);
        }
      };

      this.ws.onerror = (err) => {
        const errorMsg = 'Gemini Live WebSocket connection standby / proxy initializing.';
        this.lastErrorMessage = errorMsg;
        this.isConnected = false;
        // Don't throw raw Event object to console.error
        console.warn('[GeminiLiveService] WebSocket connection notice (falling back to Native Audio HTTP):', err?.type || 'connection_event');
        this.callbacks.onError?.(errorMsg, err);
        this.callbacks.onStateChange?.('closed');
      };

      this.ws.onclose = (event) => {
        this.isConnected = false;
        console.log('[GeminiLiveService] WebSocket closed (code: ' + event.code + ')');
        this.callbacks.onStateChange?.('closed');

        // Auto-reconnect if not closed cleanly
        if (!event.wasClean && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++;
          const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 5000);
          console.log(`[GeminiLiveService] Attempting reconnect ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${delay}ms...`);
          if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            this.connect();
          }, delay);
        }
      };
    } catch (err: any) {
      const errorMsg = err?.message || 'Failed to initialize WebSocket connection';
      this.lastErrorMessage = errorMsg;
      console.warn('[GeminiLiveService] Connection notice:', err?.message || err);
      this.callbacks.onError?.(errorMsg, err);
      this.callbacks.onStateChange?.('error');
    }
  }

  /**
   * Start streaming microphone audio (16kHz PCM) to the Gemini Live session
   */
  public async startMicrophone() {
    // 14. Prevent duplicate calls:
    // If startMicrophone() is called twice while the microphone is already active:
    // → reuse the existing stream
    // → do NOT call getUserMedia() again.
    if (this.isStreamingMic && this.mediaStream && this.mediaStream.active) {
      console.log('[GeminiLiveService] microphone stream started');
      return;
    }

    try {
      // 4. Before calling getUserMedia():
      // Check whether navigator.mediaDevices exists and getUserMedia exists
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        const errorMsg = 'Microphone audio capture is not supported in this browser environment.';
        this.lastErrorMessage = errorMsg;
        console.warn('[GeminiLiveService] getUserMedia is not supported in this environment');
        const err = new DOMException(errorMsg, 'NotSupportedError');
        this.callbacks.onError?.(errorMsg, err);
        this.callbacks.onStateChange?.('error');
        throw err;
      }

      // Detect PermissionState when supported
      let permState: string = 'unsupported';
      if (typeof navigator !== 'undefined' && (navigator as any).permissions?.query) {
        try {
          const status = await (navigator as any).permissions.query({ name: 'microphone' as PermissionName });
          permState = status?.state || 'prompt';
          console.log('[GeminiLiveService] microphone permission state:', permState);

          if (permState === 'denied') {
            console.warn('[GeminiLiveService] microphone permission denied');
            const isIframe = typeof window !== 'undefined' && window.self !== window.top;
            const errorMsg = isIframe
              ? 'Boss, Preview browser microphone access block kar raha hai. App ko direct browser tab me open karke microphone Allow karo.'
              : 'Boss, microphone permission blocked hai. Browser/site settings mein Microphone Allow karo, phir Try Again dabao.';
            this.lastErrorMessage = errorMsg;
            const err = new DOMException('Permission denied', 'NotAllowedError');
            this.callbacks.onError?.(errorMsg, err);
            this.callbacks.onStateChange?.('error');
            throw err;
          }
        } catch (permErr: any) {
          if (permErr?.name === 'NotAllowedError') {
            throw permErr;
          }
          console.log('[GeminiLiveService] microphone permission state: unsupported');
        }
      } else {
        console.log('[GeminiLiveService] microphone permission state: unsupported');
      }

      // 7. If a previous MediaStream exists, stop its tracks before creating a new one.
      // Never create multiple microphone streams.
      if (this.mediaStream) {
        try {
          this.mediaStream.getTracks().forEach((track) => track.stop());
        } catch {}
        this.mediaStream = null;
      }

      // 5. Request microphone permission correctly using navigator.mediaDevices.getUserMedia({ audio: true })
      console.log('[GeminiLiveService] requesting microphone:');
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      console.log('[GeminiLiveService] microphone permission granted');

      // 6. Connect to the existing Gemini Live audio pipeline
      if (!this.micAudioContext || this.micAudioContext.state === 'closed') {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        this.micAudioContext = new AudioCtx({ sampleRate: 16000 });
      }

      if (this.micAudioContext.state === 'suspended') {
        await this.micAudioContext.resume();
      }

      if (this.sourceNode) {
        try {
          this.sourceNode.disconnect();
        } catch {}
        this.sourceNode = null;
      }
      this.sourceNode = this.micAudioContext.createMediaStreamSource(this.mediaStream);

      if (this.processor) {
        try {
          this.processor.disconnect();
        } catch {}
        this.processor = null;
      }
      this.processor = this.micAudioContext.createScriptProcessor(4096, 1, 1);
      this.sourceNode.connect(this.processor);
      this.processor.connect(this.micAudioContext.destination);

      this.processor.onaudioprocess = (e) => {
        if (!this.isStreamingMic) return;
        const channelData = e.inputBuffer.getChannelData(0);

        // Calculate audio level for visualizers
        let sum = 0;
        for (let i = 0; i < channelData.length; i++) {
          sum += channelData[i] * channelData[i];
        }
        const rms = Math.sqrt(sum / channelData.length);
        this.callbacks.onAudioLevel?.(Math.min(1, rms * 5));

        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          const pcm16 = this.float32ToPCM16(channelData);
          const base64 = this.arrayBufferToBase64(pcm16);
          this.ws.send(
            JSON.stringify({
              type: 'audio_input',
              audio: base64,
            })
          );
        }
      };

      this.isStreamingMic = true;
      console.log('[GeminiLiveService] microphone stream started');
      this.callbacks.onStateChange?.('listening');
    } catch (err: any) {
      // Handle errors separately:
      const errName = err?.name || '';
      const errMsg = (err?.message || '').toLowerCase();
      const isIframe = typeof window !== 'undefined' && window.self !== window.top;

      const isPolicyBlocked =
        errMsg.includes('permissions policy') ||
        errMsg.includes('permission policy') ||
        errMsg.includes('disallowed by permissions policy') ||
        errMsg.includes('not allowed by system');

      let userFriendlyMsg = '';
      const isPermissionDenied =
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errMsg.includes('permission denied') ||
        errMsg.includes('not allowed');

      if ((isIframe && isPermissionDenied) || isPolicyBlocked) {
        userFriendlyMsg =
          'Boss, Preview browser microphone access block kar raha hai. App ko direct browser tab me open karke microphone Allow karo.';
      } else if (isPermissionDenied) {
        console.warn('[GeminiLiveService] microphone permission denied');
        userFriendlyMsg =
          'Boss, microphone permission blocked hai. Browser/site settings mein Microphone Allow karo, phir Try Again dabao.';
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        userFriendlyMsg = 'Boss, koi microphone device detect nahi hua. Please microphone connect karein.';
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        userFriendlyMsg = 'Boss, microphone busy ya kisi dusre app dwara use kiya ja raha hai.';
      } else if (errName === 'SecurityError') {
        console.warn('[GeminiLiveService] microphone security restriction');
        userFriendlyMsg = isIframe
          ? 'Boss, Preview browser microphone access block kar raha hai. App ko direct browser tab me open karke microphone Allow karo.'
          : 'Boss, browser security policy ne microphone block kar diya hai. Site settings check karein.';
      } else if (errName === 'AbortError') {
        userFriendlyMsg = 'Microphone access request interrupt ho gayi. Phir se Try Again dabao.';
      } else {
        userFriendlyMsg = err?.message ? `Microphone error: ${err.message}` : 'Microphone start karne mein anjaan samasya aayi.';
      }

      this.lastErrorMessage = userFriendlyMsg;
      this.callbacks.onError?.(userFriendlyMsg, err);
      this.callbacks.onStateChange?.('error');
      throw err;
    }
  }

  /**
   * Stop streaming microphone audio
   * 13. Make microphone lifecycle safe:
   * stopMicrophone()
   * → stop all tracks of the existing stream
   * → clear the stream reference
   * → do not create another stream automatically
   */
  public stopMicrophone() {
    this.isStreamingMic = false;

    if (this.processor) {
      try {
        this.processor.disconnect();
      } catch {}
      this.processor = null;
    }

    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {}
      this.sourceNode = null;
    }

    if (this.mediaStream) {
      try {
        this.mediaStream.getTracks().forEach((track) => track.stop());
      } catch {}
      this.mediaStream = null;
    }

    console.log('[GeminiLiveService] microphone stopped');
    this.callbacks.onAudioLevel?.(0);
  }

  /**
   * Send a text message to Gemini Live session
   */
  public sendText(text: string, mode?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('[GeminiLiveService] WebSocket is not open to send text, connecting now...');
      this.connect();
      setTimeout(() => this.sendText(text, mode), 500);
      return;
    }

    this.ws.send(
      JSON.stringify({
        type: 'text_input',
        text,
        mode,
      })
    );
  }

  /**
   * Notify live session of active mode update
   */
  public sendModeChange(mode: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'set_mode',
          mode,
        })
      );
    }
  }

  /**
   * Play an incoming 24kHz PCM audio chunk gaplessly
   */
  public playAudioChunk(base64Pcm: string) {
    try {
      const ctx = this.getAudioContext();
      const buffer = this.base64ToPCM24Buffer(ctx, base64Pcm);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);

      const currentTime = ctx.currentTime;
      if (this.nextStartTime < currentTime) {
        this.nextStartTime = currentTime;
      }

      source.start(this.nextStartTime);
      this.nextStartTime += buffer.duration;
      this.activeAudioSources.push(source);

      if (!this.isPlayingAudio) {
        this.isPlayingAudio = true;
        this.callbacks.onStateChange?.('speaking');
      }

      if (this.turnEndTimer) {
        clearTimeout(this.turnEndTimer);
      }

      const remainingTimeMs = Math.max(50, (this.nextStartTime - currentTime) * 1000 + 150);
      this.turnEndTimer = setTimeout(() => {
        if (this.activeAudioSources.length === 0 || this.nextStartTime <= ctx.currentTime) {
          this.isPlayingAudio = false;
        }
      }, remainingTimeMs);

      source.onended = () => {
        this.activeAudioSources = this.activeAudioSources.filter((s) => s !== source);
      };
    } catch (err: any) {
      console.error('[GeminiLiveService] Error playing audio chunk:', err);
    }
  }

  /**
   * Stop and cancel active audio playback immediately upon interruption
   */
  public stopAudioPlayback() {
    for (const source of this.activeAudioSources) {
      try {
        source.stop();
      } catch {}
    }
    this.activeAudioSources = [];

    if (this.turnEndTimer) {
      clearTimeout(this.turnEndTimer);
      this.turnEndTimer = null;
    }

    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.nextStartTime = this.audioContext.currentTime;
    }

    this.isPlayingAudio = false;
  }

  /**
   * Handle barge-in / interruption from Gemini Live or user voice
   */
  public handleInterruption() {
    this.stopAudioPlayback();
    this.callbacks.onInterrupted?.();
    this.callbacks.onStateChange?.('interrupted');
  }

  /**
   * Disconnect and release active streams and sockets
   */
  public disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.stopMicrophone();
    this.stopAudioPlayback();

    if (this.ws) {
      try {
        this.ws.close(1000, 'User disconnect');
      } catch {}
      this.ws = null;
    }

    this.isConnected = false;
    this.callbacks.onStateChange?.('closed');
  }

  public get isLiveConnected(): boolean {
    return this.isConnected && this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public isConnectedToLive(): boolean {
    return this.isLiveConnected;
  }

  public get isMicActive(): boolean {
    return this.isStreamingMic;
  }

  public get isSpeaking(): boolean {
    return this.isPlayingAudio;
  }

  public getLastError(): string {
    return this.lastErrorMessage;
  }
}

export const geminiLiveService = new GeminiLiveService();
