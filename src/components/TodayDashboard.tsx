import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  Trash2,
  Edit2,
  Plus,
  BookOpen,
  Sparkles,
  MessageSquare,
  FileText,
  ChevronRight,
  TrendingUp,
  Check,
  X,
} from 'lucide-react';
import { ReminderItem, QuickNote, ChatMessage, StudyProgress } from '../types';

interface TodayDashboardProps {
  reminders: ReminderItem[];
  quickNotes: QuickNote[];
  recentMessages: ChatMessage[];
  studyProgress: StudyProgress;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onAddReminder: (reminder: ReminderItem) => void;
  onUpdateQuickNote: (id: string, newText: string) => void;
  onDeleteQuickNote: (id: string) => void;
  onAddQuickNote: (note: QuickNote) => void;
  onOpenStudyMode: () => void;
  onOpenChat: () => void;
  ownerTitle?: string;
}

export const TodayDashboard: React.FC<TodayDashboardProps> = ({
  reminders,
  quickNotes,
  recentMessages,
  studyProgress,
  onToggleReminder,
  onDeleteReminder,
  onAddReminder,
  onUpdateQuickNote,
  onDeleteQuickNote,
  onAddQuickNote,
  onOpenStudyMode,
  onOpenChat,
  ownerTitle = 'Boss',
}) => {
  // Editing state for Quick Notes
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  // Inline add note
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [newNoteText, setNewNoteText] = useState('');

  // Inline add reminder
  const [isAddingReminder, setIsAddingReminder] = useState(false);
  const [newReminderTitle, setNewReminderTitle] = useState('');
  const [newReminderTime, setNewReminderTime] = useState('15'); // default 15 mins

  const handleStartEditNote = (note: QuickNote) => {
    setEditingNoteId(note.id);
    setEditingNoteText(note.text);
  };

  const handleSaveEditNote = (id: string) => {
    if (editingNoteText.trim()) {
      onUpdateQuickNote(id, editingNoteText.trim());
    }
    setEditingNoteId(null);
  };

  const handleCreateInlineNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    onAddQuickNote({
      id: `qnote_${Date.now()}`,
      text: newNoteText.trim(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    setNewNoteText('');
    setIsAddingNote(false);
  };

  const handleCreateInlineReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReminderTitle.trim()) return;
    const mins = parseInt(newReminderTime, 10) || 15;
    const durSecs = mins * 60;
    const triggerTs = Date.now() + durSecs * 1000;
    onAddReminder({
      id: `rem_${Date.now()}`,
      title: newReminderTitle.trim(),
      text: newReminderTitle.trim(),
      timeString: `In ${mins} minutes`,
      triggerTimestamp: triggerTs,
      remainingSeconds: durSecs,
      completed: false,
      createdAt: Date.now(),
    });
    setNewReminderTitle('');
    setIsAddingReminder(false);
  };

  // Filter today's reminders
  const activeReminders = reminders.filter((r) => !r.completed);
  const completedReminders = reminders.filter((r) => r.completed);

  // Filter recent messages (last 6, user and suvi exchanges)
  const displayMessages = recentMessages.slice(-6).reverse();

  return (
    <div className="space-y-5" id="suvi-today-dashboard">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900/90 to-cyan-950/40 rounded-3xl p-4 sm:p-6 border border-cyan-500/20 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono font-semibold uppercase tracking-wider mb-1">
            <Calendar className="w-4 h-4" />
            <span>Today at a Glance // {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Namaste {ownerTitle}! ☀️
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Aapke aaj ke reminders, active notes aur study goals ek hi jagah.
          </p>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <button
            onClick={onOpenStudyMode}
            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-sm"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Study Mode</span>
          </button>
          <button
            onClick={onOpenChat}
            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-sm"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>AI Chat</span>
          </button>
        </div>
      </div>

      {/* Main Grid: 2 columns on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column (7 cols): Today's Reminders & Quick Notes */}
        <div className="lg:col-span-7 space-y-5">
          {/* SECTION 1: Today's Reminders ⏰ */}
          <div className="bg-slate-900/90 rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-md space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-semibold text-white">
                  Today's Reminders
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  {activeReminders.length} Active
                </span>
              </div>
              <button
                onClick={() => setIsAddingReminder(!isAddingReminder)}
                className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAddingReminder ? 'Cancel' : 'Add Reminder'}</span>
              </button>
            </div>

            {/* Inline Reminder Input */}
            {isAddingReminder && (
              <form onSubmit={handleCreateInlineReminder} className="bg-slate-950 p-3 rounded-xl border border-blue-500/30 space-y-2">
                <input
                  type="text"
                  value={newReminderTitle}
                  onChange={(e) => setNewReminderTitle(e.target.value)}
                  placeholder="Reminder task (e.g. Kal subah 7 baje padhai)..."
                  autoFocus
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-400"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>Due in:</span>
                    <select
                      value={newReminderTime}
                      onChange={(e) => setNewReminderTime(e.target.value)}
                      className="bg-slate-900 border border-slate-800 text-xs text-slate-200 rounded px-2 py-1 focus:outline-none"
                    >
                      <option value="5">5 mins</option>
                      <option value="15">15 mins</option>
                      <option value="30">30 mins</option>
                      <option value="60">1 hour</option>
                      <option value="120">2 hours</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={!newReminderTitle.trim()}
                    className="px-3 py-1 bg-blue-500 hover:bg-blue-400 text-slate-950 text-xs font-semibold rounded-lg disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {/* Reminders List */}
            {reminders.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-500">
                Koi reminders scheduled nahi hain. "Add Reminder" dabaiye ya Suvi ko boliye "Suvi, 10 minute baad reminder lagao".
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1 scrollbar-none">
                {reminders.map((rem) => (
                  <div
                    key={rem.id}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                      rem.completed
                        ? 'bg-slate-950/40 border-slate-800/40 opacity-60'
                        : 'bg-slate-950/80 border-slate-800 hover:border-blue-500/30'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        onClick={() => onToggleReminder(rem.id)}
                        className="text-slate-400 hover:text-emerald-400 transition-colors flex-shrink-0"
                      >
                        {rem.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-500 hover:text-blue-400" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-medium truncate ${
                            rem.completed ? 'line-through text-slate-400' : 'text-slate-200'
                          }`}
                        >
                          {rem.title || rem.text}
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1.5 font-mono">
                          <span>{rem.timeString}</span>
                          {!rem.completed && rem.remainingSeconds > 0 && (
                            <span className="text-blue-400">
                              ({Math.ceil(rem.remainingSeconds / 60)}m left)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => onDeleteReminder(rem.id)}
                      className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors flex-shrink-0"
                      title="Delete reminder"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SECTION 2: Recent Notes 📝 */}
          <div className="bg-slate-900/90 rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-md space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-white">
                  Recent Notes
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {quickNotes.length} Saved
                </span>
              </div>
              <button
                onClick={() => setIsAddingNote(!isAddingNote)}
                className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1 font-medium transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAddingNote ? 'Cancel' : 'Add Note'}</span>
              </button>
            </div>

            {/* Inline Note Input */}
            {isAddingNote && (
              <form onSubmit={handleCreateInlineNote} className="bg-slate-950 p-3 rounded-xl border border-amber-500/30 space-y-2">
                <textarea
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="Quick note likhiye..."
                  rows={2}
                  autoFocus
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="submit"
                    disabled={!newNoteText.trim()}
                    className="px-3 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold rounded-lg disabled:opacity-50"
                  >
                    Save Note
                  </button>
                </div>
              </form>
            )}

            {/* Notes List */}
            {quickNotes.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-500">
                Koi notes nahi hain. Quick Note dabaiye ya boliye "Suvi, note karo ki kal assignment complete karna hai".
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1 scrollbar-none">
                {quickNotes.map((note) => (
                  <div
                    key={note.id}
                    className="p-3 bg-slate-950/80 border border-slate-800 hover:border-amber-500/30 rounded-xl space-y-1.5 transition-all"
                  >
                    {editingNoteId === note.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={editingNoteText}
                          onChange={(e) => setEditingNoteText(e.target.value)}
                          rows={2}
                          className="w-full bg-slate-900 border border-amber-500/40 rounded-lg p-2 text-xs text-slate-200 focus:outline-none"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setEditingNoteId(null)}
                            className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 hover:text-white"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSaveEditNote(note.id)}
                            className="text-[11px] px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 font-semibold flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="text-xs text-slate-200 break-words whitespace-pre-wrap leading-relaxed">
                          {note.text}
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-900">
                          <span>{new Date(note.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleStartEditNote(note)}
                              className="text-slate-400 hover:text-amber-400 p-1 rounded transition-colors"
                              title="Edit note"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => onDeleteQuickNote(note.id)}
                              className="text-slate-400 hover:text-rose-400 p-1 rounded transition-colors"
                              title="Delete note"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Study Progress & Recent Activity */}
        <div className="lg:col-span-5 space-y-5">
          {/* SECTION 3: Study Progress 📚 */}
          <div className="bg-slate-900/90 rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-md space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                <BookOpen className="w-4 h-4" />
                <span className="text-white">Study Progress</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {studyProgress.streakDays} Day Streak 🔥
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
                <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Attempted</div>
                <div className="text-lg font-bold text-white mt-0.5">{studyProgress.totalAttempted}</div>
              </div>
              <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
                <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Accuracy</div>
                <div className="text-lg font-bold text-emerald-400 mt-0.5">
                  {studyProgress.totalAttempted > 0
                    ? `${Math.round((studyProgress.correctCount / studyProgress.totalAttempted) * 100)}%`
                    : '100%'}
                </div>
              </div>
            </div>

            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-xs space-y-1">
              <div className="text-slate-400 text-[11px] font-medium">Selected Subject:</div>
              <div className="font-semibold text-slate-200">{studyProgress.selectedSubject}</div>
            </div>

            <button
              onClick={onOpenStudyMode}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Continue Study Mode &rarr;</span>
            </button>
          </div>

          {/* SECTION 4: Recent Conversation Activity 💬 */}
          <div className="bg-slate-900/90 rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-md space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
                <MessageSquare className="w-4 h-4" />
                <span className="text-white">Recent Activity</span>
              </div>
              <button
                onClick={onOpenChat}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-medium transition-colors"
              >
                Open Chat &rarr;
              </button>
            </div>

            {displayMessages.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-500">
                No recent conversation.
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1 scrollbar-none">
                {displayMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-2.5 rounded-xl text-xs space-y-1 ${
                      msg.sender === 'user'
                        ? 'bg-cyan-950/30 border border-cyan-500/20 text-cyan-200'
                        : 'bg-slate-950/80 border border-slate-800/80 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span>{msg.sender === 'user' ? `You (${ownerTitle})` : 'Suvi AI'}</span>
                      <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="line-clamp-2 text-slate-200 leading-snug">
                      {msg.text.replace(/[*#_`]/g, '')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
