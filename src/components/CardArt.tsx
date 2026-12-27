import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { mediaUrl } from '../lib/api';
import { colors, tierColor, themed } from '../lib/theme';
import type { PoolCard } from '../lib/types';
import { initials } from './LineupParts';

/**
 * A card's picture in a game. When there's no photo (a walk-on, or a card whose owner deleted it), it draws clean
 * card art instead: the player's initials and position on the color of their rating.
 */
export function CardArt({ card, contain }: { card: Pick<PoolCard, 'image' | 'playerName' | 'position' | 'overall' | 'traits'>; contain?: boolean }) {
  if (card.image)
    return (
      <Image
        source={{ uri: mediaUrl(card.image) }}
        style={StyleSheet.absoluteFill}
        contentFit={(contain ?? !!card.traits?.gradeBadge) ? 'contain' : 'cover'}
      />
    );
  const tone = tierColor(card.overall);
  return (
    <LinearGradient colors={['#1E2433', '#0E1118']} style={[StyleSheet.absoluteFill, s.art]}>
      <View style={[s.ring, { borderColor: tone }]}>
        <Text style={[s.initials, { color: tone }]} adjustsFontSizeToFit numberOfLines={1}>
          {initials(card.playerName)}
        </Text>
      </View>
      <Text style={s.pos} numberOfLines={1}>
        {card.position}
      </Text>
    </LinearGradient>
  );
}

const s = themed(() => StyleSheet.create({
  art: { alignItems: 'center', justifyContent: 'center', gap: 6, padding: 4 },
  ring: { width: '62%', aspectRatio: 1, borderRadius: 999, borderWidth: 2, alignItems: 'center', justifyContent: 'center', maxWidth: 64 },
  initials: { fontWeight: '900', fontSize: 20, paddingHorizontal: 4 },
  pos: { color: colors.textMuted, fontWeight: '900', fontSize: 11, letterSpacing: 0.6 },
}));
