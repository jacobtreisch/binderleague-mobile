import type { XpGain } from './types';

/**
 * Hands the XP from adding a card to the reveal screen. The confirm response carries it, but the reveal screen
 * loads the card again by id, so we keep the gain here for a moment instead of squeezing it into the route.
 */
const pending = new Map<string, XpGain>();

export function rememberGain(cardId: string, gain: XpGain | null | undefined) {
  if (gain && gain.gained > 0) pending.set(cardId, gain);
}

export function takeGain(cardId: string): XpGain | null {
  const g = pending.get(cardId) ?? null;
  pending.delete(cardId);
  return g;
}
