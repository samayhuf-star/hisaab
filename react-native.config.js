// Ads are Android-only (Android is free with ads; iOS keeps its subscription paywall untouched).
// Excluding the native AdMob module from iOS autolinking keeps the iOS binary exactly as before.
module.exports = {
  dependencies: {
    'react-native-google-mobile-ads': { platforms: { ios: null } },
  },
};
