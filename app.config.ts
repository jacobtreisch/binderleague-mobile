import type { ExpoConfig } from 'expo/config';

// Everything that changes between your machine, the test server and a release comes from env vars.
// Copy .env.example to .env and fill it in. Only EXPO_PUBLIC_* values end up inside the app.
// Defaults to the live API so cloud builds agree on it without any setup.
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'https://api.binderleague.com';

// PostHog (product analytics, errors and logs). Off when the key is missing.
const posthogKey = process.env.EXPO_PUBLIC_POSTHOG_KEY || undefined;
const posthogHost = process.env.EXPO_PUBLIC_POSTHOG_HOST || undefined;

// Plain http (a bare server IP or your computer) is blocked by iOS and Android unless we opt out.
// This is for testing only: before a store release the API needs HTTPS on a domain.
const allowHttp = apiUrl.startsWith('http://');

// The app's id in the App Store and Play Store. It can't change once the app is in App Store Connect.
const appId = 'com.binderleague';

// The Expo project this app belongs to. `npx eas-cli@latest init` prints it the first time; paste it here once.
// Builds, submits and over-the-air updates all need it. Until it's set, the app still runs in development.
const easProjectId: string | undefined = undefined;

const config: ExpoConfig = {
  name: 'Binder League',
  slug: 'binderleague',
  scheme: 'binderleague',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#0A0C11',
  // Over-the-air updates (expo-updates). An update only reaches builds with the same native code, so a
  // JavaScript change ships on merge to main, and a native change (a new package, the widgets) needs a new build.
  runtimeVersion: { policy: 'fingerprint' },
  ...(easProjectId ? { updates: { url: `https://u.expo.dev/${easProjectId}` } } : {}),
  ios: {
    bundleIdentifier: appId,
    supportsTablet: false,
    usesAppleSignIn: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      ...(allowHttp ? { NSAppTransportSecurity: { NSAllowsArbitraryLoads: true } } : {}),
    },
  },
  android: {
    package: appId,
    adaptiveIcon: {
      backgroundColor: '#0A0C11',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-image',
    'expo-font',
    'expo-apple-authentication',
    [
      'expo-image-picker',
      {
        cameraPermission: 'Binder League uses the camera to scan your cards.',
        photosPermission: 'Binder League uses your photos to add cards you already shot.',
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 180,
        backgroundColor: '#0A0C11',
      },
    ],
    ['expo-build-properties', { android: { usesCleartextTraffic: allowHttp } }],
    // Home Screen widgets (iPhone). They share the app group group.com.binderleague with the app, which hands
    // them their timelines (src/lib/widgets.ts). They need a dev or store build; Expo Go has no widgets.
    [
      'expo-widgets',
      {
        groupIdentifier: `group.${appId}`,
        widgets: [
          {
            name: 'CardOfTheDay',
            displayName: 'Card of the Day',
            description: 'A card from your binder each day, with its rating and badges.',
            ios: { supportedFamilies: ['systemSmall', 'systemMedium', 'systemLarge'], initialLayout: 'src/widgets/CardOfTheDay.tsx' },
          },
          {
            name: 'NextGame',
            displayName: 'Your next game',
            description: "A friend's challenge, your pick in a draft, or the score of the game you're watching.",
            ios: { supportedFamilies: ['systemSmall', 'systemMedium'], initialLayout: 'src/widgets/NextGame.tsx' },
          },
        ],
      },
    ],
    // Lets iOS wake the app now and then to refresh the widgets.
    'expo-background-task',
  ],
  experiments: {
    typedRoutes: false,
  },
  extra: {
    apiUrl,
    posthogKey,
    posthogHost,
    ...(easProjectId ? { eas: { projectId: easProjectId } } : {}),
  },
};

export default config;
