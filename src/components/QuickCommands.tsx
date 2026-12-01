import React from 'react';
import {
  Radio,
  Sparkles,
  MessageSquare,
  Clock,
  Bell,
  Flashlight,
  Battery,
  Music,
  Compass,
  Smile,
  ShieldCheck,
} from 'lucide-react';

interface QuickCommandsProps {
  onSelectCommand: (cmd: string) => void;
  ownerTitle?: string;
}

export const QuickCommands: React.FC<QuickCommandsProps> = ({
  onSelectCommand,
  ownerTitle = 'Boss',
}) => {
  const categories = [
    {
      title: 'Smart Reminders (No Spam • Explicit Only)',
      items: [
        { label: '5 minute baad yaad dilana', icon: <Bell className="w-3.5 h-3.5 text-purple-400" /> },
        { label: '30 second baad yaad dilana', icon: <Clock className="w-3.5 h-3.5 text-cyan-400" /> },
        { label: '7 minute baad remind karna', icon: <Bell className="w-3.5 h-3.5 text-purple-300" /> },
        { label: 'Har 30 minute baad yaad dilana', icon: <Clock className="w-3.5 h-3.5 text-sky-400" /> },
        { label: 'Cancel reminder', icon: <ShieldCheck className="w-3.5 h-3.5 text-rose-400" /> },
      ],
    },
    {
      title: 'Popular Voice Commands',
      items: [
        { label: 'Open YouTube', icon: <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> },
        { label: 'Open WhatsApp', icon: <MessageSquare className="w-3.5 h-3.5 text-sky-400" /> },
        { label: 'Play Arijit Singh Songs', icon: <Music className="w-3.5 h-3.5 text-cyan-300" /> },
        { label: 'Set timer for 5 minutes', icon: <Clock className="w-3.5 h-3.5 text-blue-400" /> },
      ],
    },
    {
      title: 'Device & Hindi/Hinglish Voice',
      items: [
        { label: `Kya haal hai ${ownerTitle}?`, icon: <Smile className="w-3.5 h-3.5 text-cyan-400" /> },
        { label: 'Torch on karo', icon: <Flashlight className="w-3.5 h-3.5 text-sky-300" /> },
        { label: 'Check battery status', icon: <Battery className="w-3.5 h-3.5 text-cyan-300" /> },
        { label: 'Read my notifications', icon: <Bell className="w-3.5 h-3.5 text-sky-400" /> },
        { label: 'Who is your Boss?', icon: <ShieldCheck className="w-3.5 h-3.5 text-blue-400" /> },
      ],
    },
  ];

  return (
    <div className="space-y-2.5 py-1" id="suvi-quick-commands-panel">
      {categories.map((cat, idx) => (
        <div key={idx} className="space-y-1.5">
          <div className="text-[11px] font-mono font-semibold tracking-wider text-cyan-500/80 uppercase px-1 flex items-center gap-1.5">
            <Radio className="w-3 h-3 text-cyan-400" />
            <span>{cat.title}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {cat.items.map((item, itemIdx) => (
              <button
                key={itemIdx}
                onClick={() => onSelectCommand(item.label)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-cyan-950/90 text-slate-200 hover:text-cyan-200 border border-cyan-900/40 hover:border-cyan-400/60 text-xs transition-all shadow-sm active:scale-95"
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
