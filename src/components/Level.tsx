import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import { colors, radius, space } from '../lib/theme';
import type { Level, XpGain } from '../lib/types';

/** Level badge with a progress bar toward the next level. */
export function LevelBar({ level, compact }: { level: Level; compact?: boolean }) {
  const pct = level.maxLevel || level.xpForNextLevel <= 0 ? 1 : Math.min(1, level.xpIntoLevel / level.xpForNextLevel);
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withDelay(150, withTiming(pct, { duration: 700 }));
  }, [pct, fill]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  return (
    <View style={{ gap: 8 }}>
      <View style={s.row}>
        <View style={s.badge}>
          <Text style={s.badgeText}>{level.level}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Level {level.level}</Text>
          {!compact ? (
            <Text style={s.sub}>
              {level.maxLevel ? `Top level · ${level.xp.toLocaleString()} XP` : `${level.xpIntoLevel} / ${level.xpForNextLevel} XP to level ${level.level + 1}`}
            </Text>
          ) : null}
        </View>
        <Text style={s.total}>{level.xp.toLocaleString()} XP</Text>
      </View>
      <View style={s.track}>
        <Animated.View style={[s.fill, fillStyle]} />
      </View>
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

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#221C10', borderWidth: 2, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }] },
  badgeText: { color: colors.gold, fontWeight: '900', fontSize: 16, transform: [{ rotate: '-45deg' }] },
  title: { color: colors.text, fontWeight: '800', fontSize: 16 },
  sub: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  total: { color: colors.textDim, fontWeight: '700', fontSize: 13 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.gold },
  burst: { padding: space(4), borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.goldDeep },
  burstHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  burstXp: { color: colors.gold, fontWeight: '900', fontSize: 22 },
  burstWhy: { color: colors.textDim, marginTop: 4, lineHeight: 19 },
  levelUp: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, alignSelf: 'flex-start', backgroundColor: colors.gold, paddingHorizontal: space(3), paddingVertical: 8, borderRadius: 999 },
  levelUpText: { color: colors.bg, fontWeight: '900' },
});
