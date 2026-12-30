import type { DailySport } from './types';

/** "New drafts in 5h 12m", counting down to the next midnight in the app's Daily Draft time zone. */
export function resetLine(resetsAt: string | undefined, now = Date.now()): string {
  if (!resetsAt) return '';
  const ms = new Date(resetsAt).getTime() - now;
  if (ms <= 60_000) return 'New drafts in a minute';
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `New drafts in ${h ? `${h}h ` : ''}${m}m`;
}

export function recordText(w: number | null | undefined, l: number | null | undefined, t: number | null | undefined) {
  return `${w ?? 0}-${l ?? 0}${t ? `-${t}` : ''}`;
}

/** One short line for a sport's draft today. */
export function dailyLine(s: DailySport): string {
  if (!s.available) return 'Opens once more cards are scanned';
  if (s.status === 'complete')
    return `${recordText(s.wins, s.losses, s.ties)}${s.rank ? ` · #${s.rank} of ${s.players}` : ''}`;
  if (s.status === 'drafting') return `Round ${s.picks + 1} of ${s.roundCount}`;
  return `${s.roundCount} picks · ${s.seasonGames}-game season`;
}
