import * as AppleAuthentication from 'expo-apple-authentication';
import Constants from 'expo-constants';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { api, clearTokens, getRefreshToken, loadTokens, saveTokens, setSignedOutHandler } from './api';
import type { AuthResponse, User } from './types';

type AuthState = {
  ready: boolean;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string, username?: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (u: User) => void;
  googleAvailable: boolean;
};

const AuthContext = createContext<AuthState | null>(null);

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const googleIosReady = Boolean((Constants.expoConfig?.extra as { googleIosReady?: boolean } | undefined)?.googleIosReady);

/** Google sign-in needs a development build and its client IDs. */
const googleAvailable =
  Boolean(GOOGLE_WEB_CLIENT_ID) && (Platform.OS === 'android' || (Platform.OS === 'ios' && googleIosReady && Boolean(GOOGLE_IOS_CLIENT_ID)));

async function loadGoogle() {
  // Loaded lazily so Expo Go (which lacks the native module) still runs the rest of the app.
  const mod = await import('@react-native-google-signin/google-signin');
  mod.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, iosClientId: GOOGLE_IOS_CLIENT_ID });
  return mod;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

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
    setUser(auth.user);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      user,
      setUser,
      googleAvailable,
      signIn: async (email, password) =>
        finish(await api<AuthResponse>('/auth/login', { body: { email, password }, auth: false })),
      register: async (email, password, displayName, username) =>
        finish(
          await api<AuthResponse>('/auth/register', {
            body: { email, password, displayName, username: username || null },
            auth: false,
          }),
        ),
      signInWithGoogle: async () => {
        const g = await loadGoogle();
        if (Platform.OS === 'android') await g.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const res = await g.GoogleSignin.signIn();
        if (!g.isSuccessResponse(res) || !res.data.idToken) return; // cancelled
        finish(await api<AuthResponse>('/auth/google', { body: { idToken: res.data.idToken }, auth: false }));
      },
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
        setUser(null);
      },
    }),
    [ready, user, finish],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
