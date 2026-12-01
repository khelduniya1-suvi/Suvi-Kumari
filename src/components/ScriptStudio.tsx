import React, { useState } from 'react';
import {
  Youtube,
  Sparkles,
  Plus,
  Copy,
  Check,
  Trash2,
  Eye,
  Film,
  Video,
  Clock,
  Layers,
  Hash,
  Download,
  Search,
  X,
  Loader2,
  Tv,
  CheckCircle2,
  ChevronRight,
  Flame,
} from 'lucide-react';
import { YouTubeScript } from '../types';
import { generateUniqueId } from '../utils/idGenerator';

interface ScriptStudioProps {
  scripts: YouTubeScript[];
  onAddScript: (script: YouTubeScript) => void;
  onUpdateScript: (script: YouTubeScript) => void;
  onDeleteScript: (id: string) => void;
  ownerTitle?: string;
}

export const initialDefaultScripts: YouTubeScript[] = [
  {
    id: 'script_1',
    title: 'Top 5 AI Tools That Will Blow Your Mind (2026)',
    topic: 'Artificial Intelligence Tools',
    scriptType: 'long_form',
    targetDuration: '8 minutes',
    language: 'hinglish',
    hook: 'Agar aap aaj bhi AI ko sirf ChatGPT samajh rahe hain, toh aap 90% internet users se peeche chhoot rahe hain! Aaj mai aapko 5 aise AI tools dikhane wala hoon jo aapka 8 ghante ka kaam sirf 10 minute me khatam kar denge!',
    intro: 'Namaste dosto! Welcome back to the channel. In this video, we are breaking down 5 groundbreaking AI engines that will supercharge your daily workflow, automate tedious tasks, and save you countless hours.',
    bodySections: [
      {
        heading: 'Tool 1: Real-Time Multimodal Canvas AI',
        narration: 'Pehla tool hai dynamic multimodal canvas. Isme aap voice, image, aur code ko ek saath blend kar sakte hain with zero lag.',
        visualCue: 'Screen record of live canvas interacting with voice orb, fast zoom-in effect on generated results.'
      },
      {
        heading: 'Tool 2: Autonomous Research & Synthesis Agent',
        narration: 'Doosra tool hai deep research synthesizer. Yeh automatically 50+ papers aur articles padh kar aapko structured summary aur actionable takeaways de deta hai.',
        visualCue: 'Fast b-roll of data graphs converging into clean markdown bullet points.'
      },
      {
        heading: 'Tool 3: Studio Voice Clone & Real-Time Audio',
        narration: 'Teesra tool real-time low latency voice interaction provide karta hai without robotic artifacts.',
        visualCue: 'Audio waveform oscillating in rhythm with the speaker narration.'
      }
    ],
    outro: 'Toh yeh the top AI tools. Inme se aapka sabse favorite tool kaunsa laga, mujhe comments me zaroor batana!',
    cta: 'Agar video informative lagi ho toh video ko LIKE karein, channel ko SUBSCRIBE karein aur bell icon dabana mat bhoolna!',
    suggestedTitles: [
      'Top 5 Secret AI Tools You Must Use in 2026! 🔥',
      'How to 10X Your Productivity with AI (Hindi Masterclass)',
      'Stop Wasting Time: 5 AI Tools That Do The Work For You',
      'The Ultimate AI Toolkit in 2026 (Step-by-Step Guide)',
      'From 8 Hours to 10 Minutes: Next-Gen AI Tools'
    ],
    description: `In this video, we explore the top 5 game-changing AI tools of 2026 that will automate your workflow, coding, research, and creative tasks.\n\n⏱️ Timestamps:\n00:00 - Shocking Hook\n00:45 - Tool 1: Multimodal Canvas\n02:30 - Tool 2: Deep Research Agent\n05:15 - Tool 3: Studio Voice Engine\n07:10 - Outro & Bonus Tip\n\n#AITools #ArtificialIntelligence #Tech2026 #Productivity #HindiTech`,
    tags: ['#AITools', '#TechTrends', '#Productivity', '#AI2026', '#Automation', '#HindiTutorial'],
    thumbnailTextIdeas: ['10X FASTER!', 'STOP DOING THIS', 'SECRET AI 2026'],
    fullMarkdown: `# Top 5 AI Tools (2026) - YouTube Script\n\n**Hook**: Agar aap aaj bhi AI ko sirf ChatGPT samajh rahe hain, toh aap 90% internet users se peeche chhoot rahe hain!\n\n**Intro**: Namaste dosto! In this video we explore 5 revolutionary tools...\n\n### Main Sections\n- Tool 1: Multimodal Canvas\n- Tool 2: Deep Research Agent\n- Tool 3: Studio Voice Clone\n\n**Outro**: Video pasand aayi toh LIKE aur SUBSCRIBE karein!`,
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'script_2',
    title: 'Secret Study Rule 80/20 (Pareto Principle)',
    topic: 'Study Hack',
    scriptType: 'shorts',
    targetDuration: '60 seconds',
    language: 'hinglish',
    hook: 'Kya aap din me 10 ghante padhte hain fir bhi marks average aate hain? Yeh ek rule aapka exam score 90%+ le ja sakta hai!',
    intro: 'Isko bolte hain 80/20 Rule yani Pareto Principle.',
    bodySections: [
      {
        heading: 'The 80/20 Breakdown',
        narration: 'Aapke exam ka 80% paper syllabus ke sirf 20% high-weightage topics se banta hai. In 20% topics ko master karlo, baaki sab secondary hai!',
        visualCue: 'Fast text animation on screen: 80% MARKS = 20% EFFORT with glowing green highlight.'
      }
    ],
    outro: 'Smart study beats hard study every single time.',
    cta: 'Save this reel for your exam revision & follow for daily study hacks!',
    suggestedTitles: [
      'How to Score 90%+ Studying Less (80/20 Rule) #Shorts',
      'The Only Study Hack You Need for Exams 🚀',
      'Stop Studying 10 Hours a Day! Do This Instead'
    ],
    description: `Master the 80/20 Pareto principle for competitive exams and study smarter in 2026. #Shorts #StudyHacks #ExamTips`,
    tags: ['#Shorts', '#StudyHacks', '#ExamTips', '#ParetoPrinciple', '#StudentMotivation'],
    thumbnailTextIdeas: ['STUDY LESS', 'SCORE 95%+', 'SECRET HACK'],
    fullMarkdown: `# 80/20 Study Hack - YouTube Shorts Script\n\n**Hook**: 10 ghante padhne ke baad bhi marks nahi aa rahe? Ye trick dekho!\n\n**Body**: 80% marks syllabus ke 20% core topics se aate hain.\n\n**CTA**: Follow for more hacks!`,
    createdAt: Date.now() - 86400000 * 1,
  }
];

export const ScriptStudio: React.FC<ScriptStudioProps> = ({
  scripts,
  onAddScript,
  onUpdateScript,
  onDeleteScript,
  ownerTitle = 'Boss',
}) => {
  const [filterType, setFilterType] = useState<'all' | 'long_form' | 'shorts'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeScript, setActiveScript] = useState<YouTubeScript | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  // Generator State
  const [genTopic, setGenTopic] = useState('');
  const [genType, setGenType] = useState<'long_form' | 'shorts'>('long_form');
  const [genDuration, setGenDuration] = useState('8 minutes');
  const [genLanguage, setGenLanguage] = useState<'hinglish' | 'hindi' | 'english'>('hinglish');
  const [genGuidelines, setGenGuidelines] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredScripts = scripts.filter((s) => {
    const matchesType = filterType === 'all' || s.scriptType === filterType;
    const matchesSearch =
      searchQuery === '' ||
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.topic.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesType && matchesSearch;
  });

  const handleGenerateScript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genTopic.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: genTopic.trim(),
          scriptType: genType,
          targetDuration: genDuration,
          language: genLanguage,
          additionalInstructions: genGuidelines,
          ownerTitle,
        }),
      });

      if (!res.ok) {
        throw new Error(`Server status: ${res.status}`);
      }

      const data = await res.json();

      const newScript: YouTubeScript = {
        id: generateUniqueId('script'),
        title: data.title || `${genTopic} — YouTube Script`,
        topic: data.topic || genTopic,
        scriptType: (data.scriptType as any) || genType,
        targetDuration: data.targetDuration || genDuration,
        language: data.language || genLanguage,
        hook: data.hook || `Attention-grabbing hook for ${genTopic}`,
        intro: data.intro || `Welcome back to the channel! Today we cover ${genTopic}.`,
        bodySections: Array.isArray(data.bodySections)
          ? data.bodySections
          : [
              {
                heading: 'Core Concept',
                narration: `Detailed breakdown of ${genTopic}`,
                visualCue: 'Show relevant demo & high-contrast graphics on screen',
              },
            ],
        outro: data.outro || `That's the complete breakdown of ${genTopic}!`,
        cta: data.cta || 'Like, comment your thoughts, and subscribe for more insights!',
        suggestedTitles: Array.isArray(data.suggestedTitles)
          ? data.suggestedTitles
          : [`${genTopic} Explained (Complete Guide)`],
        description: data.description || `Complete guide to ${genTopic}. Subscribe for more!`,
        tags: Array.isArray(data.tags) ? data.tags : ['#YouTube', '#Tutorial', '#HindiTech'],
        thumbnailTextIdeas: Array.isArray(data.thumbnailTextIdeas)
          ? data.thumbnailTextIdeas
          : [`${genTopic.toUpperCase()}`, 'MUST WATCH', 'PRO SECRETS'],
        fullMarkdown:
          data.fullMarkdown ||
          `# ${genTopic} Script\n\n**Hook**: ${data.hook}\n\n**Intro**: ${data.intro}`,
        createdAt: Date.now(),
      };

      onAddScript(newScript);
      setIsGenerating(false);
      setGenTopic('');
      setActiveScript(newScript);
    } catch (err: any) {
      console.error('Error generating script:', err);
      // Resilient local generator fallback
      const fallbackScript: YouTubeScript = {
        id: generateUniqueId('script'),
        title: `${genTopic} — High Retention Script`,
        topic: genTopic,
        scriptType: genType,
        targetDuration: genDuration,
        language: genLanguage,
        hook: `Agar aap ${genTopic} ko lekar serious hain, toh agle ${genDuration} aapka game change kar denge!`,
        intro: `Namaste dosto! Aaj hum deep-dive karenge ${genTopic} ke top frameworks aur practical strategies me.`,
        bodySections: [
          {
            heading: 'Step 1: The Core Foundation',
            narration: `${genTopic} ko effectively implement karne ke liye pehla rule hai simplicity.`,
            visualCue: 'Zoom-in visual transition with bold typography overlay on screen.',
          },
          {
            heading: 'Step 2: Pro Execution Strategy',
            narration: `Is step me hum advanced optimization tips discuss karenge jo results ko double kar dengi.`,
            visualCue: 'Step-by-step graphic list appearing one by one with subtle sound effects.',
          },
        ],
        outro: `Yeh tha ${genTopic} ka complete breakdown.`,
        cta: 'Comment karke bataiye aapka favorite point kaunsa tha! Channel ko subscribe karna na bhoolein!',
        suggestedTitles: [
          `${genTopic}: The Ultimate 2026 Masterclass 🔥`,
          `How to Master ${genTopic} Fast (Hindi Guide)`,
          `Don't Ignore ${genTopic}! Pro Breakdown`,
        ],
        description: `Everything you need to know about ${genTopic}. Subscribe for daily high-value tech tutorials!`,
        tags: ['#Tech', '#Tutorial', '#YouTubeTips', '#Hindi', genTopic.replace(/\s+/g, '')],
        thumbnailTextIdeas: [`${genTopic.toUpperCase()}`, '10X GROWTH', 'WATCH THIS!'],
        fullMarkdown: `# ${genTopic} Script\n\n**Hook**: Agar aap ${genTopic} ko lekar serious hain...\n\n**Outro**: Video pasand aayi toh like karein!`,
        createdAt: Date.now(),
      };

      onAddScript(fallbackScript);
      setIsGenerating(false);
      setGenTopic('');
      setActiveScript(fallbackScript);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(label);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const handleDownload = (script: YouTubeScript) => {
    const content = `${script.title}\n\n` +
      `TYPE: ${script.scriptType.toUpperCase()} (${script.targetDuration})\n` +
      `LANGUAGE: ${script.language}\n\n` +
      `--- HOOK ---\n${script.hook}\n\n` +
      `--- INTRO ---\n${script.intro}\n\n` +
      `--- BODY SECTIONS ---\n` +
      script.bodySections
        .map((s, idx) => `[Section ${idx + 1}: ${s.heading}]\nNarration: ${s.narration}\nVisual Cue: ${s.visualCue}\n`)
        .join('\n') +
      `\n--- OUTRO & CTA ---\n${script.outro}\nCTA: ${script.cta}\n\n` +
      `--- SUGGESTED VIRAL TITLES ---\n${script.suggestedTitles.map((t) => `• ${t}`).join('\n')}\n\n` +
      `--- DESCRIPTION & TIMESTAMPS ---\n${script.description}\n\n` +
      `--- TAGS ---\n${script.tags.join(' ')}\n\n` +
      `--- THUMBNAIL TEXT IDEAS ---\n${script.thumbnailTextIdeas.map((th) => `[${th}]`).join(' | ')}`;

    const element = document.createElement('a');
    const file = new Blob([content], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `${script.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="space-y-4" id="suvi-script-studio">
      {/* Header & Controls */}
      <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 backdrop-blur-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <Youtube className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>YouTube & Shorts Script Studio</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-medium">
                  {scripts.length} {scripts.length === 1 ? 'Script' : 'Scripts'}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Craft viral hooks, visual cues, SEO descriptions, tags, and thumbnail concepts.
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsGenerating(true)}
            className="px-3.5 py-1.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-red-600/20 flex items-center gap-1.5 transition-all self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate New Script</span>
          </button>
        </div>

        {/* Search & Tabs */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search scripts by title, topic, or tags..."
              className="w-full bg-slate-950/70 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-red-500/50"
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

          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilterType('all')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                filterType === 'all'
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                  : 'bg-slate-950/50 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              All Scripts ({scripts.length})
            </button>
            <button
              onClick={() => setFilterType('long_form')}
              className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                filterType === 'long_form'
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                  : 'bg-slate-950/50 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Long-Form (8-15 min)</span>
            </button>
            <button
              onClick={() => setFilterType('shorts')}
              className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                filterType === 'shorts'
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                  : 'bg-slate-950/50 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>Shorts / Reels (60s)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Script List Grid */}
      {filteredScripts.length === 0 ? (
        <div className="bg-slate-900/60 rounded-2xl p-8 border border-slate-800 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mx-auto">
            <Film className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-200">No Scripts Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {searchQuery
              ? `No scripts matching "${searchQuery}".`
              : `Ask Suvi "Write a YouTube script on AI tools" or create one with the generator!`}
          </p>
          <button
            onClick={() => setIsGenerating(true)}
            className="px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-300 text-xs font-semibold rounded-xl border border-red-500/30 inline-flex items-center gap-2 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate Script Now</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredScripts.map((script) => (
            <div
              key={script.id}
              className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 hover:border-red-500/40 transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-md flex items-center gap-1 ${
                        script.scriptType === 'shorts'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-red-500/20 text-red-300 border border-red-500/30'
                      }`}
                    >
                      {script.scriptType === 'shorts' ? '⚡ Shorts' : '🎬 Long Form'}
                    </span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{script.targetDuration}</span>
                    </span>
                  </div>

                  <button
                    onClick={() => onDeleteScript(script.id)}
                    title="Delete Script"
                    className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-950/40 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <h3
                  onClick={() => setActiveScript(script)}
                  className="text-sm font-bold text-white hover:text-red-400 cursor-pointer transition-colors line-clamp-1 mb-1.5"
                >
                  {script.title}
                </h3>

                {/* Hook preview */}
                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 mb-3">
                  <div className="text-[10px] font-bold text-red-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                    <span>🎯 Hook Preview:</span>
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-2 italic">
                    "{script.hook}"
                  </p>
                </div>

                {/* Tags preview */}
                <div className="flex flex-wrap gap-1 mb-3">
                  {script.tags.slice(0, 3).map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-[10px] bg-slate-950 px-2 py-0.5 rounded text-slate-400 border border-slate-800"
                    >
                      {tag}
                    </span>
                  ))}
                  {script.suggestedTitles.length > 0 && (
                    <span className="text-[10px] bg-slate-800/60 px-2 py-0.5 rounded text-slate-300">
                      {script.suggestedTitles.length} Titles
                    </span>
                  )}
                </div>
              </div>

              {/* Card Footer */}
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/80 text-xs">
                <span className="text-[11px] text-slate-500">
                  {new Date(script.createdAt).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(script.hook, `hook_${script.id}`)}
                    className="text-slate-400 hover:text-white flex items-center gap-1 text-[11px]"
                  >
                    {copiedSection === `hook_${script.id}` ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>Copy Hook</span>
                  </button>
                  <button
                    onClick={() => setActiveScript(script)}
                    className="px-3 py-1 bg-red-600/20 hover:bg-red-600/30 text-red-300 font-semibold rounded-lg border border-red-500/30 flex items-center gap-1 transition-colors text-[11px]"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Open Studio</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Script Studio Modal View */}
      {activeScript && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-500/20 text-red-400 flex items-center justify-center">
                  <Youtube className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-red-500/20 text-red-300">
                      {activeScript.scriptType === 'shorts' ? 'Shorts (60s)' : 'Long Form'}
                    </span>
                    <span className="text-xs text-slate-400">⏱️ {activeScript.targetDuration}</span>
                  </div>
                  <h2 className="text-sm font-bold text-white truncate max-w-[400px]">
                    {activeScript.title}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleCopy(activeScript.fullMarkdown || activeScript.hook, 'full_md')}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 flex items-center gap-1 transition-colors"
                >
                  {copiedSection === 'full_md' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy All</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => handleDownload(activeScript)}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 flex items-center gap-1 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .TXT</span>
                </button>
                <button
                  onClick={() => setActiveScript(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Studio Body Tabs/Sections */}
            <div className="p-5 overflow-y-auto space-y-5 bg-slate-900/90 text-sm">
              {/* Section 1: Viral Hook */}
              <div className="bg-red-950/30 border border-red-500/30 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-red-400" />
                    <span>Viral Opening Hook (First 5-10 Seconds)</span>
                  </span>
                  <button
                    onClick={() => handleCopy(activeScript.hook, 'hook_modal')}
                    className="text-xs text-red-300 hover:text-white flex items-center gap-1"
                  >
                    {copiedSection === 'hook_modal' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>Copy Hook</span>
                  </button>
                </div>
                <p className="text-sm font-medium text-slate-100 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-red-500/20">
                  "{activeScript.hook}"
                </p>
              </div>

              {/* Section 2: Intro */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    🎬 Video Introduction & Context
                  </span>
                  <button
                    onClick={() => handleCopy(activeScript.intro, 'intro_modal')}
                    className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    {copiedSection === 'intro_modal' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-3 rounded-xl">
                  {activeScript.intro}
                </p>
              </div>

              {/* Section 3: Body Sections with Narration + Visual Cues */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <Layers className="w-4 h-4 text-cyan-400" />
                  <span>Main Content Breakdown (Narration + Visual Cues)</span>
                </h3>

                <div className="space-y-3">
                  {activeScript.bodySections.map((sec, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-cyan-400">
                          {idx + 1}. {sec.heading}
                        </span>
                        <button
                          onClick={() => handleCopy(`${sec.narration}\n\nVisual: ${sec.visualCue}`, `sec_${idx}`)}
                          className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                        >
                          {copiedSection === `sec_${idx}` ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>Copy Section</span>
                        </button>
                      </div>

                      {/* Dialogue */}
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase font-semibold mb-1">
                          🎙️ Spoken Narration / Dialogue:
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed bg-slate-900/80 p-3 rounded-xl">
                          {sec.narration}
                        </p>
                      </div>

                      {/* Visual Cue */}
                      {sec.visualCue && (
                        <div>
                          <div className="text-[10px] text-amber-400 uppercase font-semibold mb-1">
                            🎥 Visual Directions / B-Roll Cue:
                          </div>
                          <p className="text-xs text-amber-200/90 leading-relaxed bg-amber-950/30 p-2.5 rounded-xl border border-amber-500/20">
                            {sec.visualCue}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 4: Outro & CTA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-300 uppercase">🏁 Outro</span>
                  <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-2.5 rounded-xl">
                    {activeScript.outro}
                  </p>
                </div>
                <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-2xl p-3.5 space-y-1.5">
                  <span className="text-[11px] font-bold text-emerald-400 uppercase">📢 Call To Action</span>
                  <p className="text-xs text-emerald-200/90 leading-relaxed bg-slate-900/60 p-2.5 rounded-xl border border-emerald-500/20">
                    {activeScript.cta}
                  </p>
                </div>
              </div>

              {/* Section 5: Viral Title Concepts & Thumbnail Ideas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Titles */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300 uppercase">
                      🔥 5 High-CTR Title Ideas
                    </span>
                    <button
                      onClick={() => handleCopy(activeScript.suggestedTitles.join('\n'), 'titles_modal')}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      {copiedSection === 'titles_modal' ? 'Copied' : 'Copy All'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {activeScript.suggestedTitles.map((t, idx) => (
                      <div
                        key={idx}
                        onClick={() => handleCopy(t, `title_${idx}`)}
                        className="text-xs text-slate-200 p-2 rounded-lg bg-slate-900/70 hover:bg-slate-800 border border-slate-800 cursor-pointer flex items-center justify-between group"
                      >
                        <span className="truncate mr-2">{idx + 1}. {t}</span>
                        <Copy className="w-3 h-3 opacity-0 group-hover:opacity-100 text-slate-400" />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Thumbnail Text Ideas & Tags */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div>
                    <span className="text-xs font-bold text-slate-300 uppercase block mb-1.5">
                      🎨 Thumbnail Text Ideas
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeScript.thumbnailTextIdeas.map((th, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold"
                        >
                          "{th}"
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-slate-300 uppercase">🏷️ Tags & Hashtags</span>
                      <button
                        onClick={() => handleCopy(activeScript.tags.join(' '), 'tags_modal')}
                        className="text-xs text-slate-400 hover:text-white"
                      >
                        {copiedSection === 'tags_modal' ? 'Copied' : 'Copy Tags'}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {activeScript.tags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded bg-slate-900 text-slate-400 text-[10px] border border-slate-800"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 6: SEO Description */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300 uppercase">
                    📝 Ready YouTube Description (With Timestamps)
                  </span>
                  <button
                    onClick={() => handleCopy(activeScript.description, 'desc_modal')}
                    className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    {copiedSection === 'desc_modal' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>Copy Description</span>
                  </button>
                </div>
                <div className="text-xs text-slate-300 whitespace-pre-wrap font-mono bg-slate-900/80 p-3 rounded-xl max-h-40 overflow-y-auto">
                  {activeScript.description}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Script Generator Modal */}
      {isGenerating && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-red-500/40 rounded-2xl w-full max-w-lg shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-red-400">
                <Sparkles className="w-5 h-5" />
                <h3 className="text-sm font-bold text-white">Suvi AI YouTube Script Generator</h3>
              </div>
              <button
                onClick={() => setIsGenerating(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateScript} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Video Topic or Title <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={genTopic}
                  onChange={(e) => setGenTopic(e.target.value)}
                  placeholder="e.g. 5 AI tools that automate your job, SSC CGL Maths Strategy..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Script Type</label>
                  <select
                    value={genType}
                    onChange={(e) => {
                      const t = e.target.value as any;
                      setGenType(t);
                      if (t === 'shorts') setGenDuration('60 seconds');
                      else setGenDuration('8 minutes');
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-red-500"
                  >
                    <option value="long_form">Long Form (8-15 min)</option>
                    <option value="shorts">Shorts / Reels (60 sec)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Target Duration</label>
                  <select
                    value={genDuration}
                    onChange={(e) => setGenDuration(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-red-500"
                  >
                    {genType === 'shorts' ? (
                      <>
                        <option value="30 seconds">30 seconds (Ultra fast)</option>
                        <option value="60 seconds">60 seconds (Standard Shorts)</option>
                        <option value="90 seconds">90 seconds (Reels max)</option>
                      </>
                    ) : (
                      <>
                        <option value="5 minutes">5 minutes (Fast pacing)</option>
                        <option value="8 minutes">8 minutes (High retention standard)</option>
                        <option value="12 minutes">12 minutes (Deep dive)</option>
                        <option value="20 minutes">20 minutes (Masterclass)</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Language Style</label>
                  <select
                    value={genLanguage}
                    onChange={(e) => setGenLanguage(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-red-500"
                  >
                    <option value="hinglish">Hinglish (Natural & Popular)</option>
                    <option value="hindi">Pure Hindi</option>
                    <option value="english">English</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Target Audience</label>
                  <input
                    type="text"
                    value={genGuidelines}
                    onChange={(e) => setGenGuidelines(e.target.value)}
                    placeholder="e.g. Students, Tech Enthusiasts, Beginners"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-2.5 bg-red-950/40 border border-red-500/30 rounded-xl text-red-300 text-xs">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsGenerating(false)}
                  className="px-3 py-2 bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading || !genTopic.trim()}
                  className="px-4 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 disabled:opacity-50 shadow-lg shadow-red-600/20"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating Script for {ownerTitle}...</span>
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
    </div>
  );
};
