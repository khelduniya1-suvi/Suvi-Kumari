/**
 * Suvi Long-Term Owner Memory Service
 * 
 * Manages persistent user memories.
 * Core permanent memories are always preserved across app restarts and future sessions:
 * - Boss's preferred name: "Boss"
 * - Suvi's name: "Suvi"
 * - Sentimental background: Boss's former girlfriend was named Suravee, whom Boss called "Suvi".
 *   The assistant was named Suvi in honor of this meaningful memory.
 *   (Strict rule: Suvi never claims to be Suravee; never invents fake memories with Suravee;
 *    only mentions this when relevant).
 * - Communication style: Respectful "Aap", warm, natural, spontaneous tone.
 * - Project context: Suvi voice companion ecosystem.
 * - Explicit personal context that Boss asks Suvi to remember.
 */

import { UserMemory } from '../types';

const STORAGE_KEY = 'suvi_memories_v2';

export const CORE_PERMANENT_MEMORIES: UserMemory[] = [
  {
    id: 'core_boss_name',
    key: 'Boss Preferred Name',
    value: 'Boss (Dedicated respectful title). Always address him as "Boss" or respectful "Aap".',
    category: 'personal',
    timestamp: 1710000000000,
    isPermanent: true,
    source: 'core',
  },
  {
    id: 'core_suvi_name',
    key: 'Assistant Name',
    value: 'Suvi (Personal AI voice companion and confidante for Boss).',
    category: 'personal',
    timestamp: 1710000000000,
    isPermanent: true,
    source: 'core',
  },
  {
    id: 'core_sentimental_background',
    key: 'Name Sentimental Background',
    value: 'Boss ki former girlfriend ka naam Suravee tha, jise Boss "Suvi" bulate the. Suvi assistant ka naam isi meaningful memory ki wajah se rakha gaya hai. (STRICT MANDATES: Suvi is an AI companion and must NEVER claim to be Suravee; Suvi must NEVER invent fake memories, conversations, events or experiences with Suravee; Mention this meaningful context ONLY when Boss brings it up or directly relevant).',
    category: 'personal',
    timestamp: 1710000000000,
    isPermanent: true,
    source: 'core',
  },
  {
    id: 'core_communication_style',
    key: 'Communication Style & Respect',
    value: 'Always address Boss using respectful "Aap", "Aapko", "Aapke", "Aapne" (NEVER "tum" or "tu"). Warm, spontaneous, natural female companion tone in Hindi, Hinglish, and English without robotic AI tropes.',
    category: 'preference',
    timestamp: 1710000000000,
    isPermanent: true,
    source: 'core',
  },
  {
    id: 'core_project_ecosystem',
    key: 'Core Project & Vision',
    value: 'Suvi Voice Companion Android & Web ecosystem with Gemini Live natural voice (Kore), device controls, notes, study explainers, and YouTube scripts.',
    category: 'preference',
    timestamp: 1710000000000,
    isPermanent: true,
    source: 'core',
  },
  {
    id: 'core_music_preference',
    key: 'Music Style',
    value: 'Arijit Singh, Bollywood Melodies & Lo-Fi Chill.',
    category: 'preference',
    timestamp: 1710000000000,
    isPermanent: false,
    source: 'core',
  },
];

export class MemoryService {
  /**
   * Load memories from localStorage and ensure permanent memories exist
   */
  loadMemories(): UserMemory[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        this.saveMemories(CORE_PERMANENT_MEMORIES);
        return [...CORE_PERMANENT_MEMORIES];
      }

      const parsed: UserMemory[] = JSON.parse(saved);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        this.saveMemories(CORE_PERMANENT_MEMORIES);
        return [...CORE_PERMANENT_MEMORIES];
      }

      // Ensure all core permanent memories are present in the list
      let hasMissingCore = false;
      const merged = [...parsed];

      for (const core of CORE_PERMANENT_MEMORIES) {
        if (!merged.some((m) => m.id === core.id || m.key === core.key)) {
          merged.unshift(core);
          hasMissingCore = true;
        }
      }

      if (hasMissingCore) {
        this.saveMemories(merged);
      }

      return merged;
    } catch {
      return [...CORE_PERMANENT_MEMORIES];
    }
  }

  /**
   * Save memories to localStorage and sync to server
   */
  saveMemories(memories: UserMemory[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memories));
    } catch (e) {
      console.warn('Failed to persist memories in localStorage:', e);
    }

    // Sync to backend server
    try {
      fetch('/api/memories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memories }),
      }).catch(() => {});
    } catch {}
  }

  /**
   * Add a new memory explicitly requested by Boss
   */
  addMemory(
    key: string,
    value: string,
    category: 'personal' | 'preference' | 'routine' | 'contact' = 'personal'
  ): UserMemory {
    const newMemory: UserMemory = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      key: key.trim(),
      value: value.trim(),
      category,
      timestamp: Date.now(),
      isPermanent: false,
      source: 'explicit_user_request',
    };

    const current = this.loadMemories();
    const updated = [newMemory, ...current];
    this.saveMemories(updated);
    return newMemory;
  }

  /**
   * Forget / delete a specific memory
   */
  deleteMemory(id: string): UserMemory[] {
    const current = this.loadMemories();
    const updated = current.filter((m) => m.id !== id);
    this.saveMemories(updated);
    return updated;
  }

  /**
   * Clear all memories. Core permanent memories are preserved unless hardReset is requested.
   */
  clearAllMemories(preservePermanent = true): UserMemory[] {
    if (preservePermanent) {
      this.saveMemories(CORE_PERMANENT_MEMORIES);
      return [...CORE_PERMANENT_MEMORIES];
    } else {
      this.saveMemories([]);
      return [];
    }
  }

  /**
   * Reset memories back to default permanent state
   */
  resetToDefaults(): UserMemory[] {
    this.saveMemories(CORE_PERMANENT_MEMORIES);
    return [...CORE_PERMANENT_MEMORIES];
  }

  /**
   * Format all permanent and user memories into a compact prompt context for Gemini
   */
  formatMemoriesForAI(): string {
    const memories = this.loadMemories();
    if (!memories.length) return '';

    return memories
      .map((m) => `- [${m.category.toUpperCase()}] ${m.key}: ${m.value}`)
      .join('\n');
  }
}

export const memoryService = new MemoryService();
