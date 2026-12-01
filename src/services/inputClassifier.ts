/**
 * Input Classifier for Suvi AI
 * 
 * Accurately routes user inputs into 5 distinct categories:
 * - NORMAL_CONVERSATION: Natural banter, greetings, feelings, identity questions (Suvi or user).
 * - COMMAND_ACTION: Real device actions, apps, timers, reminders, notes, scripts.
 * - MEMORY_REQUEST: Explicit commands to save/recall permanent memory.
 * - INFORMATION_AI_QUESTION: Explanations, mathematics, general knowledge questions.
 * - STUDY_REQUEST: Study mode, quiz, subject learning requests.
 */

import { InputCategory, ActionIntent } from '../types';

export interface ClassifiedResult {
  category: InputCategory;
  intent: ActionIntent | string;
  subType?: string;
  extractedText?: string;
  actionData?: Record<string, any>;
  isMath?: boolean;
  mathAnswer?: string;
  directAnswer?: string;
}

/**
 * Solve basic math expressions safely in text (e.g. "100 ka 20% kitna hai", "50 + 25", "12 * 8")
 */
export function evaluateSimpleMath(text: string): { isMath: boolean; result?: string; calculationText?: string } {
  const lower = text.toLowerCase().trim();

  // Pattern: "X ka Y% kitna" or "Y% of X" or "X percent of Y"
  const percentMatch1 = lower.match(/(\d+(?:\.\d+)?)\s*ka\s*(\d+(?:\.\d+)?)\s*%/i);
  const percentMatch2 = lower.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of|ka)\s*(\d+(?:\.\d+)?)/i);
  const percentMatch3 = lower.match(/(\d+(?:\.\d+)?)\s*(?:percent|pratishat)\s*(?:of|ka)\s*(\d+(?:\.\d+)?)/i);

  if (percentMatch1) {
    const base = parseFloat(percentMatch1[1]);
    const pct = parseFloat(percentMatch1[2]);
    const ans = (base * pct) / 100;
    return {
      isMath: true,
      result: `${ans}`,
      calculationText: `${base} ka ${pct}% = ${ans}`,
    };
  }

  if (percentMatch2) {
    const pct = parseFloat(percentMatch2[1]);
    const base = parseFloat(percentMatch2[2]);
    const ans = (base * pct) / 100;
    return {
      isMath: true,
      result: `${ans}`,
      calculationText: `${pct}% of ${base} = ${ans}`,
    };
  }

  if (percentMatch3) {
    const pct = parseFloat(percentMatch3[1]);
    const base = parseFloat(percentMatch3[2]);
    const ans = (base * pct) / 100;
    return {
      isMath: true,
      result: `${ans}`,
      calculationText: `${pct}% of ${base} = ${ans}`,
    };
  }

  // Basic arithmetic: "15 + 27", "100 / 4", "50 * 3", "200 - 45"
  const arithMatch = lower.match(/(\d+(?:\.\d+)?)\s*([\+\-\*\/])\s*(\d+(?:\.\d+)?)/);
  if (arithMatch) {
    const a = parseFloat(arithMatch[1]);
    const op = arithMatch[2];
    const b = parseFloat(arithMatch[3]);
    let ans = 0;
    if (op === '+') ans = a + b;
    else if (op === '-') ans = a - b;
    else if (op === '*') ans = a * b;
    else if (op === '/') ans = b !== 0 ? a / b : 0;

    return {
      isMath: true,
      result: `${ans}`,
      calculationText: `${a} ${op} ${b} = ${ans}`,
    };
  }

  return { isMath: false };
}

export interface LocalShortCommandResult {
  isHandled: boolean;
  type?: 'time' | 'calculator' | 'flashlight' | 'volume' | 'app' | 'timer' | 'battery' | 'call';
  displayText?: string;
  speechText?: string;
  actionData?: Record<string, any>;
  requiresConfirmation?: boolean;
}

/**
 * Execute short/instant commands locally in client JS without AI backend roundtrips (< 5ms)
 * Covers: time, calculator/math, flashlight, volume, open app, timer
 */
export function evaluateLocalShortCommand(text: string, ownerTitle: string = 'Boss'): LocalShortCommandResult {
  const clean = text.trim();
  const lower = clean.toLowerCase();

  // 1. TIME: "time", "what time is it", "kya time hua", "time batao", "samay kya hai"
  const isTime =
    /^(time|current time|what time is it|what is the time|time kya hai|time kya hua|kya time hua|kya time hai|samay kya hai|kya samay hua|kitna time hua|time batao|abhi kya time hai|kitne baje hai|kitne baje hain)$/i.test(lower) ||
    ((lower.includes('time kya') || lower.includes('samay kya') || lower.includes('kya time') || lower.includes('time batao') || lower.includes('kitne baje')) && !lower.includes('timer'));

  if (isTime) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
    return {
      isHandled: true,
      type: 'time',
      displayText: `🕒 **Current Time**: ${timeStr}`,
      speechText: `${ownerTitle}, abhi ${timeStr} ho rahe hain.`,
      actionData: { timeStr },
    };
  }

  // 2. CALCULATOR / MATH
  const mathEval = evaluateSimpleMath(clean);
  if (mathEval.isMath && mathEval.result) {
    return {
      isHandled: true,
      type: 'calculator',
      displayText: `🧮 **${mathEval.calculationText || clean}**\n\nResult: **${mathEval.result}**`,
      speechText: `${ownerTitle}, ${mathEval.calculationText || clean} hota hai.`,
      actionData: { mathResult: mathEval.result, calculation: mathEval.calculationText },
    };
  }

  const isCalcApp = /^(calculator|calc|open calculator|calculator open karo|calculator kholo|hisab kholo)$/i.test(lower);
  if (isCalcApp) {
    return {
      isHandled: true,
      type: 'calculator',
      displayText: `🧮 **Opening Calculator...**`,
      speechText: `Calculator open kar rahi hoon.`,
      actionData: { appName: 'Calculator' },
    };
  }

  // 3. FLASHLIGHT / TORCH
  const isTorch = lower.includes('torch') || lower.includes('flashlight');
  if (isTorch) {
    const turnOn = lower.includes('on') || lower.includes('jalao') || lower.includes('chalao') || lower.includes('shuru');
    const turnOff = lower.includes('off') || lower.includes('band') || lower.includes('bujhao') || lower.includes('roko');
    const targetState = turnOn ? true : turnOff ? false : undefined;

    return {
      isHandled: true,
      type: 'flashlight',
      displayText: targetState === true ? `🔦 **Torch Turned ON**` : targetState === false ? `🔦 **Torch Turned OFF**` : `🔦 **Toggling Torch...**`,
      speechText: targetState === true ? `Torch on kar di hai.` : targetState === false ? `Torch band kar di hai.` : `Torch toggle kar di hai.`,
      actionData: { targetState },
    };
  }

  // 4. VOLUME
  const isVolume = lower.includes('volume') || lower.includes('awaaz') || lower.includes('awaz') || lower.includes('sound') || lower.includes('mute');
  if (isVolume) {
    const isMute = lower.includes('mute') || lower.includes('chup');
    const isFull = lower.includes('full') || lower.includes('100') || lower.includes('max') || lower.includes('maximum');
    const isUp = lower.includes('badhao') || lower.includes('up') || lower.includes('increase') || lower.includes('tez');
    const isDown = lower.includes('kam') || lower.includes('down') || lower.includes('decrease') || lower.includes('dheeme');
    const pctMatch = lower.match(/(\d+)%/);

    let targetLevel: number | undefined;
    let delta: number | undefined;

    if (isMute) targetLevel = 0;
    else if (isFull) targetLevel = 100;
    else if (pctMatch) targetLevel = Math.min(100, Math.max(0, parseInt(pctMatch[1], 10)));
    else if (isUp) delta = 20;
    else if (isDown) delta = -20;

    return {
      isHandled: true,
      type: 'volume',
      displayText: isMute ? `🔇 **Muted**` : targetLevel !== undefined ? `🔊 **Volume Set to ${targetLevel}%**` : delta && delta > 0 ? `🔊 **Volume Increased**` : `🔉 **Volume Decreased**`,
      speechText: isMute ? `Mute kar diya hai.` : targetLevel !== undefined ? `Volume ${targetLevel}% set kar diya.` : delta && delta > 0 ? `Volume badha diya.` : `Volume kam kar diya.`,
      actionData: { targetLevel, delta, isMute },
    };
  }

  // 5. TIMER: "1 minute ka timer lagao", "5 minute timer", "30 second timer"
  const isTimer = lower.includes('timer') || lower.includes('countdown');
  if (isTimer) {
    const minMatch = lower.match(/(\d+)\s*(?:minute|min|m)/i);
    const secMatch = lower.match(/(\d+)\s*(?:second|sec|s)/i);
    const durationSeconds = minMatch ? parseInt(minMatch[1], 10) * 60 : secMatch ? parseInt(secMatch[1], 10) : 60;
    const label = minMatch ? `${minMatch[1]} minute` : `${durationSeconds} second`;

    return {
      isHandled: true,
      type: 'timer',
      displayText: `⏱️ **Timer Set**: ${label} Timer started.`,
      speechText: `${label} ka timer shuru kar diya hai.`,
      actionData: { durationSeconds, label: `${label} Timer` },
    };
  }

  // 6. OPEN APP: "youtube kholo", "open whatsapp", "chrome chalao", "spotify kholo", "camera kholo", "maps open karo"
  const appKeywords = [
    { name: 'YouTube', re: /youtube/i },
    { name: 'WhatsApp', re: /whatsapp/i },
    { name: 'Camera', re: /camera/i },
    { name: 'Chrome', re: /chrome|google/i },
    { name: 'Spotify', re: /spotify|music/i },
    { name: 'Maps', re: /maps|google map/i },
    { name: 'Settings', re: /setting/i },
  ];

  const hasLaunchVerb = lower.includes('kholo') || lower.includes('open') || lower.includes('chalao') || lower.includes('launch') || lower.includes('start');
  for (const app of appKeywords) {
    if (app.re.test(lower) && (hasLaunchVerb || lower.startsWith(app.name.toLowerCase()))) {
      return {
        isHandled: true,
        type: 'app',
        displayText: `🚀 **Opening ${app.name}...**`,
        speechText: `${app.name} open kar rahi hoon.`,
        actionData: { appName: app.name },
      };
    }
  }

  // 7. BATTERY: "battery kitni hai", "battery", "phone battery", "charge kitna hai", "battery status"
  const isBattery =
    /^(battery|phone battery|battery kitni hai|battery batao|phone charge kitna hai|battery percentage|battery status)$/i.test(lower) ||
    lower.includes('battery kitni') ||
    lower.includes('battery kitna') ||
    lower.includes('charge kitna') ||
    lower.includes('battery status') ||
    lower.includes('battery level') ||
    lower.includes('battery percentage');

  if (isBattery) {
    return {
      isHandled: true,
      type: 'battery',
      actionData: {},
    };
  }

  // 8. CALL / PHONE: "mummy ko call karo", "ritesh ko call karo", "9876543210 par call karo", "call [contact]"
  const isCall =
    lower.includes('call') ||
    lower.includes('phone karo') ||
    lower.includes('phone milao') ||
    lower.includes('phone lagao');

  if (isCall) {
    // Check for explicit phone number: e.g. "9876543210 par call karo"
    const phoneRegex = /(\+?\d[\d\s-]{7,}\d)/;
    const phoneMatch = clean.match(phoneRegex);
    if (phoneMatch) {
      const num = phoneMatch[1].replace(/[\s-]/g, '');
      return {
        isHandled: true,
        type: 'call',
        requiresConfirmation: true,
        displayText: `📞 **Call Confirmation Required**\n\nPlace call to \`${num}\`?`,
        speechText: `${ownerTitle}, ${num} par call karun?`,
        actionData: { phoneNumber: num, requiresConfirmation: true },
      };
    }

    // Extract contact name: "Mummy ko call karo", "Ritesh ko call karo", "Call Rahul"
    const contactName = clean
      .replace(/(?:call|karo|ko|par|milao|lagao|please|suvi|hey|kripya)/gi, '')
      .replace(/^[:\-\s]+|[:\-\s]+$/g, '')
      .trim();

    if (contactName) {
      return {
        isHandled: true,
        type: 'call',
        requiresConfirmation: true,
        displayText: `📞 **Call Confirmation Required**\n\nCall **${contactName}**?`,
        speechText: `${ownerTitle}, ${contactName} ko call karun?`,
        actionData: { contactName, requiresConfirmation: true },
      };
    }
  }

  return { isHandled: false };
}

/**
 * Classify user input into appropriate functional pipeline
 */
export function classifyUserInput(message: string, ownerTitle = 'Boss'): ClassifiedResult {
  const clean = message.trim();
  const lower = clean.toLowerCase();

  // 1. STUDY_REQUEST
  const studyKeywords = [
    'study mode', 'padhai shuru', 'study start', 'start study', 'study now',
    'padhai karni hai', 'quiz shuru', 'practice questions', 'subject select',
    'padhai mode', 'let\'s study', 'study session'
  ];
  if (studyKeywords.some(kw => lower.includes(kw))) {
    return {
      category: 'STUDY_REQUEST',
      intent: 'STUDY_MODE',
      actionData: { activeTab: 'study' },
    };
  }

  // 2. MEMORY_REQUEST (Explicit request to remember or recall)
  const isMemorySave =
    lower.includes('yaad rakhna') ||
    lower.includes('yaad rakho') ||
    lower.includes('isko yaad') ||
    lower.includes('remember this') ||
    lower.includes('save memory') ||
    lower.includes('save this memory') ||
    lower.includes('bhulna mat') ||
    lower.includes('hamesha yaad rakhna');

  if (isMemorySave) {
    const extracted = clean
      .replace(/(?:suvi|hey|boss|is baat ko|isko|kripya|please|yaad|rakhna|rakho|remember|this|save|memory)/gi, '')
      .replace(/^[:\-\s]+|[:\-\s]+$/g, '')
      .trim() || clean;

    return {
      category: 'MEMORY_REQUEST',
      intent: 'MEMORY_SAVE',
      extractedText: extracted,
      actionData: {
        key: extracted.slice(0, 30),
        value: extracted,
        category: 'personal',
      },
    };
  }

  // 3. INFORMATION_AI_QUESTION
  // A. Check for Math / Calculation
  const mathEval = evaluateSimpleMath(clean);
  if (mathEval.isMath && mathEval.result) {
    return {
      category: 'INFORMATION_AI_QUESTION',
      intent: 'AI_CHAT',
      isMath: true,
      mathAnswer: mathEval.result,
      directAnswer: `${ownerTitle}, ${mathEval.calculationText} hota hai.`,
      actionData: { mathResult: mathEval.result, calculation: mathEval.calculationText },
    };
  }

  // B. Check for Knowledge / Explanation questions
  const isExplanation =
    (lower.includes('kya hai') || lower.includes('what is') || lower.includes('explain') || lower.includes('samjhao') || lower.includes('kaise kaam karta')) &&
    !lower.includes('tum kon ho') &&
    !lower.includes('tum kaun ho') &&
    !lower.includes('mera naam kya hai') &&
    !lower.includes('aap kaun ho') &&
    !lower.includes('suvi tum kon') &&
    !lower.includes('suvi kaun');

  if (isExplanation) {
    return {
      category: 'INFORMATION_AI_QUESTION',
      intent: 'AI_CHAT',
      subType: 'EXPLANATION',
    };
  }

  // 4. COMMAND_ACTION
  // A. Quick Note Creation: "note karo ki kal assignment complete karna hai", "quick note: meeting at 4"
  const isQuickNote =
    lower.startsWith('note karo') ||
    lower.includes('note karo ki') ||
    lower.includes('note kar lo') ||
    lower.includes('quick note') ||
    lower.includes('note likho') ||
    lower.includes('ek note banao') ||
    lower.includes('save note');

  if (isQuickNote) {
    const noteText = clean
      .replace(/(?:suvi|hey|boss|note|karo|ki|kar|lo|quick|likho|ek|banao|save|please)/gi, '')
      .replace(/^[:\-\s]+|[:\-\s]+$/g, '')
      .trim() || 'New Note';

    return {
      category: 'COMMAND_ACTION',
      intent: 'CREATE_NOTE',
      subType: 'QUICK_NOTE',
      extractedText: noteText,
      actionData: {
        title: noteText.slice(0, 35),
        topic: 'Quick Note',
        content: noteText,
        text: noteText,
        category: 'study',
        tags: ['QuickNote'],
      },
    };
  }

  // B. Reminder Creation: "kal subah 7 baje mujhe padhai yaad dilana", "reminder lagao"
  const isReminder =
    lower.includes('yaad dilana') ||
    lower.includes('yaad dila dena') ||
    lower.includes('remind me') ||
    lower.includes('reminder lagao') ||
    lower.includes('reminder set') ||
    lower.includes('set reminder');

  if (isReminder) {
    // Extract time / duration
    let durationSeconds = 300;
    const minMatch = lower.match(/(\d+)\s*(?:minute|min|m)/i);
    const hrMatch = lower.match(/(\d+)\s*(?:ghanta|hour|hr)/i);
    const secMatch = lower.match(/(\d+)\s*(?:second|sec|s)/i);
    const exactTimeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(?:baje|am|pm)/i);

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
    } else if (exactTimeMatch) {
      timeLabel = `${exactTimeMatch[1]} baje`;
      durationSeconds = 1800; // default 30 min if relative time isn't calculable
    }

    const reminderSubject = clean
      .replace(/(?:suvi|hey|boss|kal|subah|aaj|shaam|dopahar|\d+\s*(?:baje|minute|min|m|ghanta|hour|hr|sec|second)|mujhe|yaad|dilana|dila|dena|remind|me|to|karna|kar|reminder|lagao|set)/gi, '')
      .replace(/^[:\-\s]+|[:\-\s]+$/g, '')
      .trim() || 'Scheduled Task';

    return {
      category: 'COMMAND_ACTION',
      intent: 'SET_REMINDER',
      extractedText: reminderSubject,
      actionData: {
        text: reminderSubject,
        title: reminderSubject,
        durationSeconds,
        timeString: timeLabel,
        isRecurring: false,
        repeatIntervalMinutes: 0,
      },
    };
  }

  // C. View Today Dashboard / Show Notes / Show Reminders
  if (lower.includes('dashboard dikhao') || lower.includes('aaj ka dashboard') || lower.includes('today dashboard') || lower.includes('open dashboard')) {
    return {
      category: 'COMMAND_ACTION',
      intent: 'SHOW_DASHBOARD',
      actionData: { activeTab: 'today' },
    };
  }

  if (lower.includes('notes dikhao') || lower.includes('mere notes') || lower.includes('saved notes') || lower.includes('show notes')) {
    return {
      category: 'COMMAND_ACTION',
      intent: 'SHOW_NOTES',
      actionData: { activeTab: 'today' },
    };
  }

  if (lower.includes('reminders batao') || lower.includes('aaj ke reminders') || lower.includes('active reminders') || lower.includes('show reminders')) {
    return {
      category: 'COMMAND_ACTION',
      intent: 'SHOW_REMINDERS',
      actionData: { activeTab: 'today' },
    };
  }

  // D. Timer Command: "1 minute ka timer lagao"
  const isTimer = lower.includes('timer') || lower.includes('countdown');
  if (isTimer) {
    const minMatch = lower.match(/(\d+)\s*(?:minute|min|m)/i);
    const secMatch = lower.match(/(\d+)\s*(?:second|sec|s)/i);
    const secs = minMatch ? parseInt(minMatch[1], 10) * 60 : secMatch ? parseInt(secMatch[1], 10) : 60;
    return {
      category: 'COMMAND_ACTION',
      intent: 'SET_TIMER',
      actionData: {
        durationSeconds: secs,
        label: `${Math.round(secs / 60) || secs}s Timer`,
      },
    };
  }

  // E. Alarm Command
  if (lower.includes('alarm')) {
    const timeMatch = lower.match(/(\d{1,2}(?::\d{2})?)\s*(?:baje|am|pm)?/);
    const time = timeMatch ? timeMatch[1] : '07:00';
    return {
      category: 'COMMAND_ACTION',
      intent: 'SET_ALARM',
      actionData: { time, label: 'Alarm' },
    };
  }

  // F. App Launching / Hardware toggles
  const isAppAction =
    (lower.includes('kholo') || lower.includes('open') || lower.includes('chalao') || lower.includes('launch')) &&
    (lower.includes('youtube') || lower.includes('whatsapp') || lower.includes('camera') || lower.includes('chrome') || lower.includes('spotify') || lower.includes('calculator') || lower.includes('maps') || lower.includes('settings'));

  const isDeviceToggle =
    lower.includes('torch') || lower.includes('flashlight') || lower.includes('bluetooth') || lower.includes('volume') || lower.includes('mute');

  const isMusic =
    lower.includes('gana bajao') || lower.includes('play song') || lower.includes('play music') || lower.includes('song play');

  if (isAppAction || isDeviceToggle || isMusic) {
    return {
      category: 'COMMAND_ACTION',
      intent: isAppAction ? 'OPEN_APP' : isDeviceToggle ? 'DEVICE_TOGGLE' : 'PLAY_MUSIC',
    };
  }

  // 5. NORMAL_CONVERSATION (Default for questions, greetings, identity, friendly chat)
  // Test cases:
  // "Suvi tum kaise ho?"
  // "Tum kon ho aur kyu banaya gaya hai?"
  // "Suvi mera naam kya hai?"
  // "Kya chal raha hai?"
  // "Namaste"
  return {
    category: 'NORMAL_CONVERSATION',
    intent: 'AI_CHAT',
    subType: 'CASUAL_CHAT',
  };
}
