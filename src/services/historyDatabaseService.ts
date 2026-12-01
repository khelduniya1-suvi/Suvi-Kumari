/**
 * Suvi Permanent History Database Service
 * 
 * Uses client-side IndexedDB for durable local persistence that survives
 * app restarts, screen off/on, service restarts, and future browser sessions.
 * Includes synchronized localStorage backup and server API sync.
 */

import { ConversationMessage, ConversationSession, ChatMessage } from '../types';
import { generateUniqueId } from '../utils/idGenerator';

const DB_NAME = 'suvi_persistent_history_db';
const DB_VERSION = 1;
const STORE_CONVERSATIONS = 'conversations';
const STORE_MESSAGES = 'messages';

const LOCAL_STORAGE_CONVERSATIONS_KEY = 'suvi_conversations_store';
const LOCAL_STORAGE_MESSAGES_KEY = 'suvi_messages_store';
const LOCAL_STORAGE_ACTIVE_ID_KEY = 'suvi_active_conversation_id';

class HistoryDatabaseService {
  private db: IDBDatabase | null = null;
  private isInitPromise: Promise<boolean> | null = null;
  private activeConversationId: string = '';

  constructor() {
    this.activeConversationId = this.loadStoredActiveId();
  }

  private loadStoredActiveId(): string {
    try {
      return localStorage.getItem(LOCAL_STORAGE_ACTIVE_ID_KEY) || '';
    } catch {
      return '';
    }
  }

  /**
   * Initialize IndexedDB database with schema
   */
  async init(): Promise<boolean> {
    if (this.db) return true;
    if (this.isInitPromise) return this.isInitPromise;

    this.isInitPromise = new Promise((resolve) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        console.warn('IndexedDB not available, using localStorage fallback');
        resolve(false);
        return;
      }

      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
          const db = (event.target as IDBOpenDBRequest).result;

          if (!db.objectStoreNames.contains(STORE_CONVERSATIONS)) {
            const convStore = db.createObjectStore(STORE_CONVERSATIONS, { keyPath: 'id' });
            convStore.createIndex('updatedAt', 'updatedAt', { unique: false });
            convStore.createIndex('createdAt', 'createdAt', { unique: false });
          }

          if (!db.objectStoreNames.contains(STORE_MESSAGES)) {
            const msgStore = db.createObjectStore(STORE_MESSAGES, { keyPath: 'id' });
            msgStore.createIndex('conversationId', 'conversationId', { unique: false });
            msgStore.createIndex('timestamp', 'timestamp', { unique: false });
          }
        };

        request.onsuccess = (event: Event) => {
          this.db = (event.target as IDBOpenDBRequest).result;
          resolve(true);
        };

        request.onerror = (event: Event) => {
          console.warn('IndexedDB open failed, falling back to localStorage:', event);
          resolve(false);
        };
      } catch (err) {
        console.warn('Error opening IndexedDB:', err);
        resolve(false);
      }
    });

    return this.isInitPromise;
  }

  /**
   * Get currently active conversation ID or create/restore one
   */
  async getOrCreateActiveConversationId(): Promise<string> {
    await this.init();
    if (this.activeConversationId) {
      const conv = await this.getConversation(this.activeConversationId);
      if (conv) return this.activeConversationId;
    }

    // Try to load most recent conversation
    const all = await this.getConversations();
    if (all.length > 0) {
      this.setActiveConversationId(all[0].id);
      return all[0].id;
    }

    // Otherwise create new conversation
    const newConv = await this.createConversation('New Conversation with Boss');
    this.setActiveConversationId(newConv.id);
    return newConv.id;
  }

  getActiveConversationId(): string {
    return this.activeConversationId;
  }

  setActiveConversationId(id: string) {
    this.activeConversationId = id;
    try {
      localStorage.setItem(LOCAL_STORAGE_ACTIVE_ID_KEY, id);
    } catch {}
  }

  /**
   * Create a new conversation session
   */
  async createConversation(title?: string): Promise<ConversationSession> {
    await this.init();
    const id = generateUniqueId('conv');
    const now = Date.now();
    const session: ConversationSession = {
      id,
      title: title || 'New Chat with Suvi',
      createdAt: now,
      updatedAt: now,
      lastMessageSnippet: 'Conversation started',
      messageCount: 0,
    };

    // Save to IndexedDB
    if (this.db) {
      try {
        const tx = this.db.transaction(STORE_CONVERSATIONS, 'readwrite');
        const store = tx.objectStore(STORE_CONVERSATIONS);
        store.put(session);
      } catch (e) {
        console.warn('IndexedDB save conversation error:', e);
      }
    }

    // Save to localStorage backup
    this.saveConversationToLocalStorage(session);
    this.setActiveConversationId(id);

    // Sync with server in background
    this.syncConversationToServer(session);

    return session;
  }

  /**
   * Get all conversations sorted by updatedAt descending
   */
  async getConversations(): Promise<ConversationSession[]> {
    await this.init();

    if (this.db) {
      try {
        return await new Promise<ConversationSession[]>((resolve) => {
          const tx = this.db!.transaction(STORE_CONVERSATIONS, 'readonly');
          const store = tx.objectStore(STORE_CONVERSATIONS);
          const index = store.index('updatedAt');
          const request = index.getAll();

          request.onsuccess = () => {
            const list = (request.result || []) as ConversationSession[];
            // Reverse so newest is first
            list.sort((a, b) => b.updatedAt - a.updatedAt);
            resolve(list);
          };

          request.onerror = () => {
            resolve(this.getConversationsFromLocalStorage());
          };
        });
      } catch {
        return this.getConversationsFromLocalStorage();
      }
    }

    return this.getConversationsFromLocalStorage();
  }

  /**
   * Get a single conversation session by ID
   */
  async getConversation(id: string): Promise<ConversationSession | null> {
    await this.init();

    if (this.db) {
      try {
        return await new Promise<ConversationSession | null>((resolve) => {
          const tx = this.db!.transaction(STORE_CONVERSATIONS, 'readonly');
          const store = tx.objectStore(STORE_CONVERSATIONS);
          const request = store.get(id);

          request.onsuccess = () => {
            resolve(request.result || null);
          };
          request.onerror = () => {
            const list = this.getConversationsFromLocalStorage();
            resolve(list.find((c) => c.id === id) || null);
          };
        });
      } catch {}
    }

    const list = this.getConversationsFromLocalStorage();
    return list.find((c) => c.id === id) || null;
  }

  /**
   * Get messages for a given conversation sorted chronologically
   */
  async getMessages(conversationId: string): Promise<ConversationMessage[]> {
    await this.init();

    if (this.db) {
      try {
        return await new Promise<ConversationMessage[]>((resolve) => {
          const tx = this.db!.transaction(STORE_MESSAGES, 'readonly');
          const store = tx.objectStore(STORE_MESSAGES);
          const index = store.index('conversationId');
          const request = index.getAll(conversationId);

          request.onsuccess = () => {
            const msgs = (request.result || []) as ConversationMessage[];
            msgs.sort((a, b) => a.timestamp - b.timestamp);
            resolve(msgs);
          };

          request.onerror = () => {
            resolve(this.getMessagesFromLocalStorage(conversationId));
          };
        });
      } catch {
        return this.getMessagesFromLocalStorage(conversationId);
      }
    }

    return this.getMessagesFromLocalStorage(conversationId);
  }

  /**
   * Save a single message (User or Suvi) permanently
   */
  async saveMessage(message: ConversationMessage): Promise<void> {
    await this.init();

    // 1. Save message to IndexedDB
    if (this.db) {
      try {
        const tx = this.db.transaction([STORE_MESSAGES, STORE_CONVERSATIONS], 'readwrite');
        const msgStore = tx.objectStore(STORE_MESSAGES);
        msgStore.put(message);

        // Update conversation summary
        const convStore = tx.objectStore(STORE_CONVERSATIONS);
        const convReq = convStore.get(message.conversationId);
        convReq.onsuccess = () => {
          let conv = convReq.result as ConversationSession | undefined;
          if (!conv) {
            conv = {
              id: message.conversationId,
              title: message.role === 'user' ? this.generateTitle(message.text) : 'Conversation with Suvi',
              createdAt: message.timestamp,
              updatedAt: message.timestamp,
              lastMessageSnippet: message.text.slice(0, 80),
              messageCount: 1,
            };
          } else {
            conv.updatedAt = message.timestamp;
            conv.lastMessageSnippet = message.text.slice(0, 80);
            conv.messageCount = (conv.messageCount || 0) + 1;
            // If default title, update with user's first query
            if (conv.messageCount <= 2 && message.role === 'user') {
              conv.title = this.generateTitle(message.text);
            }
          }
          convStore.put(conv);
          this.saveConversationToLocalStorage(conv);
        };
      } catch (e) {
        console.warn('IndexedDB saveMessage failed, falling back:', e);
      }
    }

    // 2. Backup to localStorage
    this.saveMessageToLocalStorage(message);

    // 3. Sync to server in background
    this.syncMessageToServer(message);
  }

  /**
   * Update an existing message (e.g. status changed from pending to success/failed)
   */
  async updateMessage(id: string, updates: Partial<ConversationMessage>): Promise<void> {
    await this.init();

    if (this.db) {
      try {
        const tx = this.db.transaction(STORE_MESSAGES, 'readwrite');
        const store = tx.objectStore(STORE_MESSAGES);
        const req = store.get(id);
        req.onsuccess = () => {
          if (req.result) {
            const updated = { ...req.result, ...updates };
            store.put(updated);
            this.saveMessageToLocalStorage(updated);
          }
        };
      } catch {}
    }

    // LocalStorage update
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_MESSAGES_KEY);
      if (saved) {
        const msgs: ConversationMessage[] = JSON.parse(saved);
        const idx = msgs.findIndex((m) => m.id === id);
        if (idx !== -1) {
          msgs[idx] = { ...msgs[idx], ...updates };
          localStorage.setItem(LOCAL_STORAGE_MESSAGES_KEY, JSON.stringify(msgs));
        }
      }
    } catch {}
  }

  /**
   * Delete an individual message
   */
  async deleteMessage(messageId: string, conversationId: string): Promise<void> {
    await this.init();

    if (this.db) {
      try {
        const tx = this.db.transaction([STORE_MESSAGES, STORE_CONVERSATIONS], 'readwrite');
        tx.objectStore(STORE_MESSAGES).delete(messageId);

        // Decrement conversation count
        const convStore = tx.objectStore(STORE_CONVERSATIONS);
        const req = convStore.get(conversationId);
        req.onsuccess = () => {
          if (req.result) {
            const conv = req.result as ConversationSession;
            conv.messageCount = Math.max(0, (conv.messageCount || 1) - 1);
            convStore.put(conv);
            this.saveConversationToLocalStorage(conv);
          }
        };
      } catch {}
    }

    // LocalStorage
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_MESSAGES_KEY);
      if (saved) {
        const msgs: ConversationMessage[] = JSON.parse(saved);
        const filtered = msgs.filter((m) => m.id !== messageId);
        localStorage.setItem(LOCAL_STORAGE_MESSAGES_KEY, JSON.stringify(filtered));
      }
    } catch {}

    // Server
    fetch(`/api/history/message/${messageId}`, { method: 'DELETE' }).catch(() => {});
  }

  /**
   * Delete an entire conversation and all its messages
   */
  async deleteConversation(conversationId: string): Promise<void> {
    await this.init();

    if (this.db) {
      try {
        const tx = this.db.transaction([STORE_CONVERSATIONS, STORE_MESSAGES], 'readwrite');
        tx.objectStore(STORE_CONVERSATIONS).delete(conversationId);

        const msgStore = tx.objectStore(STORE_MESSAGES);
        const index = msgStore.index('conversationId');
        const req = index.getAllKeys(conversationId);
        req.onsuccess = () => {
          for (const key of req.result || []) {
            msgStore.delete(key);
          }
        };
      } catch {}
    }

    // LocalStorage
    try {
      const convSaved = localStorage.getItem(LOCAL_STORAGE_CONVERSATIONS_KEY);
      if (convSaved) {
        const list: ConversationSession[] = JSON.parse(convSaved);
        localStorage.setItem(
          LOCAL_STORAGE_CONVERSATIONS_KEY,
          JSON.stringify(list.filter((c) => c.id !== conversationId))
        );
      }

      const msgSaved = localStorage.getItem(LOCAL_STORAGE_MESSAGES_KEY);
      if (msgSaved) {
        const msgs: ConversationMessage[] = JSON.parse(msgSaved);
        localStorage.setItem(
          LOCAL_STORAGE_MESSAGES_KEY,
          JSON.stringify(msgs.filter((m) => m.conversationId !== conversationId))
        );
      }
    } catch {}

    if (this.activeConversationId === conversationId) {
      this.activeConversationId = '';
      try {
        localStorage.removeItem(LOCAL_STORAGE_ACTIVE_ID_KEY);
      } catch {}
    }

    // Server
    fetch(`/api/history/${conversationId}`, { method: 'DELETE' }).catch(() => {});
  }

  /**
   * Clear all history completely
   */
  async clearAllHistory(): Promise<void> {
    await this.init();

    if (this.db) {
      try {
        const tx = this.db.transaction([STORE_CONVERSATIONS, STORE_MESSAGES], 'readwrite');
        tx.objectStore(STORE_CONVERSATIONS).clear();
        tx.objectStore(STORE_MESSAGES).clear();
      } catch {}
    }

    try {
      localStorage.removeItem(LOCAL_STORAGE_CONVERSATIONS_KEY);
      localStorage.removeItem(LOCAL_STORAGE_MESSAGES_KEY);
      localStorage.removeItem(LOCAL_STORAGE_ACTIVE_ID_KEY);
    } catch {}

    this.activeConversationId = '';

    // Server
    fetch('/api/history', { method: 'DELETE' }).catch(() => {});
  }

  /**
   * Search conversations and messages by query string
   */
  async searchHistory(query: string): Promise<{
    conversations: ConversationSession[];
    matchingMessages: { message: ConversationMessage; conversationTitle: string }[];
  }> {
    const q = query.trim().toLowerCase();
    if (!q) {
      const all = await this.getConversations();
      return { conversations: all, matchingMessages: [] };
    }

    const conversations = await this.getConversations();
    const matchedConvs: ConversationSession[] = [];
    const matchedMsgs: { message: ConversationMessage; conversationTitle: string }[] = [];

    const convMap = new Map<string, ConversationSession>();
    for (const c of conversations) {
      convMap.set(c.id, c);
      if (c.title.toLowerCase().includes(q) || c.lastMessageSnippet.toLowerCase().includes(q)) {
        matchedConvs.push(c);
      }
    }

    // Also search messages
    for (const c of conversations) {
      const msgs = await this.getMessages(c.id);
      for (const m of msgs) {
        if (m.text.toLowerCase().includes(q)) {
          matchedMsgs.push({ message: m, conversationTitle: c.title });
          if (!matchedConvs.some((x) => x.id === c.id)) {
            matchedConvs.push(c);
          }
        }
      }
    }

    return { conversations: matchedConvs, matchingMessages: matchedMsgs };
  }

  /**
   * Smart Context Extractor for AI:
   * Returns recent messages + relevant older context without exceeding token limits
   */
  async getSmartContext(
    conversationId: string,
    currentQuery?: string
  ): Promise<{
    recentHistory: { sender: 'user' | 'suvi'; text: string; role: 'user' | 'assistant' }[];
    contextSnippet: string;
  }> {
    const messages = await this.getMessages(conversationId);
    if (!messages.length) {
      return { recentHistory: [], contextSnippet: '' };
    }

    // 1. Take the last 8 messages for immediate conversational flow
    const recent = messages.slice(-8);

    // 2. If there are older messages and current query exists, find any older relevant messages
    const older = messages.slice(0, -8);
    let relevantOlder: ConversationMessage[] = [];

    if (currentQuery && older.length > 0) {
      const queryWords = currentQuery
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter((w) => w.length > 3);

      if (queryWords.length > 0) {
        relevantOlder = older.filter((m) => {
          const t = m.text.toLowerCase();
          return queryWords.some((w) => t.includes(w));
        }).slice(-3); // Cap at 3 older relevant messages
      }
    }

    const recentHistory = [...relevantOlder, ...recent].map((m) => ({
      sender: m.role === 'assistant' ? ('suvi' as const) : ('user' as const),
      text: m.text,
      role: m.role,
    }));

    const contextSnippet = recentHistory
      .map((m) => `${m.role === 'assistant' ? 'Suvi' : 'Boss'}: ${m.text}`)
      .join('\n');

    return { recentHistory, contextSnippet };
  }

  // --- Helpers & LocalStorage sync ---

  private generateTitle(text: string): string {
    const clean = text.replace(/[*_#`~]/g, '').trim();
    if (!clean) return 'Conversation with Suvi';
    const firstLine = clean.split('\n')[0];
    return firstLine.length > 35 ? firstLine.slice(0, 35) + '...' : firstLine;
  }

  private saveConversationToLocalStorage(conv: ConversationSession) {
    try {
      const list = this.getConversationsFromLocalStorage();
      const idx = list.findIndex((c) => c.id === conv.id);
      if (idx >= 0) {
        list[idx] = conv;
      } else {
        list.unshift(conv);
      }
      localStorage.setItem(LOCAL_STORAGE_CONVERSATIONS_KEY, JSON.stringify(list.slice(0, 50)));
    } catch {}
  }

  private getConversationsFromLocalStorage(): ConversationSession[] {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_CONVERSATIONS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  private saveMessageToLocalStorage(msg: ConversationMessage) {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_MESSAGES_KEY);
      const list: ConversationMessage[] = saved ? JSON.parse(saved) : [];
      const idx = list.findIndex((m) => m.id === msg.id);
      if (idx >= 0) {
        list[idx] = msg;
      } else {
        list.push(msg);
      }
      // Cap at 500 messages in localStorage backup
      localStorage.setItem(LOCAL_STORAGE_MESSAGES_KEY, JSON.stringify(list.slice(-500)));
    } catch {}
  }

  private getMessagesFromLocalStorage(conversationId: string): ConversationMessage[] {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_MESSAGES_KEY);
      if (!saved) return [];
      const list: ConversationMessage[] = JSON.parse(saved);
      return list
        .filter((m) => m.conversationId === conversationId)
        .sort((a, b) => a.timestamp - b.timestamp);
    } catch {
      return [];
    }
  }

  private async syncConversationToServer(conv: ConversationSession) {
    try {
      await fetch('/api/history/conversation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(conv),
      });
    } catch {}
  }

  private async syncMessageToServer(msg: ConversationMessage) {
    try {
      await fetch('/api/history/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg),
      });
    } catch {}
  }
}

export const historyDatabase = new HistoryDatabaseService();
