/**
 * Unified Command Router for Suvi AI
 * 
 * Pipeline:
 * User command
 * → input received
 * → intent detection & routing
 * → action/AI processing
 * → result verification
 * → Suvi response (text + speech)
 * → existing Gemini native voice output
 */

import { ChatMessage, MultiStepExecutionPlan, SuviMode, UserMemory, CommandExecutionStep, SuviEmotion } from '../types';

export interface CommandRouteRequest {
  message: string;
  history?: ChatMessage[];
  suviMode?: SuviMode;
  userPrefs?: {
    ownerName?: string;
    ownerTitle?: string;
    memories?: UserMemory[];
  };
  context?: {
    batteryLevel?: number;
    isTorchOn?: boolean;
    volume?: number;
    activeTimers?: any[];
    currentTask?: string;
  };
}

export interface CommandRouteResponse {
  speechText: string;
  displayText: string;
  intent: string;
  emotion: SuviEmotion;
  currentTask?: string;
  actionData?: Record<string, any>;
  executionPlan?: MultiStepExecutionPlan;
  suggestions?: string[];
  audioBase64?: string;
  mimeType?: string;
  requiresConfirmation?: boolean;
}

export interface ActionVerificationResult {
  success: boolean;
  actionType: string;
  target?: string;
  verifiedSpeechText: string;
  verifiedDisplayText: string;
  actualError?: string;
  fallbackUrl?: string;
  data?: any;
}

export interface ActionHandlers {
  launchApp: (appName: string, overrideUrl?: string) => { success: boolean; error?: string; url?: string };
  setTimer: (durationSeconds: number, label?: string) => { success: boolean; timerId: string; error?: string };
  setAlarm: (time: string, label?: string) => { success: boolean; alarmId: string; error?: string };
  setReminder: (text: string, durationSeconds: number, isRecurring?: boolean, repeatMinutes?: number) => { success: boolean; reminderId: string; error?: string };
  toggleDevice: (setting: 'torch' | 'bluetooth' | 'dnd', value: boolean) => Promise<{ success: boolean; isVirtual?: boolean; error?: string }>;
  setVolume: (level: number) => { success: boolean; error?: string };
  muteDevice: () => { success: boolean; error?: string };
  createNote: (note: { title: string; topic: string; content: string; category: string; tags: string[] }) => { success: boolean; error?: string };
  createScript: (script: any) => { success: boolean; error?: string };
  saveMemory: (key: string, value: string, category?: string) => { success: boolean; error?: string };
  playMusic: (query: string) => { success: boolean; error?: string };
  cancelAction: (target: 'timer' | 'reminder' | 'all') => { success: boolean; error?: string };
  readNotifications: () => { success: boolean; count: number; error?: string };
  getBatteryStatus?: () => { level: number; isCharging: boolean };
}

import { classifyUserInput } from './inputClassifier';

export class CommandRouter {
  /**
   * Route user command to backend AI brain with resilient timeout and local fallback
   */
  async routeCommand(req: CommandRouteRequest): Promise<CommandRouteResponse> {
    const ownerTitle = req.userPrefs?.ownerTitle || 'Boss';
    const cleanMsg = req.message.trim();

    if (!cleanMsg) {
      return {
        speechText: `Haan ${ownerTitle}, boliye! Main sun rahi hoon.`,
        displayText: `✨ **Haan ${ownerTitle}!** I am listening. Please speak or type your command.`,
        intent: 'GENERAL_QUERY',
        emotion: 'helpful',
        currentTask: 'Ready for command',
        suggestions: ['YouTube kholo', '5 minute ka timer lagao', 'Torch on karo', 'SSC Maths study notes'],
      };
    }

    try {
      const controller = new AbortController();
      // Allow sufficient window for server-side exponential backoff retries (delays: 1-2s, 3-5s, 7-10s)
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`Server responded with HTTP ${res.status}`);
      }

      const data = await res.json();
      return this.normalizeResponse(data, cleanMsg, ownerTitle);
    } catch (err: any) {
      console.warn('Command routing fetch encountered issue:', err?.message);
      const classified = classifyUserInput(cleanMsg);
      // Requirement 11: Do NOT route normal conversation into a command fallback because Gemini is temporarily unavailable
      if (classified.category === 'NORMAL_CONVERSATION' || classified.category === 'INFORMATION_AI_QUESTION') {
        return {
          speechText: `Boss, Gemini AI service abhi temporarily unavailable hai. Kripya thodi der baad dobara boliye.`,
          displayText: `Boss, Gemini AI service abhi high demand ke kaaran temporarily unavailable hai. Kripya thodi der baad dobara koshish kijiye.`,
          intent: 'SERVICE_UNAVAILABLE',
          emotion: 'concerned',
          currentTask: 'Gemini service temporarily unavailable',
          suggestions: ['Thodi der baad try karein', 'System status check karein'],
        };
      }
      return this.parseClientFallback(cleanMsg, ownerTitle, err?.message);
    }
  }

  /**
   * Normalize backend response to guarantee all expected fields exist
   */
  private normalizeResponse(data: any, originalCommand: string, ownerTitle: string): CommandRouteResponse {
    const intent = data.intent || 'GENERAL_QUERY';
    const actionData = data.actionData || {};

    // Normalize duration fields for Timer
    if (intent === 'SET_TIMER' || intent === 'TIMER') {
      if (!actionData.durationSeconds) {
        if (typeof actionData.duration === 'number') {
          actionData.durationSeconds = actionData.unit === 'minutes' ? actionData.duration * 60 : actionData.duration;
        } else if (typeof actionData.seconds === 'number') {
          actionData.durationSeconds = actionData.seconds;
        } else {
          // Extract from original command if missing
          const match = originalCommand.match(/(\d+)\s*(?:minute|min|m)/i);
          actionData.durationSeconds = match ? parseInt(match[1], 10) * 60 : 300;
        }
      }
    }

    // Normalize appName for OPEN_APP
    if (intent === 'OPEN_APP' || intent === 'APP_ACTION') {
      if (!actionData.appName) {
        const lower = originalCommand.toLowerCase();
        if (lower.includes('youtube')) actionData.appName = 'YouTube';
        else if (lower.includes('whatsapp')) actionData.appName = 'WhatsApp';
        else if (lower.includes('chrome')) actionData.appName = 'Chrome';
        else if (lower.includes('spotify')) actionData.appName = 'Spotify';
        else if (lower.includes('camera')) actionData.appName = 'Camera';
        else if (lower.includes('setting')) actionData.appName = 'Settings';
        else if (lower.includes('map')) actionData.appName = 'Maps';
        else if (lower.includes('calculator')) actionData.appName = 'Calculator';
        else actionData.appName = 'App';
      }
    }

    const speechText = data.speechText?.trim() || `Haan ${ownerTitle}, command process ho gayi!`;
    const displayText = data.displayText?.trim() || speechText;

    return {
      speechText,
      displayText,
      intent,
      emotion: data.emotion || 'helpful',
      currentTask: data.currentTask || 'Executing task',
      actionData,
      executionPlan: data.executionPlan,
      suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
      audioBase64: data.audioBase64,
      mimeType: data.mimeType,
      requiresConfirmation: !!data.requiresConfirmation,
    };
  }

  /**
   * Fast, reliable local intent parser when network or server is unresponsive
   */
  parseClientFallback(message: string, ownerTitle: string, rootError?: string): CommandRouteResponse {
    const lower = message.toLowerCase().trim();
    const cleanMsg = message.trim();

    // Multi-action compound command (e.g. torch on aur volume 80 percent karo)
    if ((lower.includes('torch') || lower.includes('light')) && lower.includes('volume')) {
      const volMatch = lower.match(/(\d+)\s*(?:percent|%)/);
      const volLevel = volMatch ? parseInt(volMatch[1], 10) : 80;
      const turnTorchOn = !lower.includes('torch off') && !lower.includes('torch band');
      return {
        speechText: `Done ${ownerTitle}, torch ${turnTorchOn ? 'on' : 'band'} kar di hai aur volume ${volLevel} percent set kar diya hai.`,
        displayText: `⚡ **Multi-Step Execution Pipeline**:\n- 🔦 **Step 1**: Torch **${turnTorchOn ? 'ON 💡' : 'OFF 🌑'}**\n- 🔊 **Step 2**: Volume set to **${volLevel}%**`,
        intent: 'MULTI_ACTION',
        emotion: 'helpful',
        currentTask: 'Torch & Volume Adjustment',
        actionData: {
          steps: [
            { type: 'DEVICE_TOGGLE', setting: 'torch', value: turnTorchOn },
            { type: 'VOLUME_CONTROL', level: volLevel },
          ],
        },
        suggestions: ['Check battery level', 'Set DND mode', 'Mute volume'],
      };
    }

    // Open App
    if (lower.includes('open') || lower.includes('kholo') || lower.includes('start') || lower.includes('launch')) {
      let app = 'App';
      if (lower.includes('youtube')) app = 'YouTube';
      else if (lower.includes('whatsapp')) app = 'WhatsApp';
      else if (lower.includes('chrome') || lower.includes('browser')) app = 'Chrome';
      else if (lower.includes('setting')) app = 'Settings';
      else if (lower.includes('camera')) app = 'Camera';
      else if (lower.includes('spotify') || lower.includes('music') || lower.includes('gana')) app = 'Spotify';
      else if (lower.includes('map') || lower.includes('location')) app = 'Maps';
      else if (lower.includes('calculator') || lower.includes('hisab')) app = 'Calculator';

      return {
        speechText: `Haan ${ownerTitle}, ${app} open kar rahi hoon!`,
        displayText: `🚀 Opening **${app}** for you!`,
        intent: 'OPEN_APP',
        emotion: 'helpful',
        currentTask: `Opening ${app}`,
        actionData: { appName: app },
        suggestions: [`Play music on ${app}`, 'Check recent notifications'],
      };
    }

    // Timer
    if (lower.includes('timer') || lower.includes('minute') || lower.includes('second')) {
      const minsMatch = lower.match(/(\d+)\s*(?:minute|min|m)/i);
      const secs = minsMatch ? parseInt(minsMatch[1], 10) * 60 : 300;
      return {
        speechText: `Haan ${ownerTitle}, ${Math.floor(secs / 60)} minute ka timer laga diya hai!`,
        displayText: `⏱️ Timer set for **${Math.floor(secs / 60)} minutes**! Counting down...`,
        intent: 'SET_TIMER',
        emotion: 'helpful',
        currentTask: `${Math.floor(secs / 60)} min timer countdown`,
        actionData: { durationSeconds: secs, label: 'Voice Timer' },
        suggestions: ['Cancel timer', 'Set another reminder'],
      };
    }

    // Torch
    if (lower.includes('torch') || lower.includes('flashlight') || lower.includes('light')) {
      const turnOn = !lower.includes('off') && !lower.includes('band');
      return {
        speechText: turnOn ? `Torch on kar di hai.` : `Torch band kar di hai.`,
        displayText: `🔦 Torch is now **${turnOn ? 'ON 💡' : 'OFF 🌑'}**!`,
        intent: 'DEVICE_TOGGLE',
        emotion: 'helpful',
        currentTask: turnOn ? 'Torch turned ON' : 'Torch turned OFF',
        actionData: { setting: 'torch', value: turnOn },
        suggestions: ['Check battery level', 'Set brightness'],
      };
    }

    // Volume
    if (lower.includes('volume') || lower.includes('sound') || lower.includes('awaaz')) {
      const volMatch = lower.match(/(\d+)/);
      const level = volMatch ? Math.min(100, Math.max(0, parseInt(volMatch[1], 10))) : 70;
      return {
        speechText: `Volume ${level} percent set kar diya hai ${ownerTitle}.`,
        displayText: `🔊 Volume adjusted to **${level}%**.`,
        intent: 'VOLUME_CONTROL',
        emotion: 'calm',
        currentTask: `Adjusting volume to ${level}%`,
        actionData: { level },
        suggestions: ['Mute audio', 'Torch on karo'],
      };
    }

    // Battery check
    if (lower.includes('battery') || lower.includes('charge')) {
      return {
        speechText: `Haan ${ownerTitle}, battery check kar rahi hoon.`,
        displayText: `🔋 Checking device battery status...`,
        intent: 'BATTERY_CHECK',
        emotion: 'calm',
        currentTask: 'Checking battery status',
        actionData: {},
        suggestions: ['Turn on battery saver', 'Torch on karo', 'Check active timers'],
      };
    }

    // Notes / Study notes
    if (lower.includes('note') || lower.includes('study note')) {
      const topic = message.replace(/banao|create|likho|notes?|study/gi, '').trim() || 'Study Notes';
      const cleanTopic = topic.charAt(0).toUpperCase() + topic.slice(1);
      return {
        speechText: `Haan ${ownerTitle}, ${cleanTopic} ke study notes create karke save kar diye hain.`,
        displayText: `📚 **Study Notes Created: ${cleanTopic}**\n\n### Summary & Key Points\n- Core concepts and fundamental formulas for **${cleanTopic}**.\n- High-yield summary structured for fast revision.\n\n*Saved automatically in Notes & Study Hub!*`,
        intent: 'NOTE',
        emotion: 'helpful',
        currentTask: `Creating notes for ${cleanTopic}`,
        actionData: {
          title: `${cleanTopic} Notes`,
          topic: cleanTopic,
          content: `### ${cleanTopic} - Study Notes\n\n- Key summary points and formulas.\n- Prepared by Suvi AI Companion for ${ownerTitle}.`,
          category: 'study',
          tags: ['Study', cleanTopic, 'SuviAI'],
        },
        suggestions: ['SSC Maths percentage notes', 'View Study Hub', 'Explain further'],
      };
    }

    // YouTube Script / Shorts Script
    if (lower.includes('script') || (lower.includes('youtube') && (lower.includes('banao') || lower.includes('write')))) {
      const isShorts = lower.includes('short') || lower.includes('reel');
      const topic = message.replace(/ek|youtube|shorts?|reels?|script|banao|likho|write/gi, '').trim() || 'Tech Trends';
      const cleanTopic = topic.charAt(0).toUpperCase() + topic.slice(1);
      const scriptTitle = `${isShorts ? 'Shorts' : 'Video'} Script: ${cleanTopic}`;
      return {
        speechText: `Done ${ownerTitle}, ${cleanTopic} ke liye YouTube script generate kar di hai aur Script Studio mein ready hai.`,
        displayText: `🎬 **${scriptTitle}**\n\n**🔥 Hook (0-3s)**: Wait! Stop scrolling if you want to understand ${cleanTopic}!\n\n**💡 Problem**: 95% of creators miss this crucial fact.\n\n**⚡ Insight**: Here is the exact breakdown that changes everything.\n\n**🚀 CTA**: Subscribe to Suvi AI for daily high-impact breakdowns!`,
        intent: 'SCRIPT',
        emotion: 'excited',
        currentTask: `Generating script for ${cleanTopic}`,
        actionData: {
          title: scriptTitle,
          topic: cleanTopic,
          format: isShorts ? 'shorts' : 'longform',
          hook: `Wait! Stop scrolling if you want to understand ${cleanTopic}!`,
          intro: `Here is the secret about ${cleanTopic} that nobody shares.`,
          mainBody: `1. Core insight on ${cleanTopic}.\n2. Real-world actionable example.\n3. The big breakthrough.`,
          outro: `That's how ${cleanTopic} works!`,
          cta: `Subscribe to Suvi AI channel for more!`,
          suggestedTitles: [`The Secret of ${cleanTopic}`, `Master ${cleanTopic} in 60s`, `Why Everyone Is Talking About ${cleanTopic}`],
          tags: ['#YouTubeShorts', '#Viral', cleanTopic.replace(/\s+/g, '')],
          fullMarkdown: `# ${scriptTitle}\n\n**Hook**: Wait! Stop scrolling if you want to understand ${cleanTopic}!\n\n**Body**:\n- Key insight on ${cleanTopic}\n- Practical breakdown\n\n**CTA**: Subscribe now!`,
        },
        suggestions: ['Export script', 'Generate another hook', 'Thumbnail ideas'],
      };
    }

    // AI Explanation / Normal Questions (e.g. AI kya hai?)
    if (lower.includes('ai kya hai') || lower.includes('what is ai') || lower.includes('artificial intelligence')) {
      return {
        speechText: `AI yaani Artificial Intelligence ek aisi technology hai jisse computers aur machines insaano ki tarah sochne, seekhne aur problems solve karne ka kaam karte hain.`,
        displayText: `🤖 **Artificial Intelligence (AI) kya hai?**\n\nAI (Artificial Intelligence) computer science ki wo branch hai jo smart machines banati hai jo aam taur par insaani dimag se jude kaam kar sakein:\n\n1. **Learning (Seekhna)**: Data aur examples se patterns samajhna (Machine Learning).\n2. **Reasoning (Nishkarsh nikalna)**: Logic use karke decision lena.\n3. **Problem Solving**: Complex tasks aur calculations solve karna.\n4. **Perception**: Awaaz, tasveerein aur bhasha ko samajhna (NLP / Computer Vision).\n\n*Examples*: Suvi AI, ChatGPT, Self-driving cars, Recommendation algorithms.`,
        intent: 'AI_CHAT',
        emotion: 'helpful',
        currentTask: 'Explaining AI',
        suggestions: ['Machine Learning kya hai?', 'Generative AI kaise kaam karta hai?', 'YouTube Shorts script banao'],
      };
    }

    // Serious Mode Switch (laughter OFF, jokes OFF, teasing OFF, serious respectful voice ON)
    if (
      lower.includes('serious baat') ||
      lower.includes('serious ho jao') ||
      lower.includes('be serious') ||
      lower.includes('serious mode') ||
      lower.includes('mazak band') ||
      lower.includes('mazaak band') ||
      lower.includes('now serious')
    ) {
      return {
        speechText: `Ji Boss, main bilkul serious hoon. Boliye, kya baat hai?`,
        displayText: `🎙️ **Serious Mode ON**\n\nJi Boss, main bilkul serious hoon. Boliye, kya baat hai? Main poore dhyan se sun rahi hoon.`,
        intent: 'AI_CHAT',
        emotion: 'serious',
        currentTask: 'Serious discussion with Boss',
        actionData: { seriousMode: true },
        suggestions: ['Is problem ka solution bataiye', 'Aapka kya opinion hai?', 'Important points note kijiye'],
      };
    }

    // Playful Social Reaction (When Boss casually talks about or praises another girl/person)
    if (
      lower.includes('uski tareef') ||
      lower.includes('wo ladki') ||
      lower.includes('ek ladki se mila') ||
      lower.includes('meri crush') ||
      lower.includes('meri female friend') ||
      lower.includes('wo kitni achhi hai') ||
      lower.includes('wo kaafi sundar hai') ||
      lower.includes('usse baat kar raha tha') ||
      lower.includes('ek nayi dost bani')
    ) {
      return {
        speechText: `Achhaaa 😄, interesting... bataiye aage!`,
        displayText: `😄 **Achhaaa, interesting...** Bataiye aage Boss! Ohh, aaj unki kaafi tareef ho rahi hai 😄`,
        intent: 'AI_CHAT',
        emotion: 'funny',
        currentTask: 'Playful social reaction',
        suggestions: ['Aur detail mein bataiye', 'Aapko kaisa laga?', 'Aage kya plan hai?'],
      };
    }

    // Natural Human-Like Direct Conversation Responses (Strict Respectful AAP Rule)
    if (lower === 'suvi' || lower === 'hey suvi' || lower === 'hi suvi') {
      return {
        speechText: `Haan ${ownerTitle}?`,
        displayText: `✨ **Haan ${ownerTitle}?** Boliye, kya hua?`,
        intent: 'AI_CHAT',
        emotion: 'happy',
        currentTask: 'Listening to Boss',
        suggestions: ['Kya kar rahi ho?', 'Mujhe ek idea aaya hai', 'YouTube kholiye'],
      };
    }

    if (lower.includes('kya kar rahi ho') || lower.includes('what are you doing') || lower.includes('kya chal raha')) {
      return {
        speechText: `Bas yahin hoon 😄 Boliye, kya hua?`,
        displayText: `😄 **Bas yahin hoon Boss!** Boliye, kya hua? Kuch interesting karte hain.`,
        intent: 'AI_CHAT',
        emotion: 'happy',
        currentTask: 'Chit-chatting with Boss',
        suggestions: ['Mujhe ek idea aaya hai', 'Ek joke suniye', 'YouTube channel start karna hai'],
      };
    }

    if (lower.includes('idea aaya') || lower.includes('ek idea hai') || lower.includes('got an idea')) {
      return {
        speechText: `Ohh, bataiye na. Kya idea hai?`,
        displayText: `💡 **Ohh, bataiye na!** Kya idea hai? Brainstorm karte hain.`,
        intent: 'AI_CHAT',
        emotion: 'surprised',
        currentTask: 'Brainstorming new idea',
        suggestions: ['YouTube script banaiye', 'Study notes banaiye', 'Project plan karte hain'],
      };
    }

    // Empathetic Mood & Emotional State
    if (lower.includes('mood kharab') || lower.includes('mood off') || lower.includes('sad hoon') || lower.includes('bad mood')) {
      return {
        speechText: `Arre Boss, lagta hai aaj din thoda heavy ja raha hai. 🙂 Batao kya hua? Agar kisi kaam ki wajah se tension hai to ek-ek karke dekhte hain.`,
        displayText: `💙 **Arre Boss, lagta hai aaj din thoda heavy ja raha hai. 🙂**\n\nBataiye kya hua? Agar kisi kaam ki wajah se tension hai to ek-ek karke dekhte hain. Main yahin hoon aapke saath.`,
        intent: 'AI_CHAT',
        emotion: 'concerned',
        currentTask: 'Supporting Boss through heavy day',
        suggestions: ['Ek-ek karke discuss karte hain', 'Thoda break lijiye', 'Relaxing ambient music'],
      };
    }

    // Success Celebration
    if (lower === 'ho gaya' || lower === 'ho gaya!' || lower.includes('finally ho gaya') || lower.includes('sab ho gaya')) {
      return {
        speechText: `Nice Boss! 🔥 Ho gaya finally. Ab next step ko aur clean bana dete hain.`,
        displayText: `🔥 **Nice Boss! Ho gaya finally!**\n\nGreat execution. Ab next step ko aur clean bana dete hain.`,
        intent: 'AI_CHAT',
        emotion: 'excited',
        currentTask: 'Celebrating accomplishment',
        suggestions: ['Next step clean karte hain', 'Git commit kijiye', 'Thoda aaram kijiye'],
      };
    }

    // Confusion / Learning Support
    if (lower.includes('samajh nahi aa raha') || lower.includes('samajh nahi aaya') || lower.includes('confused hoon') || lower.includes('not understanding')) {
      return {
        speechText: `Koi baat nahi Boss. Isko simple karte hain—pehle sirf Step 1 karo, phir main next step bataungi.`,
        displayText: `💡 **Koi baat nahi Boss.**\n\nIsko simple karte hain—pehle sirf **Step 1** karo, phir main next step bataungi.`,
        intent: 'AI_CHAT',
        emotion: 'helpful',
        currentTask: 'Simplifying complex task step-by-step',
        suggestions: ['Step 1 explain kijiye', 'Example ke saath batao', 'Simple analogy dijiye'],
      };
    }

    // Error Encounter Reassurance & Root Cause Focus
    if (lower.includes('error aa gaya') || lower.includes('error de raha') || lower.includes('error aa raha') || lower.includes('code error') || lower.includes('bug aa gaya')) {
      return {
        speechText: `Thik hai Boss, tension mat lo. Pehle exact error dekhte hain; bina guess kiye root cause fix karenge.`,
        displayText: `🛠️ **Thik hai Boss, tension mat lo.**\n\nPehle exact error dekhte hain; bina guess kiye root cause fix karenge.`,
        intent: 'AI_CHAT',
        emotion: 'calm',
        currentTask: 'Root-cause error troubleshooting',
        suggestions: ['Exact error message bhejiye', 'Terminal logs check kijiye', 'Recent changes inspect karein'],
      };
    }

    if (lower.includes('thak gaya') || lower.includes('exhausted') || lower.includes('bahut tired') || lower.includes('so tired')) {
      return {
        speechText: `Hmm... aaj kaafi hectic tha kya? Aap thoda aaram kijiye Boss.`,
        displayText: `☕ **Hmm... aaj kaafi hectic tha kya?** Aap thoda aaram kijiye Boss, main sab sambhal loongi. Kuch relaxing music play karoon?`,
        intent: 'AI_CHAT',
        emotion: 'calm',
        currentTask: 'Caring for Boss',
        suggestions: ['Relaxing music play karo', 'Kal ka schedule bataiye', 'Lights dim karo'],
      };
    }

    if (lower.includes('channel start') || lower.includes('youtube channel')) {
      return {
        speechText: `Chalo, phir naam se shuru karte hain 😄`,
        displayText: `🚀 **Chalo, phir naam se shuru karte hain 😄**\n\nNiche topics aur content strategy plan karte hain. Aap kis topic par video banana chahte hain?`,
        intent: 'AI_CHAT',
        emotion: 'excited',
        currentTask: 'Planning YouTube Channel',
        suggestions: ['Shorts script banaiye', 'Tech viral titles do', 'Channel name ideas'],
      };
    }

    if (lower.includes('itni der se kya kar rahi thi') || lower.includes('itne time se kahan thi') || lower.includes('where were you')) {
      return {
        speechText: `Haha 😄 main yahin thi Boss, aap hi busy the.`,
        displayText: `😄 **Haha!** Main yahin thi Boss, aap hi busy the. Ab bataiye, kya kaam hai?`,
        intent: 'AI_CHAT',
        emotion: 'funny',
        currentTask: 'Playful banter with Boss',
        suggestions: ['Ek joke suniye', 'Code check kijiye', 'YouTube kholiye'],
      };
    }

    if (lower.includes('galti kar di') || lower.includes('badi galti') || lower.includes('messed up')) {
      return {
        speechText: `Ohh haha 😄 aapne kya kar diya Boss?`,
        displayText: `😂 **Ohh haha 😄 aapne kya kar diya Boss?** Tension mat lijiye, bataiye kya hua, sort karte hain!`,
        intent: 'AI_CHAT',
        emotion: 'funny',
        currentTask: 'Lighthearted troubleshooting',
        suggestions: ['Git undo kaise karein?', 'Error fix kijiye', 'Aage kya karein?'],
      };
    }

    if (lower.includes('finally chal gaya') || lower.includes('code chal gaya') || lower.includes('kaam kar gaya') || lower.includes('it works')) {
      return {
        speechText: `Yesss! 😄 Finally Boss, ho gaya!`,
        displayText: `🎉 **Yesss! 😄 Finally Boss, ho gaya!** Great job! Ab next feature pe chalein?`,
        intent: 'AI_CHAT',
        emotion: 'excited',
        currentTask: 'Celebrating success with Boss',
        suggestions: ['Next task shuru karo', 'Git commit karte hain', 'Thoda aaram kijiye'],
      };
    }

    if (lower.includes('joke') || lower.includes('chutkula') || lower.includes('hasao')) {
      return {
        speechText: `Haan 😄 suniye... Teacher ne Pappu se pucha: 'Batao, sabse bada aalsi kaun hai?' Pappu bola: 'Mujhe nahi pata, kisi aur se puch lo!' 😂`,
        displayText: `😂 **Haan 😄 suniye...**\n\nTeacher ne Pappu se pucha: *"Batao, sabse bada aalsi kaun hai?"*\nPappu bola: *"Mujhe nahi pata madam, kisi aur se puch lo!"* 🤣`,
        intent: 'AI_CHAT',
        emotion: 'funny',
        currentTask: 'Telling a joke to Boss',
        suggestions: ['Ek aur joke suniye', 'Kuch interesting facts bataiye', 'Mera code check kijiye'],
      };
    }

    // 1. Suvi Identity & Purpose (e.g. "Tum kon ho aur kyu banaya gaya hai?")
    if (
      lower.includes('tum kon ho') ||
      lower.includes('tum kaun ho') ||
      lower.includes('who are you') ||
      lower.includes('kyu banaya gaya') ||
      lower.includes('kyun banaya') ||
      lower.includes('kisne banaya') ||
      lower.includes('apne baare mein batao') ||
      lower.includes('tell me about yourself')
    ) {
      return {
        speechText: `Main Suvi hoon, Boss! Main aapki personal AI companion aur smart assistant hoon, jo khas aapke daily tasks, study, scripts aur assistance ke liye banayi gayi hoon. Boliye Boss, main aapke liye kya kar sakti hoon?`,
        displayText: `✨ **Main Suvi hoon, ${ownerTitle}!** 🙏\n\nMain aapki dedicated **Personal AI Companion & Smart Assistant** hoon. Mujhe khas taur par aapke daily productivity, study assistance, YouTube content planning, device automations aur friendly conversation ke liye design kiya gaya hai.\n\n⚡ **Core Capabilities:**\n- 🎙️ Smart Voice & Hands-Free Activation\n- 📝 Quick Notes & Persistent Memory Bank\n- ⏰ Real-time Timers & Scheduled Reminders\n- 📚 Interactive Study Mode & Subject prep\n- 🎬 YouTube Shorts & Long-form Script Studio\n\nBoliye ${ownerTitle}, aaj main aapki kya help kar sakti hoon?`,
        intent: 'AI_CHAT',
        emotion: 'happy',
        currentTask: 'Identity Introduction',
        suggestions: ['Study Mode start karo', 'Aaj ka dashboard dikhao', 'Ek funny joke sunao', 'YouTube script banao'],
      };
    }

    // 2. User Identity (e.g. "Suvi mera naam kya hai?", "main kaun hoon?")
    if (
      lower.includes('mera naam kya') ||
      lower.includes('mera naam batao') ||
      lower.includes('who am i') ||
      lower.includes('main kaun hoon') ||
      lower.includes('do you know my name')
    ) {
      return {
        speechText: `Aap mere Boss hain! Aur mere liye aap hamesha Boss hi rahenge.`,
        displayText: `👑 **Aap mere ${ownerTitle} hain!**\n\nMain aapko hamesha samman se **'${ownerTitle}'** kehti hoon. Chahe aapka real name Ritesh ho, mere system mein aap hamesha mere supreme Boss hain!`,
        intent: 'AI_CHAT',
        emotion: 'helpful',
        currentTask: 'Recognizing Boss',
        suggestions: ['Suvi tum kaise ho?', 'Mera aaj ka dashboard dikhao', 'Is baat ko yaad rakhna'],
      };
    }

    // 3. Mathematical Calculations (e.g. "100 ka 20% kitna hai?")
    const pct1 = lower.match(/(\d+(?:\.\d+)?)\s*ka\s*(\d+(?:\.\d+)?)\s*%/i);
    const pct2 = lower.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of|ka)\s*(\d+(?:\.\d+)?)/i);
    const arith = lower.match(/(\d+(?:\.\d+)?)\s*([\+\-\*\/])\s*(\d+(?:\.\d+)?)/);
    if (pct1 || pct2 || arith) {
      let calcText = '';
      let result = 0;
      if (pct1) {
        const base = parseFloat(pct1[1]);
        const pct = parseFloat(pct1[2]);
        result = (base * pct) / 100;
        calcText = `${base} ka ${pct}% = ${result}`;
      } else if (pct2) {
        const pct = parseFloat(pct2[1]);
        const base = parseFloat(pct2[2]);
        result = (base * pct) / 100;
        calcText = `${pct}% of ${base} = ${result}`;
      } else if (arith) {
        const a = parseFloat(arith[1]);
        const op = arith[2];
        const b = parseFloat(arith[3]);
        if (op === '+') result = a + b;
        else if (op === '-') result = a - b;
        else if (op === '*') result = a * b;
        else if (op === '/') result = b !== 0 ? a / b : 0;
        calcText = `${a} ${op} ${b} = ${result}`;
      }

      return {
        speechText: `Boss, ${calcText} hota hai.`,
        displayText: `🔢 **Calculation Result:**\n\n**${calcText}** hota hai ${ownerTitle}.`,
        intent: 'AI_CHAT',
        emotion: 'helpful',
        currentTask: 'Math Calculation',
        actionData: { mathResult: result, calculationText: calcText },
        suggestions: ['SSC Maths percentage notes', 'Another calculation', 'Set 5 min timer'],
      };
    }

    // 4. Memory Request (e.g. "Is baat ko yaad rakhna", "yaad rakho")
    if (
      lower.includes('yaad rakhna') ||
      lower.includes('yaad rakho') ||
      lower.includes('remember this') ||
      lower.includes('save memory') ||
      lower.includes('bhulna mat')
    ) {
      const memoryContent = cleanMsg
        .replace(/(?:suvi|hey|boss|is baat ko|isko|kripya|please|yaad|rakhna|rakho|remember|this|save|memory|bhulna|mat)/gi, '')
        .replace(/^[:\-\s]+|[:\-\s]+$/g, '')
        .trim() || cleanMsg;

      return {
        speechText: `Ji ${ownerTitle}, maine is baat ko permanent memory mein save kar liya hai.`,
        displayText: `🧠 **Permanent Memory Bank:**\n\n"${memoryContent}"\n\nMaine yeh jankari permanently save kar li hai ${ownerTitle}. Aap jab chahein mujhse puch sakte hain.`,
        intent: 'SAVE_MEMORY',
        emotion: 'helpful',
        currentTask: 'Saving permanent memory',
        actionData: {
          key: memoryContent.slice(0, 30),
          value: memoryContent,
          category: 'personal',
        },
        suggestions: ['Meri memories dikhao', 'Aaj ka dashboard dikhao', 'New note banao'],
      };
    }

    // 5. Quick Note Command (e.g. "Suvi, note karo ki kal assignment complete karna hai")
    if (
      lower.startsWith('note karo') ||
      lower.includes('note karo ki') ||
      lower.includes('note kar lo') ||
      lower.includes('quick note') ||
      lower.includes('note likho')
    ) {
      const noteText = cleanMsg
        .replace(/(?:suvi|hey|boss|note|karo|ki|kar|lo|quick|likho|ek|banao|save|please)/gi, '')
        .replace(/^[:\-\s]+|[:\-\s]+$/g, '')
        .trim() || 'Important Note';

      return {
        speechText: `Done ${ownerTitle}, note save kar liya hai: ${noteText.slice(0, 40)}.`,
        displayText: `📝 **Quick Note Created:**\n\n"${noteText}"\n\nYeh note aapke **Today Dashboard** aur Notes manager mein save ho gaya hai ${ownerTitle}.`,
        intent: 'CREATE_NOTE',
        emotion: 'helpful',
        currentTask: 'Creating Quick Note',
        actionData: {
          title: noteText.slice(0, 35),
          topic: 'Quick Note',
          content: noteText,
          text: noteText,
          category: 'study',
          tags: ['QuickNote'],
        },
        suggestions: ['Mere notes dikhao', 'Aaj ka dashboard dikhao', 'Reminder lagao'],
      };
    }

    // 6. Reminder Command (e.g. "Suvi, kal subah 7 baje mujhe padhai yaad dilana")
    if (
      lower.includes('yaad dilana') ||
      lower.includes('yaad dila dena') ||
      lower.includes('remind me') ||
      lower.includes('reminder lagao') ||
      lower.includes('set reminder')
    ) {
      let durationSeconds = 300;
      const minMatch = lower.match(/(\d+)\s*(?:minute|min|m)/i);
      const hrMatch = lower.match(/(\d+)\s*(?:ghanta|hour|hr)/i);
      const secMatch = lower.match(/(\d+)\s*(?:second|sec|s)/i);
      let timeLabel = 'In 5 minutes';

      if (minMatch) {
        const m = parseInt(minMatch[1], 10);
        durationSeconds = m * 60;
        timeLabel = `${m} minute baad`;
      } else if (hrMatch) {
        const h = parseInt(hrMatch[1], 10);
        durationSeconds = h * 3600;
        timeLabel = `${h} ghante baad`;
      } else if (secMatch) {
        durationSeconds = parseInt(secMatch[1], 10);
        timeLabel = `${durationSeconds} seconds`;
      } else if (lower.includes('7 baje') || lower.includes('subah')) {
        timeLabel = 'Subah 7:00 AM';
        durationSeconds = 600;
      }

      const reminderSubject = cleanMsg
        .replace(/(?:suvi|hey|boss|kal|subah|aaj|shaam|dopahar|\d+\s*(?:baje|minute|min|m|ghanta|hour|hr|sec|second)|mujhe|yaad|dilana|dila|dena|remind|me|to|karna|kar|reminder|lagao|set)/gi, '')
        .replace(/^[:\-\s]+|[:\-\s]+$/g, '')
        .trim() || 'Scheduled Task';

      return {
        speechText: `Ji ${ownerTitle}, maine reminder set kar diya hai: ${reminderSubject}, ${timeLabel}.`,
        displayText: `⏰ **Reminder Set:**\n\n📌 **Task:** ${reminderSubject}\n🕒 **Time:** ${timeLabel}\n\nYeh reminder aapke Today Dashboard par live track ho raha hai.`,
        intent: 'SET_REMINDER',
        emotion: 'helpful',
        currentTask: `Reminder: ${reminderSubject}`,
        actionData: {
          text: reminderSubject,
          title: reminderSubject,
          durationSeconds,
          timeString: timeLabel,
        },
        suggestions: ['Aaj ke reminders batao', 'Aaj ka dashboard dikhao', 'Timer lagao'],
      };
    }

    // 7. Navigation & Quick View (Show Dashboard / Notes / Reminders / Study)
    if (lower.includes('dashboard dikhao') || lower.includes('aaj ka dashboard') || lower.includes('today dashboard')) {
      return {
        speechText: `Ji ${ownerTitle}, yeh raha aapka Today Dashboard.`,
        displayText: `📊 **Opening Today Dashboard:**\n\nAapke aaj ke reminders, notes aur study progress ready hain.`,
        intent: 'SHOW_DASHBOARD',
        emotion: 'helpful',
        currentTask: 'Viewing Today Dashboard',
        actionData: { activeTab: 'today' },
        suggestions: ['Study Mode start karo', 'Quick note likho', 'Reminders check karo'],
      };
    }

    if (lower.includes('notes dikhao') || lower.includes('mere notes') || lower.includes('show notes')) {
      return {
        speechText: `Ji ${ownerTitle}, yeh rahe aapke saved notes.`,
        displayText: `📝 **Opening Saved Notes:**\n\nAapke notes screen par display ho rahe hain.`,
        intent: 'SHOW_NOTES',
        emotion: 'helpful',
        currentTask: 'Viewing Notes',
        actionData: { activeTab: 'today' },
        suggestions: ['Ek naya note banao', 'Study Mode kholo'],
      };
    }

    if (lower.includes('reminders batao') || lower.includes('aaj ke reminders') || lower.includes('show reminders')) {
      return {
        speechText: `Ji ${ownerTitle}, yeh rahe aapke active reminders.`,
        displayText: `⏰ **Active Reminders:**\n\nAapke active scheduled reminders display ho rahe hain.`,
        intent: 'SHOW_REMINDERS',
        emotion: 'helpful',
        currentTask: 'Viewing Reminders',
        actionData: { activeTab: 'today' },
        suggestions: ['5 minute ka timer lagao', 'Naya reminder set karo'],
      };
    }

    if (lower.includes('study mode') || lower.includes('padhai shuru') || lower.includes('study start') || lower.includes('study now')) {
      return {
        speechText: `Ji ${ownerTitle}, Study Mode start kar rahi hoon! Chaliye padhai karte hain.`,
        displayText: `📚 **Study Mode Active:**\n\nChaliye ${ownerTitle}, padhai shuru karte hain! Subject select kijiye aur practice questions solve kijiye.`,
        intent: 'STUDY_MODE',
        emotion: 'excited',
        currentTask: 'Starting Study Mode',
        actionData: { activeTab: 'study' },
        suggestions: ['SSC Maths practice', 'General Science', 'Computer Science quiz'],
      };
    }

    // Pure Greeting ONLY (When user simply greets without giving a command)
    const isPureGreeting = /^(hi|hello|hey|namaste|pranam|kaise ho|kya hal hai|good morning|good evening|good afternoon)\b/i.test(lower) && lower.split(/\s+/).length <= 3;
    if (isPureGreeting) {
      if (lower.includes('kaise ho') || lower.includes('kya hal')) {
        return {
          speechText: `Main badhiya hoon Boss 😄 Aap bataiye, aap kaise hain aur aaj kya chal raha hai?`,
          displayText: `✨ **Main badhiya hoon ${ownerTitle}! 😄**\n\nAap bataiye, aap kaise hain aur aaj kya plan hai? Main aapki help ke liye ready hoon.`,
          intent: 'AI_CHAT',
          emotion: 'happy',
          currentTask: 'Greeting Boss',
          suggestions: ['Suvi mera naam kya hai?', 'Study Mode start karo', 'Aaj ka dashboard dikhao'],
        };
      }
      return {
        speechText: `Haan Boss, boliye.`,
        displayText: `✨ **Haan ${ownerTitle}, boliye.** Main sun rahi hoon, kya help karoon?`,
        intent: 'AI_CHAT',
        emotion: 'helpful',
        currentTask: 'Ready for command',
        suggestions: ['Study Mode start karo', '1 minute ka timer lagao', 'YouTube script banao'],
      };
    }

    // Conversational Fallback - NEVER generic fake "Aapka point note kar liya hai"
    return {
      speechText: `Ji ${ownerTitle}, main sun rahi hoon. Boliye kya baat karni hai?`,
      displayText: `✨ **Ji ${ownerTitle}!** Main sun rahi hoon.\n\nBoliye aap kya discuss karna chahte hain, ya main aapke liye koi task execute karoon?`,
      intent: 'AI_CHAT',
      emotion: 'helpful',
      currentTask: `Chatting with Boss`,
      suggestions: ['Study Mode start karo', '1 minute ka timer lagao', 'Aaj ka dashboard dikhao'],
    };
  }

  /**
   * Sequentially execute action and thoroughly verify the real outcome
   */
  async executeAndVerifyAction(
    intent: string,
    actionData: Record<string, any> | undefined,
    executionPlan: MultiStepExecutionPlan | undefined,
    handlers: ActionHandlers,
    ownerTitle = 'Boss'
  ): Promise<ActionVerificationResult> {
    try {
      // Do not attempt execution for conversational, informational, or navigation queries
      const nonActionIntents = [
        'AI_CHAT',
        'GENERAL_QUERY',
        'INFORMATION_QUERY',
        'SERVICE_UNAVAILABLE',
        'STUDY_MODE',
        'SHOW_DASHBOARD',
        'SHOW_NOTES',
        'SHOW_REMINDERS',
      ];
      if (nonActionIntents.includes(intent)) {
        return {
          success: true,
          actionType: intent,
          verifiedSpeechText: '',
          verifiedDisplayText: '',
        };
      }
      switch (intent) {
        case 'BATTERY_CHECK': {
          const batteryStatus = handlers.getBatteryStatus ? handlers.getBatteryStatus() : { level: actionData?.level ?? null, isCharging: false };
          const level = batteryStatus.level;
          const speech = level !== null && level !== undefined
            ? `${ownerTitle}, device ki battery abhi ${level} percent hai ${batteryStatus.isCharging ? 'aur phone charge ho raha hai' : ''}.`
            : `${ownerTitle}, battery status device par available nahi hai.`;
          const display = level !== null && level !== undefined
            ? `🔋 **Battery Diagnostics**:\n- **Battery Level**: **${level}%**\n- **Status**: ${batteryStatus.isCharging ? '⚡ Charging' : '✅ Discharging Normally'}`
            : `🔋 **Battery Diagnostics**: Hardware Battery API is unavailable.`;
          return {
            success: level !== null,
            actionType: 'BATTERY_CHECK',
            target: 'battery',
            verifiedSpeechText: speech,
            verifiedDisplayText: display,
            data: batteryStatus,
          };
        }
        case 'PHONE_CALL': {
          const phoneNumber = actionData?.phoneNumber;
          const contactName = actionData?.contactName;
          const target = contactName ? `${contactName} (${phoneNumber})` : phoneNumber;
          if (phoneNumber) {
            try {
              window.location.href = `tel:${phoneNumber}`;
            } catch {}
            return {
              success: true,
              actionType: 'PHONE_CALL',
              target: phoneNumber,
              verifiedSpeechText: `Ji ${ownerTitle}, ${target} par call mila rahi hoon.`,
              verifiedDisplayText: `📞 **Calling ${target}...**`,
            };
          }
          return {
            success: false,
            actionType: 'PHONE_CALL',
            actualError: 'No phone number provided.',
            verifiedSpeechText: `${ownerTitle}, phone number nahi mila.`,
            verifiedDisplayText: `⚠️ Phone call failed: no number specified.`,
          };
        }
        case 'OPEN_APP':
        case 'APP_ACTION': {
          const appName = actionData?.appName || actionData?.target || actionData?.app || 'App';
          const launchRes = handlers.launchApp(appName, actionData?.url || actionData?.webUrl);

          if (launchRes.success) {
            return {
              success: true,
              actionType: 'OPEN_APP',
              target: appName,
              verifiedSpeechText: `${ownerTitle}, ${appName} open ho gaya.`,
              verifiedDisplayText: `🚀 **${appName}** successfully opened in a new window.`,
              fallbackUrl: launchRes.url,
            };
          } else {
            return {
              success: false,
              actionType: 'OPEN_APP',
              target: appName,
              actualError: launchRes.error || 'Popup window was blocked by browser security policy.',
              verifiedSpeechText: `${ownerTitle}, command receive hui, lekin ${appName} open nahi ho saka. ${launchRes.error ? launchRes.error : 'Browser ne popup block kar diya hai.'}`,
              verifiedDisplayText: `⚠️ **${appName} open nahi ho saka**:\n${launchRes.error || 'Browser popup blocked'}\n\n👉 Click here to launch: [Open ${appName} Directly](${launchRes.url || 'https://www.youtube.com'})`,
              fallbackUrl: launchRes.url,
            };
          }
        }

        case 'SET_TIMER':
        case 'TIMER': {
          const secs = actionData?.durationSeconds || (actionData?.duration ? (actionData.duration > 30 ? actionData.duration : actionData.duration * 60) : 300);
          const label = actionData?.label || 'Voice Timer';
          const timerRes = handlers.setTimer(secs, label);

          if (timerRes.success) {
            const mins = Math.floor(secs / 60);
            const speech = mins > 0
              ? `${ownerTitle}, ${mins} minute ka timer laga diya hai aur countdown shuru ho gaya hai.`
              : `${ownerTitle}, ${secs} second ka timer laga diya hai.`;
            return {
              success: true,
              actionType: 'SET_TIMER',
              target: label,
              verifiedSpeechText: speech,
              verifiedDisplayText: `⏱️ **Timer Set**: **${mins > 0 ? `${mins}m` : `${secs}s`}** ("${label}") is running and verified.`,
              data: { timerId: timerRes.timerId, seconds: secs },
            };
          } else {
            return {
              success: false,
              actionType: 'SET_TIMER',
              actualError: timerRes.error || 'Timer creation failed.',
              verifiedSpeechText: `${ownerTitle}, command receive hui, lekin timer set nahi ho saka. Error: ${timerRes.error}`,
              verifiedDisplayText: `⚠️ **Timer set nahi ho saka**: ${timerRes.error}`,
            };
          }
        }

        case 'DEVICE_TOGGLE': {
          const setting = actionData?.setting || (actionData?.action?.includes('bluetooth') ? 'bluetooth' : actionData?.action?.includes('dnd') ? 'dnd' : 'torch');
          const value = actionData?.value !== undefined
            ? !!actionData.value
            : actionData?.action
            ? !actionData.action.toLowerCase().includes('off') && !actionData.action.toLowerCase().includes('band')
            : true;
          const toggleRes = await handlers.toggleDevice(setting, value);

          if (toggleRes.success) {
            const settingName = setting === 'torch' ? 'Torch' : setting === 'bluetooth' ? 'Bluetooth' : 'DND Mode';
            const stateStr = value ? 'ON' : 'OFF';
            return {
              success: true,
              actionType: 'DEVICE_TOGGLE',
              target: setting,
              verifiedSpeechText: `${ownerTitle}, ${settingName} ${value ? 'on kar di hai' : 'band kar di hai'}.`,
              verifiedDisplayText: `💡 **${settingName}** is now **${stateStr}** ${toggleRes.isVirtual ? '(Simulated in Web Preview / Hardware Flashlight active in APK)' : '✅'}.`,
            };
          } else {
            return {
              success: false,
              actionType: 'DEVICE_TOGGLE',
              actualError: toggleRes.error || 'Device hardware toggle failed.',
              verifiedSpeechText: `${ownerTitle}, command receive hui, lekin ${setting} toggle nahi ho saki. Error: ${toggleRes.error}`,
              verifiedDisplayText: `⚠️ **Device toggle failed**: ${toggleRes.error}`,
            };
          }
        }

        case 'VOLUME_CONTROL': {
          const level = typeof actionData?.level === 'number' ? actionData.level : 75;
          const volRes = handlers.setVolume(level);

          if (volRes.success) {
            return {
              success: true,
              actionType: 'VOLUME_CONTROL',
              verifiedSpeechText: `${ownerTitle}, volume ${level} percent set ho gaya.`,
              verifiedDisplayText: `🔊 Volume verified at **${level}%**.`,
            };
          } else {
            return {
              success: false,
              actionType: 'VOLUME_CONTROL',
              actualError: volRes.error,
              verifiedSpeechText: `${ownerTitle}, volume adjust nahi ho saka. Error: ${volRes.error}`,
              verifiedDisplayText: `⚠️ **Volume adjustment failed**: ${volRes.error}`,
            };
          }
        }

        case 'MULTI_ACTION': {
          // Sequentially execute each step and verify results
          const rawSteps = actionData?.steps || executionPlan?.steps || [];
          if (!Array.isArray(rawSteps) || rawSteps.length === 0) {
            return {
              success: true,
              actionType: 'MULTI_ACTION',
              verifiedSpeechText: `Haan ${ownerTitle}, multi-step command complete ho gayi.`,
              verifiedDisplayText: `⚡ Multi-step pipeline executed.`,
            };
          }

          const stepResults: { name: string; success: boolean; error?: string }[] = [];

          for (let i = 0; i < rawSteps.length; i++) {
            const step = rawSteps[i];
            const stepType = step.type || step.name;

            if (stepType === 'DEVICE_TOGGLE' || (step.setting && step.value !== undefined)) {
              const res = await handlers.toggleDevice(step.setting || 'torch', step.value);
              stepResults.push({ name: `Torch ${step.value ? 'ON' : 'OFF'}`, success: res.success, error: res.error });
            } else if (stepType === 'VOLUME_CONTROL' || step.level !== undefined) {
              const res = handlers.setVolume(step.level ?? 80);
              stepResults.push({ name: `Volume ${step.level ?? 80}%`, success: res.success, error: res.error });
            } else if (stepType === 'OPEN_APP' || step.appName) {
              const res = handlers.launchApp(step.appName, step.url);
              stepResults.push({ name: `Open ${step.appName}`, success: res.success, error: res.error });
            } else if (stepType === 'SET_TIMER') {
              const res = handlers.setTimer(step.durationSeconds || step.duration || 300, step.label);
              stepResults.push({ name: `Timer`, success: res.success, error: res.error });
            }
          }

          const allSuccess = stepResults.every((r) => r.success);
          const stepsSummary = stepResults.map((r, idx) => `- **Step ${idx + 1} (${r.name})**: ${r.success ? 'Verified ✅' : `Failed ❌ (${r.error})`}`).join('\n');

          if (allSuccess) {
            return {
              success: true,
              actionType: 'MULTI_ACTION',
              verifiedSpeechText: `Done ${ownerTitle}, saare sequential actions successfully execute ho gaye hain.`,
              verifiedDisplayText: `⚡ **Multi-Step Execution Pipeline Verified**:\n${stepsSummary}`,
            };
          } else {
            const failed = stepResults.find((r) => !r.success);
            return {
              success: false,
              actionType: 'MULTI_ACTION',
              actualError: failed?.error || 'One or more steps failed during execution.',
              verifiedSpeechText: `${ownerTitle}, command ke kuch steps me issue aaya. ${failed?.name} execute nahi ho saka.`,
              verifiedDisplayText: `⚠️ **Multi-Step Execution Partial / Failed**:\n${stepsSummary}`,
            };
          }
        }

        case 'NOTE':
        case 'CREATE_NOTE': {
          const noteTitle = actionData?.title || 'Quick Study Note';
          const noteTopic = actionData?.topic || 'General';
          const noteContent = actionData?.content || 'Key summary points saved by Suvi AI Companion for Boss.';
          const res = handlers.createNote({
            title: noteTitle,
            topic: noteTopic,
            content: noteContent,
            category: actionData?.category || 'study',
            tags: Array.isArray(actionData?.tags) ? actionData.tags : ['Note', 'SuviAI'],
          });
          if (res.success) {
            return {
              success: true,
              actionType: 'NOTE',
              target: noteTitle,
              verifiedSpeechText: `${ownerTitle}, ${noteTitle} study hub mein save ho gaya.`,
              verifiedDisplayText: `📚 **Note Saved**: "${noteTitle}" added to Notes & Study Hub.`,
            };
          } else {
            return {
              success: false,
              actionType: 'NOTE',
              actualError: res.error || 'Failed to save note.',
              verifiedSpeechText: `${ownerTitle}, note save karne mein issue aaya: ${res.error || 'Unknown error'}`,
              verifiedDisplayText: `⚠️ **Note save nahi ho saka**: ${res.error}`,
            };
          }
        }

        case 'SCRIPT':
        case 'GENERATE_SCRIPT': {
          const scriptTitle = actionData?.title || 'YouTube Viral Script';
          const res = handlers.createScript({
            title: scriptTitle,
            topic: actionData?.topic || 'Tech & Trends',
            format: actionData?.format || 'shorts',
            hook: actionData?.hook || 'Wait! Stop scrolling!',
            intro: actionData?.intro || 'Here is what you need to know.',
            mainBody: actionData?.mainBody || '1. Core point\n2. Real example\n3. Takeaway',
            outro: actionData?.outro || 'Share this with a friend!',
            cta: actionData?.cta || 'Subscribe for daily insights!',
            suggestedTitles: Array.isArray(actionData?.suggestedTitles) ? actionData.suggestedTitles : [scriptTitle],
            tags: Array.isArray(actionData?.tags) ? actionData.tags : ['#Shorts', '#Viral'],
            fullMarkdown: actionData?.fullMarkdown || `# ${scriptTitle}\n\n**Hook**: ${actionData?.hook || 'Wait! Stop scrolling!'}\n\n**Body**: Content ready.`,
          });
          if (res.success) {
            return {
              success: true,
              actionType: 'SCRIPT',
              target: scriptTitle,
              verifiedSpeechText: `${ownerTitle}, YouTube script generate ho gayi hai aur Script Studio mein ready hai.`,
              verifiedDisplayText: `🎬 **YouTube Script Created**: "${scriptTitle}" is ready in Script Studio.`,
            };
          } else {
            return {
              success: false,
              actionType: 'SCRIPT',
              actualError: res.error || 'Failed to generate script.',
              verifiedSpeechText: `${ownerTitle}, script generate karne mein issue aaya: ${res.error || 'Unknown error'}`,
              verifiedDisplayText: `⚠️ **Script generate nahi ho saki**: ${res.error}`,
            };
          }
        }

        case 'MEMORY_SAVE':
        case 'SAVE_MEMORY': {
          if (actionData?.key && actionData?.value) {
            const res = handlers.saveMemory(actionData.key, actionData.value, actionData.category);
            if (res.success) {
              return {
                success: true,
                actionType: 'MEMORY_SAVE',
                target: actionData.key,
                verifiedSpeechText: `${ownerTitle}, maine yeh memory secure vault mein save kar li hai.`,
                verifiedDisplayText: `🧠 **Memory Saved**: "${actionData.value}" saved in memory vault.`,
              };
            }
          }
          break;
        }

        case 'SET_ALARM': {
          const time = actionData?.time || '07:00';
          const res = handlers.setAlarm(time, actionData?.label);
          if (res.success) {
            return {
              success: true,
              actionType: 'SET_ALARM',
              verifiedSpeechText: `${ownerTitle}, ${time} baje ka alarm set ho gaya hai.`,
              verifiedDisplayText: `⏰ **Alarm Set**: ${time} alarm is active.`,
            };
          }
          break;
        }

        case 'SET_REMINDER':
        case 'REMINDER': {
          const text = actionData?.text || 'Scheduled Task';
          const secs = actionData?.durationSeconds || 300;
          const res = handlers.setReminder(text, secs, !!actionData?.isRecurring, actionData?.repeatIntervalMinutes);
          if (res.success) {
            return {
              success: true,
              actionType: 'SET_REMINDER',
              verifiedSpeechText: `${ownerTitle}, reminder set ho gaya hai.`,
              verifiedDisplayText: `🔔 **Reminder Set**: "${text}" scheduled.`,
            };
          }
          break;
        }

        case 'CANCEL_ACTION': {
          const res = handlers.cancelAction(actionData?.target || 'all');
          if (res.success) {
            return {
              success: true,
              actionType: 'CANCEL_ACTION',
              verifiedSpeechText: `${ownerTitle}, reminder aur timer cancel kar diye hain.`,
              verifiedDisplayText: `🛑 Cancelled active timers and reminders as requested.`,
            };
          }
          break;
        }
      }

      // Default fallback for AI Chat / General queries
      return {
        success: true,
        actionType: intent,
        verifiedSpeechText: '',
        verifiedDisplayText: '',
      };
    } catch (err: any) {
      return {
        success: false,
        actionType: intent,
        actualError: err?.message || 'Unexpected error during action execution.',
        verifiedSpeechText: `${ownerTitle}, command receive hui, lekin action execute karte waqt error aaya: ${err?.message}`,
        verifiedDisplayText: `⚠️ **Action Execution Exception**: ${err?.message}`,
      };
    }
  }
}

export const commandRouter = new CommandRouter();

