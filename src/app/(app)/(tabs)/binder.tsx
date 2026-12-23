import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CardTile } from '../../../components/CardTile';
import { Button, Empty, ErrorText, Screen, Segmented, TAB_BAR_SPACE, tabScroll, Title } from '../../../components/ui';
import { useApi } from '../../../lib/hooks';
import { colors, space } from '../../../lib/theme';
import type { Card } from '../../../lib/types';

type Filter = 'all' | 'NFL' | 'NBA' | 'OTHER';
type Sort = 'recent' | 'overall' | 'player';

const SORTS: { value: Sort; label: string }[] = [
  { value: 'recent', label: 'Newest' },
  { value: 'overall', label: 'Best' },
  { value: 'player', label: 'A to Z' },
];

export default function Binder() {
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const path = `/cards?sort=${sort}${filter === 'all' ? '' : `&league=${filter}`}`;
  const { data, error, loading, reload } = useApi<Card[]>(path);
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

  const header = (
    <View>
      <Title sub={stats.count ? `${stats.count} card${stats.count === 1 ? '' : 's'}${stats.best ? ` · best ${stats.best} OVR` : ''}` : undefined}>
        Your binder
      </Title>
      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'NFL', label: 'NFL' },
          { value: 'NBA', label: 'NBA' },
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
              body={filter === 'all' ? 'Scan a card to add it. Every NFL and NBA card gets its own ratings.' : 'Cards you scan for this league show up here.'}
              action={<Button title="Scan a card" icon="scan" onPress={() => router.navigate('/scan')} />}
            />
          )
        }
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  sorts: { flexDirection: 'row', gap: 18, marginTop: 14, marginBottom: 10 },
  sort: { color: colors.textMuted, fontWeight: '700', fontSize: 14 },
  sortOn: { color: colors.gold },
});
