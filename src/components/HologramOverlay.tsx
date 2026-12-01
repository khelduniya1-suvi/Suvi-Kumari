import React, { useEffect, useState } from 'react';
import { Sparkles, Mic, MicOff, Volume2, X, BookOpen, Target, Scale, Radio, VolumeX } from 'lucide-react';
import { SuviStatus } from '../types';
import { AssistantMode, SUVI_MODES } from '../services/modeManager';
import { GlowingOrb } from './GlowingOrb';
import { VoiceWaveVisualizer } from './VoiceWaveVisualizer';

interface HologramOverlayProps {
  isVisible: boolean;
  status: SuviStatus;
  activeMode: AssistantMode;
  isListening: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  lastCommand: string;
  interimCommand: string;
  responseText: string;
  onToggleVoice: () => void;
  onClose: () => void;
  ownerTitle?: string;
}

export const HologramOverlay: React.FC<HologramOverlayProps> = ({
  isVisible,
  status,
  activeMode,
  isListening,
  isSpeaking,
  audioLevel,
  lastCommand,
  interimCommand,
  responseText,
  onToggleVoice,
  onClose,
  ownerTitle = 'Boss',
}) => {
  const [minimized, setMinimized] = useState(false);
  const modeMeta = SUVI_MODES[activeMode] || SUVI_MODES.NORMAL;

  // Auto-collapse after 5 seconds of idle standby
  useEffect(() => {
    if (!isVisible) return;
    if (status === 'waiting' || status === 'idle') {
      const timer = setTimeout(() => {
        // Auto return to unobtrusive state
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [isVisible, status]);

  if (!isVisible) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 max-w-sm w-[92vw] sm:w-[360px] select-none transition-all duration-300 ease-out animate-in fade-in slide-in-from-bottom-6"
      id="suvi-floating-hologram-overlay"
    >
      <div
        className={`relative rounded-3xl p-4 backdrop-blur-2xl border shadow-2xl overflow-hidden transition-all duration-300 ${
          activeMode === 'STUDY'
            ? 'bg-[#0d0903]/90 border-amber-500/40 shadow-[0_0_35px_rgba(245,158,11,0.25)]'
            : activeMode === 'FOCUS'
            ? 'bg-[#0c0618]/90 border-purple-500/40 shadow-[0_0_35px_rgba(139,92,246,0.25)]'
            : activeMode === 'STEADY'
            ? 'bg-[#040e1a]/90 border-sky-500/40 shadow-[0_0_35px_rgba(2,132,199,0.25)]'
            : activeMode === 'HANDS_FREE'
            ? 'bg-[#03150d]/90 border-emerald-500/40 shadow-[0_0_35px_rgba(16,185,129,0.25)]'
            : activeMode === 'SILENT'
            ? 'bg-[#0d1117]/90 border-slate-600/40 shadow-[0_0_35px_rgba(148,163,184,0.2)]'
            : 'bg-[#040a18]/90 border-cyan-500/40 shadow-[0_0_35px_rgba(0,240,255,0.25)]'
        }`}
      >
        {/* Ambient Top Glow Line */}
        <div
          className="absolute top-0 left-0 right-0 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${modeMeta.themeColor}, transparent)`,
          }}
        />

        {/* Header: Mode Badge & Controls */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10 mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`text-[10px] font-mono font-bold tracking-wider px-2 py-0.5 rounded-full border ${modeMeta.accentClass}`}
            >
              {modeMeta.badge}
            </span>
            <span className="text-[10px] font-mono text-slate-400 truncate">
              {isSpeaking ? 'Speaking' : isListening ? 'Listening' : 'Standby'}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onToggleVoice}
              className={`p-1.5 rounded-xl text-xs font-mono transition-colors ${
                isListening
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'bg-white/10 text-slate-300 hover:text-white border border-white/10'
              }`}
              title={isListening ? 'Mute Mic' : 'Listen'}
            >
              {isListening ? <Mic className="w-3.5 h-3.5 animate-pulse" /> : <MicOff className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Close Hologram"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center: Mini Hologram Orb & Waveform */}
        <div className="flex items-center gap-3">
          <div className="w-20 h-20 flex-shrink-0 flex items-center justify-center relative scale-75 -my-3 -ml-3">
            <GlowingOrb
              status={status}
              isListening={isListening}
              isSpeaking={isSpeaking}
              audioLevel={audioLevel}
              mode={activeMode}
            />
          </div>

          <div className="flex-1 min-w-0 flex flex-col justify-center space-y-1">
            {/* Interim / Recognized Command */}
            <div className="text-[11px] font-mono text-cyan-300 truncate">
              {interimCommand ? (
                <span className="italic animate-pulse">"{interimCommand}"</span>
              ) : lastCommand ? (
                <span className="text-slate-300">"{lastCommand}"</span>
              ) : (
                <span className="text-slate-500">Listening for "Hey Suvi"...</span>
              )}
            </div>

            {/* Waveform indicator */}
            <div className="h-4 w-full overflow-hidden opacity-80">
              <VoiceWaveVisualizer status={status} isActive={isListening} isSpeaking={isSpeaking} />
            </div>
          </div>
        </div>

        {/* Live Response Bubble */}
        {responseText && (
          <div className="mt-2.5 pt-2 border-t border-white/10">
            <div className="flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-slate-400 mb-1">
              <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
              <span>Suvi</span>
              {activeMode === 'STUDY' && <span className="text-amber-400 font-bold ml-1">• Educational Step-by-Step</span>}
            </div>
            <div className="text-xs text-slate-100 max-h-24 overflow-y-auto leading-relaxed scrollbar-thin scrollbar-thumb-white/20 break-words">
              {responseText}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
