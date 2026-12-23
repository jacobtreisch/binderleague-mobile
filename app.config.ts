import type { ExpoConfig } from 'expo/config';

// Google sign-in on iOS needs the "reversed" iOS client ID as a URL scheme,
// e.g. com.googleusercontent.apps.1234-abcd. Set it in EAS (or .env) as
// GOOGLE_IOS_URL_SCHEME. Without it, the Google button is hidden on iOS.
const googleIosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME;

const config: ExpoConfig = {
  name: 'Binder League',
  slug: 'binderleague',
  scheme: 'binderleague',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#0A0C11',
  ios: {
    bundleIdentifier: 'com.binderleague',
    supportsTablet: false,
    usesAppleSignIn: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: 'com.binderleague',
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
    ...(googleIosUrlScheme
      ? ([['@react-native-google-signin/google-signin', { iosUrlScheme: googleIosUrlScheme }]] as [string, unknown][])
      : []),
  ],
  experiments: {
    typedRoutes: false,
  },
  extra: {
    googleIosReady: Boolean(googleIosUrlScheme),
  },
};

export default config;
