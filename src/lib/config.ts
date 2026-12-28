import Constants from 'expo-constants';

// Settings come from env vars through app.config.ts (see .env.example), the same way as Trope Shelf.
type Extra = { apiUrl?: string; posthogKey?: string; posthogHost?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const config = {
  /** The Binder League API, from EXPO_PUBLIC_API_URL. */
  apiUrl: (extra.apiUrl ?? 'https://api.binderleague.com').replace(/\/+$/, ''),
  /** PostHog project key, from EXPO_PUBLIC_POSTHOG_KEY. PostHog is off without it. */
  posthogKey: extra.posthogKey || null,
  /** PostHog host, from EXPO_PUBLIC_POSTHOG_HOST, for example https://us.i.posthog.com. */
  posthogHost: (extra.posthogHost || 'https://us.i.posthog.com').replace(/\/+$/, ''),
};
