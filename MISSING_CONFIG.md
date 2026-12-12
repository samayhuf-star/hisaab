# Missing local configuration

## Firebase (Analytics + Remote Config)

Place these files **before** running `eas build` (they are gitignored):

| Platform | Path |
| --- | --- |
| Android | `config/firebase/google-services.json` |
| iOS | `config/firebase/GoogleService-Info.plist` |

Download them from the [Firebase console](https://console.firebase.google.com/) for project **Bahi Khaata / Hisaab** (package `com.samay.hisaab`).

When the files are absent:

- `app.config.js` skips the `@react-native-firebase/app` config plugin, so native Firebase is not linked until you add the files.
- `src/analytics.ts` logs events to the console in development only.
- Ad unit IDs and caps fall back to `src/admob.config.ts` (Google test IDs).

## Store subscriptions (expo-iap)

Create auto-renewing subscriptions in App Store Connect and Google Play Console using these SKUs (existing ids are preferred):

- `hisaab_monthly` — $4.99/month, 7-day free trial
- `hisaab_yearly` — $29.99/year, 7-day free trial

Fallback ids if you prefer bundle-scoped names:

- `com.samay.hisaab.pro.monthly`
- `com.samay.hisaab.pro.annual`

## AdMob

Replace test app IDs in `app.config.js` and all entries in `src/admob.config.ts` (each marked `TEST — replace with real`) before production release. Production unit IDs can also be set in Firebase Remote Config keys:

- `admob_banner`, `admob_interstitial`, `admob_rewarded`, `admob_native`, `admob_app_open`
- `ad_fullscreen_min_interval_ms`, `ad_fullscreen_session_max`, `ad_post_paywall_cooldown_ms`

## OneSignal

Default App ID is in `app.json` / `EXPO_PUBLIC_ONESIGNAL_APP_ID`. Use the dashboard to schedule up to 2–3 helpful pushes per day for opted-in users; the app schedules up to three **local** reminders when due reminders are enabled in Settings.