import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { BrandMark } from '../../components/BrandMark';
import { SocialButtons } from '../../components/SocialButtons';
import { Button, ErrorText, Field, Screen } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { colors, themed } from '../../lib/theme';

export default function SignIn() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        <BrandMark />
        <Text style={s.tagline}>Your binder is your team.</Text>
        <View style={{ marginTop: 32 }}>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={submit} />
          <Link href="/forgot-password" style={s.forgot}>
            Forgot password?
          </Link>
          <ErrorText message={error} />
          <Button title="Sign in" onPress={submit} loading={busy} style={{ marginTop: 8 }} />
          <View style={{ marginTop: 12 }}>
            <SocialButtons onError={setError} mode="sign-in" />
          </View>
          <Text style={s.switch}>
            New here?{' '}
            <Link href="/register" style={s.link}>
              Create an account
            </Link>
          </Text>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  tagline: { color: colors.textDim, fontSize: 17, textAlign: 'center', marginTop: 10 },
  switch: { color: colors.textDim, textAlign: 'center', marginTop: 24, fontSize: 15 },
  link: { color: colors.gold, fontWeight: '700' },
  forgot: { color: colors.textDim, fontWeight: '600', alignSelf: 'flex-end', marginTop: -4, marginBottom: 8 },
}));
