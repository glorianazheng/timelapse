import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

const IDENTIFIER = 'daily-study-prompt';
const STORAGE_KEY = 'daily-study-prompt-time';

// Per-user randomized window: each user's daily prompt time is picked once when
// they enable notifications, then repeats at that same time every day. A true
// BeReal-style "everyone notified at once, re-randomized daily" mechanic would
// need a server-scheduled push and was explicitly scoped out for this MVP.
const WINDOW_START_HOUR = 11;
const WINDOW_END_HOUR = 21;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

function randomTime() {
  const hour = WINDOW_START_HOUR + Math.floor(Math.random() * (WINDOW_END_HOUR - WINDOW_START_HOUR));
  const minute = Math.floor(Math.random() * 60);
  return { hour, minute };
}

export async function enableDailyPrompt(): Promise<{ hour: number; minute: number } | null> {
  const granted = await requestNotificationPermission();
  if (!granted) return null;

  const { hour, minute } = randomTime();

  await Notifications.cancelScheduledNotificationAsync(IDENTIFIER).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: IDENTIFIER,
    content: {
      title: 'Time to study 📚',
      body: "Film your study timelapse and see what your friends are up to today.",
    },
    trigger:
      Platform.OS === 'web'
        ? null
        : { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  });

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ hour, minute }));
  return { hour, minute };
}

export async function disableDailyPrompt() {
  await Notifications.cancelScheduledNotificationAsync(IDENTIFIER).catch(() => {});
  await AsyncStorage.removeItem(STORAGE_KEY);
}

export async function getStoredPromptTime(): Promise<{ hour: number; minute: number } | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}
