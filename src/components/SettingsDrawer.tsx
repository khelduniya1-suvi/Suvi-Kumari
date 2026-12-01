import React, { useState, useEffect } from 'react';
import {
  X,
  Volume2,
  VolumeX,
  Mic,
  Languages,
  User,
  Sliders,
  Sparkles,
  Shield,
  Radio,
  Power,
  Zap,
} from 'lucide-react';
import { SuviPreferences, ActivationSound } from '../types';
import { speechSynth, audioEffects, triggerHaptic } from '../services/speechService';

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  prefs: SuviPreferences;
  onUpdatePrefs: (newPrefs: Partial<SuviPreferences>) => void;
}

const GEMINI_LIVE_VOICES = [
  { id: 'Kore', name: 'Kore (Default: Warm, Natural Indian/Hindi Female Companion)', tone: 'Warm & Conversational' },
  { id: 'Aoede', name: 'Aoede (Expressive & Melodic Female)', tone: 'Engaging & Smooth' },
  { id: 'Puck', name: 'Puck (Playful & Energetic)', tone: 'Friendly' },
  { id: 'Fenrir', name: 'Fenrir (Calm & Professional)', tone: 'Authoritative' },
  { id: 'Charon', name: 'Charon (Deep & Resonant)', tone: 'Composed' },
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  onClose,
  prefs,
  onUpdatePrefs,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-sm" id="suvi-settings-drawer">
      <div className="bg-slate-900 border-l border-slate-700 w-full max-w-md h-full p-5 shadow-2xl flex flex-col justify-between overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Suvi Assistant Settings
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Settings Form */}
        <div className="space-y-4 flex-1">
          {/* 1. Owner Profile */}
          <div className="bg-slate-800/60 p-3.5 rounded-2xl border border-slate-700/60 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400 uppercase tracking-wider">
              <User className="w-4 h-4" />
              <span>Owner & Personalization</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Owner Name</label>
                <input
                  type="text"
                  value={prefs.ownerName}
                  onChange={(e) => onUpdatePrefs({ ownerName: e.target.value })}
                  className="w-full bg-slate-900 text-xs px-3 py-1.5 rounded-xl border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Suvi Salutation</label>
                <select
                  value={prefs.ownerTitle}
                  onChange={(e) => onUpdatePrefs({ ownerTitle: e.target.value })}
                  className="w-full bg-slate-900 text-xs px-3 py-1.5 rounded-xl border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="Boss">Boss (Default & Dedicated)</option>
                  <option value="Sir">Sir</option>
                </select>
              </div>
            </div>
          </div>

          {/* 2. Voice & Tone */}
          <div className="bg-slate-800/60 p-3.5 rounded-2xl border border-slate-700/60 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-400 uppercase tracking-wider">
              <Volume2 className="w-4 h-4" />
              <span>Natural Female Voice Tuning</span>
            </div>

            {/* Voice dropdown */}
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Gemini Live Native Audio Voice</label>
              <select
                value={prefs.selectedVoiceURI || 'Kore'}
                onChange={(e) => onUpdatePrefs({ selectedVoiceURI: e.target.value })}
                className="w-full bg-slate-900 text-xs px-3 py-1.5 rounded-xl border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
              >
                {GEMINI_LIVE_VOICES.map((v) => (
                  <option key={`gemini_voice_${v.id}`} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Pitch & Speed */}
            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Voice Pitch (Feminine warmth)</span>
                  <span className="text-cyan-400 font-mono">{prefs.voicePitch.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="1.5"
                  step="0.05"
                  value={prefs.voicePitch}
                  onChange={(e) => onUpdatePrefs({ voicePitch: parseFloat(e.target.value) })}
                  className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Speech Cadence / Speed</span>
                  <span className="text-cyan-400 font-mono">{prefs.voiceRate.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="1.4"
                  step="0.05"
                  value={prefs.voiceRate}
                  onChange={(e) => onUpdatePrefs({ voiceRate: parseFloat(e.target.value) })}
                  className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
              </div>
            </div>

            {/* Test Voice Button */}
            <button
              onClick={() => {
                speechSynth.speak(
                  `Haan ${prefs.ownerName || 'Ritesh'}! Main Suvi hoon. Boliye, main aapki kya madad kar sakti hoon?`,
                  {
                    pitch: prefs.voicePitch,
                    rate: prefs.voiceRate,
                    emotion: 'happy',
                    voiceURI: prefs.selectedVoiceURI,
                  }
                );
              }}
              className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-slate-200 rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Test Suvi's Natural Voice</span>
            </button>
          </div>

          {/* 3. Hands-Free Voice Activation & Sound Engine */}
          <div className="bg-slate-800/60 p-3.5 rounded-2xl border border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400 uppercase tracking-wider">
                <Zap className="w-4 h-4" />
                <span>Hands-Free Voice Activation</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                Google-Assistant Style
              </span>
            </div>

            {/* Master Hands-Free Toggle */}
            <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-white">Enable "Hey Suvi" Wake-word</p>
                <p className="text-[11px] text-slate-400">Activate Suvi hands-free without touching screen</p>
              </div>
              <input
                type="checkbox"
                checked={prefs.voiceActivationEnabled}
                onChange={(e) => onUpdatePrefs({ voiceActivationEnabled: e.target.checked })}
                className="w-5 h-5 rounded text-cyan-500 bg-slate-950 border-slate-700 focus:ring-cyan-400 cursor-pointer"
              />
            </div>

            {/* Custom Suvi Activation Sound Options */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-slate-300 font-medium">
                  Suvi Activation Sound Feedback
                </label>
                <span className="text-[10px] text-amber-400/90 font-mono">Suvi Original Synth</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  {
                    id: 'suvi_shimmer' as ActivationSound,
                    name: 'Shimmer Chime',
                    desc: 'Crystal Harmonic',
                    icon: <Sparkles className="w-3.5 h-3.5 text-cyan-400" />,
                  },
                  {
                    id: 'suvi_pulse' as ActivationSound,
                    name: 'Soft Pulse',
                    desc: 'Warm Tone',
                    icon: <Volume2 className="w-3.5 h-3.5 text-amber-400" />,
                  },
                  {
                    id: 'silent' as ActivationSound,
                    name: 'Silent Mode',
                    desc: 'Visual & Haptic',
                    icon: <VolumeX className="w-3.5 h-3.5 text-purple-400" />,
                  },
                ].map((snd) => (
                  <button
                    key={snd.id}
                    onClick={() => {
                      onUpdatePrefs({ activationSoundStyle: snd.id });
                      if (snd.id !== 'silent') {
                        audioEffects.playSuviActivationSound(snd.id);
                      }
                      triggerHaptic('wake');
                    }}
                    className={`p-2 rounded-xl text-left border transition-all flex flex-col justify-between ${
                      prefs.activationSoundStyle === snd.id
                        ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400 shadow-md'
                        : 'bg-slate-900 text-slate-400 border-slate-700/60 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      {snd.icon}
                      <span className="text-[9px] font-mono opacity-60">TEST</span>
                    </div>
                    <p className="text-[11px] font-semibold leading-tight">{snd.name}</p>
                    <p className="text-[9px] opacity-70 truncate">{snd.desc}</p>
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 italic">
                * Note: Uses Suvi's own distinct sound and never Google's chime.
              </p>
            </div>

            {/* Android Foreground Service toggle */}
            <label className="flex items-center justify-between cursor-pointer pt-1">
              <div>
                <span className="text-xs text-slate-300 block">Foreground Voice Service</span>
                <span className="text-[10px] text-slate-400 block">Low-power background standby</span>
              </div>
              <input
                type="checkbox"
                checked={prefs.backgroundForegroundService}
                onChange={(e) => onUpdatePrefs({ backgroundForegroundService: e.target.checked })}
                className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-cyan-400"
              />
            </label>
          </div>

          {/* 4. Language Mode */}
          <div className="bg-slate-800/60 p-3.5 rounded-2xl border border-slate-700/60 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              <Languages className="w-4 h-4" />
              <span>Conversation Language Mode</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'hinglish', label: 'Hinglish (Recommended)' },
                { id: 'hindi', label: 'Pure Hindi' },
                { id: 'english', label: 'English' },
                { id: 'auto', label: 'Auto Detect' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => onUpdatePrefs({ languageMode: m.id as any })}
                  className={`p-2 rounded-xl text-xs font-medium border transition-all text-center ${
                    prefs.languageMode === m.id
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-slate-900 text-slate-400 border-slate-700/60 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Assistant Toggles */}
          <div className="bg-slate-800/60 p-3.5 rounded-2xl border border-slate-700/60 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 uppercase tracking-wider">
              <Mic className="w-4 h-4" />
              <span>Assistant Behaviors</span>
            </div>

            <div className="space-y-2">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-slate-300">Continuous Wake-word Listening</span>
                <input
                  type="checkbox"
                  checked={prefs.continuousListening}
                  onChange={(e) => onUpdatePrefs({ continuousListening: e.target.checked })}
                  className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-cyan-400"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-slate-300">Auto Speak AI Responses</span>
                <input
                  type="checkbox"
                  checked={prefs.autoSpeakResponse}
                  onChange={(e) => onUpdatePrefs({ autoSpeakResponse: e.target.checked })}
                  className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-cyan-400"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-slate-300">Haptic Feedback on Commands</span>
                <input
                  type="checkbox"
                  checked={prefs.hapticFeedback}
                  onChange={(e) => onUpdatePrefs({ hapticFeedback: e.target.checked })}
                  className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-cyan-400"
                />
              </label>
            </div>
          </div>

          {/* 6. AI Engine & OpenAI Backend Status */}
          <div className="bg-slate-800/60 p-3.5 rounded-2xl border border-slate-700/60 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-purple-400 uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Backend AI Engines</span>
              </div>
              <span className="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/40 px-1.5 py-0.5 rounded-full font-mono">
                Unified
              </span>
            </div>
            <div className="text-[11px] text-slate-300 space-y-1 bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">Voice & Live Engine:</span>
                <span className="text-cyan-400 font-semibold font-mono">Gemini Live (Kore)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">OpenAI Backend:</span>
                <span className="text-purple-400 font-semibold font-mono">GPT-4o / Responses</span>
              </div>
              <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-800">
                🔒 Keys are kept exclusively server-side. Suvi routes text and voice queries intelligently.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800">
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 text-black font-bold text-xs rounded-xl shadow-lg transition-all"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
};
