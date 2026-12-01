import React, { useState, useEffect } from 'react';
import {
  Flashlight,
  Battery,
  Volume2,
  VolumeX,
  Wifi,
  Bluetooth,
  Maximize2,
  Vibrate,
  Moon,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';
import { DeviceStatus } from '../types';

interface DeviceControlsCardProps {
  deviceStatus: DeviceStatus;
  onToggleTorch: () => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleBluetooth: () => void;
  onToggleDnd: () => void;
  onTriggerVibration: () => void;
  onToggleFullscreen: () => void;
}

export const DeviceControlsCard: React.FC<DeviceControlsCardProps> = ({
  deviceStatus,
  onToggleTorch,
  onVolumeChange,
  onToggleMute,
  onToggleBluetooth,
  onToggleDnd,
  onTriggerVibration,
  onToggleFullscreen,
}) => {
  const [realBattery, setRealBattery] = useState<number | null>(null);
  const [isCharging, setIsCharging] = useState(false);

  useEffect(() => {
    // Attempt reading real battery level if Battery API is supported in browser
    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        setRealBattery(Math.round(battery.level * 100));
        setIsCharging(battery.charging);

        battery.addEventListener('levelchange', () => {
          setRealBattery(Math.round(battery.level * 100));
        });
        battery.addEventListener('chargingchange', () => {
          setIsCharging(battery.charging);
        });
      }).catch(() => {});
    }
  }, []);

  const displayBattery = realBattery !== null ? realBattery : deviceStatus.batteryLevel;

  return (
    <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 backdrop-blur-md space-y-4" id="suvi-device-controls">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Device Hardware & Controls
          </h3>
        </div>
        <span className="flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-500/30">
          <ShieldCheck className="w-3 h-3" />
          <span>Android Permissions Active</span>
        </span>
      </div>

      {/* Quick Toggle Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {/* Flashlight / Torch */}
        <button
          onClick={onToggleTorch}
          className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
            deviceStatus.isTorchOn
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.25)]'
              : 'bg-slate-800/60 text-slate-400 border-slate-700/60 hover:border-slate-600'
          }`}
        >
          <div className="flex items-center gap-2">
            <Flashlight className={`w-4 h-4 ${deviceStatus.isTorchOn ? 'text-amber-400 animate-pulse' : ''}`} />
            <span className="text-xs font-medium">Flashlight</span>
          </div>
          <span className="text-[10px] font-bold uppercase">{deviceStatus.isTorchOn ? 'ON' : 'OFF'}</span>
        </button>

        {/* Battery Diagnostic */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/60 text-slate-200 border border-slate-700/60">
          <div className="flex items-center gap-2">
            <Battery className={`w-4 h-4 ${displayBattery !== null && displayBattery > 20 ? 'text-emerald-400' : 'text-rose-400'}`} />
            <span className="text-xs font-medium">Battery</span>
          </div>
          <span className="text-xs font-bold text-cyan-300">
            {displayBattery !== null && displayBattery !== undefined ? `${displayBattery}% ${isCharging ? '⚡' : ''}` : 'Unavailable'}
          </span>
        </div>

        {/* Bluetooth */}
        <button
          onClick={onToggleBluetooth}
          className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
            deviceStatus.bluetoothConnected
              ? 'bg-blue-500/20 text-blue-300 border-blue-500/50'
              : 'bg-slate-800/60 text-slate-400 border-slate-700/60 hover:border-slate-600'
          }`}
        >
          <div className="flex items-center gap-2">
            <Bluetooth className="w-4 h-4" />
            <span className="text-xs font-medium">Bluetooth</span>
          </div>
          <span className="text-[10px] font-bold uppercase">
            {deviceStatus.bluetoothConnected ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* DND (Do Not Disturb) */}
        <button
          onClick={onToggleDnd}
          className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
            deviceStatus.dndEnabled
              ? 'bg-purple-500/20 text-purple-300 border-purple-500/50'
              : 'bg-slate-800/60 text-slate-400 border-slate-700/60 hover:border-slate-600'
          }`}
        >
          <div className="flex items-center gap-2">
            <Moon className="w-4 h-4" />
            <span className="text-xs font-medium">DND</span>
          </div>
          <span className="text-[10px] font-bold uppercase">{deviceStatus.dndEnabled ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* Volume Slider & Controls */}
      <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-300 font-medium">
            <button onClick={onToggleMute} className="hover:text-cyan-400 transition-colors">
              {deviceStatus.isMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-400" />
              )}
            </button>
            <span>Media & Assistant Volume</span>
          </div>
          <span className="text-cyan-400 font-mono font-semibold">
            {deviceStatus.isMuted ? 'Muted' : `${deviceStatus.volume}%`}
          </span>
        </div>

        <input
          type="range"
          min="0"
          max="100"
          value={deviceStatus.isMuted ? 0 : deviceStatus.volume}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
        />
      </div>

      {/* Extra Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          onClick={onTriggerVibration}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors border border-slate-700"
        >
          <Vibrate className="w-3.5 h-3.5 text-cyan-400" />
          <span>Test Haptic Feedback</span>
        </button>

        <button
          onClick={onToggleFullscreen}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors border border-slate-700"
        >
          <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
          <span>Toggle Immersive View</span>
        </button>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <Wifi className="w-3.5 h-3.5 text-emerald-400" />
          <span>Connected to Wi-Fi</span>
        </div>
      </div>
    </div>
  );
};
