import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { colors, radius, themed } from '../lib/theme';

/** Sign in with Apple (iOS only). Hidden where Apple sign-in isn't available. */
export function SocialButtons({ onError, mode }: { onError: (m: string | null) => void; mode: 'sign-in' | 'register' }) {
  const { signInWithApple } = useAuth();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => {});
  }, []);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    onError(null);
    try {
      await fn();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!appleAvailable) return null;

  return (
    <View style={{ gap: 12 }}>
      <View style={s.divider}>
        <View style={s.line} />
        <Text style={s.or}>or</Text>
        <View style={s.line} />
      </View>
    <AppleAuthentication.AppleAuthenticationButton
        buttonType={
          mode === 'register'
            ? AppleAuthentication.AppleAuthenticationButtonType.CONTINUE
            : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
        }
        buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
        cornerRadius={radius.md}
        style={{ height: 52 }}
        onPress={() => run(signInWithApple)}
      />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  or: { color: colors.textMuted, fontWeight: '600' },
}));
