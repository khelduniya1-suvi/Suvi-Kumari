export type SuviStatus = 'waiting' | 'wake_detected' | 'listening' | 'thinking' | 'speaking' | 'idle' | 'error';

export type LanguageMode = 'hinglish' | 'hindi' | 'english' | 'auto';
export type ActivationSound = 'suvi_shimmer' | 'suvi_pulse' | 'silent';
export type SuviMode = 'assistant' | 'ai_chat';
export type ActiveTab = 'chat' | 'history' | 'today' | 'study' | 'voice' | 'notes' | 'scripts' | 'memory' | 'reminders' | 'timers' | 'apps' | 'notifications' | 'android' | 'settings';

export type InputCategory =
  | 'NORMAL_CONVERSATION'
  | 'COMMAND_ACTION'
  | 'MEMORY_REQUEST'
  | 'INFORMATION_AI_QUESTION'
  | 'STUDY_REQUEST';

export type ActionIntent =
  | 'MULTI_ACTION'
  | 'DEVICE_ACTION'
  | 'AI_CHAT'
  | 'NOTE'
  | 'SCRIPT'
  | 'MEMORY_SAVE'
  | 'MEMORY_RECALL'
  | 'REMINDER'
  | 'TIMER'
  | 'APP_ACTION'
  | 'OPEN_APP'
  | 'CALL'
  | 'WHATSAPP_MESSAGE'
  | 'SEND_SMS'
  | 'SET_ALARM'
  | 'SET_TIMER'
  | 'SET_REMINDER'
  | 'PLAY_MUSIC'
  | 'VOLUME_CONTROL'
  | 'DEVICE_TOGGLE'
  | 'WEB_SEARCH'
  | 'READ_NOTIFICATIONS'
  | 'GENERAL_QUERY'
  | 'SERVICE_UNAVAILABLE'
  | 'SAVE_MEMORY'
  | 'BATTERY_CHECK'
  | 'DEVICE_INFO'
  | 'WEATHER_CHECK'
  | 'CONFIRM_ACTION'
  | 'CANCEL_ACTION'
  | 'CREATE_NOTE'
  | 'GENERATE_SCRIPT'
  | 'PHONE_CALL'
  | 'RECALL_MEMORY';

export type SuviEmotion =
  | 'happy'
  | 'calm'
  | 'concerned'
  | 'excited'
  | 'helpful'
  | 'funny'
  | 'surprised'
  | 'confused'
  | 'serious'
  | 'sad';

export interface CommandExecutionStep {
  id: string;
  stepIndex: number;
  name: string;
  type: string;
  target?: string;
  params?: Record<string, any>;
  status: 'pending' | 'executing' | 'completed' | 'failed';
  resultMessage?: string;
  timestamp?: number;
}

export interface MultiStepExecutionPlan {
  planId: string;
  title: string;
  originalCommand: string;
  totalSteps: number;
  steps: CommandExecutionStep[];
  currentStepIndex: number;
  isComplete: boolean;
  hasErrors: boolean;
  completedAt?: number;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  timestamp: number;
  role: 'user' | 'assistant';
  text: string;
  inputType: 'text' | 'voice';
  metadata?: Record<string, any>;
}

export interface ConversationSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  lastMessageSnippet: string;
  messageCount: number;
}

export interface ChatMessage {
  id: string;
  conversationId?: string;
  role?: 'user' | 'assistant';
  sender: 'user' | 'suvi' | 'system';
  text: string;
  inputType?: 'text' | 'voice';
  speechText?: string;
  timestamp: number;
  intent?: ActionIntent;
  emotion?: SuviEmotion;
  currentTask?: string;
  requiresConfirmation?: boolean;
  actionData?: Record<string, any>;
  executionPlan?: MultiStepExecutionPlan;
  suggestions?: string[];
  audioBase64?: string;
  mimeType?: string;
  metadata?: Record<string, any>;
  status?: 'success' | 'pending' | 'failed';
  error?: string;
}

export interface SuviActionResponse {
  speechText: string;
  displayText: string;
  intent: ActionIntent;
  emotion?: SuviEmotion;
  detectedLanguage?: 'hindi' | 'hinglish' | 'english';
  audioBase64?: string;
  mimeType?: string;
  currentTask?: string;
  requiresConfirmation?: boolean;
  actionData?: Record<string, any>;
  executionPlan?: MultiStepExecutionPlan;
  suggestions?: string[];
}

export interface NoteItem {
  id: string;
  title: string;
  topic: string;
  content: string; // Structured Markdown
  category: 'study' | 'work' | 'ideas' | 'code' | 'personal' | 'general';
  tags: string[];
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ScriptSection {
  heading: string;
  narration: string;
  visualCue?: string;
}

export interface YouTubeScript {
  id: string;
  title: string;
  topic: string;
  scriptType: 'long_form' | 'shorts';
  targetDuration: string; // e.g. "8 minutes", "60 seconds"
  language: 'hinglish' | 'hindi' | 'english';
  hook: string;
  intro: string;
  bodySections: ScriptSection[];
  outro: string;
  cta: string;
  suggestedTitles: string[];
  description: string;
  tags: string[];
  thumbnailTextIdeas: string[];
  fullMarkdown: string;
  createdAt: number;
}

export interface SilenceReminderState {
  lastUserInteraction: number;
  currentTask: string;
  step: number; // 0=none, 1=30s, 2=2m, 3=5m, 4=7m
  active: boolean;
}

export interface AppShortcut {
  id: string;
  name: string;
  packageName: string;
  webUrl: string;
  intentUri: string;
  iconName: string;
  category: 'social' | 'media' | 'tools' | 'system';
  color: string;
}

export interface ActiveTimer {
  id: string;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  createdAt: number;
}

export interface ActiveAlarm {
  id: string;
  time: string; // e.g. "07:30"
  label: string;
  enabled: boolean;
  days: string[];
}

export interface ReminderItem {
  id: string;
  title?: string;
  date?: string;
  time?: string;
  text: string;
  timeString: string;
  triggerTimestamp: number; // epoch ms when it will trigger
  remainingSeconds: number; // live countdown in seconds
  completed: boolean;
  isRecurring?: boolean;
  repeatIntervalMinutes?: number; // e.g. 5, 10, 30, 60
  totalRepeatsDone?: number;
  createdAt: number;
}

export interface QuickNote {
  id: string;
  text: string;
  createdAt: number;
  updatedAt: number;
}

export interface StudyQuestion {
  id: string;
  subject: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  hint: string;
}

export interface StudyProgress {
  totalAttempted: number;
  correctCount: number;
  streakDays: number;
  lastStudiedDate: string;
  selectedSubject: string;
}

export interface SimulatedNotification {
  id: string;
  appName: string;
  appPackage: string;
  title: string;
  text: string;
  timeAgo: string;
  timestamp: number;
  read: boolean;
  icon: string;
}

export interface UserMemory {
  id: string;
  key: string;
  value: string;
  category: 'preference' | 'personal' | 'routine' | 'contact';
  timestamp: number;
  isPermanent?: boolean;
  source?: 'core' | 'explicit_user_request';
}

export interface DeviceStatus {
  batteryLevel: number | null;
  isCharging: boolean;
  volume: number; // 0-100
  isMuted: boolean;
  isTorchOn: boolean;
  wifiConnected: boolean;
  bluetoothConnected: boolean;
  dndEnabled: boolean;
  locationEnabled: boolean;
}

export interface SuviPreferences {
  ownerName: string; // "Ritesh"
  ownerTitle: string; // "Boss"
  wakeWord: string; // "Hey Suvi"
  voiceActivationEnabled: boolean; // Hands-free "Hey Suvi" activation
  activationSoundStyle: ActivationSound; // 'suvi_shimmer' | 'suvi_pulse' | 'silent'
  backgroundForegroundService: boolean; // Android Foreground Service simulation
  voicePitch: number;
  voiceRate: number;
  voiceLang: string;
  selectedVoiceURI: string;
  continuousListening: boolean;
  autoSpeakResponse: boolean;
  wakeChimeSound: boolean;
  hapticFeedback: boolean;
  languageMode: LanguageMode;
  geminiModel: string;
}
