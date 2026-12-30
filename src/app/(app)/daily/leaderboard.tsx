import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../../../components/Avatar';
import { Button, Empty, ErrorText, Screen, Segmented } from '../../../components/ui';
import { recordText } from '../../../lib/daily';
import { useApi } from '../../../lib/hooks';
import { useMySports } from '../../../lib/sports';
import { colors, radius, space, themed } from '../../../lib/theme';
import { asPlayLeague, PLAY_LEAGUES, type Leaderboard, type LeaderRow, type PlayLeague } from '../../../lib/types';

function Row({ row }: { row: LeaderRow }) {
  const medal = row.rank === 1 ? colors.gold : row.rank === 2 ? '#C9D1DE' : row.rank === 3 ? '#D08B5B' : null;
  return (
    <View style={[s.row, row.isMe && s.rowMe]}>
      <Text style={[s.rank, medal ? { color: medal } : null]}>{row.rank}</Text>
      <Avatar name={row.user.displayName} url={row.user.avatarUrl} size={34} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.name} numberOfLines={1}>
          {row.isMe ? 'You' : row.user.displayName}
        </Text>
        <Text style={s.handle} numberOfLines={1}>
          @{row.user.username}
        </Text>
      </View>
      <Text style={s.record}>{recordText(row.wins, row.losses, row.ties)}</Text>
    </View>
  );
}

/** Today's Daily Draft leaderboard for one sport: best records first, the same record shares a rank. */
export default function DailyLeaderboard() {
  const params = useLocalSearchParams<{ league?: string }>();
  const mySports = useMySports();
  const [league, setLeague] = useState<PlayLeague>(asPlayLeague(params.league) ?? mySports[0]);
  const leagues = PLAY_LEAGUES.filter((l) => mySports.includes(l) || l === league);
  const { data, error, reload } = useApi<Leaderboard>(`/daily/${league}/leaderboard`, 30000);
  const rows = data?.rows ?? [];
  const meOutside = data?.me && !rows.some((r) => r.isMe) ? data.me : null;

  return (
    <Screen edges={['bottom']} contentStyle={{ paddingBottom: 0 }}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.user.id}
        renderItem={({ item }) => <Row row={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={colors.gold} />}
        contentContainerStyle={{ paddingBottom: space(10) }}
        ListHeaderComponent={
          <View style={{ marginTop: space(2), marginBottom: 16 }}>
            {leagues.length > 1 ? <Segmented value={league} onChange={setLeague} options={leagues.map((l) => ({ value: l, label: l }))} /> : null}
            <Text style={s.sub}>
              {data
                ? `${data.players} ${data.players === 1 ? 'player' : 'players'} today · ${data.seasonGames}-game seasons`
                : ' '}
            </Text>
            <ErrorText message={error} />
          </View>
        }
        ListEmptyComponent={
          data ? (
            <Empty
              icon="podium-outline"
              title="No seasons yet today"
              body={`Be the first to finish today's ${league} Daily Draft.`}
              action={<Button title={`Draft ${league}`} onPress={() => router.push(`/daily/${league}`)} />}
            />
          ) : undefined
        }
        ListFooterComponent={
          meOutside ? (
            <View style={{ marginTop: 16 }}>
              <Text style={s.sub}>Your spot</Text>
              <View style={{ marginTop: 8 }}>
                <Row row={meOutside} />
              </View>
            </View>
          ) : data && !data.me && rows.length ? (
            <View style={{ marginTop: 16 }}>
              <Button title={`Play today's ${league} draft`} kind="secondary" onPress={() => router.push(`/daily/${league}`)} />
            </View>
          ) : undefined
        }
      />
    </Screen>
  );
}

const s = themed(() =>
  StyleSheet.create({
    sub: { color: colors.textDim, marginTop: 12, fontWeight: '600' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    rowMe: { borderColor: colors.gold, backgroundColor: colors.goldTint },
    rank: { width: 28, textAlign: 'center', color: colors.textDim, fontWeight: '900', fontSize: 17, fontVariant: ['tabular-nums'] },
    name: { color: colors.text, fontWeight: '800' },
    handle: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
    record: { color: colors.text, fontWeight: '900', fontSize: 17, fontVariant: ['tabular-nums'] },
  }),
);
