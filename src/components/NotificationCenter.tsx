import React, { useState } from 'react';
import {
  Bell,
  MessageSquare,
  Mail,
  Youtube,
  Calendar,
  Volume2,
  Trash2,
  PlusCircle,
  ShieldCheck,
  CheckCheck,
} from 'lucide-react';
import { SimulatedNotification } from '../types';
import { generateUniqueId } from '../utils/idGenerator';

interface NotificationCenterProps {
  notifications: SimulatedNotification[];
  onReadAllNotifications: () => void;
  onClearNotifications: () => void;
  onAddSimulatedNotification: (notif: SimulatedNotification) => void;
  onReadSingle: (notif: SimulatedNotification) => void;
}

export const initialSimulatedNotifications: SimulatedNotification[] = [
  {
    id: 'n1',
    appName: 'WhatsApp',
    appPackage: 'com.whatsapp',
    title: 'Rohit Sharma (Project Lead)',
    text: 'Boss, server deployment is ready. Please review the build whenever free!',
    timeAgo: '2m ago',
    timestamp: Date.now() - 120000,
    read: false,
    icon: 'MessageSquare',
  },
  {
    id: 'n2',
    appName: 'Google Calendar',
    appPackage: 'com.google.android.calendar',
    title: 'Upcoming Meeting in 30 mins',
    text: 'Sync with AI Design team at 4:00 PM on Google Meet.',
    timeAgo: '15m ago',
    timestamp: Date.now() - 900000,
    read: false,
    icon: 'Calendar',
  },
  {
    id: 'n3',
    appName: 'Gmail',
    appPackage: 'com.google.android.gm',
    title: 'Google Cloud Platform',
    text: 'Your Cloud Run service deployment succeeded with 100% health check.',
    timeAgo: '1h ago',
    timestamp: Date.now() - 3600000,
    read: true,
    icon: 'Mail',
  },
  {
    id: 'n4',
    appName: 'YouTube',
    appPackage: 'com.google.android.youtube',
    title: 'Tech Channel Uploaded',
    text: 'Next Gen Android Voice AI & Gemini 3.7 Capabilities breakdown.',
    timeAgo: '3h ago',
    timestamp: Date.now() - 10800000,
    read: true,
    icon: 'Youtube',
  },
];

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  notifications,
  onReadAllNotifications,
  onClearNotifications,
  onAddSimulatedNotification,
  onReadSingle,
}) => {
  const [quickSender, setQuickSender] = useState('');
  const [quickMsg, setQuickMsg] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleCreateTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSender || !quickMsg) return;

    onAddSimulatedNotification({
      id: generateUniqueId('notif'),
      appName: 'WhatsApp',
      appPackage: 'com.whatsapp',
      title: quickSender,
      text: quickMsg,
      timeAgo: 'Just now',
      timestamp: Date.now(),
      read: false,
      icon: 'MessageSquare',
    });

    setQuickSender('');
    setQuickMsg('');
    setIsAdding(false);
  };

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'MessageSquare':
        return <MessageSquare className="w-4 h-4 text-green-400" />;
      case 'Calendar':
        return <Calendar className="w-4 h-4 text-cyan-400" />;
      case 'Mail':
        return <Mail className="w-4 h-4 text-red-400" />;
      case 'Youtube':
        return <Youtube className="w-4 h-4 text-red-500" />;
      default:
        return <Bell className="w-4 h-4 text-amber-400" />;
    }
  };

  return (
    <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 backdrop-blur-md space-y-4" id="suvi-notification-center">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Notification Listener & Reader
          </h3>
          {unreadCount > 0 && (
            <span className="bg-rose-500 text-white text-[10px] font-bold px-2 py-0.2 rounded-full">
              {unreadCount} new
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAdding(!isAdding)}
            className="text-[11px] text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg border border-slate-700 flex items-center gap-1 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5 text-cyan-400" />
            <span>Simulate Push</span>
          </button>

          <button
            onClick={onReadAllNotifications}
            disabled={!notifications.length}
            className="text-[11px] text-cyan-300 hover:text-cyan-200 bg-cyan-950/60 hover:bg-cyan-900/80 px-2.5 py-1 rounded-lg border border-cyan-500/30 flex items-center gap-1 transition-colors disabled:opacity-50"
          >
            <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>Read All Aloud</span>
          </button>
        </div>
      </div>

      {/* Add Custom Test Notification Form */}
      {isAdding && (
        <form onSubmit={handleCreateTest} className="bg-slate-800/70 p-3 rounded-xl border border-slate-700 space-y-2">
          <div className="text-xs font-semibold text-slate-300">Simulate Incoming Push Notification</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Sender / App (e.g. Rahul Sharma)"
              value={quickSender}
              onChange={(e) => setQuickSender(e.target.value)}
              className="bg-slate-900 text-xs px-3 py-1.5 rounded-lg border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
              required
            />
            <input
              type="text"
              placeholder="Message body (e.g. Call me when free)"
              value={quickMsg}
              onChange={(e) => setQuickMsg(e.target.value)}
              className="bg-slate-900 text-xs px-3 py-1.5 rounded-lg border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="text-xs text-slate-400 hover:text-slate-200 px-3 py-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="text-xs bg-cyan-500 hover:bg-cyan-400 text-black font-semibold px-3 py-1 rounded-lg"
            >
              Send Notification
            </button>
          </div>
        </form>
      )}

      {/* Notifications List */}
      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
        {notifications.length === 0 ? (
          <div className="text-center py-6 text-slate-500 text-xs">
            No notifications. You're all caught up!
          </div>
        ) : (
          notifications.map((notif) => (
            <div
              key={notif.id}
              className={`flex items-start justify-between gap-3 p-3 rounded-xl border transition-all ${
                notif.read
                  ? 'bg-slate-800/40 border-slate-800/60 opacity-70'
                  : 'bg-slate-800/80 border-cyan-500/30 shadow-sm'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center flex-shrink-0 border border-slate-700">
                  {getIcon(notif.icon)}
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-200">{notif.title}</span>
                    <span className="text-[10px] text-cyan-400 font-mono">({notif.appName})</span>
                    <span className="text-[10px] text-slate-500">• {notif.timeAgo}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{notif.text}</p>
                </div>
              </div>

              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => onReadSingle(notif)}
                  className="p-1.5 text-slate-400 hover:text-cyan-300 rounded-lg hover:bg-slate-700 transition-colors"
                  title="Read aloud with Suvi"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Info */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-800">
        <div className="flex items-center gap-1 text-emerald-400">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>NotificationListenerService Granted</span>
        </div>
        {notifications.length > 0 && (
          <button
            onClick={onClearNotifications}
            className="text-slate-400 hover:text-rose-400 flex items-center gap-1 transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear All</span>
          </button>
        )}
      </div>
    </div>
  );
};
