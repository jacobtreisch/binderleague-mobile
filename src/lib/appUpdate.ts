import * as Application from 'expo-application';
import * as SecureStore from 'expo-secure-store';
import { Linking, Platform } from 'react-native';
import { api } from './api';

export type AppVersionInfo = {
  platform: 'ios' | 'android';
  latest: string | null;
  minimum: string | null;
  storeUrl: string | null;
  /** "available": offer it. "required": this version is too old to keep using. */
  update: 'none' | 'available' | 'required';
};

const DISMISSED_KEY = 'bl.updateDismissed';

/** This build's store version, like 1.2.0. Over-the-air updates don't change it. */
export const appVersion = Application.nativeApplicationVersion ?? null;

/** Asks the API whether this version should update. Null when it can't tell (offline, old API): never block then. */
export async function checkForUpdate(): Promise<AppVersionInfo | null> {
  if (!appVersion || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return null;
  try {
    return await api<AppVersionInfo>(`/app/version?platform=${Platform.OS}&current=${encodeURIComponent(appVersion)}`, { auth: false });
  } catch {
    return null;
  }
}

/** "Not now" on the pop-up holds until a newer version comes out. */
export async function wasDismissed(latest: string | null) {
  if (!latest) return false;
  return (await SecureStore.getItemAsync(DISMISSED_KEY).catch(() => null)) === latest;
}
export async function dismiss(latest: string | null) {
  if (latest) await SecureStore.setItemAsync(DISMISSED_KEY, latest).catch(() => {});
}

/** Opens the app's page in the App Store or Google Play: the API's link if it has one, otherwise the store's own page. */
export async function openStore(info: AppVersionInfo | null) {
  const id = Application.applicationId;
  if (info?.storeUrl) return Linking.openURL(info.storeUrl);
  if (Platform.OS === 'android' && id) {
    return Linking.openURL(`market://details?id=${id}`).catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${id}`));
  }
  if (Platform.OS === 'ios' && id) {
    // Apple's lookup gives the app's store page from its bundle id, so no App Store id needs to be set anywhere.
    try {
      const res = await fetch(`https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(id)}`);
      const url = ((await res.json()) as { results?: { trackViewUrl?: string }[] }).results?.[0]?.trackViewUrl;
      if (url) return Linking.openURL(url.replace(/^https:/, 'itms-apps:'));
    } catch {
      // fall through to the App Store app
    }
    return Linking.openURL('itms-apps://apps.apple.com');
  }
}
