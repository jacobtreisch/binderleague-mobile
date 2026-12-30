import * as AppleAuthentication from 'expo-apple-authentication';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, clearTokens, getRefreshToken, loadTokens, saveTokens, setSignedOutHandler } from './api';
import type { AuthResponse, User } from './types';

type AuthState = {
  ready: boolean;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string, username?: string) => Promise<void>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  signInWithApple: () => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (u: User) => void;
  /** True right after a sign-up, until they've answered (or skipped) which sports they have cards for. */
  newAccount: boolean;
  finishWelcome: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [newAccount, setNewAccount] = useState(false);

  useEffect(() => {
    setSignedOutHandler(() => setUser(null));
    (async () => {
      try {
        if (await loadTokens()) setUser(await api<User>('/me'));
      } catch {
        // Signed out or offline: show sign-in.
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const finish = useCallback(async (auth: AuthResponse) => {
    await saveTokens(auth);
    setNewAccount(Boolean(auth.newAccount));
    setUser(auth.user);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      user,
      setUser,
      newAccount,
      finishWelcome: () => setNewAccount(false),
      signIn: async (email, password) =>
        finish(await api<AuthResponse>('/auth/login', { body: { email, password }, auth: false })),
      register: async (email, password, displayName, username) =>
        finish(
          await api<AuthResponse>('/auth/register', {
            body: { email, password, displayName, username: username || null },
            auth: false,
          }),
        ),
      resetPassword: async (email, code, newPassword) =>
        finish(await api<AuthResponse>('/auth/reset-password', { body: { email, code, newPassword }, auth: false })),
      signInWithApple: async () => {
        try {
          const cred = await AppleAuthentication.signInAsync({
            requestedScopes: [
              AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
              AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
          });
          if (!cred.identityToken) throw new Error('Apple sign-in did not return a token.');
          const fullName = cred.fullName ? AppleAuthentication.formatFullName(cred.fullName) : null;
          await finish(
            await api<AuthResponse>('/auth/apple', {
              body: { identityToken: cred.identityToken, fullName: fullName || null },
              auth: false,
            }),
          );
        } catch (e) {
          if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
          throw e;
        }
      },
      signOut: async () => {
        const token = getRefreshToken();
        if (token) await api('/auth/logout', { body: { refreshToken: token }, auth: false }).catch(() => {});
        await clearTokens();
        setNewAccount(false);
        setUser(null);
      },
    }),
    [ready, user, newAccount, finish],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
