/**
 * Suvi OpenAI Integration Client Service
 * 
 * Provides client-side helpers for OpenAI-backed AI chat, study notes,
 * and script generation routed securely through the backend server.
 * 
 * NOTE: The OPENAI_API_KEY is kept strictly on the backend and NEVER exposed to the browser.
 */

export interface OpenAIStatus {
  configured: boolean;
  status: 'ready' | 'not_configured';
  message: string;
}

export interface OpenAIChatOptions {
  message: string;
  history?: any[];
  systemInstruction?: string;
  temperature?: number;
  model?: string;
}

export class SuviOpenAIService {
  /**
   * Check if OpenAI backend integration is configured and available
   */
  async checkStatus(): Promise<OpenAIStatus> {
    try {
      const res = await fetch('/api/openai/status');
      if (!res.ok) {
        return {
          configured: false,
          status: 'not_configured',
          message: 'OpenAI API key is not configured',
        };
      }
      return await res.json();
    } catch {
      return {
        configured: false,
        status: 'not_configured',
        message: 'OpenAI API key is not configured',
      };
    }
  }

  /**
   * Send chat completion request to OpenAI through backend API proxy
   */
  async generateText(prompt: string, context?: Record<string, any>): Promise<string> {
    const res = await fetch('/api/openai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        context,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || data.error || 'OpenAI API key is not configured');
    }

    return data.text || '';
  }
}

export const openaiService = new SuviOpenAIService();
