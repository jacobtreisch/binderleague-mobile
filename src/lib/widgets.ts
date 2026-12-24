import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import type { CardOfTheDayProps } from '../widgets/CardOfTheDay';
import type { NextGameProps } from '../widgets/NextGame';
import { api, mediaUrl } from './api';
import { gameStatusLine, isOpen, needsYou } from './games';
import { periodName } from './periods';
import { tierColor, tierName } from './theme';
import type { Card, Game, User } from './types';
import { watchProgress } from './watch';

/**
 * Keeps the two Home Screen widgets (Card of the Day and Your next game) up to date.
 *
 * Widgets can't reach the network themselves, so the app works out what they show and hands them a timeline:
 * when it opens or comes back to the front, after you add a card or play, in the background when iOS lets it,
 * and second by second while you watch a game. Expo Go has no widgets, so everything here quietly does nothing there.
 */

/** Must match the app group in app.config.ts (expo-widgets' default is group.<bundle id>). */
export const WIDGET_GROUP = 'group.com.binderleague';
/** Real seconds that regulation takes to watch at normal speed, as in GameWatch. */
const WATCH_SECONDS = 150;

type Widgets = {
  card: { updateTimeline: (e: { date: Date; props: CardOfTheDayProps }[]) => void };
  game: { updateTimeline: (e: { date: Date; props: NextGameProps }[]) => void };
};

let loaded: Widgets | null | undefined;
function widgets(): Widgets | null {
  if (loaded !== undefined) return loaded;
  loaded = null;
  if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoWidgets')) return null;
  try {
    loaded = {
      card: require('../widgets/CardOfTheDay').default,
      game: require('../widgets/NextGame').default,
    };
  } catch (e) {
    if (__DEV__) console.warn('Widgets could not load', e);
  }
  return loaded;
}

export function widgetsAvailable() {
  return widgets() !== null;
}

// ─── Card of the Day ────────────────────────────────────────────────────────────

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The same card all day, a different one tomorrow. Rated cards with a picture first. */
export function pickCardOfTheDay(cards: Card[], userId: string, day: Date): Card | null {
  const rated = cards.filter((c) => c.ratingsReady && c.overall > 0);
  const withPicture = rated.filter((c) => c.images.cropped || c.images.original);
  const pool = (withPicture.length ? withPicture : rated.length ? rated : cards).slice().sort((a, b) => a.id.localeCompare(b.id));
  if (!pool.length) return null;
  return pool[hash(`${userId}:${dayKey(day)}`) % pool.length];
}

function badges(c: Card): string[] {
  const out: string[] = [];
  const grade = c.grade?.badge || c.traits?.gradeBadge;
  if (grade) out.push(grade);
  if (c.isRookie) out.push('RC');
  if (c.isAutograph) out.push('AUTO');
  if (c.isPatch) out.push('PATCH');
  if (c.printRun) out.push(c.serialNumber ? `${c.serialNumber}/${c.printRun}` : `/${c.printRun}`);
  return out.slice(0, 3);
}

function cardProps(c: Card, image: string): CardOfTheDayProps {
  const line = [c.year, c.setName, c.parallel].filter(Boolean).join(' ');
  const meta = [c.position, c.team].filter(Boolean).join(' · ');
  const ratings = c.ratings
    .slice()
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
    .map((r) => ({ label: r.label, value: r.value }));
  return {
    state: 'card',
    url: `binderleague://card/${c.id}`,
    name: c.playerName,
    line,
    meta,
    overall: c.overall,
    tierColor: tierColor(c.overall),
    tierName: tierName(c.overall),
    image,
    badges: badges(c),
    ratings,
  };
}

const emptyCard = (state: 'empty' | 'signedOut'): CardOfTheDayProps => ({
  state,
  url: state === 'empty' ? 'binderleague://scan' : 'binderleague://',
  name: '',
  line: '',
  meta: '',
  overall: 0,
  tierColor: '#E9B95C',
  tierName: '',
  image: '',
  badges: [],
  ratings: [],
});

/** The pictures the widget still needs (today's and tomorrow's card); older ones are deleted. */
let keep = new Set<string>();

function widgetFolder(): Directory | null {
  const group = Paths.appleSharedContainers?.[WIDGET_GROUP];
  if (!group) return null;
  const dir = new Directory(group, 'widget');
  try {
    if (!dir.exists) dir.create({ intermediates: true });
  } catch {
    return null;
  }
  return dir;
}

/**
 * A small copy of the card's picture in the shared folder, where the widget can read it. Widgets have little
 * memory, so it's resized to about 400 pixels wide. Returns "" when there's no picture or it can't be fetched.
 */
async function widgetImage(c: Card): Promise<string> {
  const url = mediaUrl(c.images.cropped || c.images.original);
  const dir = widgetFolder();
  if (!url || !dir) return '';
  const dest = new File(dir, `card-${c.id}.jpg`);
  if (dest.exists) return dest.uri;
  try {
    const tmp = new File(Paths.cache, `widget-${c.id}-${Date.now()}`);
    const downloaded = await File.downloadFileAsync(url, tmp, { idempotent: true });
    const image = await ImageManipulator.manipulate(downloaded.uri).resize({ width: 400 }).renderAsync();
    const saved = await image.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
    new File(saved.uri).move(dest);
    try {
      downloaded.delete();
    } catch {}
    // Keep only the pictures for today and tomorrow.
    for (const f of dir.list()) {
      if (f instanceof File && f.name.startsWith('card-') && !keep.has(f.name)) f.delete();
    }
    return dest.uri;
  } catch (e) {
    if (__DEV__) console.warn('Card of the Day picture failed', e);
    return '';
  }
}

async function updateCardOfTheDay(w: Widgets, cards: Card[], user: User) {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const today = pickCardOfTheDay(cards, user.id, now);
  if (!today) {
    w.card.updateTimeline([{ date: now, props: emptyCard('empty') }]);
    return;
  }
  const next = pickCardOfTheDay(cards, user.id, tomorrow) ?? today;
  keep = new Set([`card-${today.id}.jpg`, `card-${next.id}.jpg`]);
  const [a, b] = await Promise.all([widgetImage(today), next.id === today.id ? Promise.resolve('') : widgetImage(next)]);
  w.card.updateTimeline([
    { date: now, props: cardProps(today, a) },
    { date: tomorrow, props: cardProps(next, next.id === today.id ? a : b) },
  ]);
}

// ─── Your next game ─────────────────────────────────────────────────────────────

const LEAGUE_NAME: Record<string, string> = { NFL: 'NFL', NBA: 'NBA', MLB: 'MLB', NHL: 'NHL' };

function scores(g: Game) {
  const r = g.result!;
  const you = g.yourSide === 'Home' ? r.homeScore : r.awayScore;
  const them = g.yourSide === 'Home' ? r.awayScore : r.homeScore;
  return { you, them };
}

function record(games: Game[]) {
  let w = 0;
  let l = 0;
  for (const g of games) {
    if (g.outcome === 'win') w++;
    else if (g.outcome === 'loss') l++;
  }
  return w + l ? `${w}-${l}` : '';
}

function sub(g: Game) {
  const kind = g.type === 'draft' ? 'draft game' : 'lineup game';
  return `${LEAGUE_NAME[g.league] ?? g.league} ${kind} vs ${g.opponentName}`;
}

const canWatch = (g: Game) => g.status === 'complete' && !!g.result?.feed?.length && !!g.result.regulationSeconds;
const unwatched = (g: Game) => canWatch(g) && !(watchProgress(g.id)?.done ?? false);
const newest = (a: Game, b: Game) => b.updatedAt.localeCompare(a.updatedAt);

function base(g: Game, games: Game[]): NextGameProps {
  return {
    state: 'idle',
    url: `binderleague://game/${g.id}`,
    league: g.league,
    label: 'PLAY',
    title: gameStatusLine(g),
    sub: sub(g),
    opponent: g.opponentName,
    youScore: null,
    themScore: null,
    period: '',
    lastPlay: '',
    record: record(games),
  };
}

/** Which game the widget shows when you're not watching one, most pressing first. */
export function nextGameProps(games: Game[]): NextGameProps {
  const sorted = games.slice().sort(newest);
  const rec = record(games);

  const challenge = sorted.find((g) => g.status === 'invited' && g.yourSide === 'Away');
  if (challenge) return { ...base(challenge, games), state: 'challenge', label: 'CHALLENGE' };

  const turn = sorted.find((g) => needsYou(g));
  if (turn) return { ...base(turn, games), state: 'yourTurn', label: g2label(turn) };

  const toWatch = sorted.find(unwatched);
  if (toWatch) return { ...base(toWatch, games), state: 'final', label: 'FINAL', title: 'Final is ready to watch' };

  const open = sorted.find(isOpen);
  if (open) return { ...base(open, games), state: 'waiting', label: 'WAITING' };

  const last = sorted.find((g) => g.status === 'complete' && g.result);
  if (last) {
    const s = scores(last);
    return { ...base(last, games), state: 'final', label: 'FINAL', youScore: s.you, themScore: s.them, period: 'Final' };
  }

  return {
    state: 'idle',
    url: 'binderleague://play',
    league: '',
    label: 'PLAY',
    title: 'Start a game',
    sub: 'Play the bot or challenge a friend',
    opponent: '',
    youScore: null,
    themScore: null,
    period: '',
    lastPlay: '',
    record: rec,
  };
}

function g2label(g: Game) {
  return g.status === 'drafting' ? 'YOUR PICK' : 'YOUR MOVE';
}

const signedOutGame: NextGameProps = {
  state: 'signedOut',
  url: 'binderleague://',
  league: '',
  label: 'PLAY',
  title: 'Sign in to Binder League',
  sub: '',
  opponent: '',
  youScore: null,
  themScore: null,
  period: '',
  lastPlay: '',
  record: '',
};

// ─── Live while you watch ───────────────────────────────────────────────────────

let live: string | null = null;
let lastGames: Game[] = [];

/**
 * While you watch a game, the widget plays along: a timeline of the score at each scoring play, timed to match
 * playback from game time `t` at `speed`, through to the final. The app calls this when playback starts, changes
 * speed or catches up, and `endLiveGame` when you leave.
 */
export function showLiveGame(game: Game, t: number, speed: number) {
  const w = widgets();
  const r = game.result;
  if (!w || !r?.feed?.length || !r.regulationSeconds) return;
  live = game.id;
  const feed = r.feed;
  const gamePerReal = (r.regulationSeconds / WATCH_SECONDS) * speed;
  const total = r.gameSeconds || feed[feed.length - 1].elapsed;
  const now = Date.now();
  const you = game.yourSide;
  const props = (i: number, final: boolean): NextGameProps => {
    const e = feed[i];
    const ys = you === 'Home' ? e.homeScore : e.awayScore;
    const ts = you === 'Home' ? e.awayScore : e.homeScore;
    return {
      ...base(game, lastGames),
      state: final ? 'final' : 'live',
      label: final ? 'FINAL' : 'LIVE',
      title: final ? gameStatusLine(game) : 'Live',
      youScore: final ? scores(game).you : ys,
      themScore: final ? scores(game).them : ts,
      period: final ? 'Final' : periodName(game.league, e.period),
      lastPlay: final ? '' : e.text,
    };
  };

  let at = 0;
  while (at + 1 < feed.length && feed[at + 1].elapsed <= t) at++;
  const entries: { date: Date; props: NextGameProps }[] = [{ date: new Date(now), props: props(at, t >= total) }];
  if (t < total) {
    // Only the plays that change what the widget shows: the score or the period. Kept to about 80 entries.
    let lastKey = '';
    const upcoming: number[] = [];
    for (let i = at + 1; i < feed.length; i++) {
      const e = feed[i];
      const key = `${e.homeScore}-${e.awayScore}-${e.period}`;
      if (key !== lastKey) upcoming.push(i);
      lastKey = key;
    }
    const step = Math.max(1, Math.ceil(upcoming.length / 80));
    for (let k = 0; k < upcoming.length; k += step) {
      const i = upcoming[k];
      entries.push({ date: new Date(now + ((feed[i].elapsed - t) / gamePerReal) * 1000), props: props(i, false) });
    }
    entries.push({ date: new Date(now + ((total - t) / gamePerReal) * 1000 + 500), props: props(feed.length - 1, true) });
  }
  try {
    w.game.updateTimeline(entries);
  } catch (e) {
    if (__DEV__) console.warn('Live widget update failed', e);
  }
}

/** You left the game: back to whatever is next. */
export function endLiveGame(gameId: string) {
  if (live !== gameId) return;
  live = null;
  const w = widgets();
  if (!w) return;
  try {
    w.game.updateTimeline([{ date: new Date(), props: nextGameProps(lastGames) }]);
  } catch {}
  refreshWidgets({ force: true }).catch(() => {});
}

// ─── Refresh ────────────────────────────────────────────────────────────────────

let running: Promise<void> | null = null;
let lastRun = 0;
const MIN_GAP_MS = 20_000;

/**
 * Fetches your cards and games and updates both widgets. Throttled, so it's safe to call often. Pass `force`
 * right after something changed (a card added, a game created) to skip the throttle.
 */
export async function refreshWidgets(opts: { force?: boolean; user?: User } = {}): Promise<void> {
  const w = widgets();
  if (!w) return;
  if (running) return running;
  if (!opts.force && Date.now() - lastRun < MIN_GAP_MS) return;
  running = (async () => {
    try {
      const [user, cards, games] = await Promise.all([
        opts.user ? Promise.resolve(opts.user) : api<User>('/me'),
        api<Card[]>('/cards?sort=recent'),
        api<Game[]>('/games'),
      ]);
      lastGames = games;
      lastRun = Date.now();
      if (!live) w.game.updateTimeline([{ date: new Date(), props: nextGameProps(games) }]);
      await updateCardOfTheDay(w, cards, user);
    } catch (e) {
      if (__DEV__) console.warn('Widget refresh failed', e);
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Signed out: the widgets say so, and the saved pictures go. */
export function clearWidgets() {
  const w = widgets();
  if (!w) return;
  live = null;
  lastGames = [];
  lastRun = 0;
  try {
    w.card.updateTimeline([{ date: new Date(), props: emptyCard('signedOut') }]);
    w.game.updateTimeline([{ date: new Date(), props: signedOutGame }]);
    const dir = widgetFolder();
    if (dir) for (const f of dir.list()) f.delete();
  } catch {}
}
