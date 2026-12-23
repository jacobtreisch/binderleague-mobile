import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, ErrorText, Screen, TAB_BAR_SPACE, tabScroll, Title } from '../../../components/ui';
import { gameStatusLine, isOpen, needsYou } from '../../../lib/games';
import { useApi } from '../../../lib/hooks';
import { colors, radius, space } from '../../../lib/theme';
import type { Game, Lineup } from '../../../lib/types';

function GameRow({ game }: { game: Game }) {
  const you = needsYou(game);
  const color = game.outcome === 'win' ? colors.green : game.outcome === 'loss' ? colors.red : you ? colors.gold : colors.textDim;
  return (
    <Pressable onPress={() => router.push(`/game/${game.id}`)} style={({ pressed }) => [s.row, you && s.rowYou, pressed && { opacity: 0.8 }]}>
      <View style={s.league}>
        <Ionicons name={game.league === 'NFL' ? 'american-football' : 'basketball'} size={20} color={colors.gold} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.opp}>vs {game.opponentName}</Text>
        <Text style={s.kind}>{game.type === 'lineup' ? 'Lineup game' : 'Draft Duel'}</Text>
        <Text style={[s.status, { color }]}>{gameStatusLine(game)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function LineupRow({ league }: { league: 'NFL' | 'NBA' }) {
  const { data } = useApi<Lineup>(`/lineups/${league}`);
  const filled = data ? data.starters.filter((sl) => sl.card).length : 0;
  const line = !data
    ? ' '
    : data.ready
      ? `${filled} of ${data.starters.length} starters · ${data.bench.length} on the bench`
      : `Needs ${data.minPlayers} cards to play · ${data.readyPlayers} set`;
  return (
    <Pressable onPress={() => router.push(`/lineup/${league}`)} style={({ pressed }) => [s.lineup, pressed && { opacity: 0.8 }]}>
      <Ionicons name={league === 'NFL' ? 'american-football' : 'basketball'} size={20} color={colors.gold} />
      <Text style={s.lineupTitle}>{league}</Text>
      <Text style={[s.lineupLine, data?.ready && { color: colors.green }]} numberOfLines={2}>
        {line}
      </Text>
    </Pressable>
  );
}

export default function Play() {
  const { data, error, reload } = useApi<Game[]>('/games', 8000);
  const games = data ?? [];
  const open = games.filter(isOpen);
  const done = games.filter((g) => !isOpen(g)).slice(0, 20);

  return (
    <Screen>
      <ScrollView
        {...tabScroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={colors.gold} />}
        contentContainerStyle={{ paddingBottom: space(10) + TAB_BAR_SPACE }}
      >
        <Title sub="Play your saved lineup, or draft a team from both binders. Then we play the game out.">Play</Title>
        <Pressable onPress={() => router.push('/game/new')}>
          <LinearGradient colors={['#2A2112', '#161A24']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
            <View style={{ flex: 1 }}>
              <Text style={s.heroTitle}>Start a game</Text>
              <Text style={s.heroBody}>Lineup game or Draft Duel, against the Binder Bot or a friend.</Text>
            </View>
            <View style={s.heroIcon}>
              <Ionicons name="flash" size={26} color={colors.bg} />
            </View>
          </LinearGradient>
        </Pressable>
        <ErrorText message={error} />

        <Text style={s.section}>Your lineups</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <LineupRow league="NFL" />
          <LineupRow league="NBA" />
        </View>

        {open.length ? (
          <>
            <Text style={s.section}>In progress</Text>
            <View style={{ gap: 10 }}>
              {open.map((g) => (
                <GameRow key={g.id} game={g} />
              ))}
            </View>
          </>
        ) : null}

        {done.length ? (
          <>
            <Text style={s.section}>Recent</Text>
            <View style={{ gap: 10 }}>
              {done.map((g) => (
                <GameRow key={g.id} game={g} />
              ))}
            </View>
          </>
        ) : null}

        {!games.length && data ? (
          <View style={{ marginTop: 28 }}>
            <Text style={s.emptyText}>No games yet. Your first one takes about a minute.</Text>
            <Button title="New game" icon="add" kind="secondary" onPress={() => router.push('/game/new')} style={{ marginTop: 14 }} />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space(5), flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.goldDeep },
  heroTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  heroBody: { color: colors.textDim, marginTop: 4, lineHeight: 20 },
  heroIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 26, marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space(4),
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowYou: { borderColor: colors.goldDeep },
  league: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  opp: { color: colors.text, fontWeight: '800', fontSize: 16 },
  status: { marginTop: 2, fontWeight: '600' },
  kind: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  lineup: { flex: 1, padding: space(4), borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 6 },
  lineupTitle: { color: colors.text, fontWeight: '900', fontSize: 17 },
  lineupLine: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  emptyText: { color: colors.textDim, textAlign: 'center' },
});
