import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  FileEdit,
  Clock,
  BookOpen,
  Plus,
  Check,
  X,
  Sparkles,
  Calendar,
} from 'lucide-react';
import { QuickNote, ReminderItem } from '../types';
import { generateUniqueId } from '../utils/idGenerator';

interface QuickActionsBarProps {
  isListening: boolean;
  onToggleVoice: () => void;
  onAddQuickNote: (note: QuickNote) => void;
  onAddReminder: (reminder: ReminderItem) => void;
  onOpenStudyMode: () => void;
  onOpenTodayDashboard?: () => void;
  ownerTitle?: string;
}

export const QuickActionsBar: React.FC<QuickActionsBarProps> = ({
  isListening,
  onToggleVoice,
  onAddQuickNote,
  onAddReminder,
  onOpenStudyMode,
  onOpenTodayDashboard,
  ownerTitle = 'Boss',
}) => {
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);

  // Note form state
  const [noteText, setNoteText] = useState('');

  // Reminder form state
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDate, setReminderDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [reminderTime, setReminderTime] = useState(() => {
    const d = new Date(Date.now() + 30 * 60 * 1000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;

    const newNote: QuickNote = {
      id: generateUniqueId('qnote'),
      text: noteText.trim(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    onAddQuickNote(newNote);
    setNoteText('');
    setShowNoteModal(false);
  };

  const handleSaveReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderTitle.trim()) return;

    // Calculate trigger timestamp based on date and time
    let triggerTimestamp = Date.now() + 15 * 60 * 1000;
    try {
      const [year, month, day] = reminderDate.split('-').map(Number);
      const [hours, minutes] = reminderTime.split(':').map(Number);
      const targetDate = new Date(year, month - 1, day, hours, minutes, 0);
      const diff = targetDate.getTime() - Date.now();
      if (diff > 0) {
        triggerTimestamp = targetDate.getTime();
      }
    } catch {}

    const remainingSecs = Math.max(10, Math.round((triggerTimestamp - Date.now()) / 1000));
    const timeString = `${reminderDate} @ ${reminderTime}`;

    const newReminder: ReminderItem = {
      id: generateUniqueId('rem'),
      title: reminderTitle.trim(),
      text: reminderTitle.trim(),
      date: reminderDate,
      time: reminderTime,
      timeString,
      triggerTimestamp,
      remainingSeconds: remainingSecs,
      completed: false,
      isRecurring: false,
      repeatIntervalMinutes: 0,
      totalRepeatsDone: 0,
      createdAt: Date.now(),
    };

    onAddReminder(newReminder);
    setReminderTitle('');
    setShowReminderModal(false);
  };

  return (
    <div className="w-full" id="suvi-quick-actions-area">
      <div className="bg-slate-900/95 border border-slate-800/90 rounded-2xl p-2.5 sm:p-3 shadow-lg backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 mb-2 px-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span className="tracking-wide uppercase text-[11px] text-cyan-300 font-mono">
              Quick Actions
            </span>
          </div>
          {onOpenTodayDashboard && (
            <button
              onClick={onOpenTodayDashboard}
              className="text-[11px] text-cyan-400 hover:text-cyan-300 font-medium flex items-center gap-1 transition-colors"
            >
              <span>Today Dashboard &rarr;</span>
            </button>
          )}
        </div>

        {/* 4 Action Buttons: Ask Suvi 🎙️, Quick Note 📝, Reminder ⏰, Study Now 📚 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* 1. Ask Suvi 🎙️ - Reuses existing microphone and voice pipeline */}
          <button
            id="qa-ask-suvi-btn"
            onClick={onToggleVoice}
            className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all border shadow-sm ${
              isListening
                ? 'bg-rose-600/90 hover:bg-rose-500 text-white border-rose-400 animate-pulse shadow-rose-900/40'
                : 'bg-slate-800/80 hover:bg-cyan-950/40 text-cyan-200 hover:text-white border-cyan-500/30 hover:border-cyan-400'
            }`}
          >
            {isListening ? (
              <MicOff className="w-4 h-4 text-white flex-shrink-0" />
            ) : (
              <Mic className="w-4 h-4 text-cyan-400 flex-shrink-0" />
            )}
            <span className="truncate">{isListening ? 'Listening...' : 'Ask Suvi 🎙️'}</span>
          </button>

          {/* 2. Quick Note 📝 */}
          <button
            id="qa-quick-note-btn"
            onClick={() => setShowNoteModal(true)}
            className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-slate-800/80 hover:bg-amber-950/40 text-amber-200 hover:text-white border border-amber-500/30 hover:border-amber-400 transition-all shadow-sm"
          >
            <FileEdit className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span className="truncate">Quick Note 📝</span>
          </button>

          {/* 3. Reminder ⏰ */}
          <button
            id="qa-reminder-btn"
            onClick={() => setShowReminderModal(true)}
            className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-slate-800/80 hover:bg-blue-950/40 text-blue-200 hover:text-white border border-blue-500/30 hover:border-blue-400 transition-all shadow-sm"
          >
            <Clock className="w-4 h-4 text-blue-400 flex-shrink-0" />
            <span className="truncate">Reminder ⏰</span>
          </button>

          {/* 4. Study Now 📚 */}
          <button
            id="qa-study-btn"
            onClick={onOpenStudyMode}
            className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-slate-800/80 hover:bg-emerald-950/40 text-emerald-200 hover:text-white border border-emerald-500/30 hover:border-emerald-400 transition-all shadow-sm"
          >
            <BookOpen className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span className="truncate">Study Now 📚</span>
          </button>
        </div>
      </div>

      {/* Quick Note Modal */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                <FileEdit className="w-4 h-4" />
                <span>Quick Note for {ownerTitle} 📝</span>
              </div>
              <button
                onClick={() => setShowNoteModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNote} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1 font-medium">
                  Type note (or use mic command "Suvi, note karo...")
                </label>
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="e.g. Kal assignment complete karna hai..."
                  rows={4}
                  autoFocus
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNoteModal(false)}
                  className="px-3 py-1.5 rounded-xl text-xs text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!noteText.trim()}
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 disabled:pointer-events-none flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Note</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reminder Modal */}
      {showReminderModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-blue-400 font-semibold text-sm">
                <Clock className="w-4 h-4" />
                <span>Set Scheduled Reminder ⏰</span>
              </div>
              <button
                onClick={() => setShowReminderModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveReminder} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1 font-medium">
                  Reminder Title / Task
                </label>
                <input
                  type="text"
                  value={reminderTitle}
                  onChange={(e) => setReminderTitle(e.target.value)}
                  placeholder="e.g. Kal subah 7 baje padhai..."
                  autoFocus
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    Date
                  </label>
                  <input
                    type="date"
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-xs text-slate-200 focus:outline-none focus:border-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    Time
                  </label>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-xs text-slate-200 focus:outline-none focus:border-blue-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReminderModal(false)}
                  className="px-3 py-1.5 rounded-xl text-xs text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!reminderTitle.trim()}
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold text-slate-950 bg-blue-400 hover:bg-blue-300 disabled:opacity-50 disabled:pointer-events-none flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Set Reminder</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
