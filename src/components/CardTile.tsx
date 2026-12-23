import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { mediaUrl } from '../lib/api';
import { CARD_RATIO, colors, radius, tierColor } from '../lib/theme';
import type { Card } from '../lib/types';
import { OverallBadge } from './ui';

export function cardSubtitle(c: Pick<Card, 'year' | 'brand' | 'setName' | 'parallel'>) {
  return [c.year, c.brand, c.setName, c.parallel].filter(Boolean).join(' · ');
}

export function rarityTags(c: Pick<Card, 'isRookie' | 'isAutograph' | 'isPatch' | 'printRun' | 'serialNumber'>) {
  const tags: string[] = [];
  if (c.isRookie) tags.push('RC');
  if (c.isAutograph) tags.push('AUTO');
  if (c.isPatch) tags.push('PATCH');
  if (c.printRun) tags.push(c.serialNumber ? `${c.serialNumber}/${c.printRun}` : `/${c.printRun}`);
  return tags;
}

export function CardTile({ card, width, onPress, selected }: { card: Card; width: number; onPress?: () => void; selected?: boolean }) {
  const height = width / CARD_RATIO;
  const frame = card.playable && card.ratingsReady ? tierColor(card.overall) : colors.border;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width, opacity: pressed ? 0.85 : 1 }]}>
      <View style={[s.card, { height, borderColor: selected ? colors.gold : frame, borderWidth: selected ? 3 : 1.5 }]}>
        <Image source={{ uri: mediaUrl(card.images.cropped) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        <LinearGradient colors={['transparent', 'rgba(5,6,9,0.92)']} style={s.shade} />
        {card.playable && card.ratingsReady ? (
          <View style={s.badge}>
            <OverallBadge overall={card.overall} size={34} />
          </View>
        ) : null}
        {!card.playable ? (
          <View style={s.unsupported}>
            <Text style={s.unsupportedText}>Game mode not supported yet</Text>
          </View>
        ) : null}
        <View style={s.footer}>
          <Text numberOfLines={1} style={s.name}>
            {card.playerName}
          </Text>
          <Text numberOfLines={1} style={s.meta}>
            {[card.position, card.year].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  badge: { position: 'absolute', top: 6, right: 6 },
  footer: { position: 'absolute', left: 8, right: 8, bottom: 8 },
  name: { color: colors.text, fontWeight: '800', fontSize: 13 },
  meta: { color: colors.textDim, fontSize: 11, marginTop: 1 },
  unsupported: { position: 'absolute', top: 6, left: 6, right: 6, backgroundColor: 'rgba(10,12,17,0.85)', borderRadius: 6, paddingVertical: 3, paddingHorizontal: 6 },
  unsupportedText: { color: colors.textDim, fontSize: 10, fontWeight: '700', textAlign: 'center' },
});
