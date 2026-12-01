import React, { useEffect, useRef } from 'react';
import { SuviStatus } from '../types';
import { AssistantMode, SUVI_MODES } from '../services/modeManager';

interface GlowingOrbProps {
  status: SuviStatus;
  isListening: boolean;
  isSpeaking: boolean;
  audioLevel?: number;
  interimTranscript?: string;
  lastResponse?: string;
  errorMessage?: string;
  onRetry?: () => void;
  mode?: AssistantMode;
}

const MODE_COLOR_PALETTES: Record<AssistantMode, { primary: string; secondary: string; rgb: string }> = {
  NORMAL: { primary: '#00F0FF', secondary: '#0ea5e9', rgb: '0, 240, 255' },
  STUDY: { primary: '#F59E0B', secondary: '#d97706', rgb: '245, 158, 11' },
  FOCUS: { primary: '#8B5CF6', secondary: '#7c3aed', rgb: '139, 92, 246' },
  STEADY: { primary: '#0284C7', secondary: '#0369a1', rgb: '2, 132, 199' },
  HANDS_FREE: { primary: '#10B981', secondary: '#059669', rgb: '16, 185, 129' },
  SILENT: { primary: '#94A3B8', secondary: '#64748b', rgb: '148, 163, 184' },
};

export const GlowingOrb: React.FC<GlowingOrbProps> = ({
  status,
  isListening,
  isSpeaking,
  audioLevel = 0,
  errorMessage,
  onRetry,
  mode = 'NORMAL',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let time = 0;

    const palette = MODE_COLOR_PALETTES[mode] || MODE_COLOR_PALETTES.NORMAL;

    // High DPI Support
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const size = 320;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Orbital particles around the holographic sphere
    const particleCount = 36;
    const particles = Array.from({ length: particleCount }, (_, i) => ({
      angle: (i / particleCount) * Math.PI * 2,
      tiltAngle: (i * 0.4) % Math.PI,
      distance: 68 + (i % 4) * 14,
      speed: 0.012 + (i % 3) * 0.006,
      size: 1.2 + (i % 3) * 0.8,
      opacity: 0.4 + (i % 4) * 0.18,
    }));

    // Shockwave expansion tracker for wake detection
    let shockwaveRadius = 0;
    let shockwaveOpacity = 0;

    const render = () => {
      time += 0.028;
      const cx = size / 2;
      const cy = size / 2;

      ctx.clearRect(0, 0, size, size);

      // Dynamics parameters based strictly on futuristic AI state
      let speedMult = 1.0;
      let coreRadius = 42;
      let pulseAmp = 3.5;
      let glowIntensity = 0.35;
      let ringSpeed = 1.0;

      if (status === 'waiting') {
        // Serene, low-power background standby
        speedMult = 0.7;
        coreRadius = 38;
        pulseAmp = 2.5 + Math.sin(time * 1.5) * 2;
        glowIntensity = 0.28;
        ringSpeed = 0.6;
      } else if (status === 'wake_detected') {
        // High-energy cyan wake burst
        speedMult = 3.5;
        coreRadius = 52;
        pulseAmp = 18;
        glowIntensity = 0.9;
        ringSpeed = 4.0;
        if (shockwaveOpacity <= 0.1) {
          shockwaveRadius = 20;
          shockwaveOpacity = 0.9;
        }
      } else if (status === 'listening' || isListening) {
        // Active listening: rapid rotation, audio volume reaction
        speedMult = 2.2;
        coreRadius = 45 + audioLevel * 14;
        pulseAmp = 8 + audioLevel * 20;
        glowIntensity = 0.65;
        ringSpeed = 2.5;
      } else if (status === 'thinking') {
        // Thinking: high frequency core resonance, focused quantum spin
        speedMult = 2.8;
        coreRadius = 46;
        pulseAmp = 5 + Math.sin(time * 8) * 6;
        glowIntensity = 0.75;
        ringSpeed = 3.2;
      } else if (status === 'speaking' || isSpeaking) {
        // Speaking: flowing harmonic aura, speech cadence modulation
        speedMult = 1.8;
        coreRadius = 48 + Math.sin(time * 5) * 6;
        pulseAmp = 12 + Math.sin(time * 4) * 8;
        glowIntensity = 0.7;
        ringSpeed = 1.8;
      }

      const pulse = Math.sin(time * speedMult) * pulseAmp;

      // Draw Shockwave if active
      if (shockwaveOpacity > 0.01) {
        shockwaveRadius += 3.5;
        shockwaveOpacity *= 0.94;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, shockwaveRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${palette.rgb}, ${shockwaveOpacity})`;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();
      }

      // 1. Outer Deep Ambient Neon Glow
      const outerAura = ctx.createRadialGradient(cx, cy, 15, cx, cy, 145 + pulse);
      outerAura.addColorStop(0, `rgba(${palette.rgb}, ${glowIntensity * 0.45})`);
      outerAura.addColorStop(0.45, `rgba(${palette.rgb}, ${glowIntensity * 0.22})`);
      outerAura.addColorStop(0.8, `rgba(${palette.rgb}, ${glowIntensity * 0.08})`);
      outerAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = outerAura;
      ctx.beginPath();
      ctx.arc(cx, cy, 145 + pulse, 0, Math.PI * 2);
      ctx.fill();

      // 2. Outer HUD Holographic Boundary Ring with Tick Marks
      ctx.save();
      const outerRingR = 124 + pulse * 0.15;
      ctx.beginPath();
      ctx.arc(cx, cy, outerRingR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${palette.rgb}, 0.22)`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      ctx.lineDashOffset = -time * 12 * ringSpeed;
      ctx.stroke();

      // 4 Cardinal HUD Brackets at 0, 90, 180, 270 deg
      const cardinalAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
      cardinalAngles.forEach((ang) => {
        const rotAng = ang + time * 0.15 * ringSpeed;
        const bx = cx + Math.cos(rotAng) * (outerRingR + 5);
        const by = cy + Math.sin(rotAng) * (outerRingR + 5);
        ctx.beginPath();
        ctx.arc(bx, by, 2, 0, Math.PI * 2);
        ctx.fillStyle = palette.primary;
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0;
      });
      ctx.restore();

      // 3. Middle Holographic Segmented Arc Rings (JARVIS-Style High-Tech Arcs)
      const arcRingRadius = 96 + pulse * 0.25;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.4 * ringSpeed);

      // 3 Precision Arcs
      for (let a = 0; a < 3; a++) {
        const start = a * ((Math.PI * 2) / 3) + 0.2;
        const end = start + 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, arcRingRadius, start, end);
        ctx.strokeStyle = `rgba(${palette.rgb}, 0.75)`;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = 8;
        ctx.stroke();

        // Subtle glowing dot at the head of each arc
        const dotX = Math.cos(end) * arcRingRadius;
        const dotY = Math.sin(end) * arcRingRadius;
        ctx.beginPath();
        ctx.arc(dotX, dotY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.restore();

      // 4. Counter-Rotating Inner Dotted Frequency Ring
      const innerRingRadius = 74 + pulse * 0.3;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, innerRingRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${palette.rgb}, 0.55)`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([2, 5]);
      ctx.lineDashOffset = time * 20 * ringSpeed;
      ctx.stroke();
      ctx.restore();

      // 5. Dynamic Audio Reactive Waveform Halo (Harmonic Oscillation)
      const wavePoints = 48;
      const waveBaseR = coreRadius + 12 + pulse * 0.4;
      ctx.beginPath();
      for (let i = 0; i <= wavePoints; i++) {
        const theta = (i / wavePoints) * Math.PI * 2;
        const waveMod =
          Math.sin(theta * 6 + time * 4 * speedMult) * (3 + (isSpeaking ? 7 : isListening ? 5 : 2)) +
          Math.cos(theta * 4 - time * 3) * 2;
        const r = waveBaseR + waveMod;
        const wx = cx + Math.cos(theta) * r;
        const wy = cy + Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${palette.rgb}, 0.65)`;
      ctx.lineWidth = 1.8;
      ctx.shadowColor = palette.primary;
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 6. Orbital Holographic Energy Particles
      particles.forEach((p) => {
        p.angle += p.speed * ringSpeed;
        const dist = p.distance + Math.sin(time * 2 + p.angle) * 6 + pulse * 0.2;
        const px = cx + Math.cos(p.angle) * dist;
        const py = cy + Math.sin(p.angle) * (dist * 0.85); // Elliptical 3D tilt

        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240, 249, 255, ${p.opacity})`;
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // 7. Central Glowing Holographic Plasma Core
      const coreR = Math.max(18, coreRadius + pulse * 0.4);
      const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
      coreGrad.addColorStop(0, '#ffffff'); // Pure White-Hot Singularity
      coreGrad.addColorStop(0.28, `rgba(${palette.rgb}, 0.9)`);
      coreGrad.addColorStop(0.65, palette.secondary);
      coreGrad.addColorStop(0.9, `rgba(${palette.rgb}, 0.75)`);
      coreGrad.addColorStop(1, `rgba(${palette.rgb}, 0)`);

      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.shadowColor = palette.primary;
      ctx.shadowBlur = 24;
      ctx.fill();
      ctx.shadowBlur = 0;

      // 8. Core Inner Holographic Crosshair / Singularity Ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 0.45, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.lineDashOffset = time * 8;
      ctx.stroke();
      ctx.restore();

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [status, isListening, isSpeaking, audioLevel]);

  // Clean Status Description
  const getStatusText = () => {
    let baseStatus = 'STANDBY';
    if (status === 'wake_detected') baseStatus = 'WAKE WORD DETECTED';
    else if (isSpeaking || status === 'speaking') baseStatus = 'SUVI IS SPEAKING';
    else if (isListening || status === 'listening') baseStatus = 'LISTENING FOR COMMAND...';
    else if (status === 'thinking') baseStatus = 'PROCESSING AI REQUEST...';
    else if (status === 'waiting') baseStatus = 'HANDS-FREE STANDBY ("HEY SUVI")';
    else if (status === 'error') {
      baseStatus = errorMessage && errorMessage.length > 38 ? `${errorMessage.slice(0, 38)}...` : (errorMessage || 'VOICE SESSION RECONNECTING');
    }

    if (mode && mode !== 'NORMAL') {
      const modeMeta = SUVI_MODES[mode];
      return `${modeMeta ? modeMeta.badge : mode} // ${baseStatus}`;
    }

    return baseStatus;
  };

  const getBadgeStyle = () => {
    if (status === 'wake_detected')
      return 'bg-cyan-500/20 text-cyan-200 border-cyan-400 shadow-[0_0_20px_rgba(0,240,255,0.6)] animate-pulse';
    if (isSpeaking || status === 'speaking')
      return 'bg-blue-500/20 text-cyan-200 border-cyan-400/80 shadow-[0_0_16px_rgba(0,240,255,0.4)]';
    if (isListening || status === 'listening')
      return 'bg-cyan-950/80 text-cyan-300 border-cyan-400 shadow-[0_0_18px_rgba(0,240,255,0.5)] animate-pulse';
    if (status === 'thinking')
      return 'bg-sky-950/80 text-sky-200 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.4)]';
    if (status === 'error')
      return 'bg-rose-950/80 text-rose-300 border-rose-500/80 shadow-[0_0_14px_rgba(244,63,94,0.4)]';
    return 'bg-slate-900/80 text-cyan-400/80 border-cyan-900/60';
  };

  return (
    <div className="flex flex-col items-center justify-center relative select-none py-1" id="suvi-blue-holographic-orb">
      {/* 3D Holographic Canvas */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          className="w-[260px] h-[260px] sm:w-[290px] sm:h-[290px] drop-shadow-[0_0_35px_rgba(0,240,255,0.35)]"
        />

        {/* Ambient telemetry indicators in corners */}
        <div className="absolute top-2 left-2 text-[9px] font-mono text-cyan-500/60 tracking-widest uppercase">
          SYS.CORE // ACTIVE
        </div>
        <div className="absolute bottom-2 right-2 text-[9px] font-mono text-cyan-500/60 tracking-widest uppercase">
          60FPS // HIFI
        </div>
      </div>

      {/* Holographic Status Pill */}
      <div className="mt-1 flex flex-col items-center gap-1.5 max-w-xs text-center">
        <span
          className={`px-4 py-1.5 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase border backdrop-blur-md transition-all duration-300 ${getBadgeStyle()}`}
        >
          {getStatusText()}
        </span>
        {status === 'error' && onRetry && (
          <button
            onClick={onRetry}
            className="text-[10px] text-cyan-300 hover:text-cyan-100 underline decoration-dotted font-mono"
          >
            Click to Retry Connection
          </button>
        )}
      </div>
    </div>
  );
};
