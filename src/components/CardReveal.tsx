import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { mediaUrl } from '../lib/api';
import { CARD_RATIO, colors, radius, tierColor, tierName, themed } from '../lib/theme';
import type { Card } from '../lib/types';
import { cardSubtitle } from './CardTile';
import { CountUp, RatingBars } from './RatingBars';
import { FoilShimmer, TIER_COLOR, TraitBadges } from './TraitBadges';

const FLIP_AT = 700;
const FLIP_MS = 700;
const STATS_AT = FLIP_AT + FLIP_MS + 250;

function Spark({ angle, distance, color, delay }: { angle: number; distance: number; color: string; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }));
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.15, 1], [0, 1, 0]),
    transform: [
      { translateX: Math.cos(angle) * distance * t.value },
      { translateY: Math.sin(angle) * distance * t.value },
      { scale: interpolate(t.value, [0, 1], [1.2, 0.3]) },
    ],
  }));
  return <Animated.View style={[s.spark, { backgroundColor: color }, style]} />;
}

/**
 * The moment a card joins the binder: the card drops in face down, flips over with a
 * shine, then its overall and ratings count up.
 */
export function CardReveal({ card }: { card: Card }) {
  const { width } = useWindowDimensions();
  const cardW = Math.min(width * 0.62, 280);
  const cardH = cardW / CARD_RATIO;
  const tier = card.traits?.tier;
  const rare = tier === 'legendary' || tier === 'epic';
  const color = rare ? TIER_COLOR[tier!] : card.playable && card.ratingsReady ? tierColor(card.overall) : colors.textDim;

  const enter = useSharedValue(0);
  const flip = useSharedValue(0);
  const shine = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    enter.value = withSpring(1, { damping: 14, stiffness: 120 });
    flip.value = withDelay(FLIP_AT, withTiming(1, { duration: FLIP_MS, easing: Easing.inOut(Easing.cubic) }));
    shine.value = withDelay(FLIP_AT + FLIP_MS - 100, withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }));
    glow.value = withDelay(FLIP_AT + FLIP_MS, withSequence(withRepeat(withSequence(withTiming(1, { duration: 1400 }), withTiming(0.4, { duration: 1400 })), 2), withTiming(0.7, { duration: 900 })));

    const timers = [
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}), FLIP_AT + FLIP_MS / 2),
      setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}), STATS_AT),
      ...(rare ? [setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), FLIP_AT + FLIP_MS + 120)] : []),
    ];
    return () => timers.forEach(clearTimeout);
  }, [enter, flip, shine, glow, rare]);

  const wrapStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: interpolate(enter.value, [0, 1], [60, 0]) }, { scale: interpolate(enter.value, [0, 1], [0.7, 1]) }],
  }));
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(flip.value, [0, 1], [0, 180])}deg` }],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(flip.value, [0, 1], [-180, 0])}deg` }],
  }));
  const shineStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(shine.value, [0, 1], [-cardW * 1.5, cardW * 1.5]) }, { rotate: '20deg' }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value * 0.55 }));

  const sparks = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        angle: (i / 18) * Math.PI * 2 + (i % 2) * 0.2,
        distance: cardW * (0.75 + (i % 3) * 0.15),
        delay: FLIP_AT + FLIP_MS - 50 + (i % 4) * 40,
      })),
    [cardW],
  );

  return (
    <View style={{ alignItems: 'center' }}>
      <Animated.View style={[{ width: cardW, height: cardH, marginTop: 8 }, wrapStyle]}>
        <Animated.View style={[s.glow, { backgroundColor: color, shadowColor: color, width: cardW, height: cardH }, glowStyle]} />
        <View style={s.sparkOrigin}>
          {sparks.map((p, i) => (
            <Spark key={i} {...p} color={i % 3 === 0 ? colors.text : color} />
          ))}
        </View>

        <Animated.View style={[s.face, { width: cardW, height: cardH }, backStyle]}>
          <LinearGradient colors={['#1E2433', '#0E1118']} style={[StyleSheet.absoluteFill, s.backFill]}>
            <View style={[s.backRing, { borderColor: colors.goldDeep }]}>
              <Text style={s.backMono}>BL</Text>
            </View>
            <Text style={s.backText}>BINDER LEAGUE</Text>
          </LinearGradient>
        </Animated.View>

        <Animated.View style={[s.face, { width: cardW, height: cardH, borderColor: color }, frontStyle]}>
          <Image source={{ uri: mediaUrl(card.images.cropped) }} style={StyleSheet.absoluteFill} contentFit={card.grade ? 'contain' : 'cover'} />
          <FoilShimmer tier={tier} play />
          <Animated.View style={[s.shine, { height: cardH * 2, top: -cardH / 2 }, shineStyle]}>
            <LinearGradient
              colors={['transparent', 'rgba(255,255,255,0.55)', 'transparent']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={{ flex: 1 }}
            />
          </Animated.View>
        </Animated.View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(STATS_AT - 150).duration(500)} style={{ alignItems: 'center', marginTop: 26 }}>
        <Text style={s.name}>{card.playerName}</Text>
        <Text style={s.subtitle}>{cardSubtitle(card)}</Text>
        <TraitBadges traits={card.traits} size="lg" style={{ marginTop: 10, justifyContent: 'center' }} />
      </Animated.View>

      {card.playable && card.ratingsReady ? (
        <>
          <Animated.View entering={FadeIn.delay(STATS_AT).duration(400)} style={s.overallRow}>
            <View style={[s.overallRing, { borderColor: color }]}>
              <CountUp to={card.overall} delay={STATS_AT} duration={900} style={[s.overall, { color }]} />
              <Text style={s.ovrLabel}>OVR</Text>
            </View>
            <View style={{ marginLeft: 14 }}>
              <Text style={[s.tier, { color }]}>{tierName(card.overall)}</Text>
              <Text style={s.position}>
                {card.positionName ?? card.position}
                {card.statsSeason ? ` · ${card.statsSeason} season` : ''}
              </Text>
              {card.boost > 0 ? <Text style={s.boost}>+{card.boost} rarity boost</Text> : null}
              {card.grade && card.grade.bonus > 0 ? <Text style={s.boost}>+{card.grade.bonus} for the {card.grade.badge}</Text> : null}
            </View>
          </Animated.View>
          <View style={{ alignSelf: 'stretch', marginTop: 20 }}>
            <RatingBars ratings={card.ratings} animate startDelay={STATS_AT + 400} />
          </View>
          {card.scoutingNote ? (
            <Animated.Text entering={FadeIn.delay(STATS_AT + 400 + card.ratings.length * 180 + 400)} style={s.note}>
              {card.scoutingNote}
            </Animated.Text>
          ) : null}
        </>
      ) : (
        <Animated.View entering={FadeIn.delay(STATS_AT)} style={s.unsupported}>
          <Text style={s.unsupportedTitle}>{card.playable ? 'Ratings are on the way' : 'Game mode not supported yet'}</Text>
          <Text style={s.unsupportedBody}>
            {card.playable
              ? "We couldn't finish this card's ratings just now. Open it again later and they'll be there."
              : "It's safe in your binder. NFL, NBA, MLB and NHL cards can play in games for now."}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  face: {
    position: 'absolute',
    borderRadius: radius.lg,
    overflow: 'hidden',
    backfaceVisibility: 'hidden',
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  backFill: { alignItems: 'center', justifyContent: 'center' },
  backRing: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  backMono: { color: colors.gold, fontSize: 38, fontWeight: '900', letterSpacing: -1 },
  backText: { color: colors.goldDeep, marginTop: 16, letterSpacing: 4, fontWeight: '800', fontSize: 12 },
  shine: { position: 'absolute', width: 90 },
  glow: {
    position: 'absolute',
    borderRadius: radius.lg,
    shadowOpacity: 1,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 0 },
    transform: [{ scale: 1.04 }],
  },
  sparkOrigin: { position: 'absolute', left: '50%', top: '50%' },
  spark: { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
  name: { color: colors.text, fontSize: 26, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: colors.textDim, marginTop: 4, textAlign: 'center' },
  overallRow: { flexDirection: 'row', alignItems: 'center', marginTop: 22 },
  overallRing: { width: 86, height: 86, borderRadius: 43, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgRaised },
  overall: { fontSize: 36, fontWeight: '900', marginBottom: -4 },
  ovrLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  tier: { fontSize: 22, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 },
  position: { color: colors.textDim, marginTop: 2 },
  boost: { color: colors.gold, marginTop: 4, fontWeight: '700', fontSize: 13 },
  note: { color: colors.textDim, marginTop: 18, fontStyle: 'italic', textAlign: 'center', lineHeight: 21 },
  unsupported: { marginTop: 24, padding: 16, borderRadius: radius.md, backgroundColor: colors.surface, alignSelf: 'stretch' },
  unsupportedTitle: { color: colors.text, fontWeight: '800', fontSize: 17, textAlign: 'center' },
  unsupportedBody: { color: colors.textDim, textAlign: 'center', marginTop: 6, lineHeight: 20 },
}));
