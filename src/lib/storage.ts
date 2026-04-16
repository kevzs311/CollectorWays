import { createSeedData } from '../data/demo-data';
import type { AppData } from '../types';

const DATA_KEY = 'collector-field-app:data:v4';
const SESSION_KEY = 'collector-field-app:session-user:v4';

export function loadAppData(): AppData {
  const raw = window.localStorage.getItem(DATA_KEY);

  if (!raw) {
    const seeded = createSeedData();
    saveAppData(seeded);
    return seeded;
  }

  try {
    return JSON.parse(raw) as AppData;
  } catch {
    const seeded = createSeedData();
    saveAppData(seeded);
    return seeded;
  }
}

export function saveAppData(data: AppData): void {
  window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
}

export function loadSessionUserId(): string | null {
  return window.localStorage.getItem(SESSION_KEY);
}

export function saveSessionUserId(userId: string | null): void {
  if (!userId) {
    window.localStorage.removeItem(SESSION_KEY);
    return;
  }

  window.localStorage.setItem(SESSION_KEY, userId);
}

export function resetDemoData(): AppData {
  const seeded = createSeedData();
  saveAppData(seeded);
  return seeded;
}
