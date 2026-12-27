import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { BrandMark } from '../../components/BrandMark';
import { SocialButtons } from '../../components/SocialButtons';
import { Button, ErrorText, Field, Screen } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { colors, themed } from '../../lib/theme';

export default function Register() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!name.trim()) return setError('Add your name.');
    if (!email.trim()) return setError('Add your email.');
    if (password.length < 8) return setError('Use at least 8 characters for your password.');
    setBusy(true);
    try {
      await register(email.trim(), password, name.trim(), username.trim() || undefined);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        <BrandMark small />
        <Text style={s.title}>Start your binder</Text>
        <View style={{ marginTop: 24 }}>
          <Field label="Name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
          <Field
            label="Username (friends find you by this)"
            value={username}
            onChangeText={(t) => setUsername(t.replace(/[^a-zA-Z0-9_]/g, ''))}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Optional, we'll make one for you"
          />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
          <ErrorText message={error} />
          <Button title="Create account" onPress={submit} loading={busy} style={{ marginTop: 8 }} />
          <View style={{ marginTop: 12 }}>
            <SocialButtons onError={setError} mode="register" />
          </View>
          <Text style={s.switch}>
            Have an account?{' '}
            <Link href="/sign-in" style={s.link}>
              Sign in
            </Link>
          </Text>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  title: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center', marginTop: 16 },
  switch: { color: colors.textDim, textAlign: 'center', marginTop: 24, fontSize: 15 },
  link: { color: colors.gold, fontWeight: '700' },
}));
