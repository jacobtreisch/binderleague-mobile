import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TrophyTile } from '../../components/Trophies';
import { ErrorText, Screen, Segmented } from '../../components/ui';
import { useApi } from '../../lib/hooks';
import { colors, space, themed } from '../../lib/theme';
import type { Trophy, TrophyCase } from '../../lib/types';

type Show = 'all' | 'earned' | 'locked';

/**
 * Every trophy: locked ones show their challenge (and progress for counts), earned ones the date.
 * They're grouped the way the server lists them: wins, your cards, your binder, then each sport.
 */
export default function TrophiesScreen() {
  const { data, error, reload } = useApi<TrophyCase>('/me/trophies');
  const [show, setShow] = useState<Show>('all');

  const groups = useMemo(() => {
    const out: { name: string; items: Trophy[] }[] = [];
    for (const t of data?.trophies ?? []) {
      if (show === 'earned' && !t.earned) continue;
      if (show === 'locked' && t.earned) continue;
      const g = out.find((x) => x.name === t.group) ?? out[out.push({ name: t.group, items: [] }) - 1];
      g.items.push(t);
    }
    return out;
  }, [data, show]);

  return (
    <Screen edges={['bottom']} contentStyle={{ paddingBottom: 0 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: space(12) }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={colors.gold} />}
      >
        <Text style={s.count}>{data ? `${data.earned} of ${data.total} earned` : ' '}</Text>
        <Segmented<Show>
          value={show}
          onChange={setShow}
          options={[
            { value: 'all', label: 'All' },
            { value: 'earned', label: 'Earned' },
            { value: 'locked', label: 'Locked' },
          ]}
        />
        <ErrorText message={error} />
        {groups.map((g) => (
          <View key={g.name}>
            <Text style={s.group}>{g.name}</Text>
            <View style={s.grid}>
              {g.items.map((t) => (
                <View key={t.code} style={s.cell}>
                  <TrophyTile trophy={t} />
                </View>
              ))}
            </View>
          </View>
        ))}
        {data && !groups.length ? <Text style={s.empty}>{show === 'earned' ? 'No trophies yet. Win a game to earn your first.' : 'You have every trophy.'}</Text> : null}
      </ScrollView>
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  count: { color: colors.gold, fontWeight: '800', marginTop: space(3), marginBottom: 12 },
  group: { color: colors.textDim, fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 22, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: '31%', flexGrow: 1, maxWidth: '33%' },
  empty: { color: colors.textMuted, marginTop: 24, textAlign: 'center' },
}));
