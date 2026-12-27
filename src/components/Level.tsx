import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import { colors, radius, space, themed } from '../lib/theme';
import type { Level, XpGain } from '../lib/types';

/** The level number in a ring of the theme's XP colors. */
export function LevelBadge({ level, size = 52 }: { level: number; size?: number }) {
  const ring = Math.max(3, Math.round(size / 14));
  return (
    <LinearGradient colors={colors.xp} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ width: size, height: size, borderRadius: size / 2, padding: ring }}>
      <View style={[s.badgeInner, { borderRadius: (size - ring * 2) / 2 }]}>
        <Text style={[s.badgeLabel, { fontSize: Math.max(8, size * 0.17) }]}>LVL</Text>
        <Text style={[s.badgeText, { fontSize: size * (level >= 10 ? 0.36 : 0.42), lineHeight: size * 0.46 }]}>{level}</Text>
      </View>
    </LinearGradient>
  );
}

/** Level badge with a progress bar toward the next level. */
export function LevelBar({ level, compact }: { level: Level; compact?: boolean }) {
  const pct = level.maxLevel || level.xpForNextLevel <= 0 ? 1 : Math.min(1, level.xpIntoLevel / level.xpForNextLevel);
  const fill = useSharedValue(0);
  const [trackW, setTrackW] = useState(0);
  useEffect(() => {
    fill.value = withDelay(150, withTiming(pct, { duration: 800 }));
  }, [pct, fill]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${Math.max(fill.value > 0 ? 0.04 : 0, fill.value) * 100}%` }));
  const toGo = Math.max(0, level.xpForNextLevel - level.xpIntoLevel);

  return (
    <View style={{ gap: 12 }}>
      <View style={s.row}>
        <LevelBadge level={level.level} size={compact ? 42 : 52} />
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Level {level.level}</Text>
          {!compact ? (
            <Text style={s.sub}>{level.maxLevel ? 'Top level reached' : `${toGo.toLocaleString()} XP to level ${level.level + 1}`}</Text>
          ) : null}
        </View>
        <View style={s.totalChip}>
          <Ionicons name="flash" size={12} color={colors.xp[1]} />
          <Text style={s.total}>{level.xp.toLocaleString()} XP</Text>
        </View>
      </View>
      <View style={s.track} onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}>
        <Animated.View style={[s.fill, fillStyle]}>
          <LinearGradient colors={colors.xp} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[s.fillGradient, { width: trackW || '100%' }]} />
          <View style={s.shine} />
        </Animated.View>
      </View>
      {!compact && !level.maxLevel ? (
        <View style={s.ends}>
          <Text style={s.endText}>
            {level.xpIntoLevel.toLocaleString()} / {level.xpForNextLevel.toLocaleString()} XP
          </Text>
          <Text style={s.endText}>Level {level.level + 1}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** "+35 XP" with the reasons, and a level-up moment when the gain crossed a level. */
export function XpBurst({ gain, delay = 0 }: { gain: XpGain; delay?: number }) {
  useEffect(() => {
    if (!gain.leveledUp) return;
    const t = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}), delay + 300);
    return () => clearTimeout(t);
  }, [gain.leveledUp, delay]);

  return (
    <Animated.View entering={FadeInDown.delay(delay).springify()} style={s.burst}>
      <View style={s.burstHead}>
        <Ionicons name="sparkles" size={18} color={colors.gold} />
        <Text style={s.burstXp}>+{gain.gained} XP</Text>
      </View>
      {gain.reasons.length ? <Text style={s.burstWhy}>{gain.reasons.join(' · ')}</Text> : null}
      {gain.leveledUp ? (
        <Animated.View entering={ZoomIn.delay(delay + 250).springify()} style={s.levelUp}>
          <Ionicons name="arrow-up-circle" size={22} color={colors.bg} />
          <Text style={s.levelUpText}>Level up! You're level {gain.level.level}</Text>
        </Animated.View>
      ) : null}
      <View style={{ marginTop: 12 }}>
        <LevelBar level={gain.level} />
      </View>
    </Animated.View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badgeInner: { flex: 1, backgroundColor: colors.bgRaised, alignItems: 'center', justifyContent: 'center' },
  badgeLabel: { color: colors.textMuted, fontWeight: '800', letterSpacing: 1, marginBottom: -2 },
  badgeText: { color: colors.text, fontWeight: '900' },
  title: { color: colors.text, fontWeight: '800', fontSize: 18 },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  totalChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.surfaceHigh },
  total: { color: colors.text, fontWeight: '800', fontSize: 12 },
  track: { height: 14, borderRadius: 7, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 7, overflow: 'hidden' },
  fillGradient: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  shine: { position: 'absolute', top: 1, left: 4, right: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)' },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  endText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  burst: { padding: space(4), borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.goldDeep },
  burstHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  burstXp: { color: colors.gold, fontWeight: '900', fontSize: 22 },
  burstWhy: { color: colors.textDim, marginTop: 4, lineHeight: 19 },
  levelUp: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, alignSelf: 'flex-start', backgroundColor: colors.gold, paddingHorizontal: space(3), paddingVertical: 8, borderRadius: 999 },
  levelUpText: { color: colors.bg, fontWeight: '900' },
}));
