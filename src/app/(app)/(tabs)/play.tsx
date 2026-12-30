import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LeagueIcon } from '../../../components/LeagueIcon';
import { teamOverall } from '../../../components/LineupParts';
import { ErrorText, Screen, TAB_BAR_SPACE, tabScroll, Title } from '../../../components/ui';
import { gameStatusLine, isOpen, needsYou } from '../../../lib/games';
import { useApi } from '../../../lib/hooks';
import { useMySports } from '../../../lib/sports';
import { colors, radius, space, themed } from '../../../lib/theme';
import { dailyLine, resetLine } from '../../../lib/daily';
import type { DailyOverview, Game, Lineup, PlayLeague } from '../../../lib/types';

function GameRow({ game }: { game: Game }) {
  const you = needsYou(game);
  const done = game.status === 'complete' && game.result;
  const tone = game.outcome === 'win' ? colors.green : game.outcome === 'loss' ? colors.red : you ? colors.gold : colors.textDim;
  const yours = done ? (game.yourSide === 'Home' ? game.result!.homeScore : game.result!.awayScore) : null;
  const theirs = done ? (game.yourSide === 'Home' ? game.result!.awayScore : game.result!.homeScore) : null;
  return (
    <Pressable onPress={() => router.push(`/game/${game.id}`)} style={({ pressed }) => [s.row, you && s.rowYou, pressed && { opacity: 0.8 }]}>
      <View style={[s.rowBar, { backgroundColor: tone }]} />
      <View style={s.league}>
        <LeagueIcon league={game.league} size={18} color={colors.gold} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.opp} numberOfLines={1}>
          vs {game.opponentName}
        </Text>
        <Text style={s.kind}>
          {game.type === 'lineup' ? 'Lineup game' : 'Draft Duel'} · {game.league}
        </Text>
        {!done ? <Text style={[s.status, { color: tone }]}>{gameStatusLine(game)}</Text> : null}
      </View>
      {done ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[s.result, { color: tone }]}>{game.outcome === 'win' ? 'W' : game.outcome === 'loss' ? 'L' : 'T'}</Text>
          <Text style={s.score}>
            {yours}-{theirs}
          </Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={you ? colors.gold : colors.textMuted} />
      )}
    </Pressable>
  );
}

/** One way to play, as a big tile. */
function ModeTile({
  icon,
  title,
  body,
  colorsFrom,
  onPress,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  colorsFrom: string;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      <LinearGradient colors={[colorsFrom, colors.surface]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.mode}>
        <View style={s.modeTop}>
          <View style={s.modeIcon}>
            <Ionicons name={icon} size={22} color={colors.bg} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.modeTitle}>{title}</Text>
            <Text style={s.modeBody}>{body}</Text>
          </View>
          <View style={s.modePlay}>
            <Text style={s.modePlayText}>Play</Text>
          </View>
        </View>
        {children}
      </LinearGradient>
    </Pressable>
  );
}

/** Today's Daily Draft for each of My sports, with where you stand in each. */
function DailyTile() {
  const { data } = useApi<DailyOverview>('/daily');
  const sports = data?.sports ?? [];
  return (
    <LinearGradient colors={['#231634', colors.surface]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.mode}>
      <View style={s.modeTop}>
        <View style={s.modeIcon}>
          <Ionicons name="calendar" size={22} color={colors.bg} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.modeTitle}>Daily Draft</Text>
          <Text style={s.modeBody}>Draft blind from every card on Binder League, then see how your team does over a season.</Text>
        </View>
      </View>
      <View style={{ gap: 8, marginTop: 14 }}>
        {sports.map((d) => {
          const done = d.status === 'complete';
          return (
            <Pressable
              key={d.league}
              onPress={() => router.push(`/daily/${d.league}`)}
              style={({ pressed }) => [s.dailyRow, pressed && { opacity: 0.8 }]}
            >
              <LeagueIcon league={d.league} size={16} color={d.available ? colors.gold : colors.textMuted} />
              <Text style={s.chipTitle}>{d.league}</Text>
              <Text style={[s.chipLine, { flex: 1 }, done && { color: colors.text, fontWeight: '800' }]} numberOfLines={1}>
                {dailyLine(d)}
              </Text>
              {d.available && !done ? (
                <View style={s.dailyGo}>
                  <Text style={s.modePlayText}>{d.status === 'drafting' ? 'Resume' : 'Draft'}</Text>
                </View>
              ) : (
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              )}
            </Pressable>
          );
        })}
      </View>
      {data ? <Text style={s.reset}>{resetLine(data.resetsAt)}</Text> : null}
    </LinearGradient>
  );
}

/** Your default lineup for one sport, small, inside the Lineup game tile. */
function TeamChip({ league }: { league: PlayLeague }) {
  const { data } = useApi<Lineup>(`/lineups/${league}`);
  const ovr = data ? teamOverall(data.starters.map((sl) => sl.playsToday)) : 0;
  return (
    <Pressable onPress={() => router.push(`/game/new?type=lineup&league=${league}`)} style={({ pressed }) => [s.chip, pressed && { opacity: 0.8 }]}>
      <LeagueIcon league={league} size={16} color={colors.gold} />
      <View style={{ flex: 1 }}>
        <Text style={s.chipTitle}>{league}</Text>
        <Text style={[s.chipLine, data && !data.ready && { color: colors.gold }]} numberOfLines={1}>
          {!data ? ' ' : data.ready ? `Team ${ovr} OVR` : 'Set your lineup'}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Play() {
  const mySports = useMySports();
  const { data, error, reload } = useApi<Game[]>('/games', 8000);
  const games = data ?? [];
  const open = games.filter(isOpen);
  const done = games.filter((g) => !isOpen(g)).slice(0, 20);
  const wins = games.filter((g) => g.outcome === 'win').length;
  const losses = games.filter((g) => g.outcome === 'loss').length;

  return (
    <Screen>
      <ScrollView
        {...tabScroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={colors.gold} />}
        contentContainerStyle={{ paddingBottom: space(10) + TAB_BAR_SPACE }}
      >
        <Title sub={wins || losses ? `Your record: ${wins}-${losses}` : 'Pick how you want to play. We play the game out from your cards.'}>Play</Title>

        <View style={{ gap: 12 }}>
          <DailyTile />
          <ModeTile
            icon="people"
            title="Lineup game"
            body="Your default lineup plays. Swap cards for one game if you want."
            colorsFrom="#2A2112"
            onPress={() => router.push('/game/new?type=lineup')}
          >
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
              {mySports.map((l) => (
                <TeamChip key={l} league={l} />
              ))}
            </View>
          </ModeTile>
          <ModeTile
            icon="shuffle"
            title="Draft Duel"
            body="Both sides bring cards, then you take turns drafting a team."
            colorsFrom="#14262A"
            onPress={() => router.push('/game/new?type=draft')}
          />
        </View>
        <ErrorText message={error} />

        {open.length ? (
          <>
            <Text style={s.section}>In progress</Text>
            <View style={{ gap: 8 }}>
              {open.map((g) => (
                <GameRow key={g.id} game={g} />
              ))}
            </View>
          </>
        ) : null}

        {done.length ? (
          <>
            <Text style={s.section}>Recent</Text>
            <View style={{ gap: 8 }}>
              {done.map((g) => (
                <GameRow key={g.id} game={g} />
              ))}
            </View>
          </>
        ) : null}

        {!games.length && data ? <Text style={s.emptyText}>No games yet. Your first one takes about a minute.</Text> : null}
      </ScrollView>
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  mode: { borderRadius: radius.lg, padding: space(4), borderWidth: 1, borderColor: colors.border },
  modeTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modeIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  modeTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  modeBody: { color: colors.textDim, marginTop: 3, lineHeight: 19, fontSize: 13 },
  modePlay: { backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  modePlayText: { color: colors.bg, fontWeight: '900' },
  chip: {
    flexBasis: '46%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: 'rgba(10,12,17,0.55)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipTitle: { color: colors.text, fontWeight: '900' },
  dailyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: 'rgba(10,12,17,0.55)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  dailyGo: { backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  reset: { color: colors.textMuted, fontSize: 12, marginTop: 10, textAlign: 'right' },
  chipLine: { color: colors.textDim, fontSize: 12, marginTop: 1 },
  section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 26, marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: space(3),
    paddingRight: space(4),
    paddingLeft: space(4) + 2,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  rowYou: { borderColor: colors.goldDeep },
  rowBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  league: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  opp: { color: colors.text, fontWeight: '800', fontSize: 16 },
  status: { marginTop: 2, fontWeight: '700', fontSize: 13 },
  kind: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  result: { fontWeight: '900', fontSize: 18 },
  score: { color: colors.textDim, fontWeight: '700', fontVariant: ['tabular-nums'] },
  emptyText: { color: colors.textDim, textAlign: 'center', marginTop: 28 },
}));
