const fs = require('fs');
const path = require('path');

const storeProfiles = new Set(['production', 'preview']);

const ONESIGNAL_APP_ID = '76710351-f07a-47af-afee-275a0679441f';

const FIREBASE_ANDROID = './config/firebase/google-services.json';
const FIREBASE_IOS = './config/firebase/GoogleService-Info.plist';

const ADMOB_ANDROID_APP_ID = 'ca-app-pub-3940256099942544~3347511713'; // TEST — replace with real
const ADMOB_IOS_APP_ID = 'ca-app-pub-3940256099942544~1458002511'; // TEST — replace with real

function firebaseConfigsPresent() {
  return (
    fs.existsSync(path.join(__dirname, FIREBASE_ANDROID)) &&
    fs.existsSync(path.join(__dirname, FIREBASE_IOS))
  );
}

/** OneSignal plugin first, with APNs mode matching the EAS profile. */
module.exports = ({ config }) => {
  const profile = process.env.EAS_BUILD_PROFILE || '';
  const storeBuild = storeProfiles.has(profile);
  const reserved = new Set([
    'onesignal-expo-plugin',
    'expo-iap',
    'react-native-google-mobile-ads',
    '@react-native-firebase/app',
    '@react-native-firebase/analytics',
    '@react-native-firebase/remote-config',
    'expo-build-properties',
    'expo-tracking-transparency',
  ]);
  const plugins = (config.plugins ?? []).filter((plugin) => {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;
    return !reserved.has(name);
  });
  const fromEnv = typeof process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID === 'string'
    ? process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID.trim()
    : '';
  const extraId = typeof config.extra?.oneSignalAppId === 'string' ? config.extra.oneSignalAppId.trim() : '';
  const usable = (value) => value && value.toUpperCase() !== 'PENDING' ? value : '';
  const modes = config.ios?.infoPlist?.UIBackgroundModes ?? [];
  const backgroundModes = modes.includes('remote-notification') ? modes : [...modes, 'remote-notification'];

  const nativePlugins = [
    'expo-iap',
    [
      'react-native-google-mobile-ads',
      {
        androidAppId: ADMOB_ANDROID_APP_ID,
        iosAppId: ADMOB_IOS_APP_ID,
      },
    ],
    [
      'expo-build-properties',
      {
        ios: { useFrameworks: 'static' },
      },
    ],
    [
      'expo-tracking-transparency',
      {
        userTrackingPermission:
          'Bahi Khaata uses your device identifier to show relevant ads and measure ad performance. You can change this anytime in Settings.',
      },
    ],
  ];

  if (firebaseConfigsPresent()) {
    nativePlugins.push([
      '@react-native-firebase/app',
      {
        android: { googleServicesFile: FIREBASE_ANDROID },
        ios: { googleServicesFile: FIREBASE_IOS },
      },
    ]);
    nativePlugins.push('@react-native-firebase/analytics');
    nativePlugins.push('@react-native-firebase/remote-config');
  }

  return {
    ...config,
    ios: {
      ...config.ios,
      infoPlist: {
        ...(config.ios?.infoPlist ?? {}),
        UIBackgroundModes: backgroundModes,
        NSUserTrackingUsageDescription:
          'Bahi Khaata uses your device identifier to show relevant ads and measure ad performance. You can change this anytime in Settings.',
        GADApplicationIdentifier: ADMOB_IOS_APP_ID,
      },
    },
    android: {
      ...config.android,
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
      ...nativePlugins,
      ...plugins,
    ],
  };
};