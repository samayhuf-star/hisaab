import * as SecureStore from 'expo-secure-store';

export const LIFETIME_APP_TRIAL_DAYS = 7;
const SECURE_KEY = 'hisaab_lifetime_app_trial_started_ms';

function trialMs(): number {
  return LIFETIME_APP_TRIAL_DAYS * 24 * 60 * 60 * 1000;
}

async function readStartMs(): Promise<number | null> {
  try {
    const raw = await SecureStore.getItemAsync(SECURE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export async function getLifetimeAppTrialStartMs(): Promise<number | null> {
  return readStartMs();
}

export async function startLifetimeAppTrial(): Promise<void> {
  const existing = await readStartMs();
  if (existing != null) return;
  await SecureStore.setItemAsync(SECURE_KEY, String(Date.now()));
}

export async function isLifetimeAppTrialActiveNow(): Promise<boolean> {
  const start = await readStartMs();
  if (start == null) return false;
  return Date.now() < start + trialMs();
}

/** Trial was started and the 7-day window has ended (user must purchase lifetime). */
export async function isLifetimeAppTrialExpired(): Promise<boolean> {
  const start = await readStartMs();
  if (start == null) return false;
  return Date.now() >= start + trialMs();
}

export async function canStartLifetimeAppTrial(): Promise<boolean> {
  return (await readStartMs()) == null;
}