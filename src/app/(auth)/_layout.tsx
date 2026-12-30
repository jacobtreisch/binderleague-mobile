import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { colors } from '../../lib/theme';

export default function AuthLayout() {
  const { user, newAccount } = useAuth();
  if (user) return <Redirect href={newAccount ? '/sports?welcome=1' : '/binder'} />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
