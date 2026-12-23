/**
 * How each sport names its periods. Feed periods are quarters (NFL, NBA: 5+ is overtime), periods (NHL: 4 is
 * overtime, 5 the shootout) or half-innings (MLB: 1 is the top of the 1st, 2 the bottom of the 1st).
 */
export function periodName(league: string, p: number, short = false): string {
  switch (league) {
    case 'MLB': {
      const inning = Math.ceil(p / 2);
      const top = p % 2 === 1;
      return short ? `${top ? 'T' : 'B'}${inning}` : `${top ? 'Top' : 'Bot'} ${ordinal(inning)}`;
    }
    case 'NHL':
      return p <= 3 ? `P${p}` : p === 4 ? 'OT' : 'SO';
    default:
      return p <= 4 ? `Q${p}` : p === 5 ? 'OT' : `${p - 4}OT`;
  }
}

/** Baseball has no clock, and neither does a shootout. */
export function hasClock(league: string, p: number) {
  return league !== 'MLB' && !(league === 'NHL' && p >= 5);
}

/** Box score column labels for a game with this many periods (innings for MLB). */
export function boxColumns(league: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const p = i + 1;
    if (league === 'MLB') return String(p);
    if (league === 'NHL') return p <= 3 ? String(p) : p === 4 ? 'OT' : 'SO';
    return p <= 4 ? `Q${p}` : p === 5 ? 'OT' : `${p - 4}OT`;
  });
}

export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}
