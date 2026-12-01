/**
 * Suvi Reminders & Alarm Scheduling Service
 */

import { ReminderItem, ActiveAlarm, ActiveTimer } from '../types';

const STORAGE_REMINDERS = 'suvi_reminders';
const STORAGE_ALARMS = 'suvi_alarms';

export class ReminderService {
  loadReminders(): ReminderItem[] {
    try {
      const saved = localStorage.getItem(STORAGE_REMINDERS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  saveReminders(reminders: ReminderItem[]) {
    try {
      localStorage.setItem(STORAGE_REMINDERS, JSON.stringify(reminders));
    } catch (e) {
      console.warn('Failed to persist reminders:', e);
    }
  }

  loadAlarms(): ActiveAlarm[] {
    try {
      const saved = localStorage.getItem(STORAGE_ALARMS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  saveAlarms(alarms: ActiveAlarm[]) {
    try {
      localStorage.setItem(STORAGE_ALARMS, JSON.stringify(alarms));
    } catch (e) {
      console.warn('Failed to persist alarms:', e);
    }
  }

  createTimer(label: string, durationSeconds: number): ActiveTimer {
    return {
      id: `timer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      totalSeconds: durationSeconds,
      remainingSeconds: durationSeconds,
      isRunning: true,
      createdAt: Date.now(),
    };
  }

  createReminder(text: string, durationSeconds: number, isRecurring = false, repeatIntervalMinutes = 0): ReminderItem {
    return {
      id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text,
      timeString: isRecurring ? `Every ${repeatIntervalMinutes}m` : `${Math.round(durationSeconds / 60)} min baad`,
      triggerTimestamp: Date.now() + durationSeconds * 1000,
      remainingSeconds: durationSeconds,
      completed: false,
      isRecurring,
      repeatIntervalMinutes,
      totalRepeatsDone: 0,
      createdAt: Date.now(),
    };
  }
}

export const reminderService = new ReminderService();
