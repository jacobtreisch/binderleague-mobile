import { File, Paths } from 'expo-file-system';

/**
 * Where you got to watching each game, so leaving a game and coming back picks up where you were, and a game you
 * already watched (or skipped) opens on the result. Kept on the phone in one small file.
 */
type Progress = { t: number; done: boolean; at: number };

const KEEP = 60;
let cache: Record<string, Progress> | null = null;
let file: File | null = null;

function store(): Record<string, Progress> {
  if (cache) return cache;
  try {
    file = new File(Paths.document, 'watch-progress.json');
    cache = file.exists ? (JSON.parse(file.textSync()) as Record<string, Progress>) : {};
  } catch {
    cache = {};
  }
  return cache;
}

let saving: ReturnType<typeof setTimeout> | null = null;
function persist() {
  if (saving) return;
  saving = setTimeout(() => {
    saving = null;
    const all = store();
    const ids = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
    for (const id of ids.slice(KEEP)) delete all[id];
    try {
      if (file && !file.exists) file.create();
    } catch {}
    file?.write(JSON.stringify(all)).catch(() => {});
  }, 400);
}

export function watchProgress(gameId: string): Progress | null {
  return store()[gameId] ?? null;
}

export function saveWatch(gameId: string, t: number, done: boolean) {
  store()[gameId] = { t, done, at: Date.now() };
  persist();
}

export function forgetWatch(gameId: string) {
  delete store()[gameId];
  persist();
}
