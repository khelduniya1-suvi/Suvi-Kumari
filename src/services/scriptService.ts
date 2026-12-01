/**
 * Suvi YouTube & Shorts Script Generation Service
 */

import { YouTubeScript } from '../types';

const STORAGE_KEY = 'suvi_saved_scripts';

export class ScriptService {
  loadScripts(): YouTubeScript[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  saveScripts(scripts: YouTubeScript[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scripts));
    } catch (e) {
      console.warn('Failed to persist scripts:', e);
    }
  }
}

export const scriptService = new ScriptService();
