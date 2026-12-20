declare const require: (m: string) => any;
declare const __dirname: string;
const { readFileSync } = require('fs');
const { join } = require('path');

const read = (p: string) => readFileSync(join(__dirname, '..', '..', p), 'utf8');
const ads = read('src/ads.tsx');
const cfg = read('app.config.js');
const premium = read('src/premium.ts');

test('Android AdMob IDs are real units under the Krosz publisher (no Google test IDs in source)', () => {
  for (const id of ['~4656924016', '/2742428300', '/9717679009', '/3844911936', '/6878269387', '/2487277437']) expect(ads).toContain(id);
  expect(ads).toContain('ca-app-pub-1744216572388334');
  expect(ads).not.toContain('3940256099942544');
  expect(cfg).toContain('ca-app-pub-1744216572388334~4656924016');
  expect(cfg).not.toContain('3940256099942544');
});

test('Android is free with ads; Premium (RevenueCat) stays and stops all ads', () => {
  expect(ads).toContain('export const shouldHideAds = (isPro: boolean): boolean => isPro;');
  expect(premium).toContain('if (ANDROID_FREE_WITH_ADS) return true;');
  expect(premium).toContain('setAdsHidden(shouldHideAds(isPremium(c)))');
  expect(premium).toContain('process.env.EXPO_PUBLIC_RC_ANDROID_KEY');
});

test('AdMob plugin is skipped for iOS builds', () => {
  expect(cfg).toContain("EAS_BUILD_PLATFORM !== 'ios'");
});
