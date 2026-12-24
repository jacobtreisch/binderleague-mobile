import { requireOptionalNativeModule } from 'expo';
import { loadTokens } from './api';
import { refreshWidgets, widgetsAvailable } from './widgets';

/**
 * A background refresh for the widgets, so a friend's challenge or tomorrow's card shows up even when the app
 * hasn't been opened. iOS decides when it actually runs (usually every few hours at most, often while charging),
 * so the widgets also refresh whenever the app is used.
 */
export const WIDGET_TASK = 'binderleague-widgets';

type TaskManager = typeof import('expo-task-manager');
type BackgroundTask = typeof import('expo-background-task');

function modules(): { tm: TaskManager; bg: BackgroundTask } | null {
  if (!widgetsAvailable() || !requireOptionalNativeModule('ExpoBackgroundTask') || !requireOptionalNativeModule('ExpoTaskManager')) return null;
  return { tm: require('expo-task-manager'), bg: require('expo-background-task') };
}

// Defined when this file loads (it's imported from the root layout), as expo-task-manager requires.
const m = modules();
m?.tm.defineTask(WIDGET_TASK, async () => {
  try {
    // A background launch starts with nothing in memory, so read the saved sign-in first.
    if (!(await loadTokens())) return m.bg.BackgroundTaskResult.Success;
    await refreshWidgets({ force: true });
    return m.bg.BackgroundTaskResult.Success;
  } catch {
    return m.bg.BackgroundTaskResult.Failed;
  }
});

export async function startWidgetTask() {
  if (!m) return;
  try {
    if (!(await m.tm.isTaskRegisteredAsync(WIDGET_TASK))) await m.bg.registerTaskAsync(WIDGET_TASK, { minimumInterval: 30 });
  } catch (e) {
    if (__DEV__) console.warn('Widget background refresh could not start', e);
  }
}

export async function stopWidgetTask() {
  if (!m) return;
  try {
    if (await m.tm.isTaskRegisteredAsync(WIDGET_TASK)) await m.bg.unregisterTaskAsync(WIDGET_TASK);
  } catch {}
}
