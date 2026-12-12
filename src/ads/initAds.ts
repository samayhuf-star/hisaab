import { Platform } from 'react-native';
import mobileAds from 'react-native-google-mobile-ads';
import { gatherAdsConsent } from './consent';
import {
  canShowFullscreenAd,
  ensureAdConfig,
  getAdUnits,
  recordFullscreenAdShown,
  shouldShowAppOpenAd,
} from './adSession';
import { AppOpenAd, AdEventType } from 'react-native-google-mobile-ads';
import { hasPremium } from '../premium';

let appOpenLoaded: AppOpenAd | null = null;
let appOpenShowing = false;

export async function initAds(): Promise<void> {
  if (Platform.OS === 'web') return;
  await ensureAdConfig();
  await gatherAdsConsent();
  try {
    await mobileAds().initialize();
  } catch {
    return;
  }
}

export async function tryShowAppOpenAd(): Promise<void> {
  if (Platform.OS === 'web' || appOpenShowing) return;
  if (await hasPremium()) return;
  if (!(await shouldShowAppOpenAd()) || !canShowFullscreenAd()) return;
  const units = getAdUnits();
  if (!units) return;
  try {
    appOpenLoaded = AppOpenAd.createForAdRequest(units.appOpen, { requestNonPersonalizedAdsOnly: false });
    await new Promise<void>((resolve, reject) => {
      const unsub = appOpenLoaded!.addAdEventListener(AdEventType.LOADED, () => {
        unsub();
        resolve();
      });
      appOpenLoaded!.addAdEventListener(AdEventType.ERROR, (e) => {
        unsub();
        reject(e);
      });
      appOpenLoaded!.load();
    });
    appOpenShowing = true;
    recordFullscreenAdShown();
    await appOpenLoaded.show();
  } catch {
    /* skip */
  } finally {
    appOpenShowing = false;
    appOpenLoaded = null;
  }
}

export async function showInterstitialIfAllowed(): Promise<void> {
  if (Platform.OS === 'web') return;
  if (await hasPremium()) return;
  if (!canShowFullscreenAd()) return;
  const units = getAdUnits();
  if (!units) return;
  const { InterstitialAd } = require('react-native-google-mobile-ads') as typeof import('react-native-google-mobile-ads');
  try {
    const ad = InterstitialAd.createForAdRequest(units.interstitial);
    await new Promise<void>((resolve, reject) => {
      const loaded = ad.addAdEventListener(AdEventType.LOADED, () => {
        loaded();
        resolve();
      });
      ad.addAdEventListener(AdEventType.ERROR, (e) => {
        loaded();
        reject(e);
      });
      ad.load();
    });
    recordFullscreenAdShown();
    await ad.show();
  } catch {
    /* skip */
  }
}

export async function showRewardedForUnlimitedBills(onGranted: () => void): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { getAdUnits } = await import('./adSession');
  const units = getAdUnits();
  if (!units) return false;
  const { RewardedAd, RewardedAdEventType } = require('react-native-google-mobile-ads') as typeof import('react-native-google-mobile-ads');
  return new Promise((resolve) => {
    const ad = RewardedAd.createForAdRequest(units.rewarded);
    let earned = false;
    const unsubEarned = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
      earned = true;
    });
    ad.addAdEventListener(AdEventType.LOADED, () => {
      ad.show().catch(() => resolve(false));
    });
    ad.addAdEventListener(AdEventType.CLOSED, () => {
      unsubEarned();
      if (earned) onGranted();
      resolve(earned);
    });
    ad.addAdEventListener(AdEventType.ERROR, () => {
      unsubEarned();
      resolve(false);
    });
    ad.load();
  });
}