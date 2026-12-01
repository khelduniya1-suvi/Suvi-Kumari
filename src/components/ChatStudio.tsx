import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  Copy,
  Check,
  RotateCcw,
  Bot,
  User,
  Trash2,
  FileText,
  Youtube,
  Brain,
  Bell,
  Clock,
  ExternalLink,
  Zap,
  MessageSquare,
  ArrowRight,
  Sliders,
  ChevronDown,
  Compass,
} from 'lucide-react';
import { ChatMessage, SuviMode, ActiveTab } from '../types';

interface ChatStudioProps {
  messages: ChatMessage[];
  currentMode: SuviMode;
  onToggleMode: (mode: SuviMode) => void;
  onSendMessage: (text: string) => void;
  onSpeakText: (text: string) => void;
  onClearChat: () => void;
  isListening: boolean;
  isSpeaking: boolean;
  onToggleVoice: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  ownerTitle?: string;
  ownerName?: string;
}

export const ChatStudio: React.FC<ChatStudioProps> = ({
  messages,
  currentMode,
  onToggleMode,
  onSendMessage,
  onSpeakText,
  onClearChat,
  isListening,
  isSpeaking,
  onToggleVoice,
  onNavigateTab,
  ownerTitle = 'Boss',
  ownerName = 'Ritesh',
}) => {
  const [inputText, setInputText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const suggestions = [
    { label: '🎬 AI YouTube Script', text: 'Write an 8-minute Hinglish YouTube script on top AI productivity tools with hooks and b-roll cues.' },
    { label: '📝 SSC Maths Notes', text: 'Make comprehensive study notes with shortcut formulas on SSC Maths Percentage.' },
    { label: '💡 Explain Step-by-Step', text: 'Explain how Transformers and Attention Mechanism work step-by-step for a beginner.' },
    { label: '⏱️ 5 Min Timer', text: '5 minute ka timer laga do' },
    { label: '🔦 Torch Toggle', text: 'Torch on kar do' },
    { label: '🧠 Save Memory', text: 'Yaad rakhna mera favorite coffee cappuccino hai bina sugar ke.' },
  ];

  return (
    <div className="flex flex-col h-[75vh] bg-slate-950/80 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden backdrop-blur-md" id="suvi-chat-studio">
      {/* Top Bar */}
      <div className="p-3.5 border-b border-slate-800/80 bg-slate-900/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-bold text-white">Suvi AI Companion</h3>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <p className="text-[10px] text-slate-400">Dedicated assistant for {ownerTitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Dual Mode Switcher */}
          <div className="bg-slate-950 p-0.5 rounded-xl border border-slate-800 flex items-center">
            <button
              onClick={() => onToggleMode('assistant')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all ${
                currentMode === 'assistant'
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>Assistant</span>
            </button>
            <button
              onClick={() => onToggleMode('ai_chat')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all ${
                currentMode === 'ai_chat'
                  ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>AI Chat</span>
            </button>
          </div>

          <button
            onClick={() => onNavigateTab('history')}
            title="View Permanent Chat History"
            className="p-1.5 text-slate-400 hover:text-cyan-300 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1 text-[11px] border border-slate-800 px-2"
          >
            <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">History</span>
          </button>

          <button
            onClick={onClearChat}
            title="Start New Conversation"
            className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-400 shadow-lg shadow-cyan-500/10">
              <Sparkles className="w-7 h-7 animate-pulse" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-white">
                Namaste {ownerTitle}! How can I help you right now?
              </h2>
              <p className="text-xs text-slate-400 max-w-sm">
                Ask me to write YouTube scripts, make exam study notes, explain topics, open apps, or manage your day.
              </p>
            </div>

            {/* Quick Prompt Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg pt-2">
              {suggestions.slice(0, 4).map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => onSendMessage(s.text)}
                  className="p-2.5 bg-slate-900/90 hover:bg-slate-850 hover:border-cyan-500/40 border border-slate-800 rounded-xl text-left transition-all group"
                >
                  <div className="text-[11px] font-bold text-cyan-400 group-hover:text-cyan-300 mb-0.5">
                    {s.label}
                  </div>
                  <div className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                    {s.text}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isSuvi = msg.sender === 'suvi';
            const isSystem = msg.sender === 'system';
            const msgKey = msg.id || `chat_${index}_${msg.timestamp}`;

            if (isSystem) {
              return (
                <div key={msgKey} className="flex justify-center my-1.5">
                  <span className="text-[10px] bg-slate-900 text-slate-400 px-3 py-1 rounded-full border border-slate-800">
                    {msg.text}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={msgKey}
                className={`flex items-start gap-2.5 ${isSuvi ? 'justify-start' : 'justify-end'}`}
              >
                {isSuvi && (
                  <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 flex-shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div className={`max-w-[85%] sm:max-w-[75%] space-y-1.5 ${isSuvi ? 'items-start' : 'items-end'}`}>
                  {/* Bubble */}
                  <div
                    className={`p-3.5 rounded-2xl text-xs leading-relaxed transition-all shadow-md ${
                      isSuvi
                        ? 'bg-slate-900/90 text-slate-100 border border-cyan-500/20 rounded-tl-sm'
                        : 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-tr-sm'
                    }`}
                  >
                    <div className="whitespace-pre-wrap font-sans selection:bg-cyan-500 selection:text-black">
                      {msg.text}
                    </div>

                    {/* Rich Action Integration Cards for Notes, Scripts, Memory, Reminders */}
                    {isSuvi && (
                      <div className="space-y-2 mt-2 pt-2 border-t border-slate-800/80">
                        {/* Note Created Badge */}
                        {msg.intent === 'NOTE' && (
                          <div className="p-2.5 bg-amber-950/40 border border-amber-500/30 rounded-xl flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <FileText className="w-4 h-4 text-amber-400" />
                              <div>
                                <div className="text-[11px] font-bold text-amber-300">Study Note Saved</div>
                                <div className="text-[10px] text-slate-400">Available in Notes Tab</div>
                              </div>
                            </div>
                            <button
                              onClick={() => onNavigateTab('notes')}
                              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold rounded-lg flex items-center gap-1 transition-colors"
                            >
                              <span>Open Notes</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}

                        {/* Script Created Badge */}
                        {msg.intent === 'SCRIPT' && (
                          <div className="p-2.5 bg-red-950/40 border border-red-500/30 rounded-xl flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Youtube className="w-4 h-4 text-red-400" />
                              <div>
                                <div className="text-[11px] font-bold text-red-300">YouTube Script Generated</div>
                                <div className="text-[10px] text-slate-400">With Hooks & B-Roll Cues</div>
                              </div>
                            </div>
                            <button
                              onClick={() => onNavigateTab('scripts')}
                              className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold rounded-lg flex items-center gap-1 transition-colors"
                            >
                              <span>Open Studio</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}

                        {/* Memory Saved Badge */}
                        {msg.intent === 'MEMORY_SAVE' && (
                          <div className="p-2 bg-purple-950/40 border border-purple-500/30 rounded-xl flex items-center justify-between text-[11px]">
                            <div className="flex items-center gap-1.5 text-purple-300 font-medium">
                              <Brain className="w-3.5 h-3.5 text-purple-400" />
                              <span>Memory safely preserved</span>
                            </div>
                            <button
                              onClick={() => onNavigateTab('memory')}
                              className="text-purple-300 hover:text-white text-[10px] underline"
                            >
                              View Memory Bank
                            </button>
                          </div>
                        )}

                        {/* Reminder Badge */}
                        {msg.intent === 'SET_REMINDER' && (
                          <div className="p-2 bg-sky-950/40 border border-sky-500/30 rounded-xl flex items-center justify-between text-[11px]">
                            <div className="flex items-center gap-1.5 text-sky-300 font-medium">
                              <Bell className="w-3.5 h-3.5 text-sky-400" />
                              <span>Reminder active (Zero spam)</span>
                            </div>
                            <button
                              onClick={() => onNavigateTab('reminders')}
                              className="text-sky-300 hover:text-white text-[10px] underline"
                            >
                              View
                            </button>
                          </div>
                        )}

                        {/* Open App / External Action */}
                        {msg.intent === 'OPEN_APP' && msg.actionData?.appName && (
                          <div className="p-2 bg-slate-800/80 border border-cyan-500/30 rounded-xl flex items-center justify-between">
                            <div className="text-[11px] text-slate-300">
                              Launch <span className="font-bold text-white">{msg.actionData.appName}</span>
                            </div>
                            <button
                              onClick={() => onNavigateTab('apps')}
                              className="px-2.5 py-0.5 bg-cyan-500 text-black text-[10px] font-bold rounded-lg flex items-center gap-1"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bubble Actions */}
                  <div className={`flex items-center gap-2 px-1 text-[10px] text-slate-500 ${isSuvi ? 'justify-start' : 'justify-end'}`}>
                    <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {isSuvi && (
                      <>
                        <span>•</span>
                        <button
                          onClick={() => onSpeakText(msg.text)}
                          className="hover:text-cyan-400 flex items-center gap-1 transition-colors"
                          title="Listen with Gemini Live Voice"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Speak</span>
                        </button>
                        <span>•</span>
                        <button
                          onClick={() => handleCopy(msg.text, msgKey)}
                          className="hover:text-cyan-400 flex items-center gap-1 transition-colors"
                          title="Copy Message"
                        >
                          {copiedId === msgKey ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>Copy</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {!isSuvi && (
                  <div className="w-7 h-7 rounded-lg bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-sky-300 flex-shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div className="p-3 border-t border-slate-800 bg-slate-900/95 space-y-2">
        {/* Quick Suggestion Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {suggestions.map((s, idx) => (
            <button
              key={idx}
              onClick={() => onSendMessage(s.text)}
              className="px-2.5 py-1 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200 text-[11px] rounded-lg whitespace-nowrap transition-colors flex items-center gap-1"
            >
              <span>{s.label}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              currentMode === 'assistant'
                ? `Give a command (e.g. Open YouTube, 5 min timer, Torch on)...`
                : `Ask Suvi anything (YouTube scripts, study notes, coding, explanations)...`
            }
            className="flex-1 bg-slate-950 border border-slate-800 focus:border-cyan-500/60 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
          />

          <button
            type="button"
            onClick={onToggleVoice}
            className={`p-2.5 rounded-xl border transition-all ${
              isListening
                ? 'bg-red-500 text-white border-red-400 animate-pulse'
                : isSpeaking
                ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                : 'bg-slate-800 text-slate-300 hover:text-white border-slate-700'
            }`}
            title={isListening ? 'Stop Listening' : 'Speak to Suvi (Hands-free Voice)'}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="submit"
            disabled={!inputText.trim()}
            className="p-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold rounded-xl disabled:opacity-40 transition-all shadow-lg shadow-cyan-500/20"
            title="Send Message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
