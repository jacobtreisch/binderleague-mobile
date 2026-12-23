import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { Button, ErrorText, Field, Screen, T, Title } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';

/** Email a 6-digit code, then set a new password with it. A correct code signs you in. */
export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        {!sent ? (
          <>
            <Title sub="Enter your email and we'll send you a 6-digit code.">Reset your password</Title>
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
            <ErrorText message={error} />
            <Button
              title="Send code"
              loading={busy}
              disabled={!email.trim()}
              onPress={() =>
                run(async () => {
                  await api('/auth/forgot-password', { body: { email: email.trim() }, auth: false });
                  setSent(true);
                })
              }
            />
          </>
        ) : (
          <>
            <Title sub={`If ${email.trim()} has an account, a code is on its way. It works for 15 minutes.`}>Check your email</Title>
            <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} />
            <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
            {password.length > 0 && password.length < 8 ? <T muted size={13}>At least 8 characters.</T> : null}
            <ErrorText message={error} />
            <Button
              title="Set new password"
              loading={busy}
              disabled={code.trim().length !== 6 || password.length < 8}
              onPress={() => run(() => resetPassword(email.trim(), code.trim(), password))}
              style={{ marginTop: 8 }}
            />
            <Button title="Send a new code" kind="ghost" onPress={() => setSent(false)} style={{ marginTop: 8 }} />
          </>
        )}
        <Button title="Back to sign in" kind="ghost" onPress={() => router.replace('/sign-in')} style={{ marginTop: 8 }} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
