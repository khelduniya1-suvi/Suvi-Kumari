import React from 'react';
import {
  Clock,
  Bell,
  CheckCircle2,
  Trash2,
  Play,
  Pause,
  RotateCcw,
  Youtube,
  Music,
  Plus,
} from 'lucide-react';
import { ActiveTimer, ActiveAlarm, ReminderItem } from '../types';

interface ActiveActionsPanelProps {
  timers: ActiveTimer[];
  alarms: ActiveAlarm[];
  reminders: ReminderItem[];
  currentMusicQuery: string | null;
  onToggleTimer: (id: string) => void;
  onResetTimer: (id: string) => void;
  onDeleteTimer: (id: string) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onStopMusic: () => void;
}

export const ActiveActionsPanel: React.FC<ActiveActionsPanelProps> = ({
  timers,
  alarms,
  reminders,
  currentMusicQuery,
  onToggleTimer,
  onResetTimer,
  onDeleteTimer,
  onToggleAlarm,
  onDeleteAlarm,
  onToggleReminder,
  onDeleteReminder,
  onStopMusic,
}) => {
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4" id="suvi-active-actions-panel">
      {/* YouTube Music Widget if active */}
      {currentMusicQuery && (
        <div className="bg-gradient-to-r from-red-950/60 to-slate-900 rounded-2xl p-4 border border-red-500/30 backdrop-blur-md">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-red-400 font-semibold text-xs uppercase tracking-wider">
              <Youtube className="w-4 h-4" />
              <span>Active YouTube Media Player</span>
            </div>
            <button
              onClick={onStopMusic}
              className="text-xs text-slate-400 hover:text-white px-2 py-0.5 rounded bg-slate-800"
            >
              Close
            </button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-white truncate max-w-[220px]">
                {currentMusicQuery}
              </div>
              <div className="text-xs text-slate-400">Streaming on Android MediaSession</div>
            </div>
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                currentMusicQuery
              )}`}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1 shadow-md transition-colors"
            >
              <Music className="w-3.5 h-3.5" />
              <span>Open in YouTube</span>
            </a>
          </div>
        </div>
      )}

      {/* Grid for Timers, Alarms, Reminders */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* 1. Timers */}
        <div className="bg-slate-900/80 rounded-2xl p-3.5 border border-slate-800 backdrop-blur-md space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <div className="flex items-center gap-1.5 text-amber-400">
              <Clock className="w-4 h-4" />
              <span>Active Timers ({timers.length})</span>
            </div>
          </div>

          {timers.length === 0 ? (
            <div className="text-[11px] text-slate-500 py-3 text-center">
              No active timers. Say "Set timer for 5 minutes".
            </div>
          ) : (
            <div className="space-y-2">
              {timers.map((timer) => (
                <div
                  key={timer.id}
                  className="flex items-center justify-between bg-slate-800/70 p-2.5 rounded-xl border border-slate-700/60"
                >
                  <div>
                    <div className="text-base font-mono font-bold text-amber-300">
                      {formatTime(timer.remainingSeconds)}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate max-w-[90px]">
                      {timer.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onToggleTimer(timer.id)}
                      className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200"
                    >
                      {timer.isRunning ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => onResetTimer(timer.id)}
                      className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-400"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteTimer(timer.id)}
                      className="p-1.5 rounded-lg bg-slate-700 hover:bg-rose-900/60 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Alarms */}
        <div className="bg-slate-900/80 rounded-2xl p-3.5 border border-slate-800 backdrop-blur-md space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <div className="flex items-center gap-1.5 text-cyan-400">
              <Clock className="w-4 h-4" />
              <span>Alarms ({alarms.length})</span>
            </div>
          </div>

          {alarms.length === 0 ? (
            <div className="text-[11px] text-slate-500 py-3 text-center">
              No alarms set. Say "Set alarm for 7 AM".
            </div>
          ) : (
            <div className="space-y-2">
              {alarms.map((alarm) => (
                <div
                  key={alarm.id}
                  className="flex items-center justify-between bg-slate-800/70 p-2.5 rounded-xl border border-slate-700/60"
                >
                  <div>
                    <div className="text-base font-mono font-bold text-cyan-300">{alarm.time}</div>
                    <div className="text-[10px] text-slate-400 truncate max-w-[100px]">
                      {alarm.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={alarm.enabled}
                      onChange={() => onToggleAlarm(alarm.id)}
                      className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-cyan-400"
                    />
                    <button
                      onClick={() => onDeleteAlarm(alarm.id)}
                      className="p-1 rounded text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Smart Reminders */}
        <div className="bg-slate-900/80 rounded-2xl p-3.5 border border-slate-800 backdrop-blur-md space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <div className="flex items-center gap-1.5 text-purple-400">
              <Bell className="w-4 h-4" />
              <span>Smart Reminders ({reminders.length})</span>
            </div>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-950/60 text-purple-300 border border-purple-800/40">
              No Spam
            </span>
          </div>

          {reminders.length === 0 ? (
            <div className="text-[11px] text-slate-500 py-3 text-center leading-relaxed">
              No active reminders. Say <span className="text-purple-300">"5 minute baad yaad dilana"</span> or <span className="text-purple-300">"30 second baad remind karna"</span>.
            </div>
          ) : (
            <div className="space-y-2">
              {reminders.map((rem) => {
                const isOverdue = rem.remainingSeconds <= 0 && !rem.completed;
                const m = Math.floor(Math.max(0, rem.remainingSeconds) / 60);
                const s = Math.max(0, rem.remainingSeconds) % 60;
                const countdownStr = `${m > 0 ? `${m}m ` : ''}${s}s`;

                return (
                  <div
                    key={rem.id}
                    className={`flex items-start justify-between bg-slate-800/70 p-2.5 rounded-xl border transition-all ${
                      rem.completed
                        ? 'opacity-50 border-slate-800'
                        : isOverdue
                        ? 'border-purple-500/80 bg-purple-950/20'
                        : 'border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-start gap-2 max-w-[80%]">
                      <button
                        onClick={() => onToggleReminder(rem.id)}
                        className="mt-0.5 text-slate-400 hover:text-emerald-400"
                        title={rem.completed ? 'Mark pending' : 'Mark completed'}
                      >
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            rem.completed ? 'text-emerald-400 fill-emerald-500/20' : 'text-slate-500'
                          }`}
                        />
                      </button>
                      <div>
                        <div
                          className={`text-xs font-medium text-slate-200 leading-snug ${
                            rem.completed ? 'line-through text-slate-500' : ''
                          }`}
                        >
                          {rem.text}
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {!rem.completed && (
                            <span className="text-[10px] font-mono font-bold text-purple-300 bg-purple-950/80 px-1.5 py-0.5 rounded border border-purple-800/50">
                              ⏱️ {countdownStr} left
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400">
                            {rem.isRecurring ? `🔁 Every ${rem.repeatIntervalMinutes}m` : `🔔 1-Time`}
                          </span>
                          {rem.completed && (
                            <span className="text-[10px] text-emerald-400 font-medium">✓ Delivered</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => onDeleteReminder(rem.id)}
                      className="p-1 text-slate-500 hover:text-rose-400 hover:bg-slate-700/60 rounded"
                      title="Cancel / Delete Reminder"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
