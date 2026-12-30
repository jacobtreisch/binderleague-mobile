import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LeagueIcon } from '../../components/LeagueIcon';
import { Button, ErrorText, Screen } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { SPORT_NAMES, sportsOf } from '../../lib/sports';
import { colors, radius, space, themed } from '../../lib/theme';
import { PLAY_LEAGUES, type PlayLeague, type User } from '../../lib/types';

/**
 * My sports: which sports they have cards for. Shown once right after sign-up (welcome=1, with Skip), and from the
 * You tab any time. Lineups, games, daily drafts and trophies show only these; the binder still shows every card.
 */
export default function MySports() {
  const { welcome } = useLocalSearchParams<{ welcome?: string }>();
  const isWelcome = welcome === '1';
  const { user, setUser, finishWelcome } = useAuth();
  const [picked, setPicked] = useState<Set<PlayLeague>>(() => new Set(sportsOf(user)));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (l: PlayLeague) => {
    Haptics.selectionAsync().catch(() => {});
    setError(null);
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(l)) next.delete(l);
      else next.add(l);
      return next;
    });
  };

  const done = () => {
    finishWelcome();
    if (isWelcome) router.replace('/binder');
    else router.back();
  };

  const save = async () => {
    if (!picked.size) return setError('Pick at least one sport.');
    setBusy(true);
    setError(null);
    try {
      const me = await api<User>('/me/sports', { method: 'PUT', body: { sports: PLAY_LEAGUES.filter((l) => picked.has(l)) } });
      setUser(me);
      done();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll edges={isWelcome ? ['top', 'bottom'] : ['bottom']} contentStyle={isWelcome ? { flexGrow: 1, justifyContent: 'center' } : undefined}>
      {isWelcome ? <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} /> : null}
      <Text style={s.title}>Which sports do you have cards for?</Text>
      <Text style={s.sub}>
        We'll show lineups, games and the Daily Draft for these. Your binder still keeps every card, and you can change this any time on the You tab.
      </Text>

      <View style={s.grid}>
        {PLAY_LEAGUES.map((l) => {
          const on = picked.has(l);
          return (
            <Pressable key={l} onPress={() => toggle(l)} style={({ pressed }) => [s.tile, on && s.tileOn, pressed && { opacity: 0.85 }]}>
              <View style={s.check}>
                <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? colors.gold : colors.textMuted} />
              </View>
              <LeagueIcon league={l} size={34} color={on ? colors.gold : colors.textMuted} />
              <Text style={[s.league, on && { color: colors.text }]}>{l}</Text>
              <Text style={s.sport}>{SPORT_NAMES[l]}</Text>
            </Pressable>
          );
        })}
      </View>

      <ErrorText message={error} />
      <Button title={isWelcome ? 'Continue' : 'Save'} onPress={save} loading={busy} style={{ marginTop: 8 }} />
      {isWelcome ? (
        <Pressable onPress={done} hitSlop={10} style={{ marginTop: 18 }}>
          <Text style={s.skip}>Skip, keep all four</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const s = themed(() =>
  StyleSheet.create({
    title: { color: colors.text, fontSize: 26, fontWeight: '900', textAlign: 'center', marginTop: space(2) },
    sub: { color: colors.textDim, textAlign: 'center', marginTop: 10, lineHeight: 20 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 26, marginBottom: 12 },
    tile: {
      flexBasis: '46%',
      flexGrow: 1,
      alignItems: 'center',
      gap: 6,
      paddingVertical: space(5),
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    tileOn: { borderColor: colors.gold, backgroundColor: colors.surfaceHigh },
    check: { position: 'absolute', top: 10, right: 10 },
    league: { color: colors.textDim, fontWeight: '900', fontSize: 20, marginTop: 4 },
    sport: { color: colors.textMuted, fontSize: 13 },
    skip: { color: colors.textDim, textAlign: 'center', fontWeight: '700' },
  }),
);
