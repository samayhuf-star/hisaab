const storeProfiles = new Set(['production', 'preview']);

const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1744216572388334~4656924016';
const ANDROID_VERSION_CODE = 5;
const ANDROID_VERSION_NAME = '1.1.0';
const ONESIGNAL_APP_ID = '76710351-f07a-47af-afee-275a0679441f';

/** OneSignal plugin first, with APNs mode matching the EAS profile. */
module.exports = ({ config }) => {
  const profile = process.env.EAS_BUILD_PROFILE || '';
  const storeBuild = storeProfiles.has(profile);
  const plugins = (config.plugins ?? []).filter((plugin) => {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;
    return name !== 'onesignal-expo-plugin';
  });
  const fromEnv = typeof process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID === 'string'
    ? process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID.trim()
    : '';
  const extraId = typeof config.extra?.oneSignalAppId === 'string' ? config.extra.oneSignalAppId.trim() : '';
  const usable = (value) => value && value.toUpperCase() !== 'PENDING' ? value : '';
  const modes = config.ios?.infoPlist?.UIBackgroundModes ?? [];
  const backgroundModes = modes.includes('remote-notification') ? modes : [...modes, 'remote-notification'];

  const androidAds = process.env.EAS_BUILD_PLATFORM !== 'ios';
  return {
    ...config,
    // Android is free with ads: AdMob plugin + versionCode only for non-iOS builds; iOS config is unchanged.
    android: androidAds ? { ...config.android, versionCode: ANDROID_VERSION_CODE, googleServicesFile: './google-services.json' } : config.android,
    ...(androidAds ? { version: ANDROID_VERSION_NAME } : {}),
    ios: {
      ...config.ios,
      infoPlist: {
        ...(config.ios?.infoPlist ?? {}),
        UIBackgroundModes: backgroundModes,
      },
      entitlements: {
        ...(config.ios?.entitlements ?? {}),
        'aps-environment': storeBuild ? 'production' : 'development',
      },
    },
    extra: {
      ...config.extra,
      oneSignalAppId: usable(fromEnv) || usable(extraId) || ONESIGNAL_APP_ID,
    },
    plugins: [
      [
        'onesignal-expo-plugin',
        {
          mode: storeBuild ? 'production' : 'development',
          disableLocation: true,
          smallIconAccentColor: '#C2410C',
        },
      ],
      ...plugins,
      ...(androidAds ? [['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID, delayAppMeasurementInit: true }]] : []),
    ],
  };
};
