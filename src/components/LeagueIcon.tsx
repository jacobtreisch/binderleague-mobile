import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import type { PlayLeague } from '../lib/types';

/** The ball (or puck) for a league. Hockey has no Ionicon, so it uses Material Community's sticks. */
export function LeagueIcon({ league, size, color }: { league: PlayLeague | string; size: number; color: string }) {
  switch (league) {
    case 'NHL':
      return <MaterialCommunityIcons name="hockey-sticks" size={size} color={color} />;
    case 'MLB':
      return <Ionicons name="baseball" size={size} color={color} />;
    case 'NBA':
      return <Ionicons name="basketball" size={size} color={color} />;
    default:
      return <Ionicons name="american-football" size={size} color={color} />;
  }
}
