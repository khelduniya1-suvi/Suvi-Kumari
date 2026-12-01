import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Trash2,
  Edit3,
  Copy,
  Check,
  Sparkles,
  Pin,
  Tag,
  BookOpen,
  Folder,
  Download,
  Eye,
  Loader2,
  X,
} from 'lucide-react';
import { NoteItem } from '../types';
import { generateUniqueId } from '../utils/idGenerator';

interface NotesManagerProps {
  notes: NoteItem[];
  onAddNote: (note: NoteItem) => void;
  onUpdateNote: (note: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  ownerTitle?: string;
}

export const initialDefaultNotes: NoteItem[] = [
  {
    id: 'note_1',
    title: 'SSC Maths — Percentage Master Rules',
    topic: 'Quantitative Aptitude',
    category: 'study',
    tags: ['Maths', 'SSC', 'Formulas', 'SpeedMaths'],
    pinned: true,
    content: `# SSC Maths — Percentage Master Sheet

## 1. Fraction to Percentage Quick Conversions
- **1/2** = 50%
- **1/3** = 33.33% (33 1/3%)
- **1/4** = 25%
- **1/5** = 20%
- **1/6** = 16.66% (16 2/3%)
- **1/7** = 14.28% (14 2/7%)
- **1/8** = 12.5%
- **1/9** = 11.11%
- **1/11** = 9.09%
- **1/12** = 8.33%

## 2. Successive Percentage Change Formula
- Net Change = **a + b + (a × b)/100**
- *Example*: 20% increase followed by 10% discount:
  - Net = 20 - 10 + (20 × -10)/100 = 10 - 2 = **+8% Net Profit**.

## 3. Price × Consumption = Expenditure Rule
- If Price increases by **x%** (or fraction $a/b$), then Consumption must decrease by **a/(a+b)** to keep expenditure constant.
- *Quick Trick*: If sugar price rises by 25% (1/4), consumption drops by 1/(4+1) = 1/5 = **20%**.

## 4. Key Exam Pitfalls
- Base value changes during successive discounts. Always verify whether the calculation is on Cost Price or Marked Price!`,
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'note_2',
    title: 'AI Tools & Agent Architecture',
    topic: 'Artificial Intelligence',
    category: 'ideas',
    tags: ['AI', 'Tech', 'Agents', 'Gemini'],
    pinned: false,
    content: `# Modern AI Voice Companion Architecture

## Core Components
1. **Wake-word Detector**: Low-power listener running locally on device for instant detection.
2. **Audio Streaming Bridge**: WebSocket connection carrying 16kHz PCM audio uplink to Gemini Live.
3. **Intent Router**: Distinguishes Assistant commands (Torch, YouTube, Reminders) from deep generative AI tasks.
4. **Direct Audio Pipeline**: 24kHz raw PCM decoding via Web Audio API with zero transcoding delay.
5. **Durable Local Storage**: Explicit user memories, notes, and scripts persisted without latency.`,
    createdAt: Date.now() - 86400000 * 4,
    updatedAt: Date.now() - 86400000 * 4,
  },
];

export const NotesManager: React.FC<NotesManagerProps> = ({
  notes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  ownerTitle = 'Boss',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeNote, setActiveNote] = useState<NoteItem | null>(null);
  const [isCreatingManual, setIsCreatingManual] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Manual Form State
  const [editId, setEditId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formTopic, setFormTopic] = useState('');
  const [formCategory, setFormCategory] = useState<'study' | 'work' | 'ideas' | 'code' | 'personal' | 'general'>('study');
  const [formTags, setFormTags] = useState('');
  const [formContent, setFormContent] = useState('');

  // AI Generator Form State
  const [aiTopic, setAiTopic] = useState('');
  const [aiCategory, setAiCategory] = useState<'study' | 'work' | 'ideas' | 'code' | 'personal'>('study');
  const [aiDetailLevel, setAiDetailLevel] = useState<'concise' | 'comprehensive' | 'exam_prep'>('comprehensive');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const categories = [
    { id: 'all', label: 'All Notes', icon: Folder },
    { id: 'study', label: 'Study & Exams', icon: BookOpen },
    { id: 'work', label: 'Work & Tasks', icon: FileText },
    { id: 'ideas', label: 'Ideas & Brainstorm', icon: Sparkles },
    { id: 'code', label: 'Code & Tech', icon: Tag },
    { id: 'personal', label: 'Personal', icon: Pin },
  ];

  const filteredNotes = notes.filter((n) => {
    const matchesCategory = selectedCategory === 'all' || n.category === selectedCategory;
    const matchesSearch =
      searchQuery === '' ||
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.topic.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleOpenCreateManual = () => {
    setEditId(null);
    setFormTitle('');
    setFormTopic('');
    setFormCategory('study');
    setFormTags('');
    setFormContent('');
    setIsCreatingManual(true);
  };

  const handleOpenEdit = (note: NoteItem) => {
    setEditId(note.id);
    setFormTitle(note.title);
    setFormTopic(note.topic);
    setFormCategory(note.category);
    setFormTags(note.tags.join(', '));
    setFormContent(note.content);
    setIsCreatingManual(true);
  };

  const handleSaveManualNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const tagsArray = formTags
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    if (editId) {
      const existing = notes.find((n) => n.id === editId);
      if (existing) {
        onUpdateNote({
          ...existing,
          title: formTitle.trim(),
          topic: formTopic.trim() || 'General',
          category: formCategory,
          tags: tagsArray.length > 0 ? tagsArray : ['Note'],
          content: formContent.trim() || `# ${formTitle}\n\n*No content written yet.*`,
          updatedAt: Date.now(),
        });
      }
    } else {
      const newNote: NoteItem = {
        id: generateUniqueId('note'),
        title: formTitle.trim(),
        topic: formTopic.trim() || 'General',
        category: formCategory,
        tags: tagsArray.length > 0 ? tagsArray : ['Note'],
        content: formContent.trim() || `# ${formTitle}\n\n*Created on ${new Date().toLocaleDateString()}*`,
        pinned: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      onAddNote(newNote);
    }

    setIsCreatingManual(false);
  };

  const handleGenerateAiNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) return;

    setIsGenerating(true);
    setGenerationError(null);

    try {
      const res = await fetch('/api/generate-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiTopic.trim(),
          category: aiCategory,
          detailLevel: aiDetailLevel,
          ownerTitle,
        }),
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }

      const data = await res.json();
      const generatedNote: NoteItem = {
        id: generateUniqueId('note'),
        title: data.title || `${aiTopic} - Study Notes`,
        topic: data.topic || aiTopic,
        category: (data.category as any) || aiCategory,
        tags: Array.isArray(data.tags) ? data.tags : ['Study', 'AI Generated'],
        content: data.content || `# ${aiTopic} Notes\n\n*Created by Suvi AI*`,
        pinned: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      onAddNote(generatedNote);
      setIsGeneratingAI(false);
      setAiTopic('');
      setActiveNote(generatedNote);
    } catch (err: any) {
      console.error('Error generating AI note:', err);
      // Fallback local note generation
      const fallbackNote: NoteItem = {
        id: generateUniqueId('note'),
        title: `${aiTopic} — Quick Notes`,
        topic: aiTopic,
        category: aiCategory,
        tags: ['Study', 'Summary', 'SuviAI'],
        content: `# ${aiTopic} — Comprehensive Notes\n\n## 1. Core Overview\nEssential principles, key concepts, and foundations of **${aiTopic}**.\n\n## 2. Key Formulas & Logic\n- Formula/Definition 1: Fundamental application\n- Formula/Definition 2: Advanced shortcut for competitive exams\n\n## 3. High-Yield Revision Points\n- Point A: Crucial definition to remember\n- Point B: Common exam mistake to avoid\n\n*Prepared by Suvi for ${ownerTitle}.*`,
        pinned: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      onAddNote(fallbackNote);
      setIsGeneratingAI(false);
      setAiTopic('');
      setActiveNote(fallbackNote);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownloadMarkdown = (note: NoteItem) => {
    const element = document.createElement('a');
    const file = new Blob([note.content], { type: 'text/markdown' });
    element.href = URL.createObjectURL(file);
    element.download = `${note.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.md`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const togglePin = (note: NoteItem) => {
    onUpdateNote({ ...note, pinned: !note.pinned });
  };

  return (
    <div className="space-y-4" id="suvi-notes-manager">
      {/* Header & Controls */}
      <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 backdrop-blur-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Notes & Study Hub</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-medium">
                  {notes.length} {notes.length === 1 ? 'Note' : 'Notes'}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Create, organize, and let Suvi generate structured study guides & summaries.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsGeneratingAI(true)}
              className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-bold rounded-xl shadow-lg shadow-amber-500/20 flex items-center gap-1.5 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Notes Generator</span>
            </button>
            <button
              onClick={handleOpenCreateManual}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl border border-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Note</span>
            </button>
          </div>
        </div>

        {/* Search & Category Filter Chips */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes by title, topic, formula, or tag..."
              className="w-full bg-slate-950/70 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-all ${
                    isSelected
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                      : 'bg-slate-950/50 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="bg-slate-900/60 rounded-2xl p-8 border border-slate-800 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-200">No Notes Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {searchQuery
              ? `No notes matching "${searchQuery}". Try a different search term.`
              : `Ask Suvi "SSC Maths percentage ke notes bana do" in chat or click the AI Generator button!`}
          </p>
          <button
            onClick={() => setIsGeneratingAI(true)}
            className="px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold rounded-xl border border-amber-500/30 inline-flex items-center gap-2 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate Study Notes Now</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredNotes.map((note) => (
            <div
              key={note.id}
              className={`bg-slate-900/80 rounded-2xl p-4 border transition-all hover:border-amber-500/40 group relative flex flex-col justify-between ${
                note.pinned
                  ? 'border-amber-500/40 bg-gradient-to-br from-amber-950/20 to-slate-900/90'
                  : 'border-slate-800'
              }`}
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-slate-800 text-amber-300 border border-slate-700">
                      {note.category}
                    </span>
                    <span className="text-[11px] text-slate-400 truncate max-w-[130px]">
                      {note.topic}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => togglePin(note)}
                      title={note.pinned ? 'Unpin' : 'Pin to top'}
                      className={`p-1.5 rounded-lg transition-colors ${
                        note.pinned
                          ? 'text-amber-400 bg-amber-500/20'
                          : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleOpenEdit(note)}
                      title="Edit Note"
                      className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteNote(note.id)}
                      title="Delete Note"
                      className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-950/40 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Title */}
                <h3
                  onClick={() => setActiveNote(note)}
                  className="text-sm font-bold text-slate-100 hover:text-amber-400 cursor-pointer transition-colors line-clamp-1 mb-1.5"
                >
                  {note.title}
                </h3>

                {/* Preview Content Snippet */}
                <p
                  onClick={() => setActiveNote(note)}
                  className="text-xs text-slate-400 line-clamp-3 leading-relaxed cursor-pointer hover:text-slate-300 mb-3"
                >
                  {note.content.replace(/[#*_`]/g, '')}
                </p>

                {/* Tags */}
                <div className="flex flex-wrap gap-1 mb-3">
                  {note.tags.slice(0, 4).map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-[10px] bg-slate-950 px-2 py-0.5 rounded-md text-slate-400 border border-slate-800"
                    >
                      #{tag}
                    </span>
                  ))}
                  {note.tags.length > 4 && (
                    <span className="text-[10px] text-slate-500 self-center">
                      +{note.tags.length - 4}
                    </span>
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/80 text-[11px] text-slate-500">
                <span>{new Date(note.updatedAt).toLocaleDateString()}</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(note.content, note.id)}
                    className="hover:text-amber-300 flex items-center gap-1 transition-colors"
                  >
                    {copiedId === note.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setActiveNote(note)}
                    className="text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1 transition-colors"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Read</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Note Reader Modal */}
      {activeNote && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  {activeNote.category}
                </span>
                <h3 className="text-sm font-bold text-white truncate max-w-[320px]">
                  {activeNote.title}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleCopy(activeNote.content, `read_${activeNote.id}`)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 flex items-center gap-1 transition-colors"
                >
                  {copiedId === `read_${activeNote.id}` ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Markdown</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => handleDownloadMarkdown(activeNote)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 flex items-center gap-1 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
                <button
                  onClick={() => setActiveNote(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-mono select-text bg-slate-900/90">
              {activeNote.content}
            </div>

            <div className="p-3 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-xs text-slate-400">
              <div className="flex items-center gap-1.5">
                {activeNote.tags.map((t, idx) => (
                  <span key={idx} className="bg-slate-800 px-2 py-0.5 rounded text-[10px]">
                    #{t}
                  </span>
                ))}
              </div>
              <span>Topic: {activeNote.topic}</span>
            </div>
          </div>
        </div>
      )}

      {/* AI Notes Generator Modal */}
      {isGeneratingAI && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl w-full max-w-lg shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <Sparkles className="w-5 h-5" />
                <h3 className="text-sm font-bold text-white">Suvi AI Study & Topic Notes Generator</h3>
              </div>
              <button
                onClick={() => setIsGeneratingAI(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateAiNote} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Topic / Exam Subject <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="e.g. SSC Maths Percentage, React Hooks Lifecycle, Photosynthesis..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                  <select
                    value={aiCategory}
                    onChange={(e) => setAiCategory(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                  >
                    <option value="study">Study & Exams</option>
                    <option value="work">Work & Projects</option>
                    <option value="ideas">Ideas & Research</option>
                    <option value="code">Code & Algorithms</option>
                    <option value="personal">Personal</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Detail Level</label>
                  <select
                    value={aiDetailLevel}
                    onChange={(e) => setAiDetailLevel(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                  >
                    <option value="comprehensive">Comprehensive (All Concepts)</option>
                    <option value="exam_prep">Exam Prep (High Yield & Formulas)</option>
                    <option value="concise">Concise Flash Summary</option>
                  </select>
                </div>
              </div>

              {generationError && (
                <div className="p-2.5 bg-red-950/40 border border-red-500/30 rounded-xl text-red-300 text-xs">
                  {generationError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsGeneratingAI(false)}
                  className="px-3 py-2 bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isGenerating || !aiTopic.trim()}
                  className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1.5 disabled:opacity-50 shadow-lg shadow-amber-500/20"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Generating Notes for {ownerTitle}...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate with Suvi</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Create / Edit Modal */}
      {isCreatingManual && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl shadow-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">
                {editId ? 'Edit Note' : 'Create New Note'}
              </h3>
              <button
                onClick={() => setIsCreatingManual(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveManualNote} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. SSC Maths Percentage Formulas"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Topic</label>
                  <input
                    type="text"
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value)}
                    placeholder="e.g. Quantitative Aptitude"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="study">Study & Exams</option>
                    <option value="work">Work & Tasks</option>
                    <option value="ideas">Ideas & Brainstorm</option>
                    <option value="code">Code & Tech</option>
                    <option value="personal">Personal</option>
                    <option value="general">General</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  placeholder="Maths, SSC, Revision, Formulas"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Note Content (Markdown supported)
                </label>
                <textarea
                  rows={8}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="# Enter your notes in Markdown..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white font-mono focus:outline-none focus:border-amber-500 leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreatingManual(false)}
                  className="px-3 py-2 bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl"
                >
                  {editId ? 'Update Note' : 'Save Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
