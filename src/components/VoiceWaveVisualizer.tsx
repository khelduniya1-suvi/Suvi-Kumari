import React from 'react';
import { SuviStatus } from '../types';

interface VoiceWaveVisualizerProps {
  status?: SuviStatus;
  isActive: boolean;
  isSpeaking: boolean;
  level?: number;
}

export const VoiceWaveVisualizer: React.FC<VoiceWaveVisualizerProps> = ({
  status = 'waiting',
  isActive,
  isSpeaking,
}) => {
  const barCount = 28;

  const isWake = status === 'wake_detected';
  const isThinking = status === 'thinking';
  const isWaiting = status === 'waiting';
  const isListening = isActive || status === 'listening';

  return (
    <div
      className="flex items-center justify-center gap-1 h-10 px-4 select-none w-full max-w-sm"
      id="voice-waveform-visualizer"
    >
      {Array.from({ length: barCount }).map((_, i) => {
        const centerDist = Math.abs(i - barCount / 2) / (barCount / 2);
        const scaleFactor = Math.cos(centerDist * (Math.PI / 2.2));
        const delay = (i * 0.04).toFixed(2);

        let barColor = 'bg-cyan-950/40 border border-cyan-800/30';
        let maxHeight = 4;
        let animDuration = '1.8s';

        if (isSpeaking) {
          // Dynamic electric cyan and ice-white wave during Suvi's voice
          barColor =
            'bg-gradient-to-t from-blue-600 via-cyan-400 to-sky-100 shadow-[0_0_10px_rgba(0,240,255,0.7)]';
          maxHeight = Math.floor(34 * scaleFactor);
          animDuration = '0.35s';
        } else if (isWake) {
          // Intense cyan wake burst
          barColor =
            'bg-gradient-to-t from-cyan-600 via-cyan-300 to-white shadow-[0_0_14px_rgba(0,240,255,0.9)]';
          maxHeight = Math.floor(36 * scaleFactor);
          animDuration = '0.2s';
        } else if (isListening) {
          // Real-time audio waveform reacting to Boss
          barColor =
            'bg-gradient-to-t from-sky-600 via-cyan-400 to-white shadow-[0_0_8px_rgba(56,189,248,0.6)]';
          maxHeight = Math.floor(28 * scaleFactor);
          animDuration = '0.45s';
        } else if (isThinking) {
          // Focused quantum resonance waves
          barColor =
            'bg-gradient-to-t from-blue-700 via-sky-400 to-cyan-200 shadow-[0_0_8px_rgba(14,165,233,0.5)]';
          maxHeight = Math.floor(18 * scaleFactor);
          animDuration = '0.6s';
        } else if (isWaiting) {
          // Subtle serene background breathing
          barColor = 'bg-cyan-600/30';
          maxHeight = Math.floor(7 * scaleFactor);
          animDuration = '2.0s';
        }

        const isAnimated = isSpeaking || isWake || isListening || isThinking || isWaiting;

        return (
          <div
            key={i}
            className={`w-1 rounded-full transition-all duration-150 ${barColor}`}
            style={{
              height: isAnimated ? `${Math.max(3, maxHeight)}px` : '3px',
              animation: isAnimated
                ? `suvi-blue-wave ${animDuration} ease-in-out ${delay}s infinite alternate`
                : 'none',
            }}
          />
        );
      })}

      <style>{`
        @keyframes suvi-blue-wave {
          0% { height: 3px; opacity: 0.25; }
          100% { height: 34px; opacity: 1; }
        }
      `}</style>
    </div>
  );
};
