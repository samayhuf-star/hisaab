import React, { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

/** Android is free with ads: every feature is unlocked and no purchase UI is shown. iOS is unchanged (paywall + subscriptions). */
export const ANDROID_FREE_WITH_ADS = Platform.OS === 'android';

/** Feature unlock and ad-gating are separate. Android: every feature is free (hasAllFeatures), ads show until the user buys Pro (shouldHideAds). iOS never shows ads. */
export const hasAllFeatures = (isPro: boolean): boolean => ANDROID_FREE_WITH_ADS || isPro;
export const shouldHideAds = (isPro: boolean): boolean => isPro;
let adsHidden = false;
/** Call whenever the Pro entitlement changes: Pro stops every ad (banner, interstitial, app-open) immediately. */
export function setAdsHidden(hidden: boolean): void { adsHidden = hidden; listeners.forEach((l) => l()); }

const PUB = 'ca-app-pub-1744216572388334';
/** Production AdMob IDs for Bahi Khaata / Hisaab (com.samay.hisaab) (publisher ca-app-pub-1744216572388334). Google test IDs are used only in __DEV__. */
export const ADMOB_ANDROID = {
  appId: PUB + '~4656924016',
  banner: PUB + '/2742428300',
  interstitial: PUB + '/9717679009',
  rewarded: PUB + '/3844911936',
  native: PUB + '/6878269387',
  appOpen: PUB + '/2487277437',
} as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let M: any = null;
function mod() {
  if (!ANDROID_FREE_WITH_ADS) return null;
  if (M === null) { try { M = require('react-native-google-mobile-ads'); } catch { M = false; } }
  return M || null;
}
function unit(k: 'banner' | 'interstitial' | 'appOpen'): string {
  const m = mod();
  if (__DEV__ && m) return { banner: m.TestIds.BANNER, interstitial: m.TestIds.INTERSTITIAL, appOpen: m.TestIds.APP_OPEN }[k];
  return ADMOB_ANDROID[k];
}

let ready = false; const listeners = new Set<() => void>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let inter: any = null; let interLoaded = false; // eslint-disable-next-line @typescript-eslint/no-explicit-any
let appOpen: any = null; let appOpenLoaded = false;
let lastFullscreen = Date.now(); const GAP_MS = 120000; let actions = 0;

function loadInterstitial() {
  const m = mod(); if (!m) return;
  inter = m.InterstitialAd.createForAdRequest(unit('interstitial')); interLoaded = false;
  inter.addAdEventListener(m.AdEventType.LOADED, () => { interLoaded = true; });
  inter.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadInterstitial(); });
  inter.addAdEventListener(m.AdEventType.ERROR, () => { interLoaded = false; });
  inter.load();
}
function loadAppOpen() {
  const m = mod(); if (!m) return;
  appOpen = m.AppOpenAd.createForAdRequest(unit('appOpen')); appOpenLoaded = false;
  appOpen.addAdEventListener(m.AdEventType.LOADED, () => { appOpenLoaded = true; });
  appOpen.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadAppOpen(); });
  appOpen.addAdEventListener(m.AdEventType.ERROR, () => { appOpenLoaded = false; });
  appOpen.load();
}

export async function initAds(): Promise<void> {
  const m = mod(); if (!m || ready) return;
  try {
    const { AdsConsent, AdsConsentStatus } = m;
    const info = await AdsConsent.requestInfoUpdate();
    if (info.isConsentFormAvailable && info.status === AdsConsentStatus.REQUIRED) await AdsConsent.showForm();
    await m.default().initialize();
    ready = true; loadInterstitial(); loadAppOpen(); listeners.forEach((l) => l());
    let prev: string = AppState.currentState ?? 'active';
    AppState.addEventListener('change', (next) => {
      if (/inactive|background/.test(prev) && next === 'active' && appOpenLoaded && !adsHidden && Date.now() - lastFullscreen > GAP_MS * 2) { lastFullscreen = Date.now(); try { appOpen.show(); } catch { /* ignore */ } }
      prev = next;
    });
  } catch { /* ads stay off until next launch */ }
}

/** Natural pause: call when the user finishes a task. Shows on every 3rd call and respects a 2 minute gap. */
export function maybeShowInterstitial(): void {
  if (!ready || adsHidden) return; actions += 1;
  if (actions % 3 !== 0 || !interLoaded || Date.now() - lastFullscreen < GAP_MS) return;
  lastFullscreen = Date.now(); try { inter.show(); } catch { /* ignore */ }
}

export function BannerSlot() {
  const [, setTick] = useState(0);
  useEffect(() => { const l = () => setTick((n) => n + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  const m = mod(); if (!m || !ready || adsHidden) return null;
  const { BannerAd, BannerAdSize } = m;
  return <View style={{ alignItems: 'center' }}><BannerAd unitId={unit('banner')} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} /></View>;
}
