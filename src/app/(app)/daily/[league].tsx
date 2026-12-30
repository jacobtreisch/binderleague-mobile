import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { CardArt } from '../../../components/CardArt';
import { LeagueIcon } from '../../../components/LeagueIcon';
import { ChemistryRow } from '../../../components/LineupParts';
import { CountUp, RatingBars } from '../../../components/RatingBars';
import { TraitBadges } from '../../../components/TraitBadges';
import { Button, Empty, ErrorText, OverallBadge, Screen } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { recordText, resetLine } from '../../../lib/daily';
import { useApi } from '../../../lib/hooks';
import { CARD_RATIO, colors, radius, space, themed } from '../../../lib/theme';
import { asPlayLeague, type DailyCard, type DailyDraft, type DailyRound, type User } from '../../../lib/types';

/** A card's picture, small. Blind cards have no overall yet, so the art draws without a rating color. */
function Thumb({ card, width = 64 }: { card: DailyCard; width?: number }) {
  return (
    <View style={[s.thumb, { width, height: width / CARD_RATIO }]}>
      <CardArt card={{ image: card.image, playerName: card.playerName, position: card.position, overall: card.overall ?? 0, traits: card.traits }} />
    </View>
  );
}

function cardLine(c: DailyCard) {
  return [c.year, c.team].filter(Boolean).join(' · ');
}

/** One of the round's cards. Ratings stay hidden; you draft on the player, team, year and the card itself. */
function Option({ card, on, onPress }: { card: DailyCard; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.option, on && s.optionOn, pressed && { opacity: 0.9 }]}>
      <Thumb card={card} width={70} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.optName} numberOfLines={1}>
          {card.playerName}
        </Text>
        <Text style={s.optLine} numberOfLines={1}>
          {card.positionName ?? card.position}
          {cardLine(card) ? ` · ${cardLine(card)}` : ''}
        </Text>
        <Text style={s.optLabel} numberOfLines={2}>
          {card.label}
        </Text>
        <TraitBadges traits={card.traits} size="xs" max={3} style={{ marginTop: 6 }} />
      </View>
      <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? colors.gold : colors.textMuted} />
    </Pressable>
  );
}

/** The five spots across the top: what you've drafted so far and what's left. */
function Spots({ draft }: { draft: DailyDraft }) {
  const picked = new Map(draft.rounds.filter((r) => r.pickedId).map((r) => [r.round, r]));
  return (
    <View style={s.spots}>
      {Array.from({ length: draft.roundCount }, (_, i) => {
        const r = picked.get(i + 1);
        const card = r?.options.find((o) => o.id === r.pickedId);
        const current = i + 1 === draft.currentRound;
        return (
          <View key={i} style={[s.spot, current && s.spotNow]}>
            {card ? <Thumb card={card} width={44} /> : <Text style={s.spotNum}>{i + 1}</Text>}
            <Text style={s.spotLabel} numberOfLines={1}>
              {card ? card.playerName.split(' ').slice(-1)[0] : (draft.rounds.find((x) => x.round === i + 1)?.slot ?? '')}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function Drafting({ draft, onPicked }: { draft: DailyDraft; onPicked: (d: DailyDraft) => void }) {
  const round: DailyRound | undefined = draft.rounds.find((r) => r.round === draft.currentRound);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!round) return null;
  const pick = round.options.find((o) => o.id === chosen);
  const last = draft.currentRound === draft.roundCount;

  const confirm = async () => {
    if (!pick) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api<DailyDraft>(`/daily/${draft.league}/pick`, { body: { optionId: pick.id } });
      Haptics.notificationAsync(next.status === 'complete' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setChosen(null);
      onPicked(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Animated.View key={round.round} entering={FadeInDown.duration(260)}>
      <Text style={s.kicker}>
        Round {round.round} of {draft.roundCount}
      </Text>
      <Text style={s.h1}>Pick your {round.label}</Text>
      <Text style={s.dim}>Ratings stay hidden until your season is played. Players on the same team or from the same year add chemistry.</Text>
      <View style={{ gap: 10, marginTop: 16 }}>
        {round.options.map((o) => (
          <Option key={o.id} card={o} on={o.id === chosen} onPress={() => setChosen(o.id)} />
        ))}
      </View>
      <ErrorText message={error} />
      <Button
        title={pick ? (last ? `Draft ${pick.playerName} and play the season` : `Draft ${pick.playerName}`) : 'Pick a card'}
        onPress={confirm}
        disabled={!pick}
        loading={busy}
        style={{ marginTop: 16 }}
      />
    </Animated.View>
  );
}

function Result({ draft }: { draft: DailyDraft }) {
  const r = draft.result!;
  const [open, setOpen] = useState<string | null>(null);
  const winning = r.wins > r.losses;
  return (
    <View>
      <Animated.View entering={FadeIn.duration(400)} style={s.hero}>
        <Text style={s.kicker}>
          Your {draft.seasonGames}-game {draft.league} season
        </Text>
        <View style={s.record}>
          <CountUp to={r.wins} duration={1200} style={[s.recordNum, { color: winning ? colors.green : colors.text }]} />
          <Text style={s.recordDash}>-</Text>
          <CountUp to={r.losses} duration={1200} style={[s.recordNum, { color: !winning && r.losses > r.wins ? colors.red : colors.text }]} />
          {r.ties ? (
            <>
              <Text style={s.recordDash}>-</Text>
              <CountUp to={r.ties} duration={1200} style={s.recordNum} />
            </>
          ) : null}
        </View>
        <Animated.View entering={FadeIn.delay(1300)} style={s.heroStats}>
          {r.rank ? <Stat label="Today" value={`#${r.rank} of ${r.players}`} /> : null}
          <Stat label="Points" value={`${r.pointsFor}-${r.pointsAgainst}`} />
          {r.xpEarned ? <Stat label="XP" value={`+${r.xpEarned}`} tone={colors.xp[1]} /> : null}
        </Animated.View>
      </Animated.View>

      <Animated.View entering={FadeIn.delay(1500)}>
        <Button
          title="See the leaderboard"
          icon="podium"
          kind="secondary"
          onPress={() => router.push(`/daily/leaderboard?league=${draft.league}`)}
          style={{ marginTop: 16 }}
        />

        {r.mvp ? (
          <>
            <Text style={s.section}>Season MVP</Text>
            <View style={s.mvp}>
              <Thumb card={r.mvp} width={56} />
              <View style={{ flex: 1 }}>
                <Text style={s.optName}>{r.mvp.playerName}</Text>
                <Text style={s.optLine}>{r.mvp.label}</Text>
              </View>
              {r.mvp.overall != null ? <OverallBadge overall={r.mvp.overall} /> : null}
            </View>
          </>
        ) : null}

        <Text style={s.section}>Your team, revealed</Text>
        <View style={{ gap: 8 }}>
          {r.team.map((c) => (
            <Pressable key={c.id} onPress={() => setOpen(open === c.id ? null : c.id)} style={s.teamRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Thumb card={c} width={44} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.optName} numberOfLines={1}>
                    {c.playerName}
                  </Text>
                  <Text style={s.optLine} numberOfLines={1}>
                    {c.slot ?? c.position} · {c.label}
                  </Text>
                </View>
                {c.overall != null ? <OverallBadge overall={c.overall} /> : null}
              </View>
              {open === c.id && c.ratings?.length ? (
                <View style={{ marginTop: 12 }}>
                  <RatingBars ratings={c.ratings} animate />
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>
        <View style={{ marginTop: 12 }}>
          <ChemistryRow chemistry={r.chemistry} />
        </View>

        <Text style={s.section}>Game by game</Text>
        <View style={s.games}>
          {r.games.map((g, i) => (
            <View
              key={i}
              style={[s.game, { backgroundColor: g.result === 'win' ? colors.green : g.result === 'loss' ? colors.red : colors.textMuted }]}
              accessibilityLabel={`Game ${i + 1}: ${g.result} ${g.score} to ${g.opponentScore}`}
            />
          ))}
        </View>
        <Text style={s.reset}>{resetLine(draft.resetsAt)}</Text>
      </Animated.View>
    </View>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={[s.statValue, tone ? { color: tone } : null]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

export default function DailyDraftScreen() {
  const params = useLocalSearchParams<{ league: string }>();
  const league = asPlayLeague(params.league) ?? 'NFL';
  const { data, setData, error, reload } = useApi<DailyDraft>(`/daily/${league}`);
  const { setUser } = useAuth();

  const picked = (next: DailyDraft) => {
    setData(next);
    // The season just earned XP: show the new level everywhere.
    if (next.status === 'complete') api<User>('/me').then(setUser).catch(() => {});
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: `${league} Daily Draft` }} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={colors.gold} />}
        contentContainerStyle={{ paddingBottom: space(10) }}
      >
        <ErrorText message={error} />
        {!data ? null : !data.available ? (
          <Empty
            icon="hourglass-outline"
            title="Not enough cards yet"
            body={data.unavailable ?? `Today's ${league} Daily Draft opens once more cards are scanned.`}
            action={<Button title="Back to Play" kind="secondary" onPress={() => router.back()} />}
          />
        ) : (
          <>
            <View style={s.head}>
              <LeagueIcon league={league} size={18} color={colors.gold} />
              <Text style={s.headText}>
                {data.status === 'complete'
                  ? `Final: ${recordText(data.result?.wins, data.result?.losses, data.result?.ties)}`
                  : `${data.roundCount} picks, then a ${data.seasonGames}-game season`}
              </Text>
            </View>
            <Spots draft={data} />
            {data.status === 'complete' && data.result ? <Result draft={data} /> : <Drafting draft={data} onPicked={picked} />}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const s = themed(() =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space(2) },
    headText: { color: colors.textDim, fontWeight: '700' },
    spots: { flexDirection: 'row', gap: 8, marginTop: 14, marginBottom: 22 },
    spot: {
      flex: 1,
      alignItems: 'center',
      gap: 4,
      paddingVertical: 8,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 92,
      justifyContent: 'center',
    },
    spotNow: { borderColor: colors.gold },
    spotNum: { color: colors.textMuted, fontWeight: '900', fontSize: 20 },
    spotLabel: { color: colors.textDim, fontSize: 11, fontWeight: '700', maxWidth: '90%' },
    thumb: { borderRadius: 6, overflow: 'hidden', backgroundColor: colors.surfaceHigh },
    kicker: { color: colors.gold, fontWeight: '800', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.8 },
    h1: { color: colors.text, fontWeight: '900', fontSize: 24, marginTop: 4 },
    dim: { color: colors.textDim, marginTop: 6, lineHeight: 20 },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    optionOn: { borderColor: colors.gold, backgroundColor: colors.surfaceHigh },
    optName: { color: colors.text, fontWeight: '900', fontSize: 16 },
    optLine: { color: colors.textDim, fontSize: 13, marginTop: 2 },
    optLabel: { color: colors.textMuted, fontSize: 12, marginTop: 4, lineHeight: 16 },
    hero: { alignItems: 'center', padding: space(5), borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    record: { flexDirection: 'row', alignItems: 'baseline', marginTop: 8 },
    recordNum: { color: colors.text, fontSize: 64, fontWeight: '900', fontVariant: ['tabular-nums'] },
    recordDash: { color: colors.textMuted, fontSize: 48, fontWeight: '900', marginHorizontal: 6 },
    heroStats: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 12 },
    statValue: { color: colors.text, fontWeight: '900', fontSize: 18 },
    statLabel: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
    section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 26, marginBottom: 12 },
    mvp: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.goldTint, borderWidth: 1, borderColor: colors.goldDeep },
    teamRow: { padding: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    games: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
    game: { width: 12, height: 12, borderRadius: 3 },
    reset: { color: colors.textMuted, fontSize: 12, marginTop: 18, textAlign: 'center' },
  }),
);
