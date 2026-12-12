/**
 * AdMob unit IDs — TEST — replace with real production units before release.
 * Override at runtime via Firebase Remote Config keys (see src/ads/remoteConfig.ts).
 */
export const ADMOB_TEST_APP_IDS = {
  ios: 'ca-app-pub-3940256099942544~1458002511', // TEST — replace with real
  android: 'ca-app-pub-3940256099942544~3347511713', // TEST — replace with real
} as const;

export const ADMOB_TEST_UNITS = {
  banner: 'ca-app-pub-3940256099942544/6300978111', // TEST — replace with real
  interstitial: 'ca-app-pub-3940256099942544/1033173712', // TEST — replace with real
  rewarded: 'ca-app-pub-3940256099942544/5224354917', // TEST — replace with real
  native: 'ca-app-pub-3940256099942544/2247696110', // TEST — replace with real
  appOpen: 'ca-app-pub-3940256099942544/3419835294', // TEST — replace with real
} as const;

export type AdUnitKey = keyof typeof ADMOB_TEST_UNITS;

export const AD_POLICY_DEFAULTS = {
  fullscreenMinIntervalMs: 3 * 60 * 1000,
  fullscreenSessionMax: 3,
  postPaywallCooldownMs: 90 * 1000,
} as const;