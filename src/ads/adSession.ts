import { getSetting, setSetting } from '../db';
import { loadAdRemoteConfig, type ResolvedAdConfig } from './remoteConfig';

let fullscreenShownThisSession = 0;
let lastFullscreenAt = 0;
let postPaywallUntil = 0;
let onboardingActive = true;
let config: ResolvedAdConfig | null = null;

export function setOnboardingAdsBlocked(active: boolean) {
  onboardingActive = active;
}

export function markPaywallOrPurchasePrompt() {
  const ms = config?.postPaywallCooldownMs ?? 90_000;
  postPaywallUntil = Date.now() + ms;
}

export async function ensureAdConfig() {
  if (!config) config = await loadAdRemoteConfig();
  return config;
}

export function getAdUnits() {
  return config?.units ?? null;
}

export function canShowFullscreenAd(): boolean {
  if (onboardingActive) return false;
  const now = Date.now();
  if (now < postPaywallUntil) return false;
  const minInterval = config?.fullscreenMinIntervalMs ?? 180_000;
  const max = config?.fullscreenSessionMax ?? 3;
  if (fullscreenShownThisSession >= max) return false;
  if (lastFullscreenAt && now - lastFullscreenAt < minInterval) return false;
  return true;
}

export function recordFullscreenAdShown() {
  fullscreenShownThisSession += 1;
  lastFullscreenAt = Date.now();
}

const FIRST_LAUNCH_KEY = 'ads_first_launch_complete';

export async function shouldShowAppOpenAd(): Promise<boolean> {
  const done = await getSetting(FIRST_LAUNCH_KEY);
  if (done !== '1') {
    await setSetting(FIRST_LAUNCH_KEY, '1');
    return false;
  }
  return canShowFullscreenAd();
}