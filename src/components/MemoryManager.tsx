import React, { useState } from 'react';
import {
  Brain,
  Plus,
  Trash2,
  ShieldCheck,
  Heart,
  Sparkles,
  Search,
  Check,
  AlertTriangle,
  Lock,
  Tag,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { UserMemory } from '../types';
import { generateUniqueId } from '../utils/idGenerator';
import { CORE_PERMANENT_MEMORIES } from '../services/memoryService';

interface MemoryManagerProps {
  memories: UserMemory[];
  onAddMemory: (memory: UserMemory) => void;
  onDeleteMemory: (id: string) => void;
  onClearAllMemories?: () => void;
  onResetDefaults?: () => void;
  ownerName: string;
  ownerTitle?: string;
}

export const MemoryManager: React.FC<MemoryManagerProps> = ({
  memories,
  onAddMemory,
  onDeleteMemory,
  onClearAllMemories,
  onResetDefaults,
  ownerName,
  ownerTitle = 'Boss',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [category, setCategory] = useState<'preference' | 'personal' | 'routine' | 'contact'>(
    'preference'
  );
  const [isAdding, setIsAdding] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim() || !value.trim()) return;

    onAddMemory({
      id: generateUniqueId('mem'),
      key: key.trim(),
      value: value.trim(),
      category,
      timestamp: Date.now(),
      isPermanent: false,
      source: 'explicit_user_request',
    });

    setKey('');
    setValue('');
    setIsAdding(false);
  };

  const filteredMemories = memories.filter(
    (m) =>
      searchQuery === '' ||
      m.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.value.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 backdrop-blur-md space-y-4" id="suvi-memory-manager">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <span>Permanent & Context Memory Bank</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-medium font-mono">
                {memories.length} Memories
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Preserves Boss's identity, communication style, and explicit memories across sessions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onResetDefaults && (
            <button
              onClick={onResetDefaults}
              className="text-[11px] text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 rounded-xl border border-slate-700 flex items-center gap-1 transition-colors"
              title="Reset core permanent memories to defaults"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          )}

          {memories.length > 0 && onClearAllMemories && (
            <button
              onClick={() => setShowClearConfirm(true)}
              className="text-[11px] text-red-400 hover:text-red-300 bg-red-950/40 hover:bg-red-900/60 px-2.5 py-1.5 rounded-xl border border-red-500/30 flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Extra</span>
            </button>
          )}

          <button
            onClick={() => setIsAdding(!isAdding)}
            className="text-[11px] text-purple-300 hover:text-purple-200 bg-purple-950/60 hover:bg-purple-900/80 px-3 py-1.5 rounded-xl border border-purple-500/30 flex items-center gap-1.5 transition-colors font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Memory</span>
          </button>
        </div>
      </div>

      {/* Clear Confirmation Modal */}
      {showClearConfirm && (
        <div className="bg-red-950/50 border border-red-500/40 p-3.5 rounded-xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-red-300">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span>Clear custom user memories? Core permanent memories will be preserved.</span>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={() => {
                onClearAllMemories && onClearAllMemories();
                setShowClearConfirm(false);
              }}
              className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg"
            >
              Clear Custom Memories
            </button>
            <button
              onClick={() => setShowClearConfirm(false)}
              className="px-3 py-1 bg-slate-800 text-slate-300 text-xs font-semibold rounded-lg hover:bg-slate-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Search Filter */}
      {memories.length > 0 && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved memories..."
            className="w-full bg-slate-950/70 border border-slate-800 rounded-xl pl-8 pr-4 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500/50"
          />
        </div>
      )}

      {/* Add Memory Form */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="What to remember (e.g. Favorite Tea)"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
            <input
              type="text"
              placeholder="Detail (e.g. Ginger tea with cardamom)"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as any)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
            >
              <option value="preference">Preference / Likes</option>
              <option value="personal">Personal Fact</option>
              <option value="routine">Daily Routine</option>
              <option value="contact">Important Contact</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1 text-xs text-slate-400 hover:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3.5 py-1 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold rounded-lg transition-colors shadow-sm"
            >
              Save Memory
            </button>
          </div>
        </form>
      )}

      {/* Memories List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {filteredMemories.length === 0 ? (
          <div className="col-span-2 text-center py-6 text-slate-500 text-xs">
            {searchQuery ? 'No memories matching search.' : 'No memories saved yet. Say "Suvi, remember this..." to save.'}
          </div>
        ) : (
          filteredMemories.map((mem) => {
            const isPermanent = mem.isPermanent || mem.id.startsWith('core_');
            return (
              <div
                key={mem.id}
                className={`p-3 rounded-xl border flex items-start justify-between gap-2 group transition-all ${
                  isPermanent
                    ? 'bg-slate-950/80 border-purple-500/30'
                    : 'bg-slate-950/50 border-slate-800/80 hover:border-purple-500/40'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                      {mem.category}
                    </span>
                    {isPermanent && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" /> Permanent Core
                      </span>
                    )}
                    <h4 className="text-xs font-semibold text-slate-200">{mem.key}</h4>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed break-words">{mem.value}</p>
                  <div className="text-[10px] text-slate-500 font-mono">
                    {new Date(mem.timestamp).toLocaleDateString()}
                  </div>
                </div>

                {!isPermanent && (
                  <button
                    onClick={() => onDeleteMemory(mem.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 transition-all rounded flex-shrink-0"
                    title="Delete this memory"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Security Guarantee */}
      <div className="flex items-center gap-2 p-2.5 bg-slate-950/60 rounded-xl border border-slate-800 text-[11px] text-slate-400">
        <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
        <span>Owner: <strong className="text-white">{ownerName}</strong> (addressed as <strong className="text-purple-300">{ownerTitle}</strong>). Permanent memories survive app restarts and future conversations.</span>
      </div>
    </div>
  );
};
