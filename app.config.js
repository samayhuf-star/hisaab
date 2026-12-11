const fs = require('fs');
const path = require('path');

const appJson = require('./app.json');
const googleServicesPlist = './GoogleService-Info.plist';
const hasFirebasePlist = fs.existsSync(path.join(__dirname, googleServicesPlist));

const plugins = [...appJson.expo.plugins, 'expo-iap', 'expo-secure-store'];
if (hasFirebasePlist) {
  plugins.push('@react-native-firebase/app', '@react-native-firebase/analytics');
}

/** @type {import('expo/config').ExpoConfig} */
module.exports = {
  expo: {
    ...appJson.expo,
    ios: {
      ...appJson.expo.ios,
      buildNumber: '4',
      ...(hasFirebasePlist ? { googleServicesFile: googleServicesPlist } : {}),
    },
    plugins,
    extra: {
      ...appJson.expo.extra,
      firebaseEnabled: hasFirebasePlist,
    },
  },
};