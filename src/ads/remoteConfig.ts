import { Platform } from 'react-native';
import { ADMOB_TEST_UNITS, AD_POLICY_DEFAULTS, type AdUnitKey } from '../admob.config';
export type ResolvedAdConfig = {
  units: Record<AdUnitKey, string>;
  fullscreenMinIntervalMs: number;
  fullscreenSessionMax: number;
  postPaywallCooldownMs: number;
};

let cached: ResolvedAdConfig | null = null;

function remoteConfigMod() {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@react-native-firebase/remote-config') as { default: () => {
      setDefaults: (d: Record<string, string | number>) => Promise<void>;
      fetchAndActivate: () => Promise<boolean>;
      getString: (k: string) => string;
      getNumber: (k: string) => number;
    } }).default;
  } catch {
    return null;
  }
}

export async function loadAdRemoteConfig(): Promise<ResolvedAdConfig> {
  if (cached) return cached;
  const defaults: ResolvedAdConfig = {
    units: { ...ADMOB_TEST_UNITS },
    ...AD_POLICY_DEFAULTS,
  };
  const mod = remoteConfigMod();
  if (!mod) {
    cached = defaults;
    return defaults;
  }
  try {
    const rc = mod();
    await rc.setDefaults({
      admob_banner: ADMOB_TEST_UNITS.banner,
      admob_interstitial: ADMOB_TEST_UNITS.interstitial,
      admob_rewarded: ADMOB_TEST_UNITS.rewarded,
      admob_native: ADMOB_TEST_UNITS.native,
      admob_app_open: ADMOB_TEST_UNITS.appOpen,
      ad_fullscreen_min_interval_ms: AD_POLICY_DEFAULTS.fullscreenMinIntervalMs,
      ad_fullscreen_session_max: AD_POLICY_DEFAULTS.fullscreenSessionMax,
      ad_post_paywall_cooldown_ms: AD_POLICY_DEFAULTS.postPaywallCooldownMs,
    });
    await rc.fetchAndActivate();
    cached = {
      units: {
        banner: rc.getString('admob_banner') || ADMOB_TEST_UNITS.banner,
        interstitial: rc.getString('admob_interstitial') || ADMOB_TEST_UNITS.interstitial,
        rewarded: rc.getString('admob_rewarded') || ADMOB_TEST_UNITS.rewarded,
        native: rc.getString('admob_native') || ADMOB_TEST_UNITS.native,
        appOpen: rc.getString('admob_app_open') || ADMOB_TEST_UNITS.appOpen,
      },
      fullscreenMinIntervalMs: rc.getNumber('ad_fullscreen_min_interval_ms') || AD_POLICY_DEFAULTS.fullscreenMinIntervalMs,
      fullscreenSessionMax: rc.getNumber('ad_fullscreen_session_max') || AD_POLICY_DEFAULTS.fullscreenSessionMax,
      postPaywallCooldownMs: rc.getNumber('ad_post_paywall_cooldown_ms') || AD_POLICY_DEFAULTS.postPaywallCooldownMs,
    };
    return cached;
  } catch {
    cached = defaults;
    return defaults;
  }
}

export function clearAdConfigCache() {
  cached = null;
}