import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { ComponentProps } from 'react';
import { colors, themed } from '../lib/theme';
import type { CardTraits, Tier } from '../lib/types';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** One look per trait, so a card reads the same in the binder, the draft, a lineup and a game. */
export const TRAIT_STYLE = {
  rookie: { color: '#5BD08A', icon: 'leaf' as IconName, label: 'RC' },
  numbered: { color: '#6EA8FE', icon: 'pricetag' as IconName, label: '#' },
  oneOfOne: { color: '#FF5E7E', icon: 'diamond' as IconName, label: '1/1' },
  auto: { color: '#E9B95C', icon: 'create' as IconName, label: 'AUTO' },
  patch: { color: '#B392F0', icon: 'shirt' as IconName, label: 'PATCH' },
  parallel: { color: '#4FD1C5', icon: 'color-palette' as IconName, label: '' },
  grade: { color: '#F5F2EA', icon: 'shield-checkmark' as IconName, label: '' },
} as const;

export const TIER_COLOR: Record<Tier, string> = {
  get common() {
    return colors.border;
  },
  rare: '#4FD1C5',
  epic: '#B392F0',
  legendary: '#FF9F5A',
};

export function isRare(t: CardTraits | null | undefined) {
  return !!t && (t.tier === 'legendary' || t.tier === 'epic');
}

type Badge = { key: string; text: string; color: string; icon: IconName; loud: boolean };

export function traitBadges(t: CardTraits, opts: { parallel?: boolean } = {}): Badge[] {
  const out: Badge[] = [];
  if (t.gradeBadge) {
    const gem = (t.grade ?? 0) >= 10;
    out.push({ key: 'grade', text: t.gradeBadge, color: gem ? '#FFD86B' : TRAIT_STYLE.grade.color, icon: TRAIT_STYLE.grade.icon, loud: gem });
  }
  if (t.printRun === 1) out.push({ key: 'num', text: '1/1', color: TRAIT_STYLE.oneOfOne.color, icon: TRAIT_STYLE.oneOfOne.icon, loud: true });
  else if (t.printRun)
    out.push({
      key: 'num',
      text: t.serialNumber ? `${t.serialNumber}/${t.printRun}` : `/${t.printRun}`,
      color: TRAIT_STYLE.numbered.color,
      icon: TRAIT_STYLE.numbered.icon,
      loud: t.printRun <= 25,
    });
  if (t.isAutograph && t.isPatch) out.push({ key: 'rpa', text: 'AUTO PATCH', color: TRAIT_STYLE.auto.color, icon: TRAIT_STYLE.auto.icon, loud: true });
  else {
    if (t.isAutograph) out.push({ key: 'auto', text: 'AUTO', color: TRAIT_STYLE.auto.color, icon: TRAIT_STYLE.auto.icon, loud: false });
    if (t.isPatch) out.push({ key: 'patch', text: 'PATCH', color: TRAIT_STYLE.patch.color, icon: TRAIT_STYLE.patch.icon, loud: false });
  }
  if (t.isRookie) out.push({ key: 'rc', text: 'RC', color: TRAIT_STYLE.rookie.color, icon: TRAIT_STYLE.rookie.icon, loud: false });
  if (opts.parallel !== false && t.parallel)
    out.push({ key: 'par', text: t.parallel.toUpperCase(), color: TRAIT_STYLE.parallel.color, icon: TRAIT_STYLE.parallel.icon, loud: false });
  return out;
}

/**
 * The card's special traits as small badges. `size="lg"` is for the draft screen and the card page, `sm` sits on a
 * card picture, `xs` fits in a play-by-play line.
 */
export function TraitBadges({
  traits,
  size = 'sm',
  max,
  parallel = true,
  style,
}: {
  traits: CardTraits | null | undefined;
  size?: 'xs' | 'sm' | 'lg';
  max?: number;
  parallel?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  if (!traits) return null;
  let list = traitBadges(traits, { parallel });
  if (!list.length) return null;
  const extra = max && list.length > max ? list.length - max : 0;
  if (extra) list = list.slice(0, max);
  const fs = size === 'lg' ? 12 : size === 'sm' ? 9.5 : 8.5;
  const pad = size === 'lg' ? 8 : 5;
  return (
    <View style={[s.row, { gap: size === 'lg' ? 6 : 3 }, style]}>
      {list.map((b) => (
        <View
          key={b.key}
          style={[
            s.badge,
            { paddingHorizontal: pad, paddingVertical: size === 'lg' ? 4 : 2, borderColor: b.color },
            b.loud ? { backgroundColor: b.color } : { backgroundColor: 'rgba(10,12,17,0.82)' },
          ]}
        >
          {size === 'lg' ? <Ionicons name={b.icon} size={12} color={b.loud ? colors.bg : b.color} style={{ marginRight: 4 }} /> : null}
          <Text numberOfLines={1} style={{ color: b.loud ? colors.bg : b.color, fontSize: fs, fontWeight: '900', letterSpacing: 0.4 }}>
            {b.text}
          </Text>
        </View>
      ))}
      {extra ? (
        <View style={[s.badge, { paddingHorizontal: pad, paddingVertical: 2, borderColor: colors.border, backgroundColor: 'rgba(10,12,17,0.82)' }]}>
          <Text style={{ color: colors.textDim, fontSize: fs, fontWeight: '900' }}>+{extra}</Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Foil on a rare card. By default it's a still sheen, so cards in the binder, lineups and drafts stay calm.
 * `play` sweeps the light across once, for the reveal and for big moments in a game. Common cards get nothing, and
 * Reduce Motion keeps it still.
 */
export function FoilShimmer({ tier, play = false }: { tier: Tier | undefined; play?: boolean }) {
  const reduce = useReducedMotion();
  const rare = tier === 'legendary' || tier === 'epic';
  const moving = play && rare && !reduce;
  const x = useSharedValue(moving ? -1 : 0.15);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!moving) return;
    x.value = -1;
    x.value = withTiming(0.15, { duration: tier === 'legendary' ? 1500 : 1900, easing: Easing.out(Easing.cubic) });
  }, [moving, tier, x]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * w * 1.1 }, { rotate: '18deg' }] }));
  if (!rare) return null;
  return (
    <View pointerEvents="none" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Animated.View style={[s.sheen, st]}>
        <LinearGradient
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          colors={['transparent', tier === 'legendary' ? 'rgba(255,214,150,0.22)' : 'rgba(200,180,255,0.16)', 'transparent']}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

/** What each trait adds to the rating, for the card page. */
export function BoostList({ traits, boost }: { traits: CardTraits; boost: number }) {
  if (!traits.boosts.length) return null;
  const rarity = traits.boosts.filter((b) => b.trait !== 'grade');
  const grade = traits.boosts.find((b) => b.trait === 'grade');
  return (
    <View style={{ gap: 6 }}>
      {rarity.map((b) => (
        <BoostRow key={b.trait} trait={b.trait} label={b.label} value={b.value} />
      ))}
      {traits.boostCapped ? <Text style={s.capped}>Rarity extras top out at +{boost}, so this card gets +{boost} in total.</Text> : null}
      {grade ? <BoostRow trait="grade" label={grade.label} value={grade.value} /> : null}
    </View>
  );
}

function BoostRow({ trait, label, value }: { trait: string; label: string; value: number }) {
  const st =
    trait === 'rookie' ? TRAIT_STYLE.rookie : trait === 'auto' ? TRAIT_STYLE.auto : trait === 'patch' ? TRAIT_STYLE.patch : trait === 'numbered' ? TRAIT_STYLE.numbered : TRAIT_STYLE.grade;
  return (
    <View style={s.boostRow}>
      <View style={[s.boostIcon, { borderColor: st.color }]}>
        <Ionicons name={st.icon} size={13} color={st.color} />
      </View>
      <Text style={s.boostLabel}>{label}</Text>
      <Text style={[s.boostValue, { color: value > 0 ? colors.green : colors.textMuted }]}>{value > 0 ? `+${value}` : '0'}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6 },
  sheen: { position: 'absolute', top: '-30%', bottom: '-30%', width: '45%', left: '28%' },
  boostRow: { flexDirection: 'row', alignItems: 'center' },
  boostIcon: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  boostLabel: { color: colors.text, flex: 1, fontWeight: '600' },
  boostValue: { fontWeight: '900', fontSize: 15 },
  capped: { color: colors.textMuted, fontSize: 12, marginLeft: 34 },
}));
