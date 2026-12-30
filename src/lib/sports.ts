import { useAuth } from './auth';
import { PLAY_LEAGUES, type PlayLeague } from './types';

/** The sports a user picked in My sports, in the usual order. All four until they choose. */
export function sportsOf(user: { sports?: string[] } | null | undefined): PlayLeague[] {
  const picked = new Set((user?.sports ?? []).map((s) => s.toUpperCase()));
  const mine = PLAY_LEAGUES.filter((l) => picked.has(l));
  return mine.length ? mine : PLAY_LEAGUES;
}

/** My sports for the signed-in user. Lineups, games and daily drafts show only these; the binder shows everything. */
export function useMySports(): PlayLeague[] {
  const { user } = useAuth();
  return sportsOf(user);
}

export const SPORT_NAMES: Record<PlayLeague, string> = {
  NFL: 'Football',
  NBA: 'Basketball',
  MLB: 'Baseball',
  NHL: 'Hockey',
};
