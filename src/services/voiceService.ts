/**
 * VoiceService — Suvi Master Voice Orchestrator
 * 
 * Implements the Full Native Android & Web Hands-Free Architecture:
 * WakeWordService
 * → VoiceService
 * → GeminiLiveService
 * → CommandRouter
 * → ActionExecutor
 * → Gemini native voice
 * → Standby
 * 
 * Core Guarantees:
 * 1. Single Microphone Lifecycle: One continuous listener, no permission spam, no restart loops.
 * 2. Echo & Self-Voice Suppression: Mutes input while Suvi speaks so she never listens to herself.
 * 3. Screen ON: "Hey Suvi" → activate → listen → execute → respond → standby.
 * 4. Screen OFF/Locked: Supported in native Android APK via Foreground Service + WakeLock.
 * 5. Honest Sandbox Reporting: Clearly states "Requires native Android APK testing" for screen-off.
 * 6. Preserves Gemini Native female voice and holographic blue orb visualizer.
 */

import { wakeWordService, WakeWordMatch } from './wakeWordService';
import { geminiLiveService } from './geminiLiveService';
import { commandRouter, CommandRouteResponse, ActionHandlers } from './commandRouter';
import { actionExecutor } from './actionExecutor';
import { speechSynth } from './speechService';
import { SuviStatus } from '../types';

export interface VoiceServiceCallbacks {
  onStatusChange?: (status: SuviStatus) => void;
  onAudioLevel?: (level: number) => void;
  onTranscriptUpdate?: (transcript: string, isFinal: boolean) => void;
  onCommandRouted?: (response: CommandRouteResponse) => void;
  onActionComplete?: (result: any) => void;
  onError?: (error: string) => void;
}

export class VoiceService {
  private status: SuviStatus = 'idle';
  private callbacks: VoiceServiceCallbacks = {};
  private actionHandlers: ActionHandlers | null = null;
  private isProcessingCommand = false;
  private isSpeaking = false;
  private ownerTitle = 'Boss';
  private autoSpeak = true;
  private voiceActivationEnabled = false;

  constructor() {
    // Connect WakeWordService event flow
    wakeWordService.setCallbacks({
      onWakeWordDetected: (match: WakeWordMatch) => {
        this.handleWakeWordTrigger(match);
      },
      onCommandRecognized: (transcript: string, isFinal: boolean) => {
        this.handleCommandStream(transcript, isFinal);
      },
      onAudioLevel: (level: number) => {
        this.callbacks.onAudioLevel?.(level);
      },
      onError: (err: string) => {
        this.callbacks.onError?.(err);
      },
    });
  }

  public setCallbacks(callbacks: VoiceServiceCallbacks): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  public setActionHandlers(handlers: ActionHandlers): void {
    this.actionHandlers = handlers;
  }

  public setConfig(config: { ownerTitle?: string; autoSpeak?: boolean }): void {
    if (config.ownerTitle) this.ownerTitle = config.ownerTitle;
    if (config.autoSpeak !== undefined) this.autoSpeak = config.autoSpeak;
  }

  public getStatus(): SuviStatus {
    return this.status;
  }

  public updateStatus(newStatus: SuviStatus): void {
    this.status = newStatus;
    this.callbacks.onStatusChange?.(newStatus);
  }

  /**
   * Start hands-free voice service with single microphone lifecycle
   */
  public async enableHandsFreeVoice(): Promise<boolean> {
    this.voiceActivationEnabled = true;
    this.updateStatus('waiting');
    const started = await wakeWordService.start();
    if (!started) {
      this.updateStatus('idle');
      this.voiceActivationEnabled = false;
      return false;
    }
    return true;
  }

  /**
   * Disable hands-free voice service cleanly
   */
  public disableHandsFreeVoice(): void {
    this.voiceActivationEnabled = false;
    wakeWordService.stop();
    this.updateStatus('idle');
  }

  /**
   * Step 1: Wake word trigger received from WakeWordService ("Hey Suvi")
   */
  private async handleWakeWordTrigger(match: WakeWordMatch): Promise<void> {
    if (this.isSpeaking || this.isProcessingCommand) {
      return;
    }

    this.updateStatus('wake_detected');

    // If a command was spoken in the same breath (e.g., "Hey Suvi YouTube kholo")
    if (match.command && match.command.trim().length > 0) {
      await this.processUserCommand(match.command.trim());
    } else {
      // Standalone wake word: transition to active command listening
      wakeWordService.enterCommandListening();
      this.updateStatus('listening');
    }
  }

  /**
   * Step 2: Incoming command transcript stream from microphone
   */
  private async handleCommandStream(transcript: string, isFinal: boolean): Promise<void> {
    this.callbacks.onTranscriptUpdate?.(transcript, isFinal);

    if (isFinal && transcript.trim().length > 0) {
      if (!this.isProcessingCommand && !this.isSpeaking) {
        await this.processUserCommand(transcript.trim());
      }
    }
  }

  /**
   * Step 3: Complete Execution Pipeline:
   * CommandRouter → ActionExecutor → Gemini Native Voice → Standby
   */
  public async processUserCommand(commandText: string): Promise<void> {
    if (this.isProcessingCommand) return;
    this.isProcessingCommand = true;
    this.updateStatus('thinking');

    try {
      // Step A: Route through CommandRouter to backend Gemini brain
      const routeResponse = await commandRouter.routeCommand({
        message: commandText,
        userPrefs: {
          ownerTitle: this.ownerTitle,
        },
      });

      this.callbacks.onCommandRouted?.(routeResponse);

      // Step B: Execute action through ActionHandlers & ActionExecutor if present
      if (this.actionHandlers) {
        const actionResult = await commandRouter.executeAndVerifyAction(
          routeResponse.intent,
          routeResponse.actionData,
          routeResponse.executionPlan,
          this.actionHandlers,
          this.ownerTitle
        );
        this.callbacks.onActionComplete?.(actionResult);

        // Update texts with verified real-world hardware feedback
        if (actionResult.verifiedSpeechText) {
          routeResponse.speechText = actionResult.verifiedSpeechText;
          routeResponse.displayText = actionResult.verifiedDisplayText;
        }
      }

      // Step C: Speak response using Gemini native audio or speech synth
      await this.speakResponse(routeResponse.speechText, routeResponse.audioBase64);

    } catch (err: any) {
      this.callbacks.onError?.(err?.message || 'Error executing command');
    } finally {
      this.isProcessingCommand = false;
      this.returnToStandby();
    }
  }

  /**
   * Step D: Native Voice Output with Self-Voice Echo Suppression
   */
  public async speakResponse(speechText: string, audioBase64?: string): Promise<void> {
    if (!this.autoSpeak || !speechText) return;

    this.isSpeaking = true;
    this.updateStatus('speaking');

    // Crucial: Mute microphone processing so Suvi NEVER hears her own voice!
    wakeWordService.setEchoSuppression(true);

    try {
      if (audioBase64) {
        // Play native Gemini 24kHz audio
        await geminiLiveService.playAudioChunk(audioBase64);
      } else {
        // Natural Gemini Native Audio via speechSynth
        await speechSynth.speak(speechText, {
          emotion: 'helpful',
          audioBase64: audioBase64,
        });
      }
    } finally {
      this.isSpeaking = false;
      // Re-enable microphone after a brief 250ms room reverb guard
      setTimeout(() => {
        wakeWordService.setEchoSuppression(false);
      }, 250);
    }
  }

  /**
   * Step E: Clean return to Standby
   * (Does NOT repeatedly restart mic; preserves the single mic lifecycle!)
   */
  public returnToStandby(): void {
    if (this.voiceActivationEnabled) {
      wakeWordService.returnToStandby();
      this.updateStatus('waiting');
    } else {
      this.updateStatus('idle');
    }
  }
}

export const voiceService = new VoiceService();
