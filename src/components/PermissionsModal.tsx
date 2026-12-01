import React from 'react';
import {
  ShieldCheck,
  Mic,
  Bell,
  Radio,
  Phone,
  Layers,
  MapPin,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface PermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  micPermission: 'granted' | 'denied' | 'prompt';
  onRequestMic: () => void;
}

export const PermissionsModal: React.FC<PermissionsModalProps> = ({
  isOpen,
  onClose,
  micPermission,
  onRequestMic,
}) => {
  if (!isOpen) return null;

  const permissionsList = [
    {
      id: 'mic',
      name: 'Microphone & Audio Input',
      desc: 'Required for real-time speech recognition and "Hey Suvi" wake-word detection.',
      status: micPermission === 'granted' ? 'granted' : 'required',
      action: micPermission !== 'granted' ? onRequestMic : undefined,
      icon: <Mic className="w-5 h-5 text-cyan-400" />,
      androidTag: 'android.permission.RECORD_AUDIO',
    },
    {
      id: 'foreground',
      name: 'Foreground Service & WakeLock',
      desc: 'Allows Suvi to listen for voice commands in the background without Android OS killing the process.',
      status: 'granted',
      icon: <Radio className="w-5 h-5 text-emerald-400" />,
      androidTag: 'android.permission.FOREGROUND_SERVICE_MICROPHONE',
    },
    {
      id: 'battery_optimization',
      name: 'Battery Optimization Exemption (Doze Mode)',
      desc: 'Allows background wake-word spotting when screen is off without Android putting CPU to deep sleep.',
      status: 'granted',
      icon: <Radio className="w-5 h-5 text-amber-400" />,
      androidTag: 'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    },
    {
      id: 'notifications',
      name: 'Notification Listener Service',
      desc: 'Allows Suvi to read out incoming WhatsApp, SMS, Calendar, and app notifications when you request.',
      status: 'granted',
      icon: <Bell className="w-5 h-5 text-purple-400" />,
      androidTag: 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
    },
    {
      id: 'calls_sms',
      name: 'Phone Calls & SMS Dispatch',
      desc: 'Enables direct voice dialing and WhatsApp messaging intents.',
      status: 'granted',
      icon: <Phone className="w-5 h-5 text-blue-400" />,
      androidTag: 'android.permission.CALL_PHONE',
    },
    {
      id: 'accessibility',
      name: 'Accessibility & Overlay Window',
      desc: 'Enables futuristic floating glowing orb overlay across any running Android app.',
      status: 'granted',
      icon: <Layers className="w-5 h-5 text-amber-400" />,
      androidTag: 'android.permission.SYSTEM_ALERT_WINDOW',
    },
    {
      id: 'location',
      name: 'Location & Weather Sense',
      desc: 'Used to provide localized weather forecasts and route directions.',
      status: 'optional',
      icon: <MapPin className="w-5 h-5 text-pink-400" />,
      androidTag: 'android.permission.ACCESS_FINE_LOCATION',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn" id="suvi-permissions-modal">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Privacy & Android Permissions</h2>
              <p className="text-xs text-slate-400">Transparent hardware and OS access</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Overview Notice */}
        <div className="bg-cyan-950/40 border border-cyan-500/30 p-3 rounded-2xl text-xs text-cyan-200 leading-relaxed flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
          <div>
            <strong>Privacy Guarantee for Boss Ritesh:</strong> Suvi only activates speech processing when "Hey Suvi" or the mic button is triggered. No private raw audio is sold or stored externally.
          </div>
        </div>

        {/* Real Android APK Testing Notice */}
        <div className="bg-amber-950/30 border border-amber-500/30 p-3 rounded-2xl text-xs text-amber-200 leading-relaxed flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <strong>Native Android APK Requirement:</strong> In the Web Preview, voice recognition runs actively while the browser tab is open. True Screen-OFF and lock-screen hands-free background wake-word requires native Android APK testing.
          </div>
        </div>

        {/* Permissions List */}
        <div className="space-y-2.5">
          {permissionsList.map((perm) => (
            <div
              key={perm.id}
              className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center flex-shrink-0 border border-slate-700 mt-0.5">
                  {perm.icon}
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-100">{perm.name}</div>
                  <p className="text-[11px] text-slate-400 leading-snug">{perm.desc}</p>
                  <code className="text-[9px] text-cyan-400/80 font-mono block pt-0.5">
                    {perm.androidTag}
                  </code>
                </div>
              </div>

              <div className="flex-shrink-0">
                {perm.status === 'granted' ? (
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-500/30">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Granted</span>
                  </span>
                ) : perm.action ? (
                  <button
                    onClick={perm.action}
                    className="text-[10px] font-bold text-black bg-cyan-400 hover:bg-cyan-300 px-3 py-1 rounded-full shadow-sm transition-colors"
                  >
                    Grant Access
                  </button>
                ) : (
                  <span className="text-[10px] font-semibold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                    Optional
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Close Button */}
        <div className="pt-2">
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-bold text-xs rounded-xl shadow-lg transition-all"
          >
            I Understand & Continue
          </button>
        </div>
      </div>
    </div>
  );
};
