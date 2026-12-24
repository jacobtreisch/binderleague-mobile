import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, themed } from '../lib/theme';
import type { CardLimit } from '../lib/types';

/** Shown on the Scan tab when the binder has hit the free limit. */
export function BinderFull({ limit }: { limit: CardLimit }) {
  return (
    <View style={s.box}>
      <Ionicons name="albums" size={30} color={colors.gold} />
      <Text style={s.title}>Your binder is full</Text>
      <Text style={s.count}>
        {limit.count} / {limit.limit} cards
      </Text>
      <Text style={s.body}>
        Premium will raise the limit when it arrives. Until then, deleting a card from your binder frees a spot.
      </Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: 8,
    padding: 22,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(17,20,28,0.92)',
    borderWidth: 1,
    borderColor: colors.goldDeep,
    maxWidth: 340,
  },
  title: { color: colors.text, fontWeight: '800', fontSize: 18 },
  count: { color: colors.gold, fontWeight: '800', fontSize: 15 },
  body: { color: colors.textDim, textAlign: 'center', lineHeight: 20 },
}));
