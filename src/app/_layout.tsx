import { DarkTheme, Stack, ThemeProvider, usePathname, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo, useRef } from 'react';
import { AppState, View } from 'react-native';
import { identifyUser, resetUser, trackScreen } from '../lib/analytics';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { AuthProvider, useAuth } from '../lib/auth';
import { colors, useThemeName } from '../lib/theme';
import { startWidgetTask, stopWidgetTask } from '../lib/widgetTask';
import { clearWidgets, refreshWidgets } from '../lib/widgets';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Keeps the Home Screen widgets in step with who's signed in, and fresh whenever the app comes back. */
function useWidgetSync() {
  const { ready, user } = useAuth();
  const userId = user?.id ?? null;
  const signedIn = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (userId) {
      signedIn.current = true;
      refreshWidgets({ force: true }).catch(() => {});
      startWidgetTask().catch(() => {});
    } else {
      signedIn.current = false;
      clearWidgets();
      stopWidgetTask().catch(() => {});
    }
  }, [ready, userId]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && signedIn.current) refreshWidgets().catch(() => {});
    });
    return () => sub.remove();
  }, []);
}

/** Sends screen views and who's signed in (by id only) to PostHog, when it's on. */
function useAnalytics() {
  const { ready, user } = useAuth();
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!ready) return;
    if (userId) identifyUser(userId);
    else resetUser();
  }, [ready, userId]);

  // One $screen event per route change. The root layout re-renders on every navigation, so this runs each time
  // the path changes, including from one card to another. The name is the route's file name, like /card/[id],
  // so screens group together and no ids end up in screen names.
  const pathname = usePathname();
  const segments = useSegments();
  const screen = '/' + segments.filter((part) => !part.startsWith('(')).join('/');
  useEffect(() => {
    if (ready) trackScreen(screen, pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pathname]);
}

function Root() {
  const { ready } = useAuth();
  useWidgetSync();
  useAnalytics();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(app)" />
      </Stack>
      <UpdatePrompt />
    </View>
  );
}

export default function RootLayout() {
  // Changing the theme rebuilds the screens with the new colors; the key does that.
  const themeName = useThemeName();
  const theme = useMemo(
    () => ({
      ...DarkTheme,
      colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.gold, text: colors.text, border: colors.border },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [themeName],
  );
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [themeName]);
  return (
    <ThemeProvider value={theme}>
      <AuthProvider>
        <StatusBar style="light" />
        <Root key={themeName} />
      </AuthProvider>
    </ThemeProvider>
  );
}
