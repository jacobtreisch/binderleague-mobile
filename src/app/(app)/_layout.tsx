import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { colors } from '../../lib/theme';

export default function AppLayout() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/sign-in" />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="scan/[id]" options={{ headerShown: true, title: 'Check the details', headerBackTitle: 'Back' }} />
      <Stack.Screen name="crop" options={{ headerShown: true, title: 'Adjust crop', presentation: 'modal' }} />
      <Stack.Screen name="reveal/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="card/[id]" options={{ headerShown: true, title: '', headerBackTitle: 'Binder' }} />
      <Stack.Screen name="game/new" options={{ headerShown: true, title: 'New game', presentation: 'modal' }} />
      <Stack.Screen name="game/[id]" options={{ headerShown: true, title: 'Game', headerBackTitle: 'Play' }} />
      <Stack.Screen name="lineup/[league]" options={{ headerShown: true, title: 'Lineup', headerBackTitle: 'Back' }} />
      <Stack.Screen name="profile/edit" options={{ headerShown: true, title: 'Edit profile', headerBackTitle: 'Back' }} />
      <Stack.Screen name="sports" options={{ headerShown: true, title: 'My sports', headerBackTitle: 'Back' }} />
      <Stack.Screen name="daily/[league]" options={{ headerShown: true, title: 'Daily Draft', headerBackTitle: 'Play' }} />
      <Stack.Screen name="daily/leaderboard" options={{ headerShown: true, title: 'Leaderboard', headerBackTitle: 'Back' }} />
      <Stack.Screen name="trophies" options={{ headerShown: true, title: 'Trophy case', headerBackTitle: 'Back' }} />
    </Stack>
  );
}
