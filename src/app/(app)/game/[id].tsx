import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { CardTile } from '../../../components/CardTile';
import { FloatingBar, FLOATING_BAR_SPACE } from '../../../components/FloatingBar';
import { canWatch, GameWatch, watched } from '../../../components/GameWatch';
import { CardArt } from '../../../components/CardArt';
import { LeagueIcon } from '../../../components/LeagueIcon';
import { ChemistryRow } from '../../../components/LineupParts';
import { TrophyBadge } from '../../../components/Trophies';
import { FoilShimmer, isRare, TIER_COLOR, TraitBadges } from '../../../components/TraitBadges';
import { XpBurst } from '../../../components/Level';
import { useAuth } from '../../../lib/auth';
import { Button, Empty, ErrorText, OverallBadge, Panel, Pill, Screen } from '../../../components/ui';
import { api } from '../../../lib/api';
import { refreshWidgets } from '../../../lib/widgets';
import { gameStatusLine, isOpen } from '../../../lib/games';
import { useApi } from '../../../lib/hooks';
import { boxColumns, periodName } from '../../../lib/periods';
import { forgetWatch } from '../../../lib/watch';
import { CARD_RATIO, colors, radius, space, tierColor, themed } from '../../../lib/theme';
import type { Card, Game, PoolCard, Side, User, XpGain } from '../../../lib/types';

const TEAM_SIZE = 5;

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [poll, setPoll] = useState<number | undefined>(3000);
  const { data: game, setData, error: loadError } = useApi<Game>(`/games/${id}`, poll);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [watching, setWatching] = useState<boolean | null>(null);

  useEffect(() => {
    if (game) setPoll(isOpen(game) ? 3000 : undefined);
    // Decide once, when the game is first seen finished: watch it unless it was already watched or skipped.
    if (game?.status === 'complete' && watching === null) setWatching(canWatch(game) && !watched(game));
  }, [game, watching]);

  const act = async (path: string, body?: unknown) => {
    setError(null);
    setBusy(true);
    try {
      const next = await api<Game>(`/games/${id}/${path}`, { body: body ?? {} });
      setData(next);
      refreshWidgets({ force: true }).catch(() => {});
      return next;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  if (!game)
    return (
      <Screen edges={[]}>
        <ErrorText message={loadError} />
      </Screen>
    );

  const title = game.type === 'lineup' ? 'Lineup game' : 'Draft Duel';

  if (game.status === 'complete' && watching)
    return (
      <Screen edges={['bottom']} contentStyle={{ paddingTop: space(3), paddingBottom: 0 }}>
        <Stack.Screen options={{ title }} />
        <GameWatch game={game} onDone={() => setWatching(false)} />
      </Screen>
    );

  const draftBar = game.status === 'drafting' && game.yourTurn;
  const nominateBar = game.status === 'nominating' && !game.youNominated;

  return (
    <View style={{ flex: 1 }}>
    <Screen scroll edges={['bottom']} contentStyle={draftBar || nominateBar ? { paddingBottom: FLOATING_BAR_SPACE + space(6) } : undefined}>
      <Stack.Screen options={{ title }} />
      <View style={s.header}>
        <LeagueIcon league={game.league} size={18} color={colors.gold} />
        <Text style={s.headerText}>
          {game.league} · You vs {game.opponentName}
          {game.difficulty ? ` (${game.difficulty})` : ''}
        </Text>
      </View>
      <ErrorText message={error} />
      {game.status === 'invited' ? <Invite game={game} busy={busy} act={act} /> : null}
      {game.status === 'nominating' ? <Nominate game={game} picked={picked} setPicked={setPicked} /> : null}
      {game.status === 'drafting' ? <Draft game={game} selected={selected} setSelected={setSelected} /> : null}
      {game.status === 'complete' ? (
        <Result
          game={game}
          onReplay={
            canWatch(game)
              ? () => {
                  forgetWatch(game.id);
                  setWatching(true);
                }
              : undefined
          }
        />
      ) : null}
      {game.status === 'declined' || game.status === 'cancelled' ? (
        <Empty
          icon="close-circle-outline"
          title={gameStatusLine(game)}
          body="This game is closed. Start a new one any time."
          action={<Button title="New game" onPress={() => router.replace('/game/new')} />}
        />
      ) : null}
      {isOpen(game) ? (
        <Button title="Cancel game" kind="ghost" onPress={() => act('cancel')} disabled={busy} style={{ marginTop: 16 }} />
      ) : null}
    </Screen>
    {draftBar ? <DraftBar game={game} selected={selected} busy={busy} onPick={async () => {
      if (!selected) return;
      const next = await act('pick', { poolCardId: selected });
      if (next) {
        setSelected(null);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      }
    }} /> : null}
    {nominateBar ? <NominateBar game={game} picked={picked} busy={busy} onBring={() => act('nominate', { userCardIds: picked })} /> : null}
    </View>
  );
}

/** The draft button, floating over the bottom of the screen with the card you've picked. */
function DraftBar({ game, selected, busy, onPick }: { game: Game; selected: string | null; busy: boolean; onPick: () => void }) {
  const chosen = game.pool.find((c) => c.id === selected && !c.draftedBy);
  return (
    <FloatingBar>
      {chosen ? (
        <Animated.View key={chosen.id} entering={FadeIn.duration(180)} style={s.barCard}>
          <View style={s.barImg}>
            <CardArt card={chosen} contain={false} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.barName} numberOfLines={1}>
              {chosen.playerName}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <Text style={[s.barOvr, { color: tierColor(chosen.overall) }]}>{chosen.overall}</Text>
              <Text style={s.barPos}>{chosen.position}</Text>
              <TraitBadges traits={chosen.traits} size="xs" max={2} parallel={false} />
            </View>
          </View>
        </Animated.View>
      ) : (
        <Text style={s.barHint}>Tap a card to draft it</Text>
      )}
      <Button title="Draft" icon="add-circle" onPress={onPick} disabled={!chosen} loading={busy} style={{ minWidth: 112 }} />
    </FloatingBar>
  );
}

function NominateBar({ game, picked, busy, onBring }: { game: Game; picked: string[]; busy: boolean; onBring: () => void }) {
  const ok = picked.length >= game.minNominations && picked.length <= game.maxNominations;
  return (
    <FloatingBar>
      <Text style={[s.barHint, { flex: 1 }]}>
        {picked.length} of {game.maxNominations} picked
        {ok ? '' : ` · ${Math.max(0, game.minNominations - picked.length)} more to go`}
      </Text>
      <Button title={ok ? `Bring ${picked.length}` : 'Pick more'} onPress={onBring} disabled={!ok} loading={busy} style={{ minWidth: 120 }} />
    </FloatingBar>
  );
}

type ActProps = { game: Game; busy: boolean; act: (path: string, body?: unknown) => Promise<Game | null> };

function Invite({ game, busy, act }: ActProps) {
  if (game.yourSide === 'Home')
    return (
      <Empty icon="hourglass-outline" title="Challenge sent" body={`We'll start as soon as ${game.opponentName} accepts. This page updates by itself.`} />
    );
  return (
    <Panel style={{ marginTop: 16 }}>
      <Text style={s.bigTitle}>{game.opponentName} challenged you</Text>
      <Text style={s.body}>
        {game.type === 'lineup'
          ? `A ${game.league} lineup game. Your saved ${game.league} lineup plays theirs, and the game starts as soon as you accept.`
          : `A ${game.league} Draft Duel. You'll each bring ${game.minNominations} to ${game.maxNominations} cards, then take turns drafting a five-card team.`}
      </Text>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
        <Button title="Not now" kind="secondary" style={{ flex: 1 }} onPress={() => act('decline')} disabled={busy} />
        <Button title="Accept" style={{ flex: 1 }} onPress={() => act('accept')} loading={busy} />
      </View>
    </Panel>
  );
}

function Nominate({ game, picked, setPicked }: { game: Game; picked: string[]; setPicked: React.Dispatch<React.SetStateAction<string[]>> }) {
  const { data: cards } = useApi<Card[]>(`/cards?league=${game.league}&sort=overall`);
  const { width } = useWindowDimensions();
  const tileW = (width - space(5) * 2 - space(3) * 2) / 3;
  const usable = (cards ?? []).filter((c) => c.playable && c.ratingsReady);

  if (game.youNominated)
    return (
      <Empty
        icon="hourglass-outline"
        title="Your cards are in"
        body={`Waiting for ${game.opponentName} to bring theirs. The draft starts right after.`}
      />
    );

  if (cards && usable.length < game.minNominations)
    return (
      <Empty
        icon="albums-outline"
        title={`You need ${game.minNominations} ${game.league} cards`}
        body={`You have ${usable.length} with ratings so far. Scan a few more to play.`}
        action={<Button title="Scan a card" icon="scan" onPress={() => router.navigate('/scan')} />}
      />
    );

  const toggle = (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= game.maxNominations ? p : [...p, id]));
  };

  return (
    <View>
      <Text style={s.bigTitle}>Bring your cards</Text>
      <Text style={s.body}>
        Pick {game.minNominations} to {game.maxNominations}. Both sides draft from the whole pool, so a card you bring could end up on their team.
      </Text>
      <View style={s.grid}>
        {usable.map((c) => (
          <CardTile key={c.id} card={c} width={tileW} selected={picked.includes(c.id)} onPress={() => toggle(c.id)} />
        ))}
      </View>
    </View>
  );
}

function Draft({ game, selected, setSelected }: { game: Game; selected: string | null; setSelected: (id: string | null) => void }) {
  const mine = game.yourSide;
  const theirs: Side = mine === 'Home' ? 'Away' : 'Home';
  const roster = (side: Side) =>
    game.pool.filter((c) => c.draftedBy === side).sort((a, b) => (a.pickNumber ?? 0) - (b.pickNumber ?? 0));
  const available = useMemo(() => game.pool.filter((c) => !c.draftedBy).sort((a, b) => b.overall - a.overall), [game.pool]);
  const lastTurn = useRef(game.yourTurn);

  useEffect(() => {
    if (game.yourTurn && !lastTurn.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    lastTurn.current = game.yourTurn;
  }, [game.yourTurn]);

  useEffect(() => {
    if (selected && !available.some((c) => c.id === selected)) setSelected(null);
  }, [available, selected, setSelected]);

  return (
    <View>
      <View style={[s.clock, game.yourTurn && s.clockYou]}>
        <Text style={[s.clockText, game.yourTurn && { color: colors.bg }]}>
          {game.yourTurn ? 'You’re on the clock' : `${game.opponentName} is picking…`}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
        <Roster title="Your team" cards={roster(mine)} />
        <Roster title={game.opponentName} cards={roster(theirs)} />
      </View>

      <Text style={s.section}>Pool · {available.length} left</Text>
      <View style={{ gap: 8 }}>
        {available.map((c) => (
          <PoolRow
            key={c.id}
            card={c}
            selected={c.id === selected}
            disabled={!game.yourTurn}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelected(c.id === selected ? null : c.id);
            }}
          />
        ))}
      </View>
    </View>
  );
}

function Roster({ title, cards }: { title: string; cards: PoolCard[] }) {
  return (
    <View style={s.roster}>
      <Text style={s.rosterTitle} numberOfLines={1}>
        {title}
      </Text>
      {Array.from({ length: TEAM_SIZE }, (_, i) => {
        const c = cards[i];
        return c ? (
          <Animated.View key={c.id} entering={ZoomIn.duration(300)} style={s.slot}>
            <Text style={[s.slotOvr, { color: tierColor(c.overall) }]}>{c.overall}</Text>
            <Text style={s.slotName} numberOfLines={1}>
              {c.position} {c.playerName.split(' ').slice(-1)[0]}
            </Text>
            {c.traits && isRare(c.traits) ? <View style={[s.rareDot, { backgroundColor: TIER_COLOR[c.traits.tier] }]} /> : null}
          </Animated.View>
        ) : (
          <View key={i} style={[s.slot, s.slotEmpty]} />
        );
      })}
    </View>
  );
}

function PoolRow({ card, selected, disabled, onPress }: { card: PoolCard; selected: boolean; disabled: boolean; onPress: () => void }) {
  const top = [...card.ratings].sort((a, b) => b.value - a.value).slice(0, 2);
  const tier = card.traits?.tier;
  const rare = tier === 'legendary' || tier === 'epic';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.poolRow, rare && { borderColor: TIER_COLOR[tier!] }, selected && s.poolRowOn, pressed && { opacity: 0.85 }]}
    >
      <View style={[s.poolImg, rare && { borderWidth: 1.5, borderColor: TIER_COLOR[tier!] }]}>
        <CardArt card={card} />
        <FoilShimmer tier={tier} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.poolName} numberOfLines={1}>
          {card.playerName}
        </Text>
        <Text style={s.poolLabel} numberOfLines={1}>
          {card.position} · {card.label}
        </Text>
        <TraitBadges traits={card.traits} size="lg" style={{ marginTop: 6 }} />
        <Text style={s.poolTop} numberOfLines={1}>
          {top.map((r) => `${r.label} ${r.value}`).join('  ·  ')}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <OverallBadge overall={card.overall} size={36} />
        <Pill text={card.yours ? 'Yours' : 'Theirs'} color={card.yours ? colors.gold : colors.textMuted} />
      </View>
    </Pressable>
  );
}

function Result({ game, onReplay }: { game: Game; onReplay?: () => void }) {
  const { user, setUser } = useAuth();
  const [gain, setGain] = useState<XpGain | null>(null);
  useEffect(() => {
    if (!game.xpEarned) return;
    let live = true;
    const before = user?.level?.level;
    api<User>('/me')
      .then((me) => {
        if (!live || !me.level) return;
        const reasons = ['Played a game'];
        if (game.outcome === 'win') reasons.push('Won');
        if (game.outcome === 'tie') reasons.push('Tied');
        setGain({ gained: game.xpEarned, reasons, leveledUp: before != null && me.level.level > before, level: me.level });
        setUser(me);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
    // Once per game; the user's level before this game is read on the first run only.
  }, [game.id, game.xpEarned]);

  useEffect(() => {
    Haptics.notificationAsync(
      game.outcome === 'win' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    ).catch(() => {});
  }, [game.outcome]);

  const r = game.result;
  if (!r) return null;
  const youHome = game.yourSide === 'Home';
  const you = youHome ? r.homeScore : r.awayScore;
  const them = youHome ? r.awayScore : r.homeScore;
  const yourPeriods = youHome ? r.homeByPeriod : r.awayByPeriod;
  const theirPeriods = youHome ? r.awayByPeriod : r.homeByPeriod;
  const banner = game.outcome === 'win' ? 'Victory' : game.outcome === 'loss' ? 'Defeat' : 'Tie game';
  const bannerColor = game.outcome === 'win' ? colors.gold : game.outcome === 'loss' ? colors.red : colors.textDim;
  const columns = boxColumns(game.league, Math.max(r.homeByPeriod.length, r.awayByPeriod.length));
  const baseball = game.league === 'MLB';
  const cell = baseball ? { width: 24 } : null;
  // Baseball: the home team skips the bottom of the last inning when it's already ahead.
  const pad = (ps: number[]) => [...ps.map(String), ...Array(columns.length - ps.length).fill('X')];
  const yourChem = youHome ? r.homeChemistry : r.awayChemistry;
  const trophies = game.trophiesEarned ?? [];

  const lines = (side: Side) => r.playerStats.filter((p) => p.side === side).sort((a, b) => b.impact - a.impact);

  return (
    <View>
      <Animated.View entering={ZoomIn.springify()} style={s.scoreWrap}>
        <Text style={[s.banner, { color: bannerColor }]}>{banner}</Text>
        <View style={s.scoreRow}>
          <View style={s.scoreSide}>
            <Text style={s.scoreName}>You</Text>
            <Text style={[s.score, game.outcome === 'win' && { color: colors.gold }]}>{you}</Text>
          </View>
          <Text style={s.dash}>–</Text>
          <View style={s.scoreSide}>
            <Text style={s.scoreName} numberOfLines={1}>
              {game.opponentName}
            </Text>
            <Text style={[s.score, game.outcome === 'loss' && { color: colors.red }]}>{them}</Text>
          </View>
        </View>
      </Animated.View>

      <Animated.View entering={FadeIn.delay(300)}>
        <Panel style={{ marginTop: 16 }}>
          <ScrollView horizontal={baseball} scrollEnabled={baseball} showsHorizontalScrollIndicator={false} contentContainerStyle={baseball ? { minWidth: '100%' } : { flex: 1 }}>
            <View style={{ flex: 1 }}>
              <View style={s.periodRow}>
                <Text style={[s.periodCell, s.periodName]} />
                {columns.map((c) => (
                  <Text key={c} style={[s.periodCell, cell, s.periodHead]}>
                    {c}
                  </Text>
                ))}
                <Text style={[s.periodCell, cell, s.periodHead]}>{baseball ? 'R' : 'T'}</Text>
              </View>
              {[
                { name: 'You', ps: yourPeriods, total: you },
                { name: game.opponentName, ps: theirPeriods, total: them },
              ].map((row) => (
                <View key={row.name} style={s.periodRow}>
                  <Text style={[s.periodCell, s.periodName, baseball && { minWidth: 70 }]} numberOfLines={1}>
                    {row.name}
                  </Text>
                  {pad(row.ps).map((p, i) => (
                    <Text key={i} style={[s.periodCell, cell]}>
                      {p}
                    </Text>
                  ))}
                  <Text style={[s.periodCell, cell, { color: colors.text, fontWeight: '900' }]}>{row.total}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </Panel>
      </Animated.View>

      {r.mvpPlayer ? (
        <Animated.View entering={FadeInDown.delay(500)} style={s.mvp}>
          <Ionicons name="star" size={18} color={colors.bg} />
          <Text style={s.mvpText}>MVP · {r.mvpPlayer}</Text>
        </Animated.View>
      ) : null}

      {trophies.length ? (
        <Animated.View entering={FadeInDown.delay(560)}>
          <Text style={s.section}>{trophies.length === 1 ? 'Trophy unlocked' : `${trophies.length} trophies unlocked`}</Text>
          <View style={{ gap: 8 }}>
            {trophies.map((t) => (
              <Pressable key={t.code} onPress={() => router.push('/trophies')} style={s.trophy}>
                <TrophyBadge trophy={t} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={s.trophyName}>{t.name}</Text>
                  <Text style={s.trophyLine}>{t.challenge}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </Animated.View>
      ) : null}

      {yourChem && yourChem.total > 0 ? (
        <View style={{ marginTop: 16 }}>
          <ChemistryRow chemistry={yourChem} />
        </View>
      ) : null}

      {game.recap ? (
        <Animated.View entering={FadeInDown.delay(650)}>
          <Text style={s.section}>Recap</Text>
          <Text style={s.recap}>{game.recap}</Text>
        </Animated.View>
      ) : null}

      {r.keyPlays.length ? (
        <>
          <Text style={s.section}>Key plays</Text>
          <View style={{ gap: 10 }}>
            {r.keyPlays.map((p, i) => (
              <View key={i} style={s.play}>
                <Text style={[s.playQ, { color: p.side === game.yourSide ? colors.gold : colors.textMuted }]}>{periodName(game.league, p.period, true)}</Text>
                <Text style={s.playText}>{p.text}</Text>
                <Text style={s.playScore}>
                  {youHome ? p.homeScore : p.awayScore}-{youHome ? p.awayScore : p.homeScore}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Text style={s.section}>Box score</Text>
      {[
        { title: 'Your team', side: game.yourSide },
        { title: game.opponentName, side: (youHome ? 'Away' : 'Home') as Side },
      ].map((t) => (
        <Panel key={t.title} style={{ marginBottom: 12 }}>
          <Text style={s.boxTitle}>{t.title}</Text>
          {lines(t.side).map((p) => (
            <View key={p.poolCardId} style={s.boxRow}>
              <Text style={s.boxPos}>{p.position}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.boxName}>{p.playerName}</Text>
                <Text style={s.boxLine}>{p.statLine}</Text>
              </View>
            </View>
          ))}
        </Panel>
      ))}

      {gain ? (
        <View style={{ marginBottom: 16 }}>
          <XpBurst gain={gain} delay={600} />
        </View>
      ) : null}

      <Button title="Play again" icon="refresh" onPress={() => router.replace('/game/new')} style={{ marginTop: 8 }} />
      {onReplay ? <Button title="Watch it again" icon="play-circle-outline" kind="ghost" onPress={onReplay} style={{ marginTop: 4 }} /> : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  headerText: { color: colors.textDim, fontWeight: '700' },
  bigTitle: { color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 8 },
  body: { color: colors.textDim, marginTop: 6, lineHeight: 21 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3), marginTop: 16 },
  section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 24, marginBottom: 12 },
  clock: { padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', marginTop: 8 },
  clockYou: { backgroundColor: colors.gold },
  clockText: { color: colors.textDim, fontWeight: '900', fontSize: 16 },
  roster: { flex: 1, backgroundColor: colors.bgRaised, borderRadius: radius.md, padding: 10, gap: 6 },
  rosterTitle: { color: colors.text, fontWeight: '800', marginBottom: 2 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 30, paddingHorizontal: 8, borderRadius: 8, backgroundColor: colors.surface },
  slotEmpty: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: 'transparent' },
  slotOvr: { fontWeight: '900', width: 24 },
  slotName: { color: colors.text, fontWeight: '600', flex: 1, fontSize: 13 },
  rareDot: { width: 7, height: 7, borderRadius: 4 },
  barCard: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  barImg: { width: 34, height: 34 / CARD_RATIO, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.surfaceHigh },
  barName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  barOvr: { fontWeight: '900', fontSize: 13 },
  barPos: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  barHint: { color: colors.textDim, fontWeight: '700', flex: 1, marginLeft: 6 },
  poolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  poolRowOn: { borderColor: colors.gold, backgroundColor: colors.goldTint },
  poolImg: { width: 44, height: 44 / CARD_RATIO, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.surfaceHigh },
  poolName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  poolLabel: { color: colors.textDim, fontSize: 12, marginTop: 1 },
  poolTop: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  scoreWrap: { alignItems: 'center', paddingVertical: 18 },
  banner: { fontSize: 15, fontWeight: '900', letterSpacing: 4, textTransform: 'uppercase' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  scoreSide: { alignItems: 'center', width: 130 },
  scoreName: { color: colors.textDim, fontWeight: '700' },
  score: { color: colors.text, fontSize: 64, fontWeight: '900', fontVariant: ['tabular-nums'] },
  dash: { color: colors.textMuted, fontSize: 40, fontWeight: '300' },
  periodRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  periodCell: { width: 36, textAlign: 'center', color: colors.textDim, fontVariant: ['tabular-nums'] },
  periodHead: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  periodName: { flex: 1, textAlign: 'left', color: colors.text, fontWeight: '700' },
  mvp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
    marginTop: 16,
    backgroundColor: colors.gold,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  mvpText: { color: colors.bg, fontWeight: '900' },
  recap: { color: colors.text, lineHeight: 23, fontSize: 15 },
  play: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  trophy: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.goldTint, borderWidth: 1, borderColor: colors.goldDeep },
  trophyName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  trophyLine: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  playQ: { width: 32, fontWeight: '800', fontSize: 12, marginTop: 2 },
  playText: { color: colors.textDim, flex: 1, lineHeight: 20 },
  playScore: { color: colors.textMuted, fontVariant: ['tabular-nums'], fontSize: 12, marginTop: 2 },
  boxTitle: { color: colors.text, fontWeight: '800', marginBottom: 8 },
  boxRow: { flexDirection: 'row', gap: 10, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  boxPos: { color: colors.gold, fontWeight: '800', width: 30, fontSize: 12, marginTop: 2 },
  boxName: { color: colors.text, fontWeight: '700' },
  boxLine: { color: colors.textDim, fontSize: 13, marginTop: 2 },
}));
