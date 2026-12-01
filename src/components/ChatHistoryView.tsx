import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Plus,
  Trash2,
  Search,
  Clock,
  RotateCcw,
  Volume2,
  Copy,
  Check,
  ArrowRight,
  Mic,
  Send,
  AlertTriangle,
  Sparkles,
  Bot,
  User,
  ExternalLink,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { ConversationMessage, ConversationSession } from '../types';
import { historyDatabase } from '../services/historyDatabaseService';

interface ChatHistoryViewProps {
  activeConversationId: string;
  onSelectConversation: (conversationId: string) => void;
  onNewChat: () => void;
  onSendMessage: (text: string, conversationId?: string) => void;
  onRetryMessage?: (message: ConversationMessage) => void;
  onSpeakText: (text: string) => void;
  ownerTitle?: string;
  isProcessing?: boolean;
}

export const ChatHistoryView: React.FC<ChatHistoryViewProps> = ({
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onSendMessage,
  onRetryMessage,
  onSpeakText,
  ownerTitle = 'Boss',
  isProcessing = false,
}) => {
  const [conversations, setConversations] = useState<ConversationSession[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string>(activeConversationId);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [convToDelete, setConvToDelete] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Load conversations on mount & when activeConversationId changes
  const loadConversations = async () => {
    try {
      const list = await historyDatabase.getConversations();
      setConversations(list);
      if (!selectedConvId && list.length > 0) {
        setSelectedConvId(list[0].id);
      } else if (activeConversationId) {
        setSelectedConvId(activeConversationId);
      }
    } catch (e) {
      console.warn('Failed to load conversations:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, [activeConversationId]);

  // Load messages when selectedConvId changes
  useEffect(() => {
    if (!selectedConvId) {
      setMessages([]);
      return;
    }

    let isSubscribed = true;
    historyDatabase.getMessages(selectedConvId).then((msgs) => {
      if (isSubscribed) {
        setMessages(msgs);
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
    });

    return () => {
      isSubscribed = false;
    };
  }, [selectedConvId]);

  const handleSelectConv = (id: string) => {
    setSelectedConvId(id);
    onSelectConversation(id);
  };

  const handleStartNewChat = async () => {
    onNewChat();
    // Refresh list after small delay
    setTimeout(loadConversations, 150);
  };

  const handleDeleteConversation = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    await historyDatabase.deleteConversation(id);
    setConvToDelete(null);
    const updated = conversations.filter((c) => c.id !== id);
    setConversations(updated);
    if (selectedConvId === id) {
      if (updated.length > 0) {
        handleSelectConv(updated[0].id);
      } else {
        setSelectedConvId('');
        setMessages([]);
      }
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!selectedConvId) return;
    await historyDatabase.deleteMessage(msgId, selectedConvId);
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    // Update count in list
    setConversations((prev) =>
      prev.map((c) =>
        c.id === selectedConvId ? { ...c, messageCount: Math.max(0, c.messageCount - 1) } : c
      )
    );
  };

  const handleClearAllHistory = async () => {
    await historyDatabase.clearAllHistory();
    setShowClearAllModal(false);
    setConversations([]);
    setSelectedConvId('');
    setMessages([]);
    onNewChat();
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isProcessing) return;
    const text = inputText.trim();
    setInputText('');
    onSendMessage(text, selectedConvId);
    // Reload messages after sending
    setTimeout(async () => {
      if (selectedConvId) {
        const updated = await historyDatabase.getMessages(selectedConvId);
        setMessages(updated);
      }
    }, 400);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filter conversations
  const filteredConversations = conversations.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return c.title.toLowerCase().includes(q) || c.lastMessageSnippet.toLowerCase().includes(q);
  });

  const selectedConversation = conversations.find((c) => c.id === selectedConvId);

  return (
    <div className="flex flex-col h-[76vh] bg-slate-950/80 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden backdrop-blur-md" id="suvi-chat-history-view">
      {/* Top Main Bar */}
      <div className="p-3.5 border-b border-slate-800 bg-slate-900/95 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider">
                Permanent Chat History
              </h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono">
                {conversations.length} Sessions
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Persistent conversations with {ownerTitle}. Survives restarts & sessions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {conversations.length > 0 && (
            <button
              onClick={() => setShowClearAllModal(true)}
              className="text-[11px] text-red-400 hover:text-red-300 bg-red-950/40 hover:bg-red-900/60 px-2.5 py-1.5 rounded-xl border border-red-500/30 flex items-center gap-1 transition-colors"
              title="Clear all saved history"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear All</span>
            </button>
          )}

          <button
            onClick={handleStartNewChat}
            className="text-[11px] text-black bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>
        </div>
      </div>

      {/* Main Content: Split View (Conversations List + Active Chat Window) */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Sidebar: Conversations List */}
        <div className="w-full md:w-72 lg:w-80 border-b md:border-b-0 md:border-r border-slate-800/80 bg-slate-950/60 flex flex-col h-48 md:h-full flex-shrink-0">
          {/* Search bar */}
          <div className="p-2.5 border-b border-slate-800/60">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search history & messages..."
                className="w-full bg-slate-900/90 text-xs pl-8 pr-3 py-1.5 rounded-xl border border-slate-800 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/60"
              />
            </div>
          </div>

          {/* List items */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5 scrollbar-thin">
            {filteredConversations.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-xs">
                {searchQuery ? 'No matching conversations found.' : 'No conversations yet.'}
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === selectedConvId;
                const dateStr = new Date(conv.updatedAt).toLocaleDateString([], {
                  month: 'short',
                  day: 'numeric',
                });
                const timeStr = new Date(conv.updatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={conv.id}
                    onClick={() => handleSelectConv(conv.id)}
                    className={`p-2.5 rounded-xl cursor-pointer border transition-all text-left relative group ${
                      isSelected
                        ? 'bg-slate-850 border-cyan-500/50 shadow-sm'
                        : 'bg-slate-900/60 border-slate-800/70 hover:bg-slate-850/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1 mb-1">
                      <h4 className={`text-xs font-semibold truncate ${isSelected ? 'text-cyan-300' : 'text-slate-200'}`}>
                        {conv.title || 'Untitled Conversation'}
                      </h4>
                      <span className="text-[10px] text-slate-500 font-mono whitespace-nowrap ml-1">
                        {dateStr}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-400 truncate line-clamp-1">
                      {conv.lastMessageSnippet || 'No messages'}
                    </p>

                    <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-800/40 text-[10px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{timeStr}</span>
                      </span>

                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-400 font-mono">
                          {conv.messageCount || 0} msgs
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConvToDelete(conv.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 hover:text-red-400 p-1 rounded transition-opacity"
                          title="Delete conversation"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Area: Conversation Messages View like a normal chat app */}
        <div className="flex-1 flex flex-col bg-slate-950/40 overflow-hidden">
          {/* Conversation Header */}
          <div className="px-4 py-2.5 border-b border-slate-800/80 bg-slate-900/60 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-white truncate">
                  {selectedConversation?.title || 'Active Conversation'}
                </h3>
                <p className="text-[10px] text-slate-400 truncate">
                  {messages.length} messages saved in permanent history
                </p>
              </div>
            </div>

            {selectedConvId && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onSelectConversation(selectedConvId)}
                  className="text-[11px] text-cyan-300 hover:text-cyan-200 bg-cyan-950/40 hover:bg-cyan-900/60 px-2.5 py-1 rounded-lg border border-cyan-500/30 flex items-center gap-1 transition-colors"
                  title="Continue this chat in the main Live Studio"
                >
                  <span>Continue Chat</span>
                  <ArrowRight className="w-3 h-3" />
                </button>

                <button
                  onClick={() => setConvToDelete(selectedConvId)}
                  className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg hover:bg-slate-800 transition-colors"
                  title="Delete this conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Messages Feed formatted like normal chat app */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                  <Bot className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-slate-200">
                    Conversation is Ready
                  </h4>
                  <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
                    Type a message below or speak to Suvi. Every message is saved with role, timestamp, and input type.
                  </p>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isVoice = msg.inputType === 'voice';
                const hasFailed = msg.metadata?.status === 'failed' || msg.metadata?.error;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col group ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    {/* Sender Label, Type & Timestamp */}
                    <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] text-slate-400">
                      {isUser ? (
                        <>
                          <span>
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isVoice && (
                            <span className="flex items-center gap-0.5 text-cyan-400 font-mono text-[9px] bg-cyan-950/60 px-1.5 py-0.5 rounded-full border border-cyan-500/30">
                              <Mic className="w-2.5 h-2.5" /> Voice
                            </span>
                          )}
                          <span>•</span>
                          <span className="font-bold text-sky-300">{ownerTitle}</span>
                        </>
                      ) : (
                        <>
                          <span className="font-bold text-cyan-400">Suvi</span>
                          <span>•</span>
                          <span>
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isVoice && (
                            <span className="flex items-center gap-0.5 text-purple-300 font-mono text-[9px] bg-purple-950/60 px-1.5 py-0.5 rounded-full border border-purple-500/30">
                              <Volume2 className="w-2.5 h-2.5" /> Audio
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {/* Chat Bubble */}
                    <div
                      className={`max-w-[88%] sm:max-w-[80%] rounded-2xl p-3.5 sm:p-4 text-sm leading-relaxed backdrop-blur-md shadow-md transition-all relative ${
                        isUser
                          ? hasFailed
                            ? 'bg-red-950/80 text-red-100 border border-red-500/50 rounded-tr-sm'
                            : 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-tr-sm'
                          : 'bg-slate-900/90 text-slate-100 border border-slate-800 rounded-tl-sm'
                      }`}
                    >
                      <div className="whitespace-pre-wrap font-normal">{msg.text}</div>

                      {/* Offline/Failure Error Banner & Retry Button */}
                      {hasFailed && (
                        <div className="mt-2.5 pt-2 border-t border-red-500/40 space-y-1.5 text-xs text-red-200">
                          <div className="flex items-center gap-1.5 font-semibold text-red-300">
                            <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                            <span>Delivery Failed: {msg.metadata?.error || 'Network error'}</span>
                          </div>
                          {onRetryMessage && (
                            <button
                              onClick={() => onRetryMessage(msg)}
                              className="text-[11px] bg-red-900/80 hover:bg-red-800 text-white px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 border border-red-500/40 transition-colors"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Retry Sending</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Bubble Action Buttons (Copy, Speak, Delete) */}
                      <div className="flex items-center justify-end gap-1.5 mt-2 pt-1 border-t border-slate-700/40 opacity-70 group-hover:opacity-100 transition-opacity text-[10px]">
                        <button
                          onClick={() => handleCopy(msg.text, msg.id)}
                          className="p-1 text-slate-300 hover:text-white rounded hover:bg-white/10 transition-colors"
                          title="Copy text"
                        >
                          {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        </button>

                        {!isUser && (
                          <button
                            onClick={() => onSpeakText(msg.metadata?.speechText || msg.text)}
                            className="p-1 text-slate-300 hover:text-cyan-300 rounded hover:bg-white/10 transition-colors"
                            title="Play Suvi Voice"
                          >
                            <Volume2 className="w-3 h-3" />
                          </button>
                        )}

                        <button
                          onClick={() => handleDeleteMessage(msg.id)}
                          className="p-1 text-slate-400 hover:text-red-300 rounded hover:bg-white/10 transition-colors"
                          title="Delete message from history"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Input Bar at Bottom of History View */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-slate-800 bg-slate-900/90 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Send a message to ${ownerTitle}'s Suvi...`}
              disabled={isProcessing}
              className="flex-1 bg-slate-950 text-xs px-3.5 py-2.5 rounded-xl border border-slate-700/80 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || isProcessing}
              className={`p-2.5 rounded-xl font-bold transition-all ${
                inputText.trim() && !isProcessing
                  ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 shadow-md'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
              title="Send Message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Clear All Confirmation Modal */}
      {showClearAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-red-500/40 p-5 rounded-2xl max-w-sm w-full space-y-3 shadow-2xl">
            <div className="flex items-center gap-2.5 text-red-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-white">Clear All Chat History</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure, {ownerTitle}? This will permanently delete all conversations and messages from local storage and server. This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowClearAllModal(false)}
                className="px-3 py-1.5 text-xs text-slate-400 hover:text-white rounded-xl bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleClearAllHistory}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-xl transition-colors shadow-md shadow-red-600/20"
              >
                Permanently Delete All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Conversation Modal */}
      {convToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-red-500/40 p-4 rounded-2xl max-w-xs w-full space-y-3 shadow-2xl">
            <div className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="w-4 h-4" />
              <h3 className="text-xs font-bold text-white">Delete Conversation?</h3>
            </div>
            <p className="text-xs text-slate-300">
              Are you sure you want to delete this conversation from history?
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setConvToDelete(null)}
                className="px-2.5 py-1.5 text-xs text-slate-400 hover:text-white rounded-lg bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteConversation(convToDelete)}
                className="px-3 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-lg"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
