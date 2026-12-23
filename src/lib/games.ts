import type { Game } from './types';

/** One short line saying where a game stands, from your side. */
export function gameStatusLine(g: Game): string {
  switch (g.status) {
    case 'invited':
      return g.yourSide === 'Away' ? `${g.opponentName} challenged you` : `Waiting for ${g.opponentName} to accept`;
    case 'nominating':
      return g.youNominated ? `Waiting for ${g.opponentName} to bring cards` : 'Pick the cards you bring';
    case 'drafting':
      return g.yourTurn ? 'Your pick' : `${g.opponentName} is picking`;
    case 'complete': {
      const r = g.result;
      if (!r) return 'Final';
      const you = g.yourSide === 'Home' ? r.homeScore : r.awayScore;
      const them = g.yourSide === 'Home' ? r.awayScore : r.homeScore;
      const word = g.outcome === 'win' ? 'Won' : g.outcome === 'loss' ? 'Lost' : 'Tied';
      return `${word} ${you}-${them}`;
    }
    case 'declined':
      return `${g.opponentName} passed on this one`;
    case 'cancelled':
      return 'Cancelled';
  }
}

export function needsYou(g: Game): boolean {
  return (
    (g.status === 'invited' && g.yourSide === 'Away') ||
    (g.status === 'nominating' && !g.youNominated) ||
    (g.status === 'drafting' && g.yourTurn)
  );
}

export function isOpen(g: Game) {
  return g.status === 'invited' || g.status === 'nominating' || g.status === 'drafting';
}
