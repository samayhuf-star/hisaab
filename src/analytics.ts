import Constants from 'expo-constants';
import type { Analytics } from '@react-native-firebase/analytics';

export type PaywallContext = {
  placement: 'onboarding' | 'post_onboarding' | 'settings' | 'bill_limit' | 'other';
  screenIndex?: number;
};

let analytics: Analytics | null | undefined;

function firebaseEnabled(): boolean {
  return Constants.expoConfig?.extra?.firebaseEnabled === true;
}

async function getAnalyticsInstance(): Promise<Analytics | null> {
  if (!firebaseEnabled()) return null;
  if (analytics !== undefined) return analytics;
  try {
    const { getAnalytics } = await import('@react-native-firebase/analytics');
    analytics = getAnalytics();
  } catch {
    analytics = null;
  }
  return analytics;
}

async function log(name: string, params?: Record<string, string>): Promise<void> {
  const inst = await getAnalyticsInstance();
  if (!inst) return;
  const { logEvent } = await import('@react-native-firebase/analytics');
  await logEvent(inst, name as `${string}`, params);
}

export async function logAppOpen(): Promise<void> {
  await log('app_open');
}

export async function logOnboardingComplete(): Promise<void> {
  await log('onboarding_complete');
}

export async function logPaywallView(ctx: PaywallContext): Promise<void> {
  await log('paywall_view', {
    placement: ctx.placement,
    ...(ctx.screenIndex !== undefined ? { screen_index: String(ctx.screenIndex) } : {}),
  });
}

export async function logTrialStart(productId: string): Promise<void> {
  await log('trial_start', { product_id: productId });
}

export async function logPurchaseAttempt(productId: string): Promise<void> {
  await log('purchase_attempt', { product_id: productId });
}

export async function logPurchaseSuccess(productId: string): Promise<void> {
  await log('purchase_success', { product_id: productId });
}

export async function logPurchaseFail(productId: string, reason: string): Promise<void> {
  await log('purchase_fail', { product_id: productId, reason: reason.slice(0, 100) });
}