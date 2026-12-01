import React from 'react';
import {
  Youtube,
  MessageSquare,
  Chrome,
  Camera,
  Settings,
  Music,
  MapPin,
  Phone,
  Clock,
  Calculator,
  Mail,
  Image,
  ExternalLink,
} from 'lucide-react';
import { AppShortcut } from '../types';

interface AppLauncherGridProps {
  onLaunchApp: (app: AppShortcut) => void;
}

export const defaultAppShortcuts: AppShortcut[] = [
  {
    id: 'youtube',
    name: 'YouTube',
    packageName: 'com.google.android.youtube',
    webUrl: 'https://www.youtube.com',
    intentUri: 'vnd.youtube:',
    iconName: 'Youtube',
    category: 'media',
    color: 'bg-red-500/10 text-red-400 border-red-500/20 hover:border-red-500/50',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    packageName: 'com.whatsapp',
    webUrl: 'https://web.whatsapp.com',
    intentUri: 'whatsapp://send',
    iconName: 'MessageSquare',
    category: 'social',
    color: 'bg-green-500/10 text-green-400 border-green-500/20 hover:border-green-500/50',
  },
  {
    id: 'chrome',
    name: 'Chrome',
    packageName: 'com.android.chrome',
    webUrl: 'https://www.google.com',
    intentUri: 'googlechrome://',
    iconName: 'Chrome',
    category: 'tools',
    color: 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:border-amber-500/50',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    packageName: 'com.spotify.music',
    webUrl: 'https://open.spotify.com',
    intentUri: 'spotify:',
    iconName: 'Music',
    category: 'media',
    color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:border-emerald-500/50',
  },
  {
    id: 'maps',
    name: 'Maps',
    packageName: 'com.google.android.apps.maps',
    webUrl: 'https://maps.google.com',
    intentUri: 'geo:0,0',
    iconName: 'MapPin',
    category: 'tools',
    color: 'bg-blue-500/10 text-blue-400 border-blue-500/20 hover:border-blue-500/50',
  },
  {
    id: 'phone',
    name: 'Phone',
    packageName: 'com.google.android.dialer',
    webUrl: 'tel:',
    intentUri: 'tel:',
    iconName: 'Phone',
    category: 'system',
    color: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20 hover:border-cyan-500/50',
  },
  {
    id: 'camera',
    name: 'Camera',
    packageName: 'com.android.camera',
    webUrl: '#',
    intentUri: 'android.media.action.IMAGE_CAPTURE',
    iconName: 'Camera',
    category: 'media',
    color: 'bg-purple-500/10 text-purple-400 border-purple-500/20 hover:border-purple-500/50',
  },
  {
    id: 'settings',
    name: 'Settings',
    packageName: 'com.android.settings',
    webUrl: '#',
    intentUri: 'android.settings.SETTINGS',
    iconName: 'Settings',
    category: 'system',
    color: 'bg-slate-500/10 text-slate-300 border-slate-500/20 hover:border-slate-500/50',
  },
  {
    id: 'clock',
    name: 'Clock',
    packageName: 'com.google.android.deskclock',
    webUrl: '#',
    intentUri: 'android.intent.action.SHOW_ALARMS',
    iconName: 'Clock',
    category: 'tools',
    color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 hover:border-indigo-500/50',
  },
  {
    id: 'calculator',
    name: 'Calculator',
    packageName: 'com.google.android.calculator',
    webUrl: 'https://www.google.com/search?q=calculator',
    intentUri: 'android.intent.action.MAIN',
    iconName: 'Calculator',
    category: 'tools',
    color: 'bg-orange-500/10 text-orange-400 border-orange-500/20 hover:border-orange-500/50',
  },
  {
    id: 'gmail',
    name: 'Gmail',
    packageName: 'com.google.android.gm',
    webUrl: 'https://mail.google.com',
    intentUri: 'mailto:',
    iconName: 'Mail',
    category: 'social',
    color: 'bg-red-500/10 text-red-300 border-red-500/20 hover:border-red-500/50',
  },
  {
    id: 'gallery',
    name: 'Photos',
    packageName: 'com.google.android.apps.photos',
    webUrl: 'https://photos.google.com',
    intentUri: 'android.intent.action.VIEW',
    iconName: 'Image',
    category: 'media',
    color: 'bg-teal-500/10 text-teal-300 border-teal-500/20 hover:border-teal-500/50',
  },
];

const renderIcon = (name: string) => {
  switch (name) {
    case 'Youtube':
      return <Youtube className="w-5 h-5" />;
    case 'MessageSquare':
      return <MessageSquare className="w-5 h-5" />;
    case 'Chrome':
      return <Chrome className="w-5 h-5" />;
    case 'Music':
      return <Music className="w-5 h-5" />;
    case 'MapPin':
      return <MapPin className="w-5 h-5" />;
    case 'Phone':
      return <Phone className="w-5 h-5" />;
    case 'Camera':
      return <Camera className="w-5 h-5" />;
    case 'Settings':
      return <Settings className="w-5 h-5" />;
    case 'Clock':
      return <Clock className="w-5 h-5" />;
    case 'Calculator':
      return <Calculator className="w-5 h-5" />;
    case 'Mail':
      return <Mail className="w-5 h-5" />;
    case 'Image':
      return <Image className="w-5 h-5" />;
    default:
      return <ExternalLink className="w-5 h-5" />;
  }
};

export const AppLauncherGrid: React.FC<AppLauncherGridProps> = ({ onLaunchApp }) => {
  return (
    <div className="space-y-3" id="suvi-app-launcher">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Android App Drawer & Intents
        </h3>
        <span className="text-[11px] text-cyan-400 font-mono">12 Connected Apps</span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
        {defaultAppShortcuts.map((app) => (
          <button
            key={app.id}
            onClick={() => onLaunchApp(app)}
            className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all duration-200 group active:scale-95 ${app.color}`}
          >
            <div className="mb-1.5 transition-transform group-hover:scale-110">
              {renderIcon(app.iconName)}
            </div>
            <span className="text-xs font-medium text-slate-200">{app.name}</span>
            <span className="text-[9px] text-slate-400 opacity-60 group-hover:opacity-100 truncate max-w-full">
              {app.packageName.split('.').pop()}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
