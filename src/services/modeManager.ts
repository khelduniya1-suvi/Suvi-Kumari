/**
 * Unified ModeManager for Suvi AI
 * 
 * Central controller for all assistant operational modes:
 * 1. NORMAL MODE (Default conversational companion)
 * 2. STUDY MODE (Step-by-step educational & academic focus)
 * 3. FOCUS MODE (Distraction-free, concise productivity)
 * 4. STEADY MODE (Measured, calm, structured pacing)
 * 5. HANDS-FREE MODE (Continuous voice activation & automated turn-taking)
 * 6. SILENT MODE (Visual/text-only output, TTS muted)
 * 
 * Guarantees:
 * - Mode state synchronization across Chat UI, Voice Service, Hologram, and AI brain
 * - Natural voice commands: "Hi Suvi, Study Mode ON/OFF", "Focus Mode ON/OFF", etc.
 * - SUVI OFF → AUTOMATIC NORMAL MODE: When stopped or turned off, immediately resets to NORMAL
 * - When restarted, always begins in NORMAL MODE without restoring temporary modes
 */

export type AssistantMode =
  | 'NORMAL'
  | 'STUDY'
  | 'FOCUS'
  | 'STEADY'
  | 'HANDS_FREE'
  | 'SILENT';

export interface ModeMetadata {
  id: AssistantMode;
  name: string;
  badge: string;
  themeColor: string;
  glowColor: string;
  accentClass: string;
  description: string;
  promptInstruction: string;
}

export const SUVI_MODES: Record<AssistantMode, ModeMetadata> = {
  NORMAL: {
    id: 'NORMAL',
    name: 'Normal Mode',
    badge: '✨ NORMAL',
    themeColor: '#00F0FF',
    glowColor: 'rgba(0, 240, 255, 0.4)',
    accentClass: 'text-cyan-400 border-cyan-500/40 bg-cyan-950/30',
    description: 'Natural, warm companion with respectful "aap" and full device control.',
    promptInstruction: 'Standard warm, empathetic, spontaneous companion mode with full emotional intelligence.',
  },
  STUDY: {
    id: 'STUDY',
    name: 'Study Mode',
    badge: '📚 STUDY',
    themeColor: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    accentClass: 'text-amber-400 border-amber-500/40 bg-amber-950/30',
    description: 'Educational mode: step-by-step math, reasoning, English, concise GK.',
    promptInstruction: `ACTIVE MODE: STUDY MODE.
- Prioritize educational and academic questions.
- Explain concepts clearly with structured clarity.
- Use step-by-step solutions for mathematical calculations.
- For reasoning, clearly explain the logic.
- For English, explain grammar and vocabulary simply.
- For GK/general knowledge, provide concise factual answers.
- Avoid unnecessary filler or casual conversation; keep answers fast, pedagogical, and focused.`,
  },
  FOCUS: {
    id: 'FOCUS',
    name: 'Focus Mode',
    badge: '🎯 FOCUS',
    themeColor: '#8B5CF6',
    glowColor: 'rgba(139, 92, 246, 0.45)',
    accentClass: 'text-purple-400 border-purple-500/40 bg-purple-950/30',
    description: 'Distraction-free mode: ultra-crisp answers strictly focused on the task.',
    promptInstruction: `ACTIVE MODE: FOCUS MODE.
- Distraction-free, zero filler.
- Ultra-concise responses limited to 1-2 direct sentences.
- Focus strictly on productivity, code, and task execution.`,
  },
  STEADY: {
    id: 'STEADY',
    name: 'Steady Mode',
    badge: '⚖️ STEADY',
    themeColor: '#0284C7',
    glowColor: 'rgba(2, 132, 199, 0.45)',
    accentClass: 'text-sky-400 border-sky-500/40 bg-sky-950/30',
    description: 'Measured, structured, calm pacing for steady working sessions.',
    promptInstruction: `ACTIVE MODE: STEADY MODE.
- Balanced, steady, methodical pacing.
- Provide structured steps one by one.
- Maintain a calm, patient, supportive tone.`,
  },
  HANDS_FREE: {
    id: 'HANDS_FREE',
    name: 'Hands-Free Mode',
    badge: '🎙️ HANDS-FREE',
    themeColor: '#10B981',
    glowColor: 'rgba(16, 185, 129, 0.45)',
    accentClass: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/30',
    description: 'Continuous hands-free voice loop with automatic turn resumption.',
    promptInstruction: `ACTIVE MODE: HANDS-FREE MODE.
- Natural speech with seamless voice conversation.
- Answers must be concise and easily understandable by ear without reading visual screens.`,
  },
  SILENT: {
    id: 'SILENT',
    name: 'Silent Mode',
    badge: '🔇 SILENT',
    themeColor: '#94A3B8',
    glowColor: 'rgba(148, 163, 184, 0.3)',
    accentClass: 'text-slate-400 border-slate-600/40 bg-slate-900/50',
    description: 'Audio speech muted; response delivered via visual text in chat and hologram.',
    promptInstruction: `ACTIVE MODE: SILENT MODE.
- Audio voice speech is muted. Response will be read on-screen by Boss.
- Structure answers with clean markdown headings and bullet points.`,
  },
};

type ModeChangeListener = (newMode: AssistantMode, prevMode: AssistantMode) => void;

class ModeManager {
  private activeMode: AssistantMode = 'NORMAL';
  private listeners: ModeChangeListener[] = [];
  private isSuviTurnedOff = false;

  constructor() {
    // Crucial requirement: ALWAYS start in NORMAL MODE when initialized/restarted.
    // Temporary modes must never remain active after Suvi is started afresh.
    this.activeMode = 'NORMAL';
    this.saveState();
  }

  private saveState() {
    try {
      localStorage.setItem('suvi_active_mode', this.activeMode);
    } catch {}
  }

  /**
   * Get the current active mode.
   */
  public getActiveMode(): AssistantMode {
    return this.activeMode;
  }

  /**
   * Get metadata for the active mode.
   */
  public getActiveMetadata(): ModeMetadata {
    return SUVI_MODES[this.activeMode] || SUVI_MODES.NORMAL;
  }

  /**
   * Set active mode with notification to all subscribers.
   */
  public setMode(mode: AssistantMode, ownerTitle = 'Boss'): {
    success: boolean;
    mode: AssistantMode;
    confirmationSpeech: string;
    confirmationDisplay: string;
  } {
    const prev = this.activeMode;
    this.activeMode = mode;
    this.isSuviTurnedOff = false;
    this.saveState();

    const meta = SUVI_MODES[mode];
    let confirmationSpeech = `${meta.name} on, ${ownerTitle}.`;
    if (mode === 'NORMAL') {
      confirmationSpeech = prev !== 'NORMAL' ? `Normal Mode on, ${ownerTitle}.` : `Ready, ${ownerTitle}.`;
    }

    const confirmationDisplay = `${meta.badge} Activated`;

    this.notify(mode, prev);

    return {
      success: true,
      mode,
      confirmationSpeech,
      confirmationDisplay,
    };
  }

  /**
   * SUVI OFF → AUTOMATIC NORMAL MODE
   * When Suvi is turned OFF, stopped, or the voice service is deactivated:
   * 1. Immediately set activeMode = NORMAL
   * 2. Disable all special modes
   * 3. Hide hologram overlay
   * 4. Return to standby
   */
  public turnOffSuvi(ownerTitle = 'Boss'): {
    mode: 'NORMAL';
    confirmationSpeech: string;
    confirmationDisplay: string;
  } {
    const prev = this.activeMode;
    this.activeMode = 'NORMAL';
    this.isSuviTurnedOff = true;
    this.saveState();

    this.notify('NORMAL', prev);

    return {
      mode: 'NORMAL',
      confirmationSpeech: `Suvi off. Normal Mode standby, ${ownerTitle}.`,
      confirmationDisplay: `💤 **Suvi OFF** (Mode reset to NORMAL)`,
    };
  }

  /**
   * Start Suvi afresh. Always begins in NORMAL MODE.
   */
  public turnOnSuvi(ownerTitle = 'Boss'): {
    mode: 'NORMAL';
    confirmationSpeech: string;
    confirmationDisplay: string;
  } {
    const prev = this.activeMode;
    this.activeMode = 'NORMAL';
    this.isSuviTurnedOff = false;
    this.saveState();

    this.notify('NORMAL', prev);

    return {
      mode: 'NORMAL',
      confirmationSpeech: `Ready, ${ownerTitle}.`,
      confirmationDisplay: `✨ **Suvi Ready** (NORMAL MODE)`,
    };
  }

  /**
   * Check if Suvi is in OFF state
   */
  public isOff(): boolean {
    return this.isSuviTurnedOff;
  }

  /**
   * Parse voice commands for Mode activation / deactivation
   * Supports natural phrases like:
   * - "Hi Suvi, Study Mode ON"
   * - "Hi Suvi, Study Mode OFF"
   * - "Hi Suvi, Focus Mode ON"
   * - "Hi Suvi, Steady Mode ON"
   * - "Hi Suvi, Normal Mode"
   * - "Hi Suvi, turn on Study Mode"
   * - "Suvi OFF" / "Turn OFF Suvi"
   */
  public parseModeCommand(text: string, ownerTitle = 'Boss'): {
    isModeCommand: boolean;
    isOffCommand?: boolean;
    targetMode?: AssistantMode;
    turnOn?: boolean;
    confirmationSpeech?: string;
    confirmationDisplay?: string;
  } {
    const lower = text.toLowerCase().trim();

    // Check for "Suvi OFF", "Turn off Suvi", "Stop Suvi", "Alvida Suvi"
    if (
      /^(suvi off|turn off suvi|switch off suvi|suvi band karo|band ho jao suvi|stop suvi|bye suvi|alvida suvi)$/i.test(lower) ||
      (lower.includes('suvi') && (lower.includes('off karo') || lower.includes('band karo') || lower.includes('shut down')))
    ) {
      const offRes = this.turnOffSuvi(ownerTitle);
      return {
        isModeCommand: true,
        isOffCommand: true,
        targetMode: 'NORMAL',
        turnOn: false,
        confirmationSpeech: offRes.confirmationSpeech,
        confirmationDisplay: offRes.confirmationDisplay,
      };
    }

    // Check for "Suvi ON", "Start Suvi"
    if (/^(suvi on|turn on suvi|start suvi|wake up suvi)$/i.test(lower)) {
      const onRes = this.turnOnSuvi(ownerTitle);
      return {
        isModeCommand: true,
        targetMode: 'NORMAL',
        turnOn: true,
        confirmationSpeech: onRes.confirmationSpeech,
        confirmationDisplay: onRes.confirmationDisplay,
      };
    }

    // STUDY MODE: "study mode on", "study mode off", "start studying mode", "turn on study mode"
    if (lower.includes('study mode') || lower.includes('padhai mode') || lower.includes('studying mode')) {
      const turnOff = lower.includes('off') || lower.includes('band') || lower.includes('stop') || lower.includes('deactivate');
      if (turnOff) {
        const res = this.setMode('NORMAL', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'NORMAL',
          turnOn: false,
          confirmationSpeech: `Study Mode off, ${ownerTitle}.`,
          confirmationDisplay: `✨ Normal Mode Active (Study Mode OFF)`,
        };
      } else {
        const res = this.setMode('STUDY', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'STUDY',
          turnOn: true,
          confirmationSpeech: `Study Mode on, ${ownerTitle}.`,
          confirmationDisplay: `📚 Study Mode ON`,
        };
      }
    }

    // FOCUS MODE: "focus mode on", "focus mode off"
    if (lower.includes('focus mode') || lower.includes('dhyan mode')) {
      const turnOff = lower.includes('off') || lower.includes('band') || lower.includes('stop');
      if (turnOff) {
        this.setMode('NORMAL', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'NORMAL',
          turnOn: false,
          confirmationSpeech: `Focus Mode off, ${ownerTitle}.`,
          confirmationDisplay: `✨ Normal Mode Active (Focus Mode OFF)`,
        };
      } else {
        this.setMode('FOCUS', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'FOCUS',
          turnOn: true,
          confirmationSpeech: `Focus Mode on, ${ownerTitle}.`,
          confirmationDisplay: `🎯 Focus Mode ON`,
        };
      }
    }

    // STEADY MODE: "steady mode on", "steady mode off"
    if (lower.includes('steady mode')) {
      const turnOff = lower.includes('off') || lower.includes('band') || lower.includes('stop');
      if (turnOff) {
        this.setMode('NORMAL', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'NORMAL',
          turnOn: false,
          confirmationSpeech: `Steady Mode off, ${ownerTitle}.`,
          confirmationDisplay: `✨ Normal Mode Active (Steady Mode OFF)`,
        };
      } else {
        this.setMode('STEADY', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'STEADY',
          turnOn: true,
          confirmationSpeech: `Steady Mode on, ${ownerTitle}.`,
          confirmationDisplay: `⚖️ Steady Mode ON`,
        };
      }
    }

    // HANDS-FREE MODE: "hands-free mode on", "hands-free mode off"
    if (lower.includes('hands-free mode') || lower.includes('handsfree mode') || lower.includes('hands free mode')) {
      const turnOff = lower.includes('off') || lower.includes('band') || lower.includes('stop');
      if (turnOff) {
        this.setMode('NORMAL', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'NORMAL',
          turnOn: false,
          confirmationSpeech: `Hands-free Mode off, ${ownerTitle}.`,
          confirmationDisplay: `✨ Normal Mode Active`,
        };
      } else {
        this.setMode('HANDS_FREE', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'HANDS_FREE',
          turnOn: true,
          confirmationSpeech: `Hands-free Mode on, ${ownerTitle}.`,
          confirmationDisplay: `🎙️ Hands-Free Mode ON`,
        };
      }
    }

    // SILENT MODE: "silent mode on", "silent mode off", "shant mode"
    if (lower.includes('silent mode') || lower.includes('mute mode') || lower.includes('shant mode')) {
      const turnOff = lower.includes('off') || lower.includes('band') || lower.includes('stop');
      if (turnOff) {
        this.setMode('NORMAL', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'NORMAL',
          turnOn: false,
          confirmationSpeech: `Silent Mode off, ${ownerTitle}.`,
          confirmationDisplay: `✨ Normal Mode Active (Voice Unmuted)`,
        };
      } else {
        this.setMode('SILENT', ownerTitle);
        return {
          isModeCommand: true,
          targetMode: 'SILENT',
          turnOn: true,
          confirmationSpeech: `Silent Mode on, ${ownerTitle}.`,
          confirmationDisplay: `🔇 Silent Mode ON (Voice Muted)`,
        };
      }
    }

    // NORMAL MODE: "normal mode", "normal mode on"
    if (lower.includes('normal mode') || lower.includes('standard mode')) {
      this.setMode('NORMAL', ownerTitle);
      return {
        isModeCommand: true,
        targetMode: 'NORMAL',
        turnOn: true,
        confirmationSpeech: `Normal Mode on, ${ownerTitle}.`,
        confirmationDisplay: `✨ Normal Mode ON`,
      };
    }

    // ERROR HANDLING: If a voice command with "mode" is not understood:
    // "Sorry Boss, mode samajh nahi aaya."
    // Do not silently activate the wrong mode.
    if (lower.includes('mode')) {
      const modeActivationWords = ['on', 'off', 'chalu', 'band', 'activate', 'deactivate', 'start', 'enable', 'disable', 'karo', 'lagao', 'hatao', 'turn on', 'turn off'];
      const hasAction = modeActivationWords.some((w) => lower.includes(w));
      if (hasAction) {
        return {
          isModeCommand: true,
          isUnknownMode: true,
          confirmationSpeech: `Sorry ${ownerTitle}, mode samajh nahi aaya.`,
          confirmationDisplay: `⚠️ Mode Not Recognized`,
        };
      }
    }

    return { isModeCommand: false };
  }

  public subscribe(listener: ModeChangeListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(newMode: AssistantMode, prevMode: AssistantMode) {
    for (const listener of this.listeners) {
      try {
        listener(newMode, prevMode);
      } catch (e) {
        console.error('Error in mode listener:', e);
      }
    }
  }
}

export const modeManager = new ModeManager();
