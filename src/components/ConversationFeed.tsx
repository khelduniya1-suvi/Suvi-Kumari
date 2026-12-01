import React from 'react';
import {
  Volume2,
  ExternalLink,
  Phone,
  MessageSquare,
  Clock,
  Bell,
  Sparkles,
  Youtube,
  Search,
  CheckCircle2,
  Play,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { ChatMessage } from '../types';

interface ConversationFeedProps {
  messages: ChatMessage[];
  onSpeakAgain: (text: string) => void;
  onQuickAction: (command: string) => void;
  onOpenExternalApp?: (appName: string, query?: string) => void;
}

export const ConversationFeed: React.FC<ConversationFeedProps> = ({
  messages,
  onSpeakAgain,
  onQuickAction,
  onOpenExternalApp,
}) => {
  if (!messages.length) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400">
        <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-3 text-cyan-400">
          <Sparkles className="w-7 h-7 animate-pulse" />
        </div>
        <h3 className="text-base font-semibold text-slate-200">Suvi Voice Assistant</h3>
        <p className="text-xs text-slate-400 max-w-xs mt-1 leading-relaxed">
          Say <span className="text-cyan-400 font-medium">"Hey Suvi"</span> or <span className="text-cyan-400 font-medium">"Hi Suvi"</span> hands-free to give commands in Hindi, Hinglish or English.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-1 py-2" id="suvi-conversation-feed">
      {messages.map((msg, index) => {
        const isSuvi = msg.sender === 'suvi';
        const isSystem = msg.sender === 'system';
        const messageKey = msg.id ? `${msg.id}_${index}` : `msg_${index}_${msg.timestamp}`;

        if (isSystem) {
          return (
            <div key={messageKey} className="flex justify-center my-2">
              <span className="text-[11px] bg-slate-800/80 text-slate-400 px-3 py-1 rounded-full border border-slate-700/50">
                {msg.text}
              </span>
            </div>
          );
        }

        return (
          <div
            key={messageKey}
            className={`flex flex-col ${isSuvi ? 'items-start' : 'items-end'}`}
          >
            {/* Sender Label & Timestamp */}
            <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] text-slate-400">
              {isSuvi ? (
                <>
                  <span className="font-semibold text-cyan-400">Suvi</span>
                  <span>•</span>
                  <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </>
              ) : (
                <>
                  <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span>•</span>
                  <span className="font-semibold text-sky-300">Ritesh</span>
                </>
              )}
            </div>

            {/* Bubble */}
            <div
              className={`max-w-[90%] sm:max-w-[80%] rounded-2xl p-3.5 sm:p-4 text-sm leading-relaxed backdrop-blur-md shadow-lg transition-all ${
                isSuvi
                  ? 'bg-slate-900/85 text-slate-100 border border-cyan-500/25 rounded-tl-sm'
                  : 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-tr-sm'
              }`}
            >
              {/* Message Text */}
              <div className="whitespace-pre-wrap font-normal">{msg.text}</div>

              {/* Action Card for Specific Intents */}
              {isSuvi && msg.intent && (
                <div className="mt-3 pt-3 border-t border-slate-700/50">
                  {msg.intent === 'MULTI_ACTION' && (
                    <div className="space-y-2 bg-slate-950/70 p-3 rounded-xl border border-cyan-500/40">
                      <div className="flex items-center justify-between text-xs font-semibold text-cyan-300">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                          <span>{msg.executionPlan?.title || 'Multi-Action Pipeline Executed'}</span>
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                          {msg.executionPlan?.steps ? `${msg.executionPlan.steps.length} Steps Completed` : 'Sequential'}
                        </span>
                      </div>

                      {msg.executionPlan?.steps && (
                        <div className="space-y-1.5 pt-1">
                          {msg.executionPlan.steps.map((step, sIdx) => (
                            <div
                              key={step.id || `step_${sIdx}`}
                              className="flex items-center justify-between text-xs bg-slate-900/90 p-2 rounded-lg border border-slate-800"
                            >
                              <div className="flex items-center gap-2">
                                <div className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-[10px] font-bold">
                                  {sIdx + 1}
                                </div>
                                <div>
                                  <div className="text-white font-medium">{step.name}</div>
                                  {step.resultMessage && (
                                    <div className="text-[10px] text-slate-400">{step.resultMessage}</div>
                                  )}
                                </div>
                              </div>
                              <span className="text-[11px] text-emerald-400 flex items-center gap-1 font-mono">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Verified</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* YouTube Quick Action if in actionData */}
                      {msg.actionData?.appName === 'YouTube' && msg.actionData?.query && (
                        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                          <span className="text-[11px] text-slate-400">Playing: {msg.actionData.query}</span>
                          <a
                            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(msg.actionData.query)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white text-[11px] font-medium rounded-lg flex items-center gap-1 transition-colors"
                          >
                            <Youtube className="w-3.5 h-3.5" />
                            <span>Open YouTube Stream</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {msg.intent === 'OPEN_APP' && msg.actionData?.appName && (
                    <div className="flex items-center justify-between bg-slate-800/80 p-2.5 rounded-xl border border-cyan-500/30">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-xs">
                          {msg.actionData.appName[0]}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-white">
                            Launch {msg.actionData.appName}
                          </div>
                          <div className="text-[10px] text-slate-400">Android Intent Ready</div>
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          onOpenExternalApp &&
                          onOpenExternalApp(msg.actionData?.appName, msg.actionData?.query)
                        }
                        className="px-3 py-1 bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {msg.intent === 'PLAY_MUSIC' && (
                    <div className="flex items-center justify-between bg-red-950/40 p-2.5 rounded-xl border border-red-500/30">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-red-500/20 text-red-400 flex items-center justify-center">
                          <Youtube className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-white truncate max-w-[150px]">
                            {msg.actionData?.query || 'Music Track'}
                          </div>
                          <div className="text-[10px] text-slate-400">YouTube Player Stream</div>
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          window.open(
                            `https://www.youtube.com/results?search_query=${encodeURIComponent(
                              msg.actionData?.query || 'Music'
                            )}`,
                            '_blank'
                          )
                        }
                        className="px-3 py-1 bg-red-500 hover:bg-red-400 text-white text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Play</span>
                      </button>
                    </div>
                  )}

                  {msg.intent === 'CALL' && (
                    <div className="flex items-center justify-between bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-500/30">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                          <Phone className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-white">
                            Call {msg.actionData?.contactName || 'Contact'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {msg.actionData?.phoneNumber || 'Android Dialer Link'}
                          </div>
                        </div>
                      </div>
                      <a
                        href={`tel:${msg.actionData?.phoneNumber || ''}`}
                        className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors"
                      >
                        <Phone className="w-3 h-3" />
                        <span>Dial</span>
                      </a>
                    </div>
                  )}

                  {msg.intent === 'WHATSAPP_MESSAGE' && (
                    <div className="flex items-center justify-between bg-green-950/40 p-2.5 rounded-xl border border-green-500/30">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-green-500/20 text-green-400 flex items-center justify-center">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-white">
                            WhatsApp to {msg.actionData?.contactName || 'Contact'}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[140px]">
                            {msg.actionData?.message || 'Quick Message'}
                          </div>
                        </div>
                      </div>
                      <a
                        href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                          msg.actionData?.message || 'Hello from Suvi'
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1 bg-green-500 hover:bg-green-400 text-black text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors"
                      >
                        <span>Send</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {msg.intent === 'SET_TIMER' && (
                    <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-950/40 p-2 rounded-lg border border-amber-500/20">
                      <Clock className="w-4 h-4 text-amber-400" />
                      <span>
                        Countdown active: <strong>{msg.actionData?.durationSeconds}s</strong>
                      </span>
                    </div>
                  )}

                  {msg.intent === 'SET_REMINDER' && (
                    <div className="flex items-center gap-2 text-xs text-cyan-300 bg-cyan-950/40 p-2 rounded-lg border border-cyan-500/20">
                      <Bell className="w-4 h-4 text-cyan-400" />
                      <span>
                        Reminder created: <em>"{msg.actionData?.text}"</em> ({msg.actionData?.timeString})
                      </span>
                    </div>
                  )}

                  {msg.intent === 'SAVE_MEMORY' && (
                    <div className="flex items-center gap-2 text-xs text-purple-300 bg-purple-950/40 p-2 rounded-lg border border-purple-500/20">
                      <CheckCircle2 className="w-4 h-4 text-purple-400" />
                      <span>Suvi remembered this for you!</span>
                    </div>
                  )}
                </div>
              )}

              {/* Suvi's Action Footer (Speak again, quick replay) */}
              {isSuvi && (
                <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onSpeakAgain(msg.speechText || msg.text)}
                      className="hover:text-cyan-300 flex items-center gap-1 transition-colors p-1 rounded hover:bg-slate-800"
                      title="Speak response again"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Listen</span>
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-500">AI Verified</span>
                </div>
              )}
            </div>

            {/* Suggestions Chips */}
            {isSuvi && msg.suggestions && msg.suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2 px-1">
                {msg.suggestions.map((sug, i) => (
                  <button
                    key={`sug_${messageKey}_${i}_${sug}`}
                    onClick={() => onQuickAction(sug)}
                    className="text-xs bg-slate-800/90 hover:bg-cyan-950/70 text-slate-300 hover:text-cyan-300 px-3 py-1 rounded-full border border-slate-700/60 hover:border-cyan-500/40 transition-all shadow-sm flex items-center gap-1"
                  >
                    <Zap className="w-3 h-3 text-cyan-400" />
                    <span>{sug}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
