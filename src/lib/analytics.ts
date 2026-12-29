import PostHog from 'posthog-react-native';
import { config } from './config';

/**
 * PostHog: screens, app opens, crashes and errors, in the same PostHog project as Jacob's other apps. Every event
 * carries app = "binderleague" so they can be told apart. People are identified by their Binder League user id
 * only, never an email or a name. With no EXPO_PUBLIC_POSTHOG_KEY, all of this does nothing.
 */
export const posthog: PostHog | null = config.posthogKey
  ? new PostHog(config.posthogKey, {
      host: config.posthogHost,
      captureAppLifecycleEvents: true,
      errorTracking: { autocapture: { uncaughtExceptions: true, unhandledRejections: true, console: ['error'] } },
    })
  : null;

const APP = { app: 'binderleague' };
posthog?.register(APP).catch(() => {});

let identified: string | null = null;

/** Ties this phone's events to a signed-in player, by id only. */
export function identifyUser(userId: string) {
  if (!posthog || identified === userId) return;
  identified = userId;
  posthog.identify(userId, APP);
  posthog.register(APP).catch(() => {});
}

/** After signing out, so the next person on this phone starts fresh. */
export function resetUser() {
  if (!posthog || !identified) return;
  identified = null;
  posthog.reset();
  posthog.register(APP).catch(() => {});
}

let lastPath: string | null = null;

/**
 * A screen view, named by its route, such as /card/[id]. pathname is the real path, used only to skip repeats
 * (React can run the same effect twice); it isn't sent, since it can hold ids.
 */
export function trackScreen(name: string, pathname: string) {
  if (!posthog || pathname === lastPath) return;
  lastPath = pathname;
  posthog.screen(name).catch(() => {});
}

/** An error we caught and handled, with where it happened. */
export function captureError(error: unknown, where: string) {
  posthog?.captureException(error, { where });
}
