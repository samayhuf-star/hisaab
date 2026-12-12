import { Platform } from 'react-native';

type AnalyticsParams = Record<string, string | number | boolean>;

type AnalyticsModule = () => { logEvent: (name: string, params?: Record<string, unknown>) => Promise<void> };

let analyticsMod: AnalyticsModule | null | undefined;

function analytics(): AnalyticsModule | null {
  if (analyticsMod !== undefined) return analyticsMod;
  if (Platform.OS === 'web') {
    analyticsMod = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    analyticsMod = (require('@react-native-firebase/analytics') as { default: AnalyticsModule }).default;
  } catch {
    analyticsMod = null;
  }
  return analyticsMod;
}

export async function logAnalyticsEvent(name: string, params?: AnalyticsParams): Promise<void> {
  const mod = analytics();
  if (!mod) {
    if (__DEV__) console.log('[analytics]', name, params ?? {});
    return;
  }
  try {
    await mod().logEvent(name, params);
  } catch {
    if (__DEV__) console.log('[analytics:fallback]', name, params ?? {});
  }
}

export async function logOnboardingComplete(extra?: AnalyticsParams) {
  await logAnalyticsEvent('onboarding', { completed: true, ...extra });
}

export async function logPaywallShown(source: string) {
  await logAnalyticsEvent('paywall_shown', { source });
}