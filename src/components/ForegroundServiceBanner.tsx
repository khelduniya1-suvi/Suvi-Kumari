import React from 'react';
import {
  Radio,
  Mic,
  MicOff,
  BatteryCharging,
  Cpu,
  Volume2,
  VolumeX,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Bell,
  Power,
} from 'lucide-react';
import { SuviStatus, ActivationSound } from '../types';

interface ForegroundServiceBannerProps {
  status: SuviStatus;
  voiceActivationEnabled: boolean;
  onToggleVoiceActivation: () => void;
  activationSound: ActivationSound;
  onChangeActivationSound: (sound: ActivationSound) => void;
  micPermissionGranted: boolean;
  onOpenPermissions: () => void;
  onOpenSettings: () => void;
}

export const ForegroundServiceBanner: React.FC<ForegroundServiceBannerProps> = ({
  status,
  voiceActivationEnabled,
  onToggleVoiceActivation,
  activationSound,
  onChangeActivationSound,
  micPermissionGranted,
  onOpenPermissions,
  onOpenSettings,
}) => {
  const isMicOpen = status === 'waiting' || status === 'wake_detected' || status === 'listening';

  return (
    <div
      className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-3 backdrop-blur-md space-y-2 select-none shadow-lg transition-all"
      id="foreground-voice-service-banner"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        {/* Left: Foreground Service & Mic Privacy indicator */}
        <div className="flex items-center gap-2">
          {/* Android Green Mic Privacy Dot / Pill (Official Android 12+ style) */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
              isMicOpen && voiceActivationEnabled
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/60 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                : 'bg-slate-800/80 text-slate-400 border-slate-700'
            }`}
            title={
              isMicOpen && voiceActivationEnabled
                ? 'Android Microphone Active: Listening for "Hey Suvi"'
                : 'Microphone Inactive / Standby'
            }
          >
            <div
              className={`w-2 h-2 rounded-full ${
                isMicOpen && voiceActivationEnabled
                  ? 'bg-emerald-400 animate-ping'
                  : 'bg-slate-500'
              }`}
            />
            <Mic className="w-3.5 h-3.5" />
            <span className="text-[11px] font-mono uppercase tracking-wider">
              {isMicOpen && voiceActivationEnabled ? 'Mic Active' : 'Mic Idle'}
            </span>
          </div>

          {/* Foreground Service Pill */}
          <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-lg bg-cyan-950/50 text-cyan-300 border border-cyan-800/50 text-[11px]">
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
            <span>Voice Foreground Service</span>
          </div>

          {/* Wake Lock & Battery Safe Badge */}
          <div className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800/60 text-slate-300 border border-slate-700 text-[11px]">
            <BatteryCharging className="w-3.5 h-3.5 text-cyan-400" />
            <span>Low-Power WakeLock</span>
          </div>
        </div>

        {/* Right: Sound Mode Pill & Hands-Free Toggle */}
        <div className="flex items-center gap-2">
          {/* Custom Suvi Activation Sound Pill */}
          <div className="flex items-center bg-slate-950 rounded-xl p-0.5 border border-slate-800 text-[11px]">
            <button
              onClick={() => onChangeActivationSound('suvi_shimmer')}
              className={`px-2 py-1 rounded-lg transition-all flex items-center gap-1 ${
                activationSound === 'suvi_shimmer'
                  ? 'bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Suvi Signature Crystal Shimmer Chime"
            >
              <Sparkles className="w-3 h-3 text-cyan-400" />
              <span className="hidden xs:inline">Shimmer</span>
            </button>

            <button
              onClick={() => onChangeActivationSound('suvi_pulse')}
              className={`px-2 py-1 rounded-lg transition-all flex items-center gap-1 ${
                activationSound === 'suvi_pulse'
                  ? 'bg-sky-500/20 text-sky-300 font-semibold border border-sky-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Suvi Subtle Low Pulse Tone"
            >
              <Volume2 className="w-3 h-3 text-sky-400" />
              <span className="hidden xs:inline">Pulse</span>
            </button>

            <button
              onClick={() => onChangeActivationSound('silent')}
              className={`px-2 py-1 rounded-lg transition-all flex items-center gap-1 ${
                activationSound === 'silent'
                  ? 'bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Silent Activation (Visual Glow + Haptics Only)"
            >
              <VolumeX className="w-3 h-3 text-blue-400" />
              <span className="hidden xs:inline">Silent</span>
            </button>
          </div>

          {/* Hands-Free Voice Activation Master Switch */}
          <button
            onClick={onToggleVoiceActivation}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs border transition-all ${
              voiceActivationEnabled
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-black border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{voiceActivationEnabled ? 'Voice Activation: ON' : 'Voice Activation: OFF'}</span>
          </button>
        </div>
      </div>

      {/* Persistent Android Notification Bar Simulation */}
      <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-300">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="w-6 h-6 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
            <Radio className="w-3.5 h-3.5" />
          </div>
          <div className="truncate">
            <span className="text-white font-semibold mr-1.5">Suvi Android Foreground Service</span>
            <span className="text-slate-400 text-[11px]">
              {voiceActivationEnabled
                ? '• Single-Mic Lifecycle Active: Listening for "Hey Suvi"'
                : '• Voice Activation Paused'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] text-amber-400/90 bg-amber-950/40 border border-amber-800/40 px-2 py-0.5 rounded-md">
            Screen-off wake word: Requires native Android APK testing
          </span>
          <button
            onClick={onOpenPermissions}
            className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 underline underline-offset-2"
          >
            <ShieldCheck className="w-3 h-3" />
            <span>Permissions</span>
          </button>
        </div>
      </div>
    </div>
  );
};
