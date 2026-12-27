import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, themed } from '../lib/theme';
import type { Trophy, TrophyCase, TrophyTier } from '../lib/types';

export const TROPHY_TIER: Record<TrophyTier, [string, string]> = {
  bronze: ['#D9965B', '#7A4A22'],
  silver: ['#E3E7EE', '#7C8494'],
  gold: ['#F6D27A', '#B88A2E'],
  platinum: ['#C9F3FF', '#6FA9C9'],
};

type IconName = keyof typeof Ionicons.glyphMap;
const iconFor = (name: string): IconName => (name in Ionicons.glyphMap ? (name as IconName) : 'trophy');

/** A trophy's medal: shiny in its tier's colors once earned, greyed with a lock until then. */
export function TrophyBadge({ trophy, size = 56 }: { trophy: Trophy; size?: number }) {
  const [hi, lo] = TROPHY_TIER[trophy.tier] ?? TROPHY_TIER.bronze;
  if (!trophy.earned)
    return (
      <View style={[s.badge, s.locked, { width: size, height: size, borderRadius: size / 2 }]}>
        <Ionicons name={iconFor(trophy.icon)} size={size * 0.42} color={colors.textMuted} />
        <View style={[s.lock, { right: -2, bottom: -2 }]}>
          <Ionicons name="lock-closed" size={size * 0.2} color={colors.textDim} />
        </View>
      </View>
    );
  return (
    <LinearGradient colors={[hi, lo]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={[s.badge, { width: size, height: size, borderRadius: size / 2, shadowColor: hi }]}>
      <Ionicons name={iconFor(trophy.icon)} size={size * 0.44} color={colors.bg} />
    </LinearGradient>
  );
}

/** A small strip on the profile: how many are earned, the latest few, and a way into the full case. */
export function TrophyShelf({ data }: { data: TrophyCase | null }) {
  const earned = (data?.trophies ?? [])
    .filter((t) => t.earned)
    .sort((a, b) => (b.earnedAt ?? '').localeCompare(a.earnedAt ?? ''));
  const next = (data?.trophies ?? []).filter((t) => !t.earned).slice(0, 5 - Math.min(5, earned.length));
  const shelf = [...earned.slice(0, 5), ...next];
  return (
    <Pressable onPress={() => router.push('/trophies')} style={({ pressed }) => [s.shelf, pressed && { opacity: 0.85 }]}>
      <View style={s.shelfHead}>
        <Ionicons name="trophy" size={18} color={colors.gold} />
        <Text style={s.shelfTitle}>Trophy case</Text>
        <Text style={s.shelfCount}>{data ? `${data.earned} of ${data.total}` : ' '}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
      <View style={s.shelfRow}>
        {shelf.map((t) => (
          <TrophyBadge key={t.code} trophy={t} size={46} />
        ))}
      </View>
      <Text style={s.shelfLine}>
        {data && data.earned === 0 ? 'Every trophy starts locked. Win games and fill your binder to unlock them.' : 'Tap to see every challenge.'}
      </Text>
    </Pressable>
  );
}

/** One trophy in the case, with its challenge and either the date it was earned or how far along you are. */
export function TrophyTile({ trophy }: { trophy: Trophy }) {
  const date = trophy.earnedAt ? new Date(trophy.earnedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : null;
  const pct = trophy.target && trophy.progress != null ? Math.min(1, trophy.progress / trophy.target) : null;
  return (
    <View style={[s.tile, trophy.earned && s.tileOn]}>
      <TrophyBadge trophy={trophy} size={52} />
      <Text style={[s.tileName, !trophy.earned && { color: colors.textDim }]} numberOfLines={2}>
        {trophy.name}
      </Text>
      <Text style={s.tileChallenge} numberOfLines={3}>
        {trophy.challenge}
      </Text>
      {trophy.earned ? (
        <Text style={s.tileDate}>Earned {date}</Text>
      ) : pct != null ? (
        <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
          <View style={s.bar}>
            <View style={[s.barFill, { width: `${pct * 100}%` }]} />
          </View>
          <Text style={s.tileProgress}>
            {trophy.progress} of {trophy.target}
          </Text>
        </View>
      ) : (
        <Text style={s.tileLocked}>Locked</Text>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  locked: { backgroundColor: colors.surfaceHigh, borderWidth: 1, borderColor: colors.border, shadowOpacity: 0 },
  lock: { position: 'absolute', backgroundColor: colors.bgRaised, borderRadius: 999, padding: 3, borderWidth: 1, borderColor: colors.border },
  shelf: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 10 },
  shelfHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shelfTitle: { color: colors.text, fontWeight: '900', fontSize: 16, flex: 1 },
  shelfCount: { color: colors.gold, fontWeight: '800' },
  shelfRow: { flexDirection: 'row', gap: 10 },
  shelfLine: { color: colors.textMuted, fontSize: 12 },
  tile: { flex: 1, alignItems: 'center', padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 4 },
  tileOn: { borderColor: colors.goldDeep, backgroundColor: colors.goldTint },
  tileName: { color: colors.text, fontWeight: '900', fontSize: 14, textAlign: 'center', marginTop: 6 },
  tileChallenge: { color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 16 },
  tileDate: { color: colors.gold, fontSize: 11, fontWeight: '800', marginTop: 4 },
  tileLocked: { color: colors.textMuted, fontSize: 11, fontWeight: '700', marginTop: 4 },
  tileProgress: { color: colors.textDim, fontSize: 11, fontWeight: '700', textAlign: 'center', marginTop: 4 },
  bar: { height: 5, borderRadius: 3, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  barFill: { height: 5, backgroundColor: colors.gold },
}));
