import Constants from 'expo-constants';

// Settings come from env vars through app.config.ts (see .env.example), the same way as Trope Shelf.
type Extra = { apiUrl?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const config = {
  /** The Binder League API, from EXPO_PUBLIC_API_URL. */
  apiUrl: (extra.apiUrl ?? 'https://api.binderleague.com').replace(/\/+$/, ''),
};
