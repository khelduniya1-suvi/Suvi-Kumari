import { ActivationSound, SuviEmotion } from '../types';

export class AudioEffectsService {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'suspended') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Suvi's Custom Activation Audio (DOES NOT use Google Assistant sound or imitation).
   * Synthesizes Suvi's own distinct acoustic harmonics in Web Audio API.
   */
  playSuviActivationSound(style: ActivationSound = 'suvi_shimmer') {
    if (style === 'silent') {
      return;
    }

    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;

      if (style === 'suvi_pulse') {
        // Subtle warm resonant pulse (C5 -> G5)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.09); // G5

        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.25);
        return;
      }

      // Default: 'suvi_shimmer' - Signature dual-tone ethereal crystal chord (D5 -> A5 -> D6)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';

      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.exponentialRampToValueAtTime(880.0, now + 0.1); // A5
      osc1.frequency.exponentialRampToValueAtTime(1174.66, now + 0.22); // D6

      osc2.frequency.setValueAtTime(880.0, now); // A5
      osc2.frequency.exponentialRampToValueAtTime(1318.51, now + 0.22); // E6

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.4);
      osc2.stop(now + 0.4);
    } catch {
      // Silently ignore if audio context is blocked
    }
  }

  // Legacy alias
  playWakeChime(style: ActivationSound = 'suvi_shimmer') {
    this.playSuviActivationSound(style);
  }

  // Success / Action Complete chime
  playSuccessTone() {
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
      osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
      osc.frequency.setValueAtTime(1046.5, now + 0.24); // C6

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.4);
    } catch {}
  }

  // Alarm sound generator
  playAlarmBeep() {
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.setValueAtTime(1000, now + 0.1);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch {}
  }
}

export const audioEffects = new AudioEffectsService();

/**
 * Haptic feedback generator for Android device touch & voice triggers
 */
export function triggerHaptic(type: 'light' | 'medium' | 'wake' | 'success' = 'light') {
  if (typeof window !== 'undefined' && 'vibrate' in navigator) {
    try {
      switch (type) {
        case 'light':
          navigator.vibrate(15);
          break;
        case 'medium':
          navigator.vibrate(30);
          break;
        case 'wake':
          // Subtle double pulse
          navigator.vibrate([20, 40, 30]);
          break;
        case 'success':
          navigator.vibrate([15, 30, 20, 30, 40]);
          break;
      }
    } catch {}
  }
}

/**
 * Robust multilingual wake word extractor for Hindi, Hinglish, and English
 */
export function extractWakeWordAndCommand(rawTranscript: string): {
  isWakeWordDetected: boolean;
  command: string;
  matchedWakeWord: string | null;
} {
  const text = rawTranscript.trim();
  const lower = text.toLowerCase();

  const wakePhrases = [
    'hey suvi',
    'hi suvi',
    'hello suvi',
    'ok suvi',
    'okay suvi',
    'sun suvi',
    'suno suvi',
    'arre suvi',
    'suvi ji',
    'suvi',
  ];

  for (const phrase of wakePhrases) {
    const idx = lower.indexOf(phrase);
    if (idx !== -1) {
      // Found wake word
      const commandPart = text.slice(idx + phrase.length).trim();
      // Remove leading punctuation/conjunctions like comma, colon, 'ki', 'to', 'and'
      const cleanCommand = commandPart.replace(/^[,:\s-]+/, '').replace(/^(ki|to|batao|karo)\s+/i, '').trim();
      return {
        isWakeWordDetected: true,
        command: cleanCommand,
        matchedWakeWord: phrase,
      };
    }
  }

  return {
    isWakeWordDetected: false,
    command: text,
    matchedWakeWord: null,
  };
}

/**
 * Intelligent Conversational Text Normalizer
 * Prepares text for human-like speech output (phonetic smoothing, number reading, markdown stripping)
 */
export function formatTextForNaturalSpeech(rawText: string): string {
  if (!rawText) return '';

  let text = rawText
    // Remove markdown formatting
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/#+\s*/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'link')
    // Remove emojis and symbols
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, '')
    // Format percentage for natural reading
    .replace(/(\d+)%/g, '$1 percent')
    // Format minutes/seconds abbreviations
    .replace(/(\d+)\s*mins?/gi, '$1 minute')
    .replace(/(\d+)\s*secs?/gi, '$1 second')
    // Clean bullet points
    .replace(/^[\s•*-]+/gm, '')
    // Normalize punctuation pauses
    .replace(/\.{2,}/g, '... ')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

/**
 * Detect language script from text (Hindi / Indian English / English)
 */
export function detectTextLanguage(text: string): 'hi-IN' | 'en-IN' | 'en-US' {
  // Check for Devanagari script
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi-IN';
  }

  const lower = text.toLowerCase();
  const hindiKeywords = [
    'haan', 'nahi', 'kya', 'kaise', 'theek', 'hai', 'hain', 'karo', 'karein',
    'boliye', 'samajh', 'gayi', 'gaya', 'diya', 'liye', 'aapka', 'mera', 'abhi',
    'baad', 'yaad', 'dilana', 'shukriya', 'namaste', 'batao', 'chalo', 'rahi', 'raha'
  ];

  const words = lower.split(/\s+/);
  const hindiMatches = words.filter((w) => hindiKeywords.includes(w));
  if (hindiMatches.length >= 1) {
    return 'hi-IN';
  }

  return 'en-IN';
}

/**
 * Emotion Prosody Profile
 */
export interface EmotionProsody {
  pitch: number;
  rate: number;
  pauseAfterMs?: number;
}

export function getProsodyForEmotion(emotion: SuviEmotion = 'helpful'): EmotionProsody {
  switch (emotion) {
    case 'happy':
      return { pitch: 1.15, rate: 1.05 };
    case 'funny':
      return { pitch: 1.18, rate: 1.06 };
    case 'surprised':
      return { pitch: 1.22, rate: 1.08 };
    case 'excited':
      return { pitch: 1.20, rate: 1.08 };
    case 'confused':
      return { pitch: 1.12, rate: 0.98 };
    case 'sad':
    case 'calm':
      return { pitch: 1.02, rate: 0.95 };
    case 'concerned':
      return { pitch: 1.06, rate: 0.94 };
    case 'serious':
      return { pitch: 1.08, rate: 1.00 };
    case 'helpful':
    default:
      return { pitch: 1.10, rate: 1.02 };
  }
}

/**
 * PCM Audio Helper Utilities for Gemini Live (16kHz mic uplink, 24kHz audio playback downlink)
 */
export function float32ToPCM16(input: Float32Array): ArrayBuffer {
  const buffer = new ArrayBuffer(input.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); // little-endian
  }
  return buffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToPCM24Buffer(ctx: AudioContext, base64: string): AudioBuffer {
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
 * Suvi Gemini Live & Native Audio Engine:
 * - 100% Native Gemini Audio (Voice: Kore - warm, natural, human).
 * - Zero robotic browser SpeechSynthesis.
 * - Gapless PCM audio playback at 24kHz.
 * - Instant interruption / barge-in cancellation.
 */
export class SuviGeminiNativeAudioSynth {
  private audioCtx: AudioContext | null = null;
  private currentAudioSource: AudioBufferSourceNode | null = null;
  private activeSources: AudioBufferSourceNode[] = [];
  private nextStartTime = 0;
  private isSpeaking = false;
  private playbackEndTimer: any = null;
  private currentUtteranceId = 0;

  private getAudioContext(): AudioContext {
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.audioCtx = new AudioCtx({ sampleRate: 24000 });
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  /**
   * Unlock AudioContext on direct user interaction (gesture)
   */
  unlockAudio() {
    try {
      const ctx = this.getAudioContext();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {}
  }

  /**
   * Play base64 audio decoded from Gemini Native Audio API
   */
  async playBase64Audio(
    base64Data: string,
    mimeType: string = 'audio/pcm;rate=24000',
    callbacks: { onStart?: () => void; onEnd?: () => void; onError?: (err: any) => void } = {}
  ): Promise<boolean> {
    try {
      this.stop();
      const ctx = this.getAudioContext();
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch (resErr) {
          console.warn('AudioContext resume warning:', resErr);
        }
      }

      // Check if PCM format or MP3/WAV container
      let audioBuffer: AudioBuffer;

      if (!mimeType || mimeType.includes('pcm') || mimeType.includes('rate=24000')) {
        audioBuffer = base64ToPCM24Buffer(ctx, base64Data);
      } else {
        try {
          const binaryStr = atob(base64Data);
          const len = binaryStr.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
          }
          audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
        } catch {
          // If browser decodeAudioData fails, decode as 24kHz PCM
          audioBuffer = base64ToPCM24Buffer(ctx, base64Data);
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 0.02);

      source.connect(gain);
      gain.connect(ctx.destination);

      this.currentAudioSource = source;
      this.isSpeaking = true;
      callbacks.onStart?.();

      source.onended = () => {
        if (this.currentAudioSource === source) {
          this.isSpeaking = false;
          this.currentAudioSource = null;
          callbacks.onEnd?.();
        }
      };

      source.start();
      return true;
    } catch (e) {
      this.isSpeaking = false;
      this.currentAudioSource = null;
      console.warn('Gemini Native Audio playback error:', e);
      callbacks.onError?.(e);
      callbacks.onEnd?.();
      return false;
    }
  }

  /**
   * Queue and play real-time streaming 24kHz PCM chunks from Gemini Live
   */
  playPcmChunk(
    base64Pcm: string,
    callbacks: { onStart?: () => void; onEnd?: () => void } = {}
  ) {
    try {
      const ctx = this.getAudioContext();
      const buffer = base64ToPCM24Buffer(ctx, base64Pcm);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);

      const currentTime = ctx.currentTime;
      if (this.nextStartTime < currentTime) {
        this.nextStartTime = currentTime;
      }

      source.start(this.nextStartTime);
      this.nextStartTime += buffer.duration;
      this.activeSources.push(source);

      if (!this.isSpeaking) {
        this.isSpeaking = true;
        callbacks.onStart?.();
      }

      if (this.playbackEndTimer) {
        clearTimeout(this.playbackEndTimer);
      }

      const remainingTimeMs = Math.max(50, (this.nextStartTime - currentTime) * 1000 + 100);
      this.playbackEndTimer = setTimeout(() => {
        if (this.activeSources.length === 0 || this.nextStartTime <= ctx.currentTime) {
          this.isSpeaking = false;
          callbacks.onEnd?.();
        }
      }, remainingTimeMs);

      source.onended = () => {
        this.activeSources = this.activeSources.filter((s) => s !== source);
      };
    } catch (err) {
      console.error('Error playing Live PCM chunk:', err);
    }
  }

  /**
   * Conversational Speech Synthesis:
   * Strictly uses Gemini Native Audio (Voice 'Kore').
   * If base64 audio is provided, plays immediately; otherwise requests Gemini Native Audio from `/api/tts`.
   */
  async speak(
    text: string,
    options: {
      pitch?: number;
      rate?: number;
      emotion?: SuviEmotion;
      voiceURI?: string;
      audioBase64?: string;
      mimeType?: string;
      onStart?: () => void;
      onEnd?: () => void;
      onError?: (err: any) => void;
    } = {}
  ) {
    const utteranceId = ++this.currentUtteranceId;

    if (options.audioBase64) {
      await this.playBase64Audio(options.audioBase64, options.mimeType || 'audio/pcm;rate=24000', options);
      return;
    }

    const cleanText = formatTextForNaturalSpeech(text);
    if (!cleanText) {
      options.onEnd?.();
      return;
    }

    try {
      // Request Gemini Native Audio directly from server asynchronously
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          emotion: options.emotion || 'helpful',
          language: detectTextLanguage(cleanText) === 'hi-IN' ? 'Hindi' : 'Hinglish',
        }),
      });

      if (!res.ok) {
        throw new Error(`Gemini Audio API returned status ${res.status}`);
      }

      const data = await res.json();
      // Drop audio if a newer utterance was triggered while this was fetching
      if (this.currentUtteranceId !== utteranceId) {
        return;
      }

      if (data.audioBase64) {
        await this.playBase64Audio(data.audioBase64, data.mimeType || 'audio/pcm;rate=24000', options);
      } else {
        throw new Error(data.error || 'No audio generated by Gemini');
      }
    } catch (err: any) {
      console.warn('Gemini Native Audio unavailable:', err?.message);
      options.onError?.(err);
      options.onEnd?.();
    }
  }

  stop() {
    this.currentUtteranceId++;
    // Stop single audio source
    if (this.currentAudioSource) {
      try {
        this.currentAudioSource.stop();
      } catch {}
      this.currentAudioSource = null;
    }

    // Stop queued live stream sources
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {}
    }
    this.activeSources = [];

    if (this.playbackEndTimer) {
      clearTimeout(this.playbackEndTimer);
      this.playbackEndTimer = null;
    }

    if (this.audioCtx) {
      this.nextStartTime = this.audioCtx.currentTime;
    }

    this.isSpeaking = false;
  }

  get isCurrentlySpeaking(): boolean {
    return this.isSpeaking;
  }
}

export const speechSynth = new SuviGeminiNativeAudioSynth();

import { geminiLiveService, GeminiLiveService } from './geminiLiveService';
export { geminiLiveService, GeminiLiveService };
export const geminiLive = geminiLiveService;

export type EngineVoiceState = 'idle' | 'waiting' | 'wake_detected' | 'listening' | 'thinking' | 'speaking' | 'error';

export interface VoiceEngineListener {
  onStateChange: (state: EngineVoiceState) => void;
  onWakeWord: (wakeWord: string, inlineCommand?: string) => void;
  onInterimText: (text: string) => void;
  onFinalCommand: (command: string) => void;
  onError: (err: any) => void;
}

/**
 * Suvi Hands-Free Voice Engine:
 * - Single microphone session architecture.
 * - Dedicated Wake-Word Extraction for 'Hey Suvi', 'Hi Suvi', 'Suvi'.
 * - Synchronized state flow: Waiting -> Wake Detected -> Listening -> Thinking -> Speaking -> Waiting.
 * - Instant barge-in support: speaking while Suvi speaks stops audio and listens.
 */
export class SuviHandsFreeVoiceEngine {
  private recognition: any = null;
  private isEnabled = false;
  private currentState: EngineVoiceState = 'idle';
  private listener: VoiceEngineListener | null = null;
  private isStarting = false;

  constructor() {
    // Eager initialization removed to prevent unprompted microphone locks on module import
  }

  private initRecognition() {
    if (typeof window === 'undefined' || this.recognition) return;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    try {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'hi-IN';
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        this.isStarting = false;
        if (this.currentState === 'idle' || this.currentState === 'error') {
          this.setState(this.isEnabled ? 'waiting' : 'idle');
        }
      };

      rec.onerror = (event: any) => {
        this.isStarting = false;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          this.setState('error');
          this.isEnabled = false;
          this.listener?.onError(event.error);
          return;
        }
        if (this.isEnabled && this.currentState !== 'speaking' && this.currentState !== 'thinking') {
          setTimeout(() => {
            if (this.isEnabled && this.currentState !== 'speaking' && !this.isStarting) {
              try {
                this.isStarting = true;
                rec.start();
              } catch {
                this.isStarting = false;
              }
            }
          }, 800);
        }
      };

      rec.onend = () => {
        this.isStarting = false;
        if (this.isEnabled && this.currentState !== 'speaking' && this.currentState !== 'thinking') {
          setTimeout(() => {
            if (this.isEnabled && this.currentState !== 'speaking' && !this.isStarting) {
              try {
                this.isStarting = true;
                rec.start();
              } catch {
                this.isStarting = false;
              }
            }
          }, 500);
        }
      };

      rec.onresult = (event: any) => {
        let interim = '';
        let final = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            final += text;
          } else {
            interim += text;
          }
        }

        const raw = (final || interim).trim();
        if (!raw) return;

        // Barge-in: if Suvi is currently speaking and user speaks, stop speech immediately
        if (raw.length > 2 && this.currentState === 'speaking') {
          speechSynth.stop();
          this.setState('listening');
        }

        // Check wake-word detection
        const wakeInfo = extractWakeWordAndCommand(raw);

        if (wakeInfo.isWakeWordDetected && this.currentState === 'waiting') {
          this.setState('wake_detected');
          this.listener?.onWakeWord(wakeInfo.matchedWakeWord || 'suvi', wakeInfo.command);

          if (wakeInfo.command && final) {
            this.setState('thinking');
            this.listener?.onFinalCommand(wakeInfo.command);
            return;
          }

          setTimeout(() => {
            if (this.currentState === 'wake_detected') {
              this.setState('listening');
            }
          }, 300);
          return;
        }

        if (this.currentState === 'listening' || this.currentState === 'wake_detected') {
          this.listener?.onInterimText(wakeInfo.command || raw);

          if (final) {
            const cleanCommand = wakeInfo.command || final;
            this.setState('thinking');
            this.listener?.onFinalCommand(cleanCommand);
          }
        }
      };

      this.recognition = rec;
    } catch (e) {
      console.warn('SpeechRecognition initialization notice:', e);
    }
  }

  setListener(listener: VoiceEngineListener) {
    this.listener = listener;
  }

  private setState(state: EngineVoiceState) {
    this.currentState = state;
    this.listener?.onStateChange(state);
  }

  getState(): EngineVoiceState {
    return this.currentState;
  }

  startVoiceActivation() {
    this.isEnabled = true;
    this.initRecognition();
    this.setState('waiting');
    if (this.recognition && !this.isStarting) {
      try {
        this.isStarting = true;
        this.recognition.start();
      } catch {
        this.isStarting = false;
      }
    }
  }

  stopVoiceActivation() {
    this.isEnabled = false;
    this.isStarting = false;
    this.setState('idle');
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {}
    }
    speechSynth.stop();
  }

  notifyThinking() {
    this.setState('thinking');
  }

  notifySpeaking(
    text: string,
    options: {
      pitch?: number;
      rate?: number;
      emotion?: SuviEmotion;
      voiceURI?: string;
      audioBase64?: string;
    } = {}
  ) {
    this.setState('speaking');
    speechSynth.speak(text, {
      pitch: options.pitch,
      rate: options.rate,
      emotion: options.emotion,
      voiceURI: options.voiceURI,
      audioBase64: options.audioBase64,
      onStart: () => {
        this.setState('speaking');
      },
      onEnd: () => {
        if (this.isEnabled) {
          this.setState('waiting');
          if (this.recognition && !this.isStarting) {
            try {
              this.isStarting = true;
              this.recognition.start();
            } catch {
              this.isStarting = false;
            }
          }
        } else {
          this.setState('idle');
        }
      },
      onError: () => {
        if (this.isEnabled) {
          this.setState('waiting');
        } else {
          this.setState('idle');
        }
      },
    });
  }
}

export const voiceEngine = new SuviHandsFreeVoiceEngine();
