import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CardTile } from '../../../components/CardTile';
import { LeagueIcon } from '../../../components/LeagueIcon';
import { teamOverall } from '../../../components/LineupParts';
import { Button, Empty, ErrorText, Screen, Segmented, TAB_BAR_SPACE, tabScroll, Title } from '../../../components/ui';
import { useApi } from '../../../lib/hooks';
import { useMySports } from '../../../lib/sports';
import { colors, radius, space, tierColor, themed } from '../../../lib/theme';
import { PLAY_LEAGUES, type Card, type CardLimit, type Lineup, type PlayLeague } from '../../../lib/types';

type Filter = 'all' | PlayLeague | 'OTHER';
type Sort = 'recent' | 'overall' | 'player';

const SORTS: { value: Sort; label: string }[] = [
  { value: 'recent', label: 'Newest' },
  { value: 'overall', label: 'Best' },
  { value: 'player', label: 'A to Z' },
];

export default function Binder() {
  const mySports = useMySports();
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const path = `/cards?sort=${sort}${filter === 'all' ? '' : `&league=${filter}`}`;
  const { data, error, loading, reload } = useApi<Card[]>(path);
  const { data: limit } = useApi<CardLimit>('/cards/limit');
  const { width } = useWindowDimensions();
  const cols = width > 700 ? 4 : 3;
  const gap = space(3);
  const tileW = (width - space(5) * 2 - gap * (cols - 1)) / cols;

  const stats = useMemo(() => {
    const cards = data ?? [];
    const playable = cards.filter((c) => c.playable && c.ratingsReady);
    const best = playable.reduce((m, c) => Math.max(m, c.overall), 0);
    return { count: cards.length, best };
  }, [data]);

  const total = limit?.count ?? stats.count;
  const countLine = limit?.limit != null ? `${total} / ${limit.limit} cards` : total ? `${total} card${total === 1 ? '' : 's'}` : '';
  const header = (
    <View>
      <Title sub={countLine ? `${countLine}${stats.best ? ` · best ${stats.best} OVR` : ''}` : undefined}>Your binder</Title>
      {limit?.full ? (
        <Text style={s.full}>Your binder is full. Premium will raise the limit when it arrives. Deleting a card frees a spot.</Text>
      ) : null}
      <Text style={s.lineupsLabel}>Default lineups</Text>
      <View style={s.lineups}>
        {mySports.map((l) => (
          <LineupCard key={l} league={l} />
        ))}
      </View>
      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          ...PLAY_LEAGUES.map((l) => ({ value: l, label: l })),
          { value: 'OTHER', label: 'Other' },
        ]}
      />
      <View style={s.sorts}>
        {SORTS.map((o) => (
          <Pressable key={o.value} onPress={() => setSort(o.value)} hitSlop={8}>
            <Text style={[s.sort, sort === o.value && s.sortOn]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      <ErrorText message={error} />
    </View>
  );

  return (
    <Screen contentStyle={{ paddingBottom: 0 }}>
      <FlatList
        {...tabScroll}
        data={data ?? []}
        key={cols}
        numColumns={cols}
        keyExtractor={(c) => c.id}
        columnWrapperStyle={{ gap }}
        contentContainerStyle={{ gap, paddingBottom: space(10) + TAB_BAR_SPACE }}
        ListHeaderComponent={header}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={colors.gold} />}
        renderItem={({ item }) => <CardTile card={item} width={tileW} onPress={() => router.push(`/card/${item.id}`)} />}
        ListEmptyComponent={
          loading ? undefined : (
            <Empty
              icon="albums-outline"
              title={filter === 'all' ? 'Your binder is empty' : 'Nothing here yet'}
              body={filter === 'all' ? 'Scan a card to add it. Every NFL, NBA, MLB and NHL card gets its own ratings.' : 'Cards you scan for this league show up here.'}
              action={<Button title="Scan a card" icon="scan" onPress={() => router.navigate('/scan')} />}
            />
          )
        }
      />
    </Screen>
  );
}

/** Your default lineup for one sport. Every lineup game starts with it. */
function LineupCard({ league }: { league: PlayLeague }) {
  const { data } = useApi<Lineup>(`/lineups/${league}`);
  const ovr = data ? teamOverall(data.starters.map((sl) => sl.playsToday)) : 0;
  const filled = data ? data.starters.filter((sl) => sl.playsToday).length : 0;
  return (
    <Pressable onPress={() => router.push(`/lineup/${league}`)} style={({ pressed }) => [s.lineup, pressed && { opacity: 0.85 }]}>
      <View style={s.lineupTop}>
        <LeagueIcon league={league} size={18} color={colors.gold} />
        <Text style={s.lineupTitle}>{league}</Text>
        {data?.ready ? <Text style={[s.lineupOvr, { color: tierColor(ovr) }]}>{ovr}</Text> : null}
      </View>
      <Text style={[s.lineupLine, data && !data.ready && { color: colors.gold }]} numberOfLines={1}>
        {!data ? ' ' : data.ready ? `${filled} of ${data.starters.length} spots set` : 'Tap to set it up'}
      </Text>
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  full: { color: colors.gold, marginTop: -4, marginBottom: 12, lineHeight: 19 },
  lineupsLabel: { color: colors.textDim, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  lineups: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  lineup: { flexBasis: '47%', flexGrow: 1, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 4 },
  lineupTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineupTitle: { color: colors.text, fontWeight: '900', fontSize: 16, flex: 1 },
  lineupOvr: { fontWeight: '900', fontSize: 18, fontVariant: ['tabular-nums'] },
  lineupLine: { color: colors.textMuted, fontSize: 12 },
  sorts: { flexDirection: 'row', gap: 18, marginTop: 14, marginBottom: 10 },
  sort: { color: colors.textMuted, fontWeight: '700', fontSize: 14 },
  sortOn: { color: colors.gold },
}));
