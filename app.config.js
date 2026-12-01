const storeProfiles = new Set(['production', 'preview']);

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

  return {
    ...config,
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
    ],
  };
};
