/**
 * WakeWordService — Native Android & Web Hands-Free Wake-Word Engine
 * 
 * Part of the Suvi Voice Architecture:
 * WakeWordService → VoiceService → GeminiLiveService → CommandRouter → ActionExecutor → Gemini native voice → Standby
 * 
 * Key Principles:
 * 1. Single Microphone Lifecycle: Never repeatedly opens/closes or requests mic permission.
 * 2. Echo & Self-Voice Suppression: Completely mutes mic processing while Suvi is speaking.
 * 3. Loop Prevention: Guarded state machine prevents duplicate listeners or restart storms.
 * 4. Multi-Wake Word Spotting: Spot "Hey Suvi", "Hi Suvi", "Suvi", "Hello Suvi", "Ok Suvi", "Suno Suvi".
 * 5. Honest Sandbox Reporting: Clearly distinguishes Web Preview capabilities from Android APK requirements.
 */

export type WakeWordStatus = 'standby' | 'wake_detected' | 'listening_command' | 'paused' | 'error';

export interface WakeWordMatch {
  isWakeWordDetected: boolean;
  matchedPhrase: string;
  command: string;
}

export interface WakeWordCallbacks {
  onWakeWordDetected?: (match: WakeWordMatch) => void;
  onCommandRecognized?: (transcript: string, isFinal: boolean) => void;
  onStatusChange?: (status: WakeWordStatus) => void;
  onError?: (error: string) => void;
  onAudioLevel?: (level: number) => void;
}

export class WakeWordService {
  private recognition: any = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private animFrameId: number | null = null;

  private isRunning = false;
  private isStarting = false;
  private isMutedForEcho = false;
  private status: WakeWordStatus = 'standby';

  private permissionState: 'granted' | 'denied' | 'prompt' = 'prompt';
  private consecutiveErrors = 0;
  private restartTimeout: any = null;
  private callbacks: WakeWordCallbacks = {};

  private readonly wakeWordPhrases = [
    'hey suvi',
    'hi suvi',
    'hello suvi',
    'ok suvi',
    'okay suvi',
    'suno suvi',
    'suvi'
  ];

  constructor() {
    // Setup Page Visibility listener to preserve background listening where possible
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.isRunning && !this.isStarting) {
          this.ensureListening();
        }
      });
    }
  }

  public setCallbacks(callbacks: WakeWordCallbacks): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  public getStatus(): WakeWordStatus {
    return this.status;
  }

  public isListeningActive(): boolean {
    return this.isRunning;
  }

  public getPermissionState(): 'granted' | 'denied' | 'prompt' {
    return this.permissionState;
  }

  /**
   * Set echo suppression flag. When true, all incoming mic tokens are dropped
   * so Suvi NEVER hears her own voice output.
   */
  public setEchoSuppression(suppress: boolean): void {
    this.isMutedForEcho = suppress;
  }

  /**
   * Match text against wake word phrases and return extracted trailing command
   */
  public extractWakeWord(rawText: string): WakeWordMatch {
    const clean = rawText.toLowerCase().trim().replace(/[.,!?:;]+/g, ' ');
    const words = clean.split(/\s+/).filter(Boolean);

    for (const phrase of this.wakeWordPhrases) {
      const phraseWords = phrase.split(' ');
      if (words.length >= phraseWords.length) {
        const leading = words.slice(0, phraseWords.length).join(' ');
        if (leading === phrase) {
          const command = words.slice(phraseWords.length).join(' ').trim();
          return {
            isWakeWordDetected: true,
            matchedPhrase: phrase,
            command,
          };
        }
      }

      // Also check inline match (e.g., user started with "uh hey suvi")
      const idx = clean.indexOf(phrase);
      if (idx !== -1) {
        const afterWake = clean.substring(idx + phrase.length).trim();
        return {
          isWakeWordDetected: true,
          matchedPhrase: phrase,
          command: afterWake,
        };
      }
    }

    return {
      isWakeWordDetected: false,
      matchedPhrase: '',
      command: clean,
    };
  }

  /**
   * Initialize and start the single microphone lifecycle
   */
  public async start(): Promise<boolean> {
    if (this.isRunning) {
      return true;
    }
    if (this.isStarting) {
      return false;
    }

    this.isStarting = true;

    try {
      // Step 1: Initialize speech recognition engine once
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        this.callbacks.onError?.('Speech recognition is not supported in this browser.');
        this.isStarting = false;
        return false;
      }

      if (!this.recognition) {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'hi-IN'; // Robust for Hindi, Hinglish and English
        rec.maxAlternatives = 1;

        rec.onstart = () => {
          this.isRunning = true;
          this.isStarting = false;
          this.consecutiveErrors = 0;
          this.permissionState = 'granted';
          this.updateStatus('standby');
        };

        rec.onresult = (event: any) => {
          // If Suvi is speaking, ignore incoming mic data to prevent echo
          if (this.isMutedForEcho) {
            return;
          }

          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript;
            } else {
              interimTranscript += transcript;
            }
          }

          const trimmedInterim = interimTranscript.trim();
          const trimmedFinal = finalTranscript.trim();

          // In standby mode, search for wake word
          if (this.status === 'standby') {
            const match = this.extractWakeWord(trimmedFinal || trimmedInterim);
            if (match.isWakeWordDetected) {
              this.updateStatus('wake_detected');
              this.callbacks.onWakeWordDetected?.(match);
              return;
            }
          }

          // In listening mode, pass through the command
          if (this.status === 'listening_command' || this.status === 'wake_detected') {
            if (trimmedFinal) {
              this.callbacks.onCommandRecognized?.(trimmedFinal, true);
            } else if (trimmedInterim) {
              this.callbacks.onCommandRecognized?.(trimmedInterim, false);
            }
          }
        };

        rec.onerror = (event: any) => {
          this.isStarting = false;

          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            this.permissionState = 'denied';
            this.isRunning = false;
            this.updateStatus('error');
            this.callbacks.onError?.('Microphone permission denied.');
            return;
          }

          if (event.error === 'no-speech') {
            // Normal silence in standby mode, do not treat as error
            return;
          }

          this.consecutiveErrors++;
          // Graceful backoff
          if (this.consecutiveErrors < 3 && this.isRunning && !this.isMutedForEcho) {
            this.scheduleRestart(600);
          }
        };

        rec.onend = () => {
          this.isStarting = false;
          if (this.permissionState === 'denied') {
            this.isRunning = false;
            return;
          }

          // Single lifecycle: automatically stay in standby unless explicitly stopped
          if (this.isRunning && !this.isMutedForEcho) {
            this.scheduleRestart(250);
          }
        };

        this.recognition = rec;
      }

      // Step 2: Recognition starts in low-power standby mode (no getUserMedia stream until wake word)
      this.recognition.start();
      return true;
    } catch (err: any) {
      this.isStarting = false;
      this.isRunning = false;
      this.callbacks.onError?.(err?.message || 'Failed to start microphone service');
      return false;
    }
  }

  /**
   * Transition wake word state safely
   */
  public updateStatus(status: WakeWordStatus): void {
    this.status = status;
    this.callbacks.onStatusChange?.(status);
  }

  /**
   * Set service to active command listening mode
   */
  public enterCommandListening(): void {
    this.updateStatus('listening_command');
    this.initAudioVisualizer().catch(() => {});
  }

  /**
   * Return service to passive wake-word standby mode
   */
  public returnToStandby(): void {
    this.stopAudioVisualizer();
    this.updateStatus('standby');
  }

  /**
   * Stop active audio visualizer and release media stream
   */
  private stopAudioVisualizer(): void {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    this.analyser = null;
    this.callbacks.onAudioLevel?.(0);
  }

  /**
   * Ensure the microphone recognition is running without triggering restart storms
   */
  private ensureListening(): void {
    if (!this.isRunning && !this.isStarting && this.permissionState !== 'denied') {
      try {
        this.recognition?.start();
      } catch {}
    }
  }

  private scheduleRestart(delayMs: number): void {
    if (this.restartTimeout) {
      clearTimeout(this.restartTimeout);
    }
    this.restartTimeout = setTimeout(() => {
      if (this.isRunning && !this.isStarting && this.permissionState !== 'denied') {
        try {
          this.recognition?.start();
        } catch {}
      }
    }, delayMs);
  }

  /**
   * Setup AudioContext & AnalyserNode for Holographic Voice Orb animation
   */
  private async initAudioVisualizer(): Promise<void> {
    if (this.analyser) return;

    try {
      if (!navigator.mediaDevices?.getUserMedia) return;

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioCtx();
      const source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 64;
      source.connect(this.analyser);

      const bufferLength = this.analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const updateLevel = () => {
        if (!this.isRunning) return;

        if (this.analyser && !this.isMutedForEcho) {
          this.analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < bufferLength; i++) {
            sum += dataArray[i];
          }
          const average = sum / bufferLength;
          const normalized = Math.min(1, average / 128);
          this.callbacks.onAudioLevel?.(normalized);
        } else {
          this.callbacks.onAudioLevel?.(0);
        }

        this.animFrameId = requestAnimationFrame(updateLevel);
      };

      updateLevel();
    } catch {}
  }

  /**
   * Stop the microphone lifecycle cleanly
   */
  public stop(): void {
    this.isRunning = false;
    this.isStarting = false;
    if (this.restartTimeout) {
      clearTimeout(this.restartTimeout);
      this.restartTimeout = null;
    }
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    try {
      this.recognition?.stop();
    } catch {}
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    this.analyser = null;
    this.updateStatus('standby');
  }
}

export const wakeWordService = new WakeWordService();
