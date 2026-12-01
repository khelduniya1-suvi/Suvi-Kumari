import React from 'react';
import { Activity, Sparkles, X, ShieldCheck } from 'lucide-react';

interface TaskContextBarProps {
  currentTask: string | null;
  silenceSeconds?: number;
  onClearTask: () => void;
  onAskContext: () => void;
}

export const TaskContextBar: React.FC<TaskContextBarProps> = ({
  currentTask,
  onClearTask,
  onAskContext,
}) => {
  if (!currentTask) return null;

  return (
    <div
      className="bg-gradient-to-r from-slate-900/95 via-cyan-950/40 to-slate-900/95 border border-cyan-500/30 rounded-2xl p-3 shadow-md flex items-center justify-between gap-3 text-xs"
      id="suvi-active-task-context-bar"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 flex-shrink-0">
          <Activity className="w-4 h-4 text-cyan-400" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase font-bold tracking-wider text-cyan-400">
              Active Context:
            </span>
            <span className="font-semibold text-slate-100 truncate">{currentTask}</span>
          </div>
          <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
            <span className="flex items-center gap-1 text-slate-400">
              <ShieldCheck className="w-3 h-3 text-cyan-400" />
              <span>Quiet Memory Active • No unprompted interruptions</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          onClick={onAskContext}
          className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-[11px] font-medium transition-colors flex items-center gap-1 active:scale-95"
          title="Ask Suvi about current context"
        >
          <Sparkles className="w-3 h-3" />
          <span className="hidden sm:inline">Recall</span>
        </button>
        <button
          onClick={onClearTask}
          className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
          title="Clear active context"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

