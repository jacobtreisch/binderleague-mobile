import type { Chemistry, ChemistryLink } from './types';

/** Same rules as the server, so swaps for one game show their chemistry before you play. */
export const CHEM_PLAYER_MAX = 3;
export const CHEM_TEAM_MAX = 10;

const teamKey = (t: string | null | undefined) => {
  const v = (t ?? '').trim();
  return v.length ? v : null;
};
const yearKey = (y: string | null | undefined) => (y ?? '').match(/(19|20)\d{2}/)?.[0] ?? null;

export function chemistryFor(players: { team?: string | null; year?: string | null }[]): Chemistry {
  const bonus = players.map(() => 0);
  const links: ChemistryLink[] = [];
  const group = (kind: 'team' | 'year', key: (p: (typeof players)[number]) => string | null, text: (v: string, n: number) => string) => {
    const groups = new Map<string, { value: string; idx: number[] }>();
    players.forEach((p, i) => {
      const k = key(p);
      if (!k) return;
      const g = groups.get(k.toLowerCase()) ?? { value: k, idx: [] };
      g.idx.push(i);
      groups.set(k.toLowerCase(), g);
    });
    [...groups.values()]
      .filter((g) => g.idx.length >= 2)
      .sort((a, b) => b.idx.length - a.idx.length)
      .forEach((g) => {
        const each = g.idx.length >= 3 ? 2 : 1;
        g.idx.forEach((i) => (bonus[i] += each));
        links.push({ kind, value: g.value, count: g.idx.length, bonus: each, text: text(g.value, g.idx.length) });
      });
  };
  group('team', (p) => teamKey(p.team), (t, n) => `${n} from the ${t}`);
  group('year', (p) => yearKey(p.year), (y, n) => `${n} from ${y}`);
  const capped = bonus.map((b) => Math.min(CHEM_PLAYER_MAX, b));
  while (capped.reduce((a, b) => a + b, 0) > CHEM_TEAM_MAX) {
    const i = capped.indexOf(Math.max(...capped));
    capped[i]--;
  }
  return { total: capped.reduce((a, b) => a + b, 0), links, bonus: capped };
}
