import { Platform } from 'react-native';
import { requestTrackingPermissionsAsync } from 'expo-tracking-transparency';

export async function gatherAdsConsent(): Promise<void> {
  if (Platform.OS === 'web') return;
  if (Platform.OS === 'ios') {
    try {
      await requestTrackingPermissionsAsync();
    } catch {
      /* ignore */
    }
  }
  try {
    const { AdsConsent, AdsConsentStatus } = require('react-native-google-mobile-ads') as typeof import('react-native-google-mobile-ads');
    const info = await AdsConsent.requestInfoUpdate();
    if (
      info.isConsentFormAvailable &&
      (info.status === AdsConsentStatus.REQUIRED || info.status === AdsConsentStatus.UNKNOWN)
    ) {
      await AdsConsent.showForm();
    }
  } catch {
    /* UMP unavailable in dev / missing native module */
  }
}