/**
 * Suvi Notes & Study Manager Service
 */

import { NoteItem } from '../types';

const STORAGE_KEY = 'suvi_saved_notes';

export class NotesService {
  loadNotes(): NoteItem[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  saveNotes(notes: NoteItem[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      console.warn('Failed to persist notes:', e);
    }
  }

  createNote(title: string, content: string, category: 'study' | 'work' | 'ideas' | 'code' | 'personal' | 'general' = 'study', tags: string[] = []): NoteItem {
    return {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      content,
      topic: tags[0] || 'General',
      category,
      tags: tags.length ? tags : ['Note', 'SuviAI'],
      pinned: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }

  searchNotes(notes: NoteItem[], query: string): NoteItem[] {
    const q = query.toLowerCase();
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
    );
  }
}

export const notesService = new NotesService();
