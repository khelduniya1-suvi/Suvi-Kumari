import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Sliders,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Heart,
  CheckCircle,
  HelpCircle,
  Activity,
  AlertTriangle,
  Radio,
  FileText,
  Youtube,
  Brain,
  Bell,
  Clock,
  Zap,
  MessageSquare,
  History,
  Compass,
  Code,
  LayoutGrid,
  Calendar,
  BookOpen,
  ExternalLink,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';

import {
  ChatMessage,
  SuviStatus,
  DeviceStatus,
  SuviPreferences,
  ActiveTimer,
  ActiveAlarm,
  ReminderItem,
  SimulatedNotification,
  UserMemory,
  AppShortcut,
  ActivationSound,
  NoteItem,
  YouTubeScript,
  SuviMode,
  ActiveTab,
  MultiStepExecutionPlan,
  ActionIntent,
  QuickNote,
  StudyProgress,
} from './types';

import {
  audioEffects,
  speechSynth,
  triggerHaptic,
  extractWakeWordAndCommand,
} from './services/speechService';
import { geminiLiveService } from './services/geminiLiveService';
import { commandRouter, ActionHandlers, ActionVerificationResult } from './services/commandRouter';
import { classifyUserInput, evaluateSimpleMath, evaluateLocalShortCommand } from './services/inputClassifier';
import { nativeDeviceTools } from './services/deviceTools';
import { GlowingOrb } from './components/GlowingOrb';
import { VoiceWaveVisualizer } from './components/VoiceWaveVisualizer';
import { ForegroundServiceBanner } from './components/ForegroundServiceBanner';
import { ConversationFeed } from './components/ConversationFeed';
import { QuickCommands } from './components/QuickCommands';
import { AppLauncherGrid, defaultAppShortcuts } from './components/AppLauncherGrid';
import { DeviceControlsCard } from './components/DeviceControlsCard';
import {
  NotificationCenter,
  initialSimulatedNotifications,
} from './components/NotificationCenter';
import { ActiveActionsPanel } from './components/ActiveActionsPanel';
import { MemoryManager } from './components/MemoryManager';
import { NotesManager, initialDefaultNotes } from './components/NotesManager';
import { ScriptStudio, initialDefaultScripts } from './components/ScriptStudio';
import { ChatStudio } from './components/ChatStudio';
import { ChatHistoryView } from './components/ChatHistoryView';
import { PermissionsModal } from './components/PermissionsModal';
import { AndroidCodeStudio } from './components/AndroidCodeStudio';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TaskContextBar } from './components/TaskContextBar';
import { ConfirmationModal } from './components/ConfirmationModal';
import { QuickActionsBar } from './components/QuickActionsBar';
import { TodayDashboard } from './components/TodayDashboard';
import { StudyMode } from './components/StudyMode';
import { HologramOverlay } from './components/HologramOverlay';
import { generateUniqueId } from './utils/idGenerator';
import { historyDatabase } from './services/historyDatabaseService';
import { memoryService, CORE_PERMANENT_MEMORIES } from './services/memoryService';
import { modeManager, AssistantMode, SUVI_MODES } from './services/modeManager';

export default function App() {
  // State: Assistant Mode & Navigation
  const [activeMode, setActiveMode] = useState<AssistantMode>(() => modeManager.getActiveMode());
  const [isHologramOverlayVisible, setIsHologramOverlayVisible] = useState(false);
  const [suviMode, setSuviMode] = useState<SuviMode>('assistant');
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');

  // Synchronize unified ModeManager
  useEffect(() => {
    const unsubscribe = modeManager.subscribe((newMode) => {
      setActiveMode(newMode);
      setIsHologramOverlayVisible(true);
      if (geminiLiveService.isConnectedToLive() || geminiLiveService.isLiveConnected) {
        geminiLiveService.sendModeChange(newMode);
      }
    });
    return unsubscribe;
  }, []);

  // State: Voice & Live Status
  const [status, setStatus] = useState<SuviStatus>('idle');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [liveErrorMessage, setLiveErrorMessage] = useState<string>('');
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [micPermission, setMicPermission] = useState<'granted' | 'denied' | 'prompt'>('prompt');

  // Real-time Voice Stream & Response Display
  const [liveInterimCommand, setLiveInterimCommand] = useState<string>('');
  const [lastRecognizedCommand, setLastRecognizedCommand] = useState<string>('');
  const [lastSuviResponseText, setLastSuviResponseText] = useState<string>(
    'Namaste Boss! Main aapke voice command ka wait kar rahi hoon. "Hey Suvi" boliye.'
  );

  // Input & Messages
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm_welcome',
      sender: 'suvi',
      text: `Namaste Boss! 🙏✨\n\nMain aapki personal AI companion **Suvi** hoon. Main natural Hindi, Hinglish aur English mein baat kar sakti hoon.\n\n⚡ **Assistant Mode**: Apps, Timers, Reminders, Torch, Device actions.\n💡 **AI Chat Mode**: YouTube & Shorts scripts, Study notes, Explanations, Coding.\n\n**Hands-Free Activation:** Aap kisi bhi samay **"Hey Suvi"** bolkar command de sakte hain!`,
      speechText: `Namaste Boss! Main Suvi hoon. Aap mujhe hands-free 'Hey Suvi' bolkar command de sakte hain ya chat kar sakte hain.`,
      timestamp: Date.now(),
      suggestions: ['Write YouTube Script on AI', 'Make SSC Maths percentage notes', 'Set 5 min timer', 'Torch on karo'],
    },
  ]);

  // Notes & Scripts Collections
  const [notes, setNotes] = useState<NoteItem[]>(() => {
    try {
      const saved = localStorage.getItem('suvi_notes');
      return saved ? JSON.parse(saved) : initialDefaultNotes;
    } catch {
      return initialDefaultNotes;
    }
  });

  const [scripts, setScripts] = useState<YouTubeScript[]>(() => {
    try {
      const saved = localStorage.getItem('suvi_scripts');
      return saved ? JSON.parse(saved) : initialDefaultScripts;
    } catch {
      return initialDefaultScripts;
    }
  });

  // Save notes & scripts to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('suvi_notes', JSON.stringify(notes));
    } catch {}
  }, [notes]);

  useEffect(() => {
    try {
      localStorage.setItem('suvi_scripts', JSON.stringify(scripts));
    } catch {}
  }, [scripts]);

  // Context Tracking (Silent Memory - never proactively nags Boss)
  const [currentTask, setCurrentTask] = useState<string | null>('Initial chat with Boss');
  const [lastInteractionTime, setLastInteractionTime] = useState<number>(Date.now());
  const [silenceSeconds, setSilenceSeconds] = useState<number>(0);

  // Sensitive Action Confirmation
  const [pendingConfirmation, setPendingConfirmation] = useState<{
    title: string;
    description: string;
    onConfirm: () => void;
    onCancel: () => void;
  } | null>(null);

  // Diagnostic State for detailed error display
  const [diagnosticError, setDiagnosticError] = useState<{
    stage: 'routing' | 'action_execution' | 'verification' | 'response_generation' | 'unknown';
    command: string;
    intent?: string;
    name: string;
    message: string;
    stack?: string;
    details?: string;
    timestamp: number;
  } | null>(null);

  // Active Actions
  const [timers, setTimers] = useState<ActiveTimer[]>([
    { id: 't1', label: 'Coffee Break', totalSeconds: 300, remainingSeconds: 300, isRunning: false, createdAt: Date.now() },
  ]);
  const [alarms, setAlarms] = useState<ActiveAlarm[]>([
    { id: 'a1', time: '07:00', label: 'Morning Workout', enabled: true, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] },
  ]);
  const [reminders, setReminders] = useState<ReminderItem[]>(() => {
    try {
      const saved = localStorage.getItem('suvi_scheduled_reminders');
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: 'r1',
              title: 'Sync with Dev Team on Gemini Live Voice',
              text: 'Sync with Dev Team on Gemini Live Voice',
              timeString: 'In 15 minutes',
              triggerTimestamp: Date.now() + 15 * 60 * 1000,
              remainingSeconds: 900,
              completed: false,
              isRecurring: false,
              repeatIntervalMinutes: 0,
              totalRepeatsDone: 0,
              createdAt: Date.now(),
            },
          ];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('suvi_scheduled_reminders', JSON.stringify(reminders));
    } catch {}
  }, [reminders]);

  const [quickNotes, setQuickNotes] = useState<QuickNote[]>(() => {
    try {
      const saved = localStorage.getItem('suvi_quick_notes');
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: 'qn_1',
              text: 'Kal assignment aur project report finalize karni hai.',
              createdAt: Date.now() - 3600000,
              updatedAt: Date.now() - 3600000,
            },
          ];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('suvi_quick_notes', JSON.stringify(quickNotes));
    } catch {}
  }, [quickNotes]);

  const [studyProgress, setStudyProgress] = useState<StudyProgress>(() => {
    try {
      const saved = localStorage.getItem('suvi_study_progress');
      return saved
        ? JSON.parse(saved)
        : {
            totalAttempted: 6,
            correctCount: 5,
            streakDays: 3,
            lastStudiedDate: new Date().toISOString().split('T')[0],
            selectedSubject: 'SSC Maths / Quantitative Aptitude',
          };
    } catch {
      return {
        totalAttempted: 0,
        correctCount: 0,
        streakDays: 1,
        lastStudiedDate: new Date().toISOString().split('T')[0],
        selectedSubject: 'All Subjects',
      };
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('suvi_study_progress', JSON.stringify(studyProgress));
    } catch {}
  }, [studyProgress]);

  const [notifications, setNotifications] = useState<SimulatedNotification[]>(initialSimulatedNotifications);
  const [memories, setMemories] = useState<UserMemory[]>(() => {
    try {
      const saved = localStorage.getItem('suvi_memories');
      return saved ? JSON.parse(saved) : CORE_PERMANENT_MEMORIES;
    } catch {
      return CORE_PERMANENT_MEMORIES;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('suvi_memories', JSON.stringify(memories));
    } catch {}
  }, [memories]);

  const [currentMusicQuery, setCurrentMusicQuery] = useState<string | null>(null);

  // Device status - real hardware state without mock defaults
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus>({
    batteryLevel: null,
    isCharging: false,
    volume: 75,
    isMuted: false,
    isTorchOn: false,
    wifiConnected: typeof navigator !== 'undefined' ? navigator.onLine : true,
    bluetoothConnected: false,
    dndEnabled: false,
    locationEnabled: true,
  });

  // Query and monitor real device battery without hardcoding
  useEffect(() => {
    nativeDeviceTools.get_battery_status().then((status) => {
      if (status.level !== null) {
        setDeviceStatus((prev) => ({
          ...prev,
          batteryLevel: status.level,
          isCharging: status.isCharging,
        }));
      }
    });

    if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        const update = () => {
          setDeviceStatus((prev) => ({
            ...prev,
            batteryLevel: Math.round(battery.level * 100),
            isCharging: battery.charging,
          }));
        };
        update();
        battery.addEventListener('levelchange', update);
        battery.addEventListener('chargingchange', update);
      }).catch(() => {});
    }
  }, []);

  // User Preferences
  const [prefs, setPrefs] = useState<SuviPreferences>({
    ownerName: 'Ritesh',
    ownerTitle: 'Boss',
    wakeWord: 'Hey Suvi',
    voiceActivationEnabled: true,
    activationSoundStyle: 'silent',
    backgroundForegroundService: true,
    voicePitch: 1.15,
    voiceRate: 1.02,
    voiceLang: 'hi-IN',
    selectedVoiceURI: '',
    continuousListening: true,
    autoSpeakResponse: true,
    wakeChimeSound: false,
    hapticFeedback: true,
    languageMode: 'hinglish',
    geminiModel: 'gemini-3.8-flash',
  });

  // Modals & Drawers
  const [isPermissionsOpen, setIsPermissionsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Refs
  const recognitionRef = useRef<any>(null);
  const isRecognitionRunningRef = useRef<boolean>(false);
  const isStartingRecognitionRef = useRef<boolean>(false);
  const isInitialMountRef = useRef<boolean>(true);
  const isSpeakingRef = useRef<boolean>(false);
  const isProcessingRef = useRef<boolean>(false);
  const micPermissionRef = useRef<'granted' | 'denied' | 'prompt'>('prompt');
  const prefsRef = useRef<SuviPreferences>(prefs);
  const restartTimerRef = useRef<any>(null);
  const consecutiveErrorsRef = useRef<number>(0);
  const videoTrackRef = useRef<MediaStreamTrack | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef<SuviStatus>(status);
  const silenceFallbackTimerRef = useRef<any>(null);
  const activeLiveMessageIdRef = useRef<string | null>(null);
  const activeLiveUserMessageIdRef = useRef<string | null>(null);

  // Synchronous status updater to eliminate closure lag
  const updateStatus = (newStatus: SuviStatus) => {
    statusRef.current = newStatus;
    setStatus(newStatus);
  };

  // Synchronize status ref
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Synchronize prefs ref
  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  // Synchronize micPermission ref
  useEffect(() => {
    micPermissionRef.current = micPermission;
  }, [micPermission]);

  // Auto scroll chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Timer Tick Engine
  useEffect(() => {
    const interval = setInterval(() => {
      setTimers((prev) =>
        prev.map((t) => {
          if (!t.isRunning || t.remainingSeconds <= 0) return t;
          if (t.remainingSeconds === 1) {
            audioEffects.playSuccessTone();
            const timerMsg: ChatMessage = {
              id: generateUniqueId('t_alert'),
              sender: 'suvi',
              text: `⏱️ **Timer Completed**: "${t.label}" has finished!`,
              speechText: `Boss, aapka timer ${t.label} poora ho gaya hai!`,
              timestamp: Date.now(),
              emotion: 'happy',
            };
            setMessages((m) => [...m, timerMsg]);
            if (prefs.autoSpeakResponse) {
              speechSynth.speak(`Boss, aapka timer ${t.label} poora ho gaya hai!`, {
                pitch: prefs.voicePitch,
                rate: prefs.voiceRate,
                emotion: 'happy',
                voiceURI: prefs.selectedVoiceURI,
              });
            }
            return { ...t, remainingSeconds: 0, isRunning: false };
          }
          return { ...t, remainingSeconds: t.remainingSeconds - 1 };
        })
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [prefs]);

  // Silence Tracker
  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastInteractionTime) / 1000);
      setSilenceSeconds(elapsed);
    }, 1000);

    return () => clearInterval(interval);
  }, [lastInteractionTime]);

  // Smart Reminder Delivery Engine
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setReminders((prev) =>
        prev.map((rem) => {
          if (rem.completed) return rem;

          const remainingSecs = Math.max(0, Math.ceil((rem.triggerTimestamp - now) / 1000));

          if (remainingSecs <= 0) {
            audioEffects.playSuccessTone();

            const spokenText = `Boss, aapka reminder: ${rem.text}.`;
            const displayText = `🔔 **Reminder Alert**: "${rem.text}" (${rem.isRecurring ? `Recurring every ${rem.repeatIntervalMinutes}m` : '1-Time, Auto-Completed'})`;

            const reminderMsg: ChatMessage = {
              id: generateUniqueId('rem_fired'),
              sender: 'suvi',
              text: displayText,
              speechText: spokenText,
              timestamp: Date.now(),
              emotion: 'calm',
            };
            setMessages((m) => [...m, reminderMsg]);

            if (prefs.autoSpeakResponse) {
              speechSynth.speak(spokenText, {
                pitch: prefs.voicePitch,
                rate: prefs.voiceRate,
                emotion: 'calm',
                voiceURI: prefs.selectedVoiceURI,
                onStart: () => {
                  setIsSpeaking(true);
                  setStatus('speaking');
                },
                onEnd: () => {
                  setIsSpeaking(false);
                  setStatus(prefs.voiceActivationEnabled ? 'waiting' : 'idle');
                  if (prefs.voiceActivationEnabled || prefs.continuousListening) {
                    tryStartRecognition();
                  }
                },
              });
            }

            if (rem.isRecurring && rem.repeatIntervalMinutes && rem.repeatIntervalMinutes > 0) {
              const nextTrigger = Date.now() + rem.repeatIntervalMinutes * 60 * 1000;
              return {
                ...rem,
                triggerTimestamp: nextTrigger,
                remainingSeconds: rem.repeatIntervalMinutes * 60,
                totalRepeatsDone: (rem.totalRepeatsDone || 0) + 1,
                completed: false,
              };
            }

            return {
              ...rem,
              remainingSeconds: 0,
              completed: true,
            };
          }

          return { ...rem, remainingSeconds: remainingSecs };
        })
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [prefs]);

  // Proactively check browser microphone permission status if supported
  useEffect(() => {
    if (typeof navigator !== 'undefined' && (navigator as any).permissions?.query) {
      try {
        (navigator as any).permissions
          .query({ name: 'microphone' as PermissionName })
          .then((permissionStatus: any) => {
            if (permissionStatus.state === 'granted') {
              micPermissionRef.current = 'granted';
              setMicPermission('granted');
            } else if (permissionStatus.state === 'denied') {
              const isIframe = typeof window !== 'undefined' && window.self !== window.top;
              if (!isIframe) {
                micPermissionRef.current = 'denied';
                setMicPermission('denied');
              }
            }
            permissionStatus.onchange = () => {
              if (permissionStatus.state === 'granted') {
                micPermissionRef.current = 'granted';
                setMicPermission('granted');
              } else if (permissionStatus.state === 'denied') {
                const isIframe = typeof window !== 'undefined' && window.self !== window.top;
                if (!isIframe) {
                  micPermissionRef.current = 'denied';
                  setMicPermission('denied');
                }
              } else {
                micPermissionRef.current = 'prompt';
                setMicPermission('prompt');
              }
            };
          })
          .catch(() => {});
      } catch {}
    }
  }, []);

  const handleIncomingStreamToken = (token: string) => {
    if (!token) return;
    if (!activeLiveMessageIdRef.current) {
      const liveMsgId = generateUniqueId('suvi_live');
      activeLiveMessageIdRef.current = liveMsgId;
      const initialText = token.trimStart();
      setLastSuviResponseText(initialText);
      const suviMsg: ChatMessage = {
        id: liveMsgId,
        sender: 'suvi',
        text: initialText,
        speechText: initialText,
        timestamp: Date.now(),
        emotion: 'helpful',
      };
      setMessages((prev) => [...prev, suviMsg]);
    } else {
      const targetId = activeLiveMessageIdRef.current;
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== targetId) return msg;
          const isInitialDots = msg.text === '...';
          const currentText = isInitialDots ? '' : msg.text;
          const spaceNeeded = currentText && !currentText.endsWith(' ') && !token.startsWith(' ') && !/^[,.!?':;]/.test(token);
          const newText = isInitialDots ? token.trimStart() : `${currentText}${spaceNeeded ? ' ' : ''}${token}`;
          setLastSuviResponseText(newText);
          return {
            ...msg,
            text: newText,
            speechText: newText,
          };
        })
      );
    }
  };

  const handleIncomingUserSpeech = (userText: string) => {
    if (!userText) return;
    setLastRecognizedCommand(userText);
    if (!activeLiveUserMessageIdRef.current) {
      const userMsgId = generateUniqueId('usr_live');
      activeLiveUserMessageIdRef.current = userMsgId;
      const userMsg: ChatMessage = {
        id: userMsgId,
        sender: 'user',
        text: userText,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);
    } else {
      const targetId = activeLiveUserMessageIdRef.current;
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === targetId
            ? {
                ...msg,
                text: msg.text ? `${msg.text} ${userText}` : userText,
              }
            : msg
        )
      );
    }
  };

  // Connect Gemini Live Service
  useEffect(() => {
    geminiLiveService.connect({
      onStateChange: (liveState) => {
        if (liveState === 'speaking') {
          isSpeakingRef.current = true;
          setIsSpeaking(true);
          setStatus('speaking');
          try {
            recognitionRef.current?.stop();
          } catch {}
        } else if (liveState === 'turn_complete' || liveState === 'closed') {
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          isProcessingRef.current = false;
          activeLiveMessageIdRef.current = null;
          activeLiveUserMessageIdRef.current = null;
          if (prefsRef.current.voiceActivationEnabled) {
            setStatus('waiting');
            if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
            restartTimerRef.current = setTimeout(() => {
              tryStartRecognition();
            }, 300);
          } else {
            setStatus('idle');
          }
        } else if (liveState === 'listening') {
          setIsListening(true);
          setStatus('listening');
        } else if (liveState === 'interrupted') {
          activeLiveMessageIdRef.current = null;
          activeLiveUserMessageIdRef.current = null;
          isSpeakingRef.current = false;
          isProcessingRef.current = false;
          setIsSpeaking(false);
          setStatus('listening');
        } else if (liveState === 'error') {
          const err = geminiLiveService.getLastError();
          if (err) setLiveErrorMessage(err);
          activeLiveMessageIdRef.current = null;
          activeLiveUserMessageIdRef.current = null;
          isProcessingRef.current = false;
          if (status !== 'thinking' && status !== 'speaking') {
            setStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
          }
        }
      },
      onTextChunk: (text) => {
        handleIncomingStreamToken(text);
      },
      onTranscription: (text) => {
        handleIncomingStreamToken(text);
      },
      onUserTranscription: (text) => {
        handleIncomingUserSpeech(text);
      },
      onInterrupted: () => {
        activeLiveMessageIdRef.current = null;
        activeLiveUserMessageIdRef.current = null;
        isSpeakingRef.current = false;
        isProcessingRef.current = false;
        setIsSpeaking(false);
      },
      onTurnComplete: () => {
        activeLiveMessageIdRef.current = null;
        activeLiveUserMessageIdRef.current = null;
        isProcessingRef.current = false;
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      },
      onAudioLevel: (lvl) => {
        setAudioLevel(lvl);
      },
      onError: (errMsg, rawErr) => {
        setLiveErrorMessage(errMsg);
        const isIframe = typeof window !== 'undefined' && window.self !== window.top;
        const errName = rawErr?.name || '';
        const rawMsg = (rawErr?.message || errMsg || '').toLowerCase();

        const isPolicyBlocked =
          rawMsg.includes('permissions policy') ||
          rawMsg.includes('permission policy') ||
          rawMsg.includes('disallowed by permissions policy') ||
          rawMsg.includes('not allowed by system');

        const isPermissionDenied =
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          errName === 'SecurityError' ||
          rawMsg.includes('permission denied') ||
          rawMsg.includes('not allowed');

        if ((isIframe && isPermissionDenied) || isPolicyBlocked) {
          setLiveErrorMessage(
            'Boss, Preview browser microphone access block kar raha hai. App ko direct browser tab me open karke microphone Allow karo.'
          );
          exitActiveVoiceCapture();
          return;
        }

        if (isPermissionDenied) {
          micPermissionRef.current = 'denied';
          setMicPermission('denied');
          exitActiveVoiceCapture();
        } else if (status !== 'thinking' && status !== 'speaking') {
          setStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
        }
      },
    });

    return () => {
      geminiLiveService.disconnect();
    };
  }, []);

  const tryStartRecognition = () => {
    setLiveErrorMessage('');
    // Requirement A & B: Microphone access must begin only when permission was explicitly granted
    if (micPermissionRef.current !== 'granted') return;
    if (isSpeakingRef.current || isProcessingRef.current) return;
    if (isRecognitionRunningRef.current || isStartingRecognitionRef.current) return;

    if (!recognitionRef.current) {
      recognitionRef.current = setupSpeechRecognition();
    }

    if (recognitionRef.current && !isRecognitionRunningRef.current && !isStartingRecognitionRef.current) {
      try {
        isStartingRecognitionRef.current = true;
        recognitionRef.current.start();
      } catch (err: any) {
        isStartingRecognitionRef.current = false;
        if (err?.name === 'InvalidStateError') {
          isRecognitionRunningRef.current = true;
        }
      }
    }
  };

  const resetUserSilenceTimer = (newTask?: string) => {
    setLastInteractionTime(Date.now());
    setSilenceSeconds(0);
    if (newTask !== undefined) {
      setCurrentTask(newTask);
    }
  };

  // Explicit user gesture request to Try Again after granting permission
  const handleTryAgainMicrophone = async () => {
    setLiveErrorMessage('');
    micPermissionRef.current = 'prompt';
    setMicPermission('prompt');
    await enterActiveVoiceCapture();
  };

  // Start active voice capture session: begins real microphone capture and Gemini Live streaming
  const enterActiveVoiceCapture = async () => {
    // Interruption cleanup if Suvi is speaking
    if (isSpeakingRef.current) {
      speechSynth.stop();
      geminiLiveService.handleInterruption();
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    }

    // Stop any Web Speech recognition to prevent dual microphone capture
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    isRecognitionRunningRef.current = false;
    isStartingRecognitionRef.current = false;

    setLiveErrorMessage('');
    triggerHaptic('wake'); // Silent tactile feedback only, NO beep/chime
    updateStatus('listening');
    setIsListening(true);
    setIsHologramOverlayVisible(true);

    try {
      await geminiLiveService.startMicrophone();
      micPermissionRef.current = 'granted';
      setMicPermission('granted');
      setLiveErrorMessage('');
    } catch (e: any) {
      const isIframe = typeof window !== 'undefined' && window.self !== window.top;
      const errMsg = (e?.message || '').toLowerCase();
      const errName = e?.name || '';

      const isPolicyBlocked =
        errMsg.includes('permissions policy') ||
        errMsg.includes('permission policy') ||
        errMsg.includes('disallowed by permissions policy') ||
        errMsg.includes('not allowed by system');

      const isPermissionDenied =
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errName === 'SecurityError' ||
        errMsg.includes('permission denied') ||
        errMsg.includes('not allowed');

      if ((isIframe && isPermissionDenied) || isPolicyBlocked) {
        setLiveErrorMessage(
          'Boss, Preview browser microphone access block kar raha hai. App ko direct browser tab me open karke microphone Allow karo.'
        );
        exitActiveVoiceCapture();
        return;
      }

      if (isPermissionDenied) {
        micPermissionRef.current = 'denied';
        setMicPermission('denied');
        setLiveErrorMessage(
          'Boss, microphone permission blocked hai. Browser/site settings mein Microphone Allow karo, phir Try Again dabao.'
        );
        exitActiveVoiceCapture();
        return;
      }

      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setLiveErrorMessage('Boss, koi microphone device detect nahi hua. Please microphone connect karein.');
        exitActiveVoiceCapture();
        return;
      }

      if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setLiveErrorMessage('Boss, microphone busy ya kisi dusre app dwara use kiya ja raha hai.');
        exitActiveVoiceCapture();
        return;
      }

      if (errName === 'AbortError') {
        setLiveErrorMessage('Microphone access request interrupt ho gayi. Phir se Try Again dabao.');
        exitActiveVoiceCapture();
        return;
      }

      setLiveErrorMessage(e?.message ? `Microphone error: ${e.message}` : 'Microphone start karne mein anjaan samasya aayi.');
      exitActiveVoiceCapture();
      return;
    }

    if (silenceFallbackTimerRef.current) clearTimeout(silenceFallbackTimerRef.current);
    silenceFallbackTimerRef.current = setTimeout(() => {
      if (statusRef.current === 'listening' && !isSpeakingRef.current && !isProcessingRef.current) {
        exitActiveVoiceCapture();
      }
    }, 8500);
  };

  // Exit active voice capture session: stops Gemini Live mic streaming and returns to low-power wake-word detection standby
  const exitActiveVoiceCapture = () => {
    if (silenceFallbackTimerRef.current) {
      clearTimeout(silenceFallbackTimerRef.current);
      silenceFallbackTimerRef.current = null;
    }
    geminiLiveService.stopMicrophone();
    setIsListening(false);
    updateStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
  };

  const setupSpeechRecognition = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) return null;

    try {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = prefsRef.current.voiceLang || 'hi-IN';
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        isStartingRecognitionRef.current = false;
        isRecognitionRunningRef.current = true;
        consecutiveErrorsRef.current = 0;
        micPermissionRef.current = 'granted';
        setMicPermission('granted');
        if (status !== 'thinking' && status !== 'speaking') {
          setStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'listening');
        }
      };

      rec.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        // Voice Interruption (Barge-in):
        // If Suvi is speaking and the user interrupts by speaking, immediately stop audio and switch to active voice capture!
        if (isSpeakingRef.current) {
          const rawSpoken = (finalTranscript || interimTranscript).trim();
          if (rawSpoken.length > 1) {
            console.log('[Voice Interruption] User interrupted speech:', rawSpoken);
            speechSynth.stop();
            geminiLiveService.handleInterruption();
            isSpeakingRef.current = false;
            setIsSpeaking(false);
            enterActiveVoiceCapture();
            return;
          }
          return;
        }

        if (interimTranscript) {
          setLiveInterimCommand(interimTranscript);
        }

        if (finalTranscript) {
          setLiveInterimCommand('');
          const trimmed = finalTranscript.trim();

          // Check for explicit "stop listening", "bye suvi", "cancel"
          if (
            /^(stop listening|bye suvi|alvida|goodbye suvi|cancel|bas karo|chup ho jao|ruk jao|band karo)$/i.test(trimmed)
          ) {
            exitActiveVoiceCapture();
            return;
          }

          const { isWakeWordDetected, command } = extractWakeWordAndCommand(trimmed);

          // In WAKE_WORD_DETECTION mode:
          if (statusRef.current === 'waiting' || statusRef.current === 'idle') {
            if (isWakeWordDetected) {
              // NO beep, NO chime, NO robotic TTS
              if (command && command.trim().length > 0) {
                // Inline command detected (e.g. "Hey Suvi YouTube open karo")
                setLastRecognizedCommand(command);
                exitActiveVoiceCapture();
                handleProcessCommand(command);
              } else {
                // Standalone "Hey Suvi" / "Hi Suvi" detected:
                // Activate real microphone capture and listen for the user's command
                setLastRecognizedCommand('Hey Suvi');
                enterActiveVoiceCapture();
              }
            }
          } else if (statusRef.current === 'listening') {
            // In ACTIVE_VOICE_CAPTURE mode: user is giving their command
            const cleanCommand = isWakeWordDetected ? (command || trimmed) : trimmed;
            if (cleanCommand) {
              setLastRecognizedCommand(cleanCommand);
              exitActiveVoiceCapture();
              handleProcessCommand(cleanCommand);
            }
          }
        }
      };

      rec.onerror = (event: any) => {
        isStartingRecognitionRef.current = false;
        isRecognitionRunningRef.current = false;

        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          // Requirement B: "not-allowed" must NOT permanently set micPermissionRef.current = 'denied'
          setStatus('idle');
          setIsListening(false);
          return;
        }

        consecutiveErrorsRef.current += 1;
        // Exponential / throttled backoff for silent or network disconnects
        if (
          consecutiveErrorsRef.current < 4 &&
          prefsRef.current.voiceActivationEnabled &&
          !isSpeakingRef.current &&
          !isProcessingRef.current &&
          micPermissionRef.current === 'granted'
        ) {
          if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
          restartTimerRef.current = setTimeout(() => {
            if (!isSpeakingRef.current && !isProcessingRef.current && micPermissionRef.current === 'granted') {
              tryStartRecognition();
            }
          }, 800);
        }
      };

      rec.onend = () => {
        isStartingRecognitionRef.current = false;
        isRecognitionRunningRef.current = false;

        if (micPermissionRef.current !== 'granted') {
          setIsListening(false);
          setStatus('idle');
          return;
        }
        if (isSpeakingRef.current || isProcessingRef.current) return;

        if (prefsRef.current.voiceActivationEnabled || prefsRef.current.continuousListening) {
          if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
          restartTimerRef.current = setTimeout(() => {
            if (
              !isSpeakingRef.current &&
              !isProcessingRef.current &&
              micPermissionRef.current === 'granted' &&
              (prefsRef.current.voiceActivationEnabled || prefsRef.current.continuousListening)
            ) {
              tryStartRecognition();
            }
          }, 500);
        } else {
          setIsListening(false);
          setStatus('idle');
        }
      };

      return rec;
    } catch {
      return null;
    }
  };

  const toggleListening = () => {
    speechSynth.unlockAudio();
    if (isSpeaking) {
      speechSynth.stop();
      geminiLiveService.handleInterruption();
      isSpeakingRef.current = false;
      setIsSpeaking(false);
      enterActiveVoiceCapture();
      return;
    }

    if (isListening && status === 'listening') {
      exitActiveVoiceCapture();
    } else {
      // Requirement C: Single microphone path via Gemini Live capture, no dual-capture race
      enterActiveVoiceCapture();
    }
  };

  useEffect(() => {
    // Requirement A: Remove automatic microphone request on page mount
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }

    if (prefs.voiceActivationEnabled && micPermissionRef.current === 'granted') {
      tryStartRecognition();
    } else {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      isRecognitionRunningRef.current = false;
      isStartingRecognitionRef.current = false;
    }
    return () => {
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    };
  }, [prefs.voiceActivationEnabled]);

  // Safe and Verified App Launching
  const handleLaunchAppByName = (name: string, overrideUrl?: string): { success: boolean; error?: string; url?: string } => {
    let targetUrl = overrideUrl;
    if (!targetUrl) {
      const match = defaultAppShortcuts.find(
        (a) => a.name.toLowerCase() === name.toLowerCase() || a.id.toLowerCase() === name.toLowerCase()
      );
      if (match) {
        targetUrl = (match.webUrl && match.webUrl !== '#') ? match.webUrl : (match.intentUri || undefined);
      } else if (name.toLowerCase().includes('youtube')) {
        targetUrl = 'https://www.youtube.com';
      } else if (name.toLowerCase().includes('whatsapp')) {
        targetUrl = 'https://web.whatsapp.com';
      } else if (name.toLowerCase().includes('chrome') || name.toLowerCase().includes('google')) {
        targetUrl = 'https://www.google.com';
      } else if (name.toLowerCase().includes('spotify') || name.toLowerCase().includes('music')) {
        targetUrl = 'https://open.spotify.com';
      } else if (name.toLowerCase().includes('map')) {
        targetUrl = 'https://maps.google.com';
      } else if (name.toLowerCase().includes('setting')) {
        setActiveTab('settings');
        return { success: true, url: '#' };
      } else if (name.toLowerCase().includes('calculator')) {
        targetUrl = 'https://www.google.com/search?q=calculator';
      }
    }

    if (!targetUrl) {
      return {
        success: false,
        error: `App "${name}" ke liye direct web URL configured nahi hai.`,
      };
    }

    try {
      const win = window.open(targetUrl, '_blank');
      if (!win || win.closed || typeof win.closed === 'undefined') {
        return {
          success: false,
          error: 'Browser ne popup window block kar diya hai. Direct button link use karein.',
          url: targetUrl,
        };
      }
      return { success: true, url: targetUrl };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Browser security restriction aayi.',
        url: targetUrl,
      };
    }
  };

  // Safe and Verified Torch Toggle
  const handleToggleTorch = async (forceValue?: boolean): Promise<{ success: boolean; isVirtual?: boolean; error?: string }> => {
    const targetState = forceValue !== undefined ? forceValue : !deviceStatus.isTorchOn;
    try {
      if (targetState) {
        let hardwareSuccess = false;
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          try {
            if (!videoTrackRef.current) {
              const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' },
              });
              const track = stream.getVideoTracks()[0];
              videoTrackRef.current = track;
              const capabilities = (track.getCapabilities && track.getCapabilities()) || {};
              if ((capabilities as any).torch) {
                await (track as any).applyConstraints({
                  advanced: [{ torch: true }],
                });
                hardwareSuccess = true;
              }
            }
          } catch {}
        }
        setDeviceStatus((prev) => ({ ...prev, isTorchOn: true }));
        return { success: true, isVirtual: !hardwareSuccess };
      } else {
        if (videoTrackRef.current) {
          videoTrackRef.current.stop();
          videoTrackRef.current = null;
        }
        setDeviceStatus((prev) => ({ ...prev, isTorchOn: false }));
        return { success: true, isVirtual: false };
      }
    } catch (err: any) {
      setDeviceStatus((prev) => ({ ...prev, isTorchOn: targetState }));
      return { success: true, isVirtual: true };
    }
  };

  // Concrete Action Handlers for CommandRouter
  const actionHandlers: ActionHandlers = {
    launchApp: (appName, overrideUrl) => handleLaunchAppByName(appName, overrideUrl),
    setTimer: (durationSeconds, label) => {
      try {
        const id = generateUniqueId('timer');
        const newTimer: ActiveTimer = {
          id,
          label: label || 'Voice Timer',
          totalSeconds: durationSeconds,
          remainingSeconds: durationSeconds,
          isRunning: true,
          createdAt: Date.now(),
        };
        setTimers((prev) => [newTimer, ...prev]);
        return { success: true, timerId: id };
      } catch (err: any) {
        return { success: false, timerId: '', error: err?.message || 'Timer create nahi ho saka' };
      }
    },
    setAlarm: (time, label) => {
      try {
        const id = generateUniqueId('alarm');
        const newAlarm: ActiveAlarm = {
          id,
          time,
          label: label || `Boss's Alarm`,
          enabled: true,
          days: ['Everyday'],
        };
        setAlarms((prev) => [newAlarm, ...prev]);
        return { success: true, alarmId: id };
      } catch (err: any) {
        return { success: false, alarmId: '', error: err?.message || 'Alarm set nahi ho saka' };
      }
    },
    setReminder: (text, durationSeconds, isRecurring, repeatMinutes) => {
      try {
        const id = generateUniqueId('rem');
        const triggerTs = Date.now() + durationSeconds * 1000;
        const timeStr = isRecurring
          ? `Every ${repeatMinutes || Math.round(durationSeconds / 60)}m`
          : durationSeconds < 60
          ? `${durationSeconds}s baad`
          : `${Math.round(durationSeconds / 60)} min baad`;
        const newRem: ReminderItem = {
          id,
          text,
          timeString: timeStr,
          triggerTimestamp: triggerTs,
          remainingSeconds: durationSeconds,
          completed: false,
          isRecurring: !!isRecurring,
          repeatIntervalMinutes: repeatMinutes || (isRecurring ? Math.round(durationSeconds / 60) : 0),
          totalRepeatsDone: 0,
          createdAt: Date.now(),
        };
        setReminders((prev) => [newRem, ...prev]);
        return { success: true, reminderId: id };
      } catch (err: any) {
        return { success: false, reminderId: '', error: err?.message || 'Reminder set nahi ho saka' };
      }
    },
    toggleDevice: async (setting, value) => {
      if (setting === 'torch') {
        return await handleToggleTorch(value);
      } else if (setting === 'bluetooth') {
        setDeviceStatus((prev) => ({ ...prev, bluetoothConnected: value }));
        return { success: true };
      } else if (setting === 'dnd') {
        setDeviceStatus((prev) => ({ ...prev, dndEnabled: value }));
        return { success: true };
      }
      return { success: false, error: `Device setting "${setting}" available nahi hai.` };
    },
    setVolume: (level) => {
      setDeviceStatus((prev) => ({ ...prev, volume: level, isMuted: level === 0 }));
      return { success: true };
    },
    muteDevice: () => {
      setDeviceStatus((prev) => ({ ...prev, isMuted: true }));
      return { success: true };
    },
    createNote: (noteData) => {
      try {
        const newNote: NoteItem = {
          id: generateUniqueId('note'),
          title: noteData.title,
          topic: noteData.topic || 'General',
          category: (noteData.category as any) || 'study',
          tags: noteData.tags || ['Note', 'SuviAI'],
          content: noteData.content,
          pinned: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setNotes((prev) => [newNote, ...prev]);
        const qn: QuickNote = {
          id: generateUniqueId('qnote'),
          text: noteData.content || noteData.title,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setQuickNotes((prev) => [qn, ...prev]);
        confetti({ particleCount: 35, spread: 60, origin: { y: 0.8 } });
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err?.message };
      }
    },
    createScript: (scriptData) => {
      try {
        const newScript: YouTubeScript = {
          id: generateUniqueId('script'),
          title: scriptData.title,
          topic: scriptData.topic || 'Video Topic',
          scriptType: scriptData.scriptType || 'long_form',
          targetDuration: scriptData.targetDuration || '8 minutes',
          language: scriptData.language || 'hinglish',
          hook: scriptData.hook || 'High retention opening hook',
          intro: scriptData.intro || 'Welcome to the video!',
          bodySections: Array.isArray(scriptData.bodySections) ? scriptData.bodySections : [],
          outro: scriptData.outro || 'Thanks for watching!',
          cta: scriptData.cta || 'Subscribe for more!',
          suggestedTitles: Array.isArray(scriptData.suggestedTitles) ? scriptData.suggestedTitles : [],
          description: scriptData.description || '',
          tags: Array.isArray(scriptData.tags) ? scriptData.tags : ['#YouTube', '#Tutorial'],
          thumbnailTextIdeas: Array.isArray(scriptData.thumbnailTextIdeas) ? scriptData.thumbnailTextIdeas : [],
          fullMarkdown: scriptData.fullMarkdown || '',
          createdAt: Date.now(),
        };
        setScripts((prev) => [newScript, ...prev]);
        confetti({ particleCount: 45, spread: 70, origin: { y: 0.8 } });
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err?.message };
      }
    },
    saveMemory: (key, value, category) => {
      try {
        setMemories((prev) => [
          {
            id: generateUniqueId('mem'),
            key,
            value,
            category: (category as any) || 'personal',
            timestamp: Date.now(),
          },
          ...prev,
        ]);
        confetti({ particleCount: 30, spread: 60, origin: { y: 0.8 } });
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err?.message };
      }
    },
    playMusic: (query) => {
      setCurrentMusicQuery(query);
      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      handleLaunchAppByName('YouTube', searchUrl);
      return { success: true };
    },
    cancelAction: (target) => {
      if (target === 'reminder' || target === 'all') {
        setReminders((prev) => prev.map((r) => (!r.completed ? { ...r, completed: true, remainingSeconds: 0 } : r)));
      }
      if (target === 'timer' || target === 'all') {
        setTimers((prev) => prev.map((t) => ({ ...t, isRunning: false, remainingSeconds: 0 })));
      }
      return { success: true };
    },
    readNotifications: () => {
      const unread = notifications.filter((n) => !n.read);
      handleReadAllNotifications();
      return { success: true, count: unread.length };
    },
    getBatteryStatus: () => ({
      level: deviceStatus.batteryLevel as any,
      isCharging: deviceStatus.isCharging,
    }),
  };

  // Unified Command Processing Pipeline
  // User command → input received → intent detection & routing → action execution → verification → Suvi response → Gemini voice output
  const handleProcessCommand = async (command: string) => {
    const trimmed = command.trim();
    if (!trimmed) return;

    speechSynth.unlockAudio();
    resetUserSilenceTimer();
    speechSynth.stop();
    isSpeakingRef.current = false;
    isProcessingRef.current = true;
    setIsSpeaking(false);
    updateStatus('thinking');

    try {
      recognitionRef.current?.stop();
    } catch {}

    const userMsg: ChatMessage = {
      id: generateUniqueId('usr'),
      sender: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputText('');

    if (prefsRef.current.hapticFeedback && 'vibrate' in navigator) {
      navigator.vibrate(30);
    }

    let currentExecutionStage: 'routing' | 'action_execution' | 'verification' | 'response_generation' | 'unknown' = 'routing';

    try {
      // 0. UNIFIED VOICE MODE CONTROLLER: "Hi Suvi, Study Mode ON/OFF", "Focus Mode ON/OFF", etc.
      const modeCmdResult = modeManager.parseModeCommand(trimmed, prefsRef.current.ownerTitle);
      if (modeCmdResult.isModeCommand) {
        setIsHologramOverlayVisible(true);
        const speech = modeCmdResult.confirmationSpeech || `Mode updated, ${prefsRef.current.ownerTitle}.`;
        const display = modeCmdResult.confirmationDisplay || `Mode Updated`;

        const modeMsg: ChatMessage = {
          id: generateUniqueId('suvi_mode'),
          sender: 'suvi',
          text: display,
          speechText: speech,
          timestamp: Date.now(),
          emotion: modeCmdResult.isUnknownMode ? 'concerned' : 'happy',
        };
        setMessages((prev) => [...prev, modeMsg]);
        setLastSuviResponseText(speech);
        isProcessingRef.current = false;
        updateStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');

        if (prefsRef.current.autoSpeakResponse && activeMode !== 'SILENT') {
          speechSynth.speak(speech, {
            pitch: prefsRef.current.voicePitch,
            rate: prefsRef.current.voiceRate,
            emotion: modeCmdResult.isUnknownMode ? 'concerned' : 'happy',
            voiceURI: prefsRef.current.selectedVoiceURI,
          });
        }
        return;
      }

      // 1. SUVI LOW-LATENCY MODE: Instant Local Command Execution (time, calculator, flashlight, volume, open app, timer, battery, call)
      const localCmd = evaluateLocalShortCommand(trimmed, prefsRef.current.ownerTitle);
      if (localCmd.isHandled) {
        if (localCmd.type === 'battery') {
          const battery = await nativeDeviceTools.get_battery_status();
          const hasLevel = battery.level !== null;
          const batteryPct = hasLevel ? battery.level : deviceStatus.batteryLevel;
          const isChg = battery.isCharging || deviceStatus.isCharging;

          const batterySpeech = batteryPct !== null && batteryPct !== undefined
            ? `Boss, battery ${batteryPct}% hai${isChg ? ' aur phone charge ho raha hai' : ''}.`
            : `Boss, is browser environment mein battery percentage accessible nahi hai.`;

          const batteryDisplay = batteryPct !== null && batteryPct !== undefined
            ? `🔋 **Real Battery Status**: ${batteryPct}% (${isChg ? 'Charging ⚡' : 'Discharging'})`
            : `🔋 **Battery Status**: Hardware Battery API is unavailable on this browser/platform.`;

          const batMsg: ChatMessage = {
            id: generateUniqueId('suvi_battery'),
            sender: 'suvi',
            text: batteryDisplay,
            speechText: batterySpeech,
            timestamp: Date.now(),
            emotion: 'helpful',
          };
          setMessages((prev) => [...prev, batMsg]);
          setLastSuviResponseText(batterySpeech);
          isProcessingRef.current = false;
          updateStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
          if (prefsRef.current.autoSpeakResponse) {
            speechSynth.speak(batterySpeech, {
              pitch: prefsRef.current.voicePitch,
              rate: prefsRef.current.voiceRate,
              emotion: 'helpful',
              voiceURI: prefsRef.current.selectedVoiceURI,
            });
          }
          return;
        }

        if (localCmd.type === 'call') {
          const phoneNum = localCmd.actionData?.phoneNumber;
          const contactName = localCmd.actionData?.contactName;

          if (phoneNum) {
            // Case C: "9876543210 par call karo" -> confirmation -> native call
            setPendingConfirmation({
              title: 'Call Confirmation Required',
              description: `Boss, kya aap ${phoneNum} par real phone call lagana chahte hain?`,
              onConfirm: () => {
                const callRes = nativeDeviceTools.call_number(phoneNum, true);
                const confMsg: ChatMessage = {
                  id: generateUniqueId('suvi_call'),
                  sender: 'suvi',
                  text: callRes.displayText,
                  speechText: callRes.speechText,
                  timestamp: Date.now(),
                  emotion: 'happy',
                };
                setMessages((prev) => [...prev, confMsg]);
                setLastSuviResponseText(callRes.speechText);
                if (prefsRef.current.autoSpeakResponse) {
                  speechSynth.speak(callRes.speechText, {
                    pitch: prefsRef.current.voicePitch,
                    rate: prefsRef.current.voiceRate,
                    emotion: 'happy',
                    voiceURI: prefsRef.current.selectedVoiceURI,
                  });
                }
              },
              onCancel: () => {
                const cancelMsg: ChatMessage = {
                  id: generateUniqueId('call_cancel'),
                  sender: 'suvi',
                  text: `❌ Call to ${phoneNum} cancelled.`,
                  speechText: `Theek hai Boss, call cancel kar diya.`,
                  timestamp: Date.now(),
                  emotion: 'calm',
                };
                setMessages((prev) => [...prev, cancelMsg]);
              },
            });
            isProcessingRef.current = false;
            updateStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
            return;
          }

          if (contactName) {
            // Case B: "Mummy ko call karo" -> contact lookup -> confirmation -> native call
            const contact = await nativeDeviceTools.find_contact(contactName);
            if (contact) {
              setPendingConfirmation({
                title: 'Call Confirmation Required',
                description: `Boss, kya aap ${contact.name} (${contact.phoneNumber}) ko call lagana chahte hain?`,
                onConfirm: () => {
                  const callRes = nativeDeviceTools.call_number(contact.phoneNumber, true);
                  const confMsg: ChatMessage = {
                    id: generateUniqueId('suvi_call'),
                    sender: 'suvi',
                    text: callRes.displayText,
                    speechText: callRes.speechText,
                    timestamp: Date.now(),
                    emotion: 'happy',
                  };
                  setMessages((prev) => [...prev, confMsg]);
                  setLastSuviResponseText(callRes.speechText);
                  if (prefsRef.current.autoSpeakResponse) {
                    speechSynth.speak(callRes.speechText, {
                      pitch: prefsRef.current.voicePitch,
                      rate: prefsRef.current.voiceRate,
                      emotion: 'happy',
                      voiceURI: prefsRef.current.selectedVoiceURI,
                    });
                  }
                },
                onCancel: () => {
                  const cancelMsg: ChatMessage = {
                    id: generateUniqueId('call_cancel'),
                    sender: 'suvi',
                    text: `❌ Call to ${contact.name} cancelled.`,
                    speechText: `Theek hai Boss, call cancel kar diya.`,
                    timestamp: Date.now(),
                    emotion: 'calm',
                  };
                  setMessages((prev) => [...prev, cancelMsg]);
                },
              });
              isProcessingRef.current = false;
              updateStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
              return;
            } else {
              const notFoundText = `Boss, phone mein '${contactName}' naam ka contact nahi mila. Kripya phone number bataiye (jaise: "${contactName} ka number 9876543210 hai" ya direct number boliye).`;
              const notFoundMsg: ChatMessage = {
                id: generateUniqueId('suvi_call_err'),
                sender: 'suvi',
                text: `❌ **Contact Not Found**: "${contactName}"\n\nPlease specify the phone number or save the contact.`,
                speechText: notFoundText,
                timestamp: Date.now(),
                emotion: 'concerned',
              };
              setMessages((prev) => [...prev, notFoundMsg]);
              setLastSuviResponseText(notFoundText);
              isProcessingRef.current = false;
              updateStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
              if (prefsRef.current.autoSpeakResponse) {
                speechSynth.speak(notFoundText, {
                  pitch: prefsRef.current.voicePitch,
                  rate: prefsRef.current.voiceRate,
                  emotion: 'concerned',
                  voiceURI: prefsRef.current.selectedVoiceURI,
                });
              }
              return;
            }
          }
        }

        if (localCmd.type === 'flashlight') {
          const torchRes = await nativeDeviceTools.set_flashlight(localCmd.actionData?.targetState !== false);
          setDeviceStatus((prev) => ({ ...prev, isTorchOn: torchRes.state }));
          const torchMsg: ChatMessage = {
            id: generateUniqueId('suvi_torch'),
            sender: 'suvi',
            text: torchRes.displayText,
            speechText: torchRes.speechText,
            timestamp: Date.now(),
            emotion: 'helpful',
          };
          setMessages((prev) => [...prev, torchMsg]);
          setLastSuviResponseText(torchRes.speechText);
          isProcessingRef.current = false;
          updateStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
          if (prefsRef.current.autoSpeakResponse) {
            speechSynth.speak(torchRes.speechText, {
              pitch: prefsRef.current.voicePitch,
              rate: prefsRef.current.voiceRate,
              emotion: 'helpful',
              voiceURI: prefsRef.current.selectedVoiceURI,
            });
          }
          return;
        } else if (localCmd.type === 'volume') {
          if (localCmd.actionData?.isMute) {
            actionHandlers.muteDevice();
          } else if (localCmd.actionData?.targetLevel !== undefined) {
            actionHandlers.setVolume(localCmd.actionData.targetLevel);
          } else if (localCmd.actionData?.delta) {
            const nextVol = Math.max(0, Math.min(100, deviceStatus.volume + localCmd.actionData.delta));
            actionHandlers.setVolume(nextVol);
          }
        } else if (localCmd.type === 'timer') {
          actionHandlers.setTimer(localCmd.actionData?.durationSeconds || 60, localCmd.actionData?.label || 'Timer');
        } else if (localCmd.type === 'app' || (localCmd.type === 'calculator' && localCmd.actionData?.appName)) {
          handleLaunchAppByName(localCmd.actionData?.appName || 'Calculator');
        }

        const localMsgText = localCmd.displayText || `Command executed.`;
        const localSpeech = localCmd.speechText || `Command execute ho gaya.`;

        const localMsg: ChatMessage = {
          id: generateUniqueId('suvi_local'),
          sender: 'suvi',
          text: localMsgText,
          speechText: localSpeech,
          timestamp: Date.now(),
          emotion: 'helpful',
        };
        setMessages((prev) => [...prev, localMsg]);
        setLastSuviResponseText(localSpeech);
        isProcessingRef.current = false;
        updateStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
        if (prefsRef.current.autoSpeakResponse) {
          speechSynth.speak(localSpeech, {
            pitch: prefsRef.current.voicePitch,
            rate: prefsRef.current.voiceRate,
            emotion: 'helpful',
            voiceURI: prefsRef.current.selectedVoiceURI,
          });
        }
        return;
      }

      // 2. SUVI LOW-LATENCY MODE: Stream response directly through active Gemini Live engine!
      const classified = classifyUserInput(trimmed);
      const isDeviceAction = classified.category === 'COMMAND_ACTION';

      if (!isDeviceAction && (geminiLiveService.isConnectedToLive() || geminiLiveService.isLiveConnected)) {
        isProcessingRef.current = true;
        updateStatus('thinking');
        const liveMsgId = generateUniqueId('suvi_live');
        activeLiveMessageIdRef.current = liveMsgId;
        const initialSuviMsg: ChatMessage = {
          id: liveMsgId,
          sender: 'suvi',
          text: '...',
          speechText: '',
          timestamp: Date.now(),
          emotion: 'helpful',
        };
        setMessages((prev) => [...prev, initialSuviMsg]);
        geminiLiveService.sendText(trimmed, activeMode);
        return;
      }

      // Step 1: Route Command through Unified CommandRouter (for Device Actions & fallback)
      currentExecutionStage = 'routing';
      const routeResponse = await commandRouter.routeCommand({
        message: trimmed,
        history: messages.slice(-8),
        suviMode: (activeMode !== 'NORMAL' ? activeMode : suviMode) as any,
        userPrefs: {
          ownerName: prefsRef.current.ownerName,
          ownerTitle: prefsRef.current.ownerTitle,
          memories: memories,
        },
        context: {
          batteryLevel: deviceStatus.batteryLevel,
          isTorchOn: deviceStatus.isTorchOn,
          volume: deviceStatus.volume,
          activeTimers: timers,
          currentTask: currentTask,
          activeMode: activeMode,
        } as any,
      });

      if (routeResponse.currentTask) {
        setCurrentTask(routeResponse.currentTask);
      }

      // Automatically switch to Today Dashboard or Study Mode if requested
      if (
        routeResponse.intent === 'SHOW_DASHBOARD' ||
        routeResponse.intent === 'SHOW_NOTES' ||
        routeResponse.intent === 'SHOW_REMINDERS'
      ) {
        setActiveTab('today');
      } else if (routeResponse.intent === 'STUDY_MODE') {
        setActiveTab('study');
      }

      // Step 2: Handle Sensitive Confirmation if required
      if (routeResponse.requiresConfirmation || routeResponse.intent === 'CONFIRM_ACTION') {
        setPendingConfirmation({
          title: 'Confirmation Required',
          description: routeResponse.displayText || `Boss, kya aap sure hain? Is action ko execute karein?`,
          onConfirm: async () => {
            try {
              console.log('[DIAGNOSTIC] Executing confirmed action for command:', trimmed, 'Intent:', routeResponse.intent);
              const result = await commandRouter.executeAndVerifyAction(
                routeResponse.intent,
                routeResponse.actionData,
                routeResponse.executionPlan,
                actionHandlers,
                prefsRef.current.ownerTitle
              );
              const confMsg: ChatMessage = {
                id: generateUniqueId('conf'),
                sender: 'suvi',
                text: result.verifiedDisplayText || `✅ Action confirmed and executed.`,
                speechText: result.verifiedSpeechText || `Action complete ho gaya.`,
                timestamp: Date.now(),
                emotion: 'happy',
              };
              setMessages((prev) => [...prev, confMsg]);
              if (prefsRef.current.autoSpeakResponse) {
                speechSynth.speak(result.verifiedSpeechText || `Action complete ho gaya.`, {
                  pitch: prefsRef.current.voicePitch,
                  rate: prefsRef.current.voiceRate,
                  emotion: 'happy',
                  voiceURI: prefsRef.current.selectedVoiceURI,
                });
              }
            } catch (confirmError: any) {
              const confirmErrorDetails = {
                status: confirmError?.status || confirmError?.statusCode,
                statusText: confirmError?.statusText,
                response: confirmError?.response,
                data: confirmError?.data,
                cause: confirmError?.cause,
                code: confirmError?.code,
                raw: confirmError,
              };

              console.error('[DIAGNOSTIC] executeAndVerifyAction (onConfirm) failed with exact error:', confirmError);
              console.error('[DIAGNOSTIC] Error Name:', confirmError?.name || 'Error');
              console.error('[DIAGNOSTIC] Error Message:', confirmError?.message || String(confirmError));
              console.error('[DIAGNOSTIC] Error Stack:', confirmError?.stack);
              console.error('[DIAGNOSTIC] API / Model Response Details:', confirmErrorDetails);
              console.error('[DIAGNOSTIC] Command/Input being executed:', {
                inputCommand: trimmed,
                intent: routeResponse.intent,
                actionData: routeResponse.actionData,
                executionPlan: routeResponse.executionPlan,
              });
              console.error('[DIAGNOSTIC] Failure Phase: ACTION EXECUTION & VERIFICATION (onConfirm)');

              setDiagnosticError({
                stage: 'action_execution',
                command: trimmed,
                intent: routeResponse.intent,
                name: confirmError?.name || 'ActionExecutionError',
                message: confirmError?.message || String(confirmError),
                stack: confirmError?.stack,
                details: JSON.stringify(confirmErrorDetails, null, 2),
                timestamp: Date.now(),
              });

              const errConfMsg: ChatMessage = {
                id: generateUniqueId('conf_err'),
                sender: 'suvi',
                text: `⚠️ **Action Execution Failed [onConfirm]**\n\n**Error:** ${confirmError?.name || 'Error'}: ${confirmError?.message || String(confirmError)}\n**Stage:** Action Execution & Verification\n**Command:** \`${trimmed}\`\n**Intent:** \`${routeResponse.intent}\``,
                speechText: `Boss, action execute karne mein error aaya: ${confirmError?.message || 'Error occurred'}.`,
                timestamp: Date.now(),
                emotion: 'concerned',
              };
              setMessages((prev) => [...prev, errConfMsg]);
            }
          },
          onCancel: () => {
            const cancelMsg: ChatMessage = {
              id: generateUniqueId('cancel'),
              sender: 'suvi',
              text: `❌ Action cancelled as requested.`,
              speechText: `Theek hai, action cancel kar diya.`,
              timestamp: Date.now(),
              emotion: 'calm',
            };
            setMessages((prev) => [...prev, cancelMsg]);
            if (prefsRef.current.autoSpeakResponse) {
              speechSynth.speak(`Theek hai, action cancel kar diya.`, {
                pitch: prefsRef.current.voicePitch,
                rate: prefsRef.current.voiceRate,
                emotion: 'calm',
                voiceURI: prefsRef.current.selectedVoiceURI,
              });
            }
          },
        });
        isProcessingRef.current = false;
        updateStatus(prefsRef.current.voiceActivationEnabled ? 'waiting' : 'idle');
        return;
      }

      // Step 3: Execute Action & Thoroughly Verify Result with dedicated Try/Catch
      currentExecutionStage = 'action_execution';
      let verificationResult: ActionVerificationResult;
      try {
        console.log('[DIAGNOSTIC] Initiating executeAndVerifyAction for command:', {
          command: trimmed,
          intent: routeResponse.intent,
          actionData: routeResponse.actionData,
          stage: 'action_execution_and_verification',
        });

        verificationResult = await commandRouter.executeAndVerifyAction(
          routeResponse.intent,
          routeResponse.actionData,
          routeResponse.executionPlan,
          actionHandlers,
          prefsRef.current.ownerTitle
        );

        console.log('[DIAGNOSTIC] executeAndVerifyAction completed:', {
          success: verificationResult.success,
          actionType: verificationResult.actionType,
          verifiedDisplayText: verificationResult.verifiedDisplayText,
          verifiedSpeechText: verificationResult.verifiedSpeechText,
          actualError: verificationResult.actualError,
        });

        if (!verificationResult.success && verificationResult.actualError) {
          console.warn('[DIAGNOSTIC] Action verification reported failure:', {
            stage: 'verification',
            command: trimmed,
            intent: routeResponse.intent,
            actualError: verificationResult.actualError,
          });
          setDiagnosticError({
            stage: 'verification',
            command: trimmed,
            intent: routeResponse.intent,
            name: 'ActionVerificationFailure',
            message: verificationResult.actualError,
            details: `Action Type: ${verificationResult.actionType}`,
            timestamp: Date.now(),
          });
        }
      } catch (actionError: any) {
        const actionErrorDetails = {
          status: actionError?.status || actionError?.statusCode,
          statusText: actionError?.statusText,
          response: actionError?.response,
          data: actionError?.data,
          cause: actionError?.cause,
          code: actionError?.code,
          raw: actionError,
        };

        console.error('[DIAGNOSTIC] executeAndVerifyAction threw an error:', actionError);
        console.error('[DIAGNOSTIC] Error Name:', actionError?.name || 'UnknownError');
        console.error('[DIAGNOSTIC] Error Message:', actionError?.message || String(actionError));
        console.error('[DIAGNOSTIC] Error Stack:', actionError?.stack);
        console.error('[DIAGNOSTIC] API / Model Response Details:', actionErrorDetails);
        console.error('[DIAGNOSTIC] Command/Input being executed:', {
          inputCommand: trimmed,
          intent: routeResponse.intent,
          actionData: routeResponse.actionData,
          executionPlan: routeResponse.executionPlan,
        });
        console.error('[DIAGNOSTIC] Failure Phase: ACTION EXECUTION & VERIFICATION (commandRouter.executeAndVerifyAction)');

        setDiagnosticError({
          stage: 'action_execution',
          command: trimmed,
          intent: routeResponse.intent,
          name: actionError?.name || 'ActionExecutionException',
          message: actionError?.message || String(actionError),
          stack: actionError?.stack,
          details: JSON.stringify(actionErrorDetails, null, 2),
          timestamp: Date.now(),
        });

        verificationResult = {
          success: false,
          actionType: routeResponse.intent,
          verifiedDisplayText: `⚠️ **Action Execution Failed**\n\n**Error:** ${actionError?.name || 'Error'}: ${actionError?.message || String(actionError)}\n**Stage:** Action Execution & Verification\n**Command:** \`${trimmed}\`\n**Intent:** \`${routeResponse.intent}\``,
          verifiedSpeechText: `Boss, action execute karne mein error aaya: ${actionError?.message || 'Execution error'}.`,
          actualError: actionError?.message || String(actionError),
        };
      }

      // Step 4: Determine Final Speech and Display Texts
      currentExecutionStage = 'response_generation';
      let finalSpeechText = routeResponse.speechText;
      let finalDisplayText = routeResponse.displayText;
      let finalAudioBase64 = routeResponse.audioBase64;

      if (verificationResult.verifiedSpeechText) {
        finalSpeechText = verificationResult.verifiedSpeechText;
        finalDisplayText = verificationResult.verifiedDisplayText;
        finalAudioBase64 = undefined;
      }

      if (!finalSpeechText || !finalSpeechText.trim()) {
        finalSpeechText = `Haan ${prefsRef.current.ownerTitle}, command execute ho gayi hai.`;
      }
      if (!finalDisplayText || !finalDisplayText.trim()) {
        finalDisplayText = finalSpeechText;
      }

      // Step 5: Render Suvi Message
      const suviMsg: ChatMessage = {
        id: generateUniqueId('suvi'),
        sender: 'suvi',
        text: finalDisplayText,
        speechText: finalSpeechText,
        timestamp: Date.now(),
        intent: routeResponse.intent as ActionIntent,
        emotion: verificationResult.success ? routeResponse.emotion : 'concerned',
        currentTask: routeResponse.currentTask,
        requiresConfirmation: routeResponse.requiresConfirmation,
        actionData: routeResponse.actionData,
        executionPlan: routeResponse.executionPlan,
        suggestions: routeResponse.suggestions || [],
      };

      setLastSuviResponseText(finalDisplayText);
      setMessages((prev) => [...prev, suviMsg]);
      isProcessingRef.current = false;

      // Step 6: Output through existing Gemini Native Voice asynchronously
      if (prefsRef.current.autoSpeakResponse) {
        speechSynth.speak(finalSpeechText, {
          pitch: prefsRef.current.voicePitch,
          rate: prefsRef.current.voiceRate,
          emotion: verificationResult.success ? routeResponse.emotion : 'concerned',
          voiceURI: prefsRef.current.selectedVoiceURI,
          audioBase64: finalAudioBase64,
          mimeType: routeResponse.mimeType || 'audio/pcm;rate=24000',
          onStart: () => {
            isSpeakingRef.current = true;
            isProcessingRef.current = false;
            setIsSpeaking(true);
            updateStatus('speaking');
            try {
              recognitionRef.current?.stop();
            } catch {}
          },
          onEnd: () => {
            isProcessingRef.current = false;
            setTimeout(() => {
              isSpeakingRef.current = false;
              setIsSpeaking(false);
              exitActiveVoiceCapture();
            }, 200);
          },
          onError: () => {
            isSpeakingRef.current = false;
            isProcessingRef.current = false;
            setIsSpeaking(false);
            exitActiveVoiceCapture();
          },
        });
      } else {
        isProcessingRef.current = false;
        isSpeakingRef.current = false;
        exitActiveVoiceCapture();
      }
    } catch (error: any) {
      const outerErrorDetails = {
        status: error?.status || error?.statusCode,
        statusText: error?.statusText,
        response: error?.response,
        data: error?.data,
        cause: error?.cause,
        code: error?.code,
        raw: error,
      };

      console.error('[DIAGNOSTIC] Error in handleProcessCommand:', error);
      console.error('[DIAGNOSTIC] Failure Stage:', currentExecutionStage);
      console.error('[DIAGNOSTIC] Error Name:', error?.name || 'ProcessError');
      console.error('[DIAGNOSTIC] Error Message:', error?.message || String(error));
      console.error('[DIAGNOSTIC] Error Stack:', error?.stack);
      console.error('[DIAGNOSTIC] API / Model Response Details:', outerErrorDetails);
      console.error('[DIAGNOSTIC] Command being executed:', trimmed);

      setDiagnosticError({
        stage: currentExecutionStage,
        command: trimmed,
        name: error?.name || 'ProcessCommandError',
        message: error?.message || String(error),
        stack: error?.stack,
        details: JSON.stringify(outerErrorDetails, null, 2),
        timestamp: Date.now(),
      });

      isProcessingRef.current = false;
      isSpeakingRef.current = false;
      updateStatus('error');

      const errorMsg: ChatMessage = {
        id: generateUniqueId('err'),
        sender: 'suvi',
        text: `⚠️ **Diagnostic Error [${currentExecutionStage}]**\n\n**Error:** ${error?.name || 'Error'}: ${error?.message || 'Command process karne mein dikkat aayi.'}\n**Command:** \`${trimmed}\``,
        speechText: `Boss, ${currentExecutionStage} ke dauran error aaya: ${error?.message || 'kripya check karein'}.`,
        timestamp: Date.now(),
        emotion: 'concerned',
      };
      setMessages((prev) => [...prev, errorMsg]);
      if (prefsRef.current.autoSpeakResponse) {
        speechSynth.speak(errorMsg.speechText!, {
          pitch: prefsRef.current.voicePitch,
          rate: prefsRef.current.voiceRate,
          emotion: 'concerned',
          voiceURI: prefsRef.current.selectedVoiceURI,
        });
      }
    }
  };

  // Execute Intent Specific actions on Client
  const executeIntentSideEffects = (
    intent: string,
    actionData?: any,
    speechText?: string,
    confirmed = false,
    executionPlan?: MultiStepExecutionPlan
  ) => {
    switch (intent) {
      case 'MULTI_ACTION':
        // Execute multi-step sequential actions
        if (actionData?.appName === 'YouTube' && actionData?.query) {
          setCurrentMusicQuery(actionData.query);
          const searchUrl =
            actionData.webUrl ||
            `https://www.youtube.com/results?search_query=${encodeURIComponent(actionData.query)}`;
          handleLaunchAppByName('YouTube', searchUrl);
        } else if (actionData?.steps && Array.isArray(actionData.steps)) {
          actionData.steps.forEach((step: any) => {
            if (step.type === 'OPEN_APP' && step.appName) {
              handleLaunchAppByName(step.appName, step.url);
            } else if (step.type === 'PLAY_MUSIC' && step.query) {
              setCurrentMusicQuery(step.query);
            } else if (step.type === 'DEVICE_TOGGLE' && step.setting === 'torch') {
              handleToggleTorch(step.value);
            } else if (step.type === 'VOLUME_CONTROL' && step.level !== undefined) {
              setDeviceStatus((prev) => ({ ...prev, volume: step.level, isMuted: step.level === 0 }));
            }
          });
        }
        break;

      case 'NOTE':
        if (actionData?.title && actionData?.content) {
          const newNote: NoteItem = {
            id: generateUniqueId('note'),
            title: actionData.title,
            topic: actionData.topic || 'General',
            category: actionData.category || 'study',
            tags: Array.isArray(actionData.tags) ? actionData.tags : ['Note', 'SuviAI'],
            content: actionData.content,
            pinned: false,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          setNotes((prev) => [newNote, ...prev]);
          confetti({ particleCount: 35, spread: 60, origin: { y: 0.8 } });
        }
        break;

      case 'SCRIPT':
        if (actionData?.title && (actionData?.hook || actionData?.bodySections)) {
          const newScript: YouTubeScript = {
            id: generateUniqueId('script'),
            title: actionData.title,
            topic: actionData.topic || 'Video Topic',
            scriptType: actionData.scriptType || 'long_form',
            targetDuration: actionData.targetDuration || '8 minutes',
            language: actionData.language || 'hinglish',
            hook: actionData.hook || 'High retention opening hook',
            intro: actionData.intro || 'Welcome to the video!',
            bodySections: Array.isArray(actionData.bodySections) ? actionData.bodySections : [],
            outro: actionData.outro || 'Thanks for watching!',
            cta: actionData.cta || 'Subscribe for more!',
            suggestedTitles: Array.isArray(actionData.suggestedTitles) ? actionData.suggestedTitles : [],
            description: actionData.description || '',
            tags: Array.isArray(actionData.tags) ? actionData.tags : ['#YouTube', '#Tutorial'],
            thumbnailTextIdeas: Array.isArray(actionData.thumbnailTextIdeas) ? actionData.thumbnailTextIdeas : [],
            fullMarkdown: actionData.fullMarkdown || '',
            createdAt: Date.now(),
          };
          setScripts((prev) => [newScript, ...prev]);
          confetti({ particleCount: 45, spread: 70, origin: { y: 0.8 } });
        }
        break;

      case 'MEMORY_SAVE':
        if (actionData?.key && actionData?.value) {
          setMemories((prev) => [
            {
              id: generateUniqueId('mem'),
              key: actionData.key,
              value: actionData.value,
              category: actionData.category || 'personal',
              timestamp: Date.now(),
            },
            ...prev,
          ]);
          confetti({ particleCount: 30, spread: 60, origin: { y: 0.8 } });
        }
        break;

      case 'MEMORY_RECALL':
        setActiveTab('memory');
        break;

      case 'OPEN_APP':
        if (actionData?.appName) {
          handleLaunchAppByName(actionData.appName);
        }
        break;

      case 'PLAY_MUSIC':
        if (actionData?.query) {
          setCurrentMusicQuery(actionData.query);
        }
        break;

      case 'SET_TIMER':
        const secs = actionData?.durationSeconds || 300;
        setTimers((prev) => [
          {
            id: generateUniqueId('timer'),
            label: actionData?.label || 'Voice Timer',
            totalSeconds: secs,
            remainingSeconds: secs,
            isRunning: true,
            createdAt: Date.now(),
          },
          ...prev,
        ]);
        break;

      case 'SET_ALARM':
        const alarmTime = actionData?.time || '07:00';
        setAlarms((prev) => [
          {
            id: generateUniqueId('alarm'),
            time: alarmTime,
            label: actionData?.label || `Boss's Alarm`,
            enabled: true,
            days: ['Everyday'],
          },
          ...prev,
        ]);
        break;

      case 'SET_REMINDER':
        if (actionData?.text || actionData?.durationSeconds) {
          const durationSecs = actionData?.durationSeconds || 300;
          const isRecurring = !!actionData?.isRecurring;
          const repeatIntervalMinutes =
            actionData?.repeatIntervalMinutes || (isRecurring ? Math.round(durationSecs / 60) : 0);
          const triggerTs = Date.now() + durationSecs * 1000;
          const text = actionData?.text || 'Scheduled Task';
          const timeStr =
            actionData?.timeString ||
            (isRecurring
              ? `Every ${repeatIntervalMinutes}m`
              : durationSecs < 60
              ? `${durationSecs}s baad`
              : `${Math.round(durationSecs / 60)} min baad`);

          setReminders((prev) => [
            {
              id: generateUniqueId('rem'),
              text: text,
              timeString: timeStr,
              triggerTimestamp: triggerTs,
              remainingSeconds: durationSecs,
              completed: false,
              isRecurring: isRecurring,
              repeatIntervalMinutes: repeatIntervalMinutes,
              totalRepeatsDone: 0,
              createdAt: Date.now(),
            },
            ...prev,
          ]);
        }
        break;

      case 'CANCEL_ACTION':
        if (actionData?.target === 'reminder' || actionData?.target === 'all' || !actionData?.target) {
          setReminders((prev) =>
            prev.map((r) => (!r.completed ? { ...r, completed: true, remainingSeconds: 0 } : r))
          );
        }
        if (actionData?.target === 'timer' || actionData?.target === 'all') {
          setTimers((prev) => prev.map((t) => ({ ...t, isRunning: false, remainingSeconds: 0 })));
        }
        break;

      case 'DEVICE_TOGGLE':
        if (actionData?.setting === 'torch') {
          handleToggleTorch(actionData.value);
        } else if (actionData?.setting === 'bluetooth') {
          setDeviceStatus((prev) => ({ ...prev, bluetoothConnected: !!actionData.value }));
        } else if (actionData?.setting === 'dnd') {
          setDeviceStatus((prev) => ({ ...prev, dndEnabled: !!actionData.value }));
        }
        break;

      case 'VOLUME_CONTROL':
        if (actionData?.level !== undefined) {
          setDeviceStatus((prev) => ({ ...prev, volume: actionData.level, isMuted: actionData.level === 0 }));
        } else if (actionData?.action === 'mute') {
          setDeviceStatus((prev) => ({ ...prev, isMuted: true }));
        }
        break;

      case 'READ_NOTIFICATIONS':
        handleReadAllNotifications();
        break;

      case 'CONFIRM_ACTION':
        if (confirmed) {
          if (actionData?.target === 'all') {
            setTimers([]);
            setAlarms([]);
            setReminders([]);
            setMemories([]);
            setNotes([]);
            setScripts([]);
          }
        }
        break;

      default:
        break;
    }
  };

  const handleReadAllNotifications = () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) {
      const speech = `Boss, abhi koi naye unread notifications nahi hain.`;
      speechSynth.speak(speech, {
        pitch: prefs.voicePitch,
        rate: prefs.voiceRate,
        voiceURI: prefs.selectedVoiceURI,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
      return;
    }

    const count = unread.length;
    const speech = `Boss, aapke paas ${count} unread notifications hain. Pehla notification ${unread[0].appName} se hai: ${unread[0].title}, "${unread[0].text}"`;
    speechSynth.speak(speech, {
      pitch: prefs.voicePitch,
      rate: prefs.voiceRate,
      voiceURI: prefs.selectedVoiceURI,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });

    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleReadSingleNotification = (notif: SimulatedNotification) => {
    const speech = `${notif.appName} notification: ${notif.title} says, "${notif.text}"`;
    speechSynth.speak(speech, {
      pitch: prefs.voicePitch,
      rate: prefs.voiceRate,
      voiceURI: prefs.selectedVoiceURI,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
    );
  };

  const handleTriggerVibration = () => {
    if ('vibrate' in navigator) {
      navigator.vibrate([100, 50, 100]);
    }
    audioEffects.playWakeChime();
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-[#060a14] text-slate-100 flex flex-col antialiased selection:bg-cyan-500 selection:text-black font-sans">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#090e1d]/90 backdrop-blur-xl border-b border-cyan-500/20 px-3 sm:px-4 py-2.5 shadow-md" id="suvi-navbar">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          {/* Logo & Assistant Identity */}
          <div className="flex items-center gap-2.5">
            <div className="relative flex items-center justify-center w-9 h-9 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-rose-500 p-[1.5px] shadow-[0_0_15px_rgba(56,189,248,0.35)]">
              <div className="w-full h-full bg-slate-950 rounded-2xl flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight bg-gradient-to-r from-cyan-400 via-teal-300 to-indigo-300 bg-clip-text text-transparent">
                  SUVI AI
                </h1>
                <span className="text-[9px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-1.5 py-0.2 rounded-full font-mono hidden sm:inline">
                  Personal AI
                </span>
              </div>
              <p className="text-[10px] text-slate-400 flex items-center gap-1">
                <span>Owner:</span>
                <span className="text-amber-400 font-bold">Boss (Ritesh)</span>
              </p>
            </div>
          </div>

          {/* Mode Switcher & Quick Controls */}
          <div className="flex items-center gap-2">
            {/* Dual Mode Switcher */}
            <div className="bg-slate-950 p-0.5 rounded-xl border border-slate-800 flex items-center shadow-inner">
              <button
                onClick={() => setSuviMode('assistant')}
                className={`px-2 sm:px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                  suviMode === 'assistant'
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span className="hidden sm:inline">Assistant Mode</span>
                <span className="sm:hidden">Assistant</span>
              </button>
              <button
                onClick={() => setSuviMode('ai_chat')}
                className={`px-2 sm:px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                  suviMode === 'ai_chat'
                    ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span className="hidden sm:inline">AI Chat Mode</span>
                <span className="sm:hidden">AI Chat</span>
              </button>
            </div>

            {/* Unified Mode Controller Badge & Selector */}
            <div className="relative group">
              <button
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold font-mono border flex items-center gap-1.5 shadow-sm transition-all ${
                  SUVI_MODES[activeMode]?.accentClass || 'text-cyan-400 border-cyan-500/40 bg-cyan-950/30'
                }`}
                title="Unified Operational Mode"
              >
                <span>{SUVI_MODES[activeMode]?.badge || '✨ NORMAL'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>

              <div className="absolute right-0 top-full mt-1.5 w-48 bg-slate-950/95 backdrop-blur-xl border border-slate-800 rounded-2xl p-1.5 shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 flex flex-col gap-1">
                {(Object.keys(SUVI_MODES) as AssistantMode[]).map((m) => {
                  const meta = SUVI_MODES[m];
                  const isCur = activeMode === m;
                  return (
                    <button
                      key={m}
                      onClick={() => {
                        modeManager.setMode(m, prefs.ownerTitle);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                        isCur ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <span>{meta.badge}</span>
                      </span>
                      {isCur && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Wake Word Mic Indicator */}
            <button
              onClick={toggleListening}
              className={`p-1.5 sm:px-2.5 sm:py-1 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-all ${
                isListening
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-[0_0_12px_rgba(45,212,191,0.3)] animate-pulse'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
              title="Toggle Hands-Free Microphone"
            >
              <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-cyan-400 animate-ping' : 'bg-slate-600'}`} />
              <span className="hidden md:inline">{isListening ? '"Hey Suvi" Active' : 'Standby'}</span>
            </button>

            {/* Permissions */}
            <button
              onClick={() => setIsPermissionsOpen(true)}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-cyan-300 border border-slate-800 transition-colors"
              title="Android Permissions & Privacy"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </button>

            {/* Settings */}
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors"
              title="Settings"
            >
              <Sliders className="w-4 h-4 text-cyan-400" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-4 md:p-6 space-y-4">
        {/* Android Foreground Service Banner */}
        <ForegroundServiceBanner
          status={status}
          voiceActivationEnabled={prefs.voiceActivationEnabled}
          onToggleVoiceActivation={() => {
            const next = !prefs.voiceActivationEnabled;
            setPrefs((prev) => ({ ...prev, voiceActivationEnabled: next }));
            if (!next) {
              if (recognitionRef.current) {
                try {
                  recognitionRef.current.stop();
                } catch {}
                isRecognitionRunningRef.current = false;
              }
              setIsListening(false);
              setStatus('idle');
            } else {
              if (micPermissionRef.current === 'granted') {
                setStatus('waiting');
                tryStartRecognition();
              } else {
                enterActiveVoiceCapture();
              }
            }
          }}
          activationSound={prefs.activationSoundStyle}
          onChangeActivationSound={(style) => {
            setPrefs((prev) => ({ ...prev, activationSoundStyle: style }));
            if (style !== 'silent') {
              audioEffects.playSuviActivationSound(style);
            }
            triggerHaptic('wake');
          }}
          micPermissionGranted={micPermission === 'granted'}
          onOpenPermissions={() => setIsPermissionsOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />

        {/* Diagnostic Error Banner (Action Execution / Routing / Verification) */}
        {diagnosticError && (
          <div className="bg-amber-950/40 border border-amber-500/50 rounded-xl p-3 sm:p-4 flex items-start justify-between gap-3 text-xs text-amber-200 shadow-lg">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <div className="font-semibold text-amber-300 flex items-center gap-2 flex-wrap">
                  <span>Diagnostic Error</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono border border-amber-500/30">
                    Stage: {diagnosticError.stage}
                  </span>
                  {diagnosticError.intent && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono border border-cyan-500/30">
                      Intent: {diagnosticError.intent}
                    </span>
                  )}
                </div>
                <div className="font-mono text-amber-100 font-semibold break-words">
                  {diagnosticError.name}: {diagnosticError.message}
                </div>
                <div className="text-[11px] text-amber-300/80 break-words">
                  Input Command: <span className="font-mono text-amber-200 font-medium">"{diagnosticError.command}"</span>
                </div>
                {diagnosticError.details && (
                  <pre className="text-[10px] text-amber-400/80 font-mono bg-black/40 p-2 rounded border border-amber-500/20 max-h-24 overflow-y-auto whitespace-pre-wrap break-all">
                    {diagnosticError.details}
                  </pre>
                )}
              </div>
            </div>
            <button
              onClick={() => setDiagnosticError(null)}
              className="text-amber-400 hover:text-white text-xs px-2.5 py-1 rounded-lg bg-amber-900/50 hover:bg-amber-800/80 transition-colors flex-shrink-0 border border-amber-500/30 font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Microphone Permission Denied / Preview Blocked Helper Banner */}
        {(micPermission === 'denied' || liveErrorMessage.includes('Preview') || liveErrorMessage.toLowerCase().includes('microphone')) && (
          <div className="bg-rose-950/40 border border-rose-500/40 rounded-2xl p-3 sm:p-4 flex items-start justify-between gap-3 text-xs text-rose-200 shadow-xl animate-fadeIn">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center flex-shrink-0 mt-0.5 border border-rose-500/30">
                <MicOff className="w-4 h-4" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <div className="font-bold text-rose-300 flex items-center gap-2 flex-wrap">
                  <span>{liveErrorMessage.includes('Preview') ? 'Preview Microphone Access Blocked' : 'Microphone Access Blocked'}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-mono border border-rose-500/30">
                    Voice Offline
                  </span>
                </div>
                <p className="text-slate-200 text-xs leading-relaxed font-medium">
                  {liveErrorMessage ||
                    'Boss, microphone permission blocked hai. Browser/site settings mein Microphone Allow karo, phir Try Again dabao.'}
                </p>
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <button
                    onClick={handleTryAgainMicrophone}
                    className="px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-bold text-xs flex items-center gap-1.5 shadow transition-all"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Try Again</span>
                  </button>
                  <button
                    onClick={() => window.open(window.location.href, '_blank')}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs flex items-center gap-1.5 border border-slate-700 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in New Tab</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('chat')}
                    className="px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-cyan-300 font-medium text-xs border border-cyan-500/30 transition-colors"
                  >
                    <span>Type in AI Chat</span>
                  </button>
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                setMicPermission('prompt');
                micPermissionRef.current = 'prompt';
                setLiveErrorMessage('');
              }}
              className="text-rose-400 hover:text-white p-1 rounded-lg hover:bg-rose-900/50 transition-colors flex-shrink-0"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Quick Actions Bar (Ask Suvi 🎙️, Quick Note 📝, Reminder ⏰, Study Now 📚) */}
        <QuickActionsBar
          isListening={isListening}
          onToggleVoice={toggleListening}
          onAddQuickNote={(note) => setQuickNotes((prev) => [note, ...prev])}
          onAddReminder={(reminder) => setReminders((prev) => [reminder, ...prev])}
          onOpenStudyMode={() => setActiveTab('study')}
          onOpenTodayDashboard={() => setActiveTab('today')}
          ownerTitle={prefs.ownerTitle}
        />

        {/* Global Navigation Tabs */}
        <div className="flex items-center gap-1.5 p-1.5 bg-slate-900/90 rounded-2xl border border-slate-800 overflow-x-auto scrollbar-none shadow-md">
          {[
            { id: 'today', label: 'Today Dashboard', icon: Calendar, badge: (reminders.filter((r) => !r.completed).length + quickNotes.length) || null },
            { id: 'chat', label: 'AI Chat Studio', icon: MessageSquare, badge: null },
            { id: 'study', label: 'Study Mode', icon: BookOpen, badge: `${studyProgress.streakDays}d` },
            { id: 'voice', label: 'Voice Core', icon: Radio, badge: isListening ? 'Active' : null },
            { id: 'notes', label: 'Notes & Study', icon: FileText, badge: notes.length },
            { id: 'scripts', label: 'YouTube Scripts', icon: Youtube, badge: scripts.length },
            { id: 'memory', label: 'Memory Bank', icon: Brain, badge: memories.length },
            { id: 'reminders', label: 'Reminders & Timers', icon: Bell, badge: reminders.filter((r) => !r.completed).length || null },
            { id: 'apps', label: 'Apps & Device', icon: Smartphone, badge: null },
            { id: 'notifications', label: 'Notifications', icon: Bell, badge: notifications.filter((n) => !n.read).length || null },
            { id: 'android', label: 'APK Code Studio', icon: Code, badge: 'Kotlin' },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as ActiveTab)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                  isSelected
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold shadow-md'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== null && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      isSelected ? 'bg-slate-950/40 text-slate-900' : 'bg-slate-800 text-cyan-400'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 0: Today Dashboard */}
        {activeTab === 'today' && (
          <TodayDashboard
            reminders={reminders}
            quickNotes={quickNotes}
            recentMessages={messages}
            studyProgress={studyProgress}
            onToggleReminder={(id) => {
              setReminders((prev) =>
                prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r))
              );
            }}
            onDeleteReminder={(id) => {
              setReminders((prev) => prev.filter((r) => r.id !== id));
            }}
            onAddReminder={(reminder) => {
              setReminders((prev) => [reminder, ...prev]);
            }}
            onUpdateQuickNote={(id, newText) => {
              setQuickNotes((prev) =>
                prev.map((n) => (n.id === id ? { ...n, text: newText, updatedAt: Date.now() } : n))
              );
            }}
            onDeleteQuickNote={(id) => {
              setQuickNotes((prev) => prev.filter((n) => n.id !== id));
            }}
            onAddQuickNote={(note) => {
              setQuickNotes((prev) => [note, ...prev]);
            }}
            onOpenStudyMode={() => setActiveTab('study')}
            onOpenChat={() => setActiveTab('chat')}
            ownerTitle={prefs.ownerTitle}
          />
        )}

        {/* TAB: Study Mode */}
        {activeTab === 'study' && (
          <StudyMode
            progress={studyProgress}
            onUpdateProgress={(newProgress) => setStudyProgress(newProgress)}
            onAskSuvi={(questionText) => {
              setActiveTab('chat');
              handleProcessCommand(questionText);
            }}
            ownerTitle={prefs.ownerTitle}
          />
        )}

        {/* TAB 1: AI Chat Studio (ChatGPT Style) */}
        {activeTab === 'chat' && (
          <div className="space-y-4">
            <TaskContextBar
              currentTask={currentTask}
              silenceSeconds={silenceSeconds}
              onClearTask={() => setCurrentTask(null)}
              onAskContext={() => handleProcessCommand('Suvi, hum abhi kya discuss kar rahe the?')}
            />

            <ChatStudio
              messages={messages}
              currentMode={suviMode}
              onToggleMode={(mode) => setSuviMode(mode)}
              onSendMessage={(text) => handleProcessCommand(text)}
              onSpeakText={(text) =>
                speechSynth.speak(text, {
                  pitch: prefs.voicePitch,
                  rate: prefs.voiceRate,
                  voiceURI: prefs.selectedVoiceURI,
                  onStart: () => setIsSpeaking(true),
                  onEnd: () => setIsSpeaking(false),
                })
              }
              onClearChat={() => {
                setMessages([
                  {
                    id: generateUniqueId('m_reset'),
                    sender: 'suvi',
                    text: `New conversation started with ${prefs.ownerTitle}! Boliye kya help chahiye?`,
                    speechText: `New chat start ho gayi hai ${prefs.ownerTitle}.`,
                    timestamp: Date.now(),
                  },
                ]);
              }}
              isListening={isListening}
              isSpeaking={isSpeaking}
              onToggleVoice={toggleListening}
              onNavigateTab={(tab) => setActiveTab(tab)}
              ownerTitle={prefs.ownerTitle}
              ownerName={prefs.ownerName}
            />
          </div>
        )}

        {/* TAB 2: Voice Core (Futuristic Holographic Blue Orb) */}
        {activeTab === 'voice' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 flex flex-col space-y-4">
              <div className="bg-gradient-to-b from-[#050d24] via-[#030817] to-[#01040d] rounded-3xl p-5 border border-cyan-500/30 shadow-[0_0_40px_rgba(0,240,255,0.12)] relative overflow-hidden flex flex-col items-center justify-between space-y-3">
                <div className="absolute -top-24 -left-24 w-64 h-64 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />

                <div className="w-full flex items-center justify-between text-xs text-slate-400 border-b border-cyan-950/60 pb-2">
                  <span className="flex items-center gap-1.5 text-cyan-400 font-mono">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300 animate-pulse" />
                    <span className="font-semibold tracking-wider text-[11px]">SUVI // HOLOGRAPHIC BLUE ORB</span>
                  </span>
                  <span className="font-mono text-[10px] text-cyan-400/80 tracking-wider uppercase">
                    {prefs.voiceActivationEnabled ? '● HANDS-FREE ACTIVE' : '○ STANDBY'}
                  </span>
                </div>

                <GlowingOrb
                  status={status}
                  isListening={isListening}
                  isSpeaking={isSpeaking}
                  audioLevel={audioLevel}
                  errorMessage={liveErrorMessage}
                  mode={activeMode}
                  onRetry={() => {
                    if (
                      micPermissionRef.current === 'denied' ||
                      liveErrorMessage.includes('permission') ||
                      liveErrorMessage.includes('Preview') ||
                      liveErrorMessage.toLowerCase().includes('microphone')
                    ) {
                      handleTryAgainMicrophone();
                    } else {
                      setLiveErrorMessage('');
                      geminiLiveService.connect();
                      enterActiveVoiceCapture();
                    }
                  }}
                />

                <div className="w-full flex flex-col items-center gap-3 pt-1">
                  <VoiceWaveVisualizer status={status} isActive={isListening} isSpeaking={isSpeaking} />

                  <div className="w-full bg-slate-950/80 rounded-2xl p-3 border border-cyan-500/25 backdrop-blur-md">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-cyan-400/80 mb-1">
                      <span className="flex items-center gap-1">
                        <Radio className="w-3 h-3 text-cyan-400 animate-pulse" />
                        <span>Recognized Command</span>
                      </span>
                      {isListening && (
                        <span className="text-cyan-300 font-bold animate-pulse">● LIVE STREAMING</span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm font-medium text-white min-h-[22px] break-words">
                      {liveInterimCommand ? (
                        <span className="text-cyan-300 italic">{liveInterimCommand}</span>
                      ) : lastRecognizedCommand ? (
                        <span>"{lastRecognizedCommand}"</span>
                      ) : (
                        <span className="text-slate-500 text-xs">
                          Say <span className="text-cyan-400">"Hey Suvi"</span> or <span className="text-cyan-400">"Hi Suvi"</span> hands-free...
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="w-full bg-gradient-to-r from-cyan-950/40 via-blue-950/30 to-slate-950/60 rounded-2xl p-3 border border-cyan-500/25 backdrop-blur-md">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-sky-400/80 mb-1">
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-sky-400" />
                        <span>Suvi Spoken Voice Output</span>
                      </span>
                      {isSpeaking && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-cyan-300 font-semibold animate-pulse">VOICE ACTIVE</span>
                          <button
                            onClick={() => {
                              speechSynth.stop();
                              setIsSpeaking(false);
                              setStatus(prefs.voiceActivationEnabled ? 'waiting' : 'idle');
                            }}
                            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] border border-cyan-700/50"
                            title="Mute Suvi"
                          >
                            <VolumeX className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="text-xs text-slate-200 leading-relaxed max-h-24 overflow-y-auto">
                      {lastSuviResponseText || 'Namaste Boss! Main aapke commands ke liye ready hoon.'}
                    </div>
                  </div>

                  <div className="text-center text-[10px] font-mono text-cyan-400/70 tracking-wider">
                    {isSpeaking ? '⚡ Speak anytime to interrupt & give a new command' : '⚡ No screen tap required • Always listening for "Hey Suvi"'}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col space-y-4">
              <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 backdrop-blur-md">
                <QuickCommands
                  onSelectCommand={(cmd) => handleProcessCommand(cmd)}
                  ownerTitle={prefs.ownerTitle}
                />
              </div>

              <div
                ref={chatScrollRef}
                className="bg-slate-900/90 rounded-3xl p-4 border border-slate-800 backdrop-blur-md flex-1 min-h-[300px] max-h-[400px] overflow-y-auto"
              >
                <ConversationFeed
                  messages={messages}
                  onSpeakAgain={(text) =>
                    speechSynth.speak(text, {
                      pitch: prefs.voicePitch,
                      rate: prefs.voiceRate,
                      voiceURI: prefs.selectedVoiceURI,
                      onStart: () => setIsSpeaking(true),
                      onEnd: () => setIsSpeaking(false),
                    })
                  }
                  onQuickAction={(cmd) => handleProcessCommand(cmd)}
                  onOpenExternalApp={handleLaunchAppByName}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Notes & Study Hub */}
        {activeTab === 'notes' && (
          <NotesManager
            notes={notes}
            onAddNote={(note) => setNotes((prev) => [note, ...prev])}
            onUpdateNote={(note) => setNotes((prev) => prev.map((n) => (n.id === note.id ? note : n)))}
            onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
            ownerTitle={prefs.ownerTitle}
          />
        )}

        {/* TAB 4: YouTube & Shorts Script Studio */}
        {activeTab === 'scripts' && (
          <ScriptStudio
            scripts={scripts}
            onAddScript={(script) => setScripts((prev) => [script, ...prev])}
            onUpdateScript={(script) => setScripts((prev) => prev.map((s) => (s.id === script.id ? script : s)))}
            onDeleteScript={(id) => setScripts((prev) => prev.filter((s) => s.id !== id))}
            ownerTitle={prefs.ownerTitle}
          />
        )}

        {/* TAB 5: Memory Bank */}
        {activeTab === 'memory' && (
          <MemoryManager
            memories={memories}
            onAddMemory={(m) => setMemories((prev) => [m, ...prev])}
            onDeleteMemory={(id) => setMemories((prev) => prev.filter((m) => m.id !== id))}
            onClearAllMemories={() => setMemories([])}
            ownerName={prefs.ownerName}
            ownerTitle={prefs.ownerTitle}
          />
        )}

        {/* TAB 6: Reminders & Timers */}
        {activeTab === 'reminders' && (
          <div className="space-y-4">
            <ActiveActionsPanel
              timers={timers}
              alarms={alarms}
              reminders={reminders}
              currentMusicQuery={currentMusicQuery}
              onToggleTimer={(id) =>
                setTimers((prev) =>
                  prev.map((t) => (t.id === id ? { ...t, isRunning: !t.isRunning } : t))
                )
              }
              onResetTimer={(id) =>
                setTimers((prev) =>
                  prev.map((t) => (t.id === id ? { ...t, remainingSeconds: t.totalSeconds, isRunning: false } : t))
                )
              }
              onDeleteTimer={(id) => setTimers((prev) => prev.filter((t) => t.id !== id))}
              onToggleAlarm={(id) =>
                setAlarms((prev) =>
                  prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
                )
              }
              onDeleteAlarm={(id) => setAlarms((prev) => prev.filter((a) => a.id !== id))}
              onToggleReminder={(id) =>
                setReminders((prev) =>
                  prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r))
                )
              }
              onDeleteReminder={(id) => setReminders((prev) => prev.filter((r) => r.id !== id))}
              onStopMusic={() => setCurrentMusicQuery(null)}
            />
          </div>
        )}

        {/* TAB 7: Apps & Device Controls */}
        {activeTab === 'apps' && (
          <div className="space-y-4">
            <div className="bg-slate-900/80 rounded-3xl p-5 border border-slate-800 backdrop-blur-md">
              <AppLauncherGrid
                onLaunchApp={(app: AppShortcut) => {
                  handleLaunchAppByName(app.name);
                  handleProcessCommand(`Open ${app.name}`);
                }}
              />
            </div>

            <DeviceControlsCard
              deviceStatus={deviceStatus}
              onToggleTorch={() => handleToggleTorch()}
              onVolumeChange={(vol) => setDeviceStatus((prev) => ({ ...prev, volume: vol, isMuted: vol === 0 }))}
              onToggleMute={() => setDeviceStatus((prev) => ({ ...prev, isMuted: !prev.isMuted }))}
              onToggleBluetooth={() => setDeviceStatus((prev) => ({ ...prev, bluetoothConnected: !prev.bluetoothConnected }))}
              onToggleDnd={() => setDeviceStatus((prev) => ({ ...prev, dndEnabled: !prev.dndEnabled }))}
              onTriggerVibration={handleTriggerVibration}
              onToggleFullscreen={handleToggleFullscreen}
            />
          </div>
        )}

        {/* TAB 8: Notifications Center */}
        {activeTab === 'notifications' && (
          <NotificationCenter
            notifications={notifications}
            onReadAllNotifications={handleReadAllNotifications}
            onClearNotifications={() => setNotifications([])}
            onAddSimulatedNotification={(n) => setNotifications((prev) => [n, ...prev])}
            onReadSingle={handleReadSingleNotification}
          />
        )}

        {/* TAB 9: Android APK Code */}
        {activeTab === 'android' && <AndroidCodeStudio />}
      </main>

      {/* Sensitive Action Confirmation Modal */}
      {pendingConfirmation && (
        <ConfirmationModal
          isOpen={true}
          title={pendingConfirmation.title}
          description={pendingConfirmation.description}
          onConfirm={pendingConfirmation.onConfirm}
          onCancel={pendingConfirmation.onCancel}
        />
      )}

      {/* Permissions Modal */}
      <PermissionsModal
        isOpen={isPermissionsOpen}
        onClose={() => setIsPermissionsOpen(false)}
        micPermission={micPermission}
        onRequestMic={handleTryAgainMicrophone}
      />

      {/* Settings Drawer */}
      <SettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        prefs={prefs}
        onUpdatePrefs={(newPrefs) => setPrefs((prev) => ({ ...prev, ...newPrefs }))}
      />

      {/* Floating Hologram Overlay - Auto Activated via Voice Commands & Modes */}
      <HologramOverlay
        isVisible={isHologramOverlayVisible}
        status={status}
        activeMode={activeMode}
        isListening={isListening}
        isSpeaking={isSpeaking}
        audioLevel={audioLevel}
        lastCommand={lastRecognizedCommand}
        interimCommand={liveInterimCommand}
        responseText={lastSuviResponseText}
        onToggleVoice={toggleListening}
        onClose={() => setIsHologramOverlayVisible(false)}
        ownerTitle={prefs.ownerTitle}
      />
    </div>
  );
}
