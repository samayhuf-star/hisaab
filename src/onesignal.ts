import Constants from 'expo-constants';

const PENDING = 'PENDING';

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Env wins when it is set. A missing value or the placeholder PENDING skips init
 * so the app can ship before the real OneSignal App ID is added.
 */
export function resolveOneSignalAppId(envValue: unknown, extraValue: unknown): string | null {
  const chosen = clean(envValue) || clean(extraValue);
  if (!chosen || chosen.toUpperCase() === PENDING) return null;
  return chosen;
}

export function extraOneSignalAppId(extra?: unknown): string | null {
  const source = extra === undefined ? Constants.expoConfig?.extra : extra;
  if (!source || typeof source !== 'object') return null;
  const value = (source as { oneSignalAppId?: unknown }).oneSignalAppId;
  return typeof value === 'string' ? value : null;
}

export function startOneSignal(appId: string | null): boolean {
  const id = resolveOneSignalAppId(appId, null);
  if (!id) return false;
  try {
    // Require only after the id is known so a missing native module cannot crash startup.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { OneSignal, LogLevel } = require('react-native-onesignal') as typeof import('react-native-onesignal');
    if (__DEV__) OneSignal.Debug.setLogLevel(LogLevel.Verbose);
    OneSignal.initialize(id);
    return true;
  } catch {
    return false;
  }
}

export function initOneSignal(): boolean {
  return startOneSignal(resolveOneSignalAppId(process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, extraOneSignalAppId()));
}
