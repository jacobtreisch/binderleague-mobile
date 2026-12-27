import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { CARD_RATIO, colors, radius, space, tierColor, themed } from '../lib/theme';
import type { FeedEvent, Game, PoolCard, Side } from '../lib/types';
import { hasClock, periodName } from '../lib/periods';
import { saveWatch, watchProgress } from '../lib/watch';
import { endLiveGame, showLiveGame } from '../lib/widgets';
import { CardArt } from './CardArt';
import { FoilShimmer, isRare, TIER_COLOR, TraitBadges } from './TraitBadges';

/** Real seconds that regulation takes to watch at normal speed. Overtime adds its share on top. */
const WATCH_SECONDS = 150;
const TICK_MS = 200;

export function canWatch(game: Game) {
  return game.status === 'complete' && !!game.result?.feed?.length && !!game.result.regulationSeconds;
}

/** True once this game has been watched to the end or skipped. */
export function watched(game: Game) {
  return watchProgress(game.id)?.done ?? false;
}

const clockText = (secs: number) => {
  const s = Math.ceil(secs);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const BIG = /TOUCHDOWN|INTERCEPT|BLOCKED|three|3-pointer|dunk|slam|FUMBLE|SACK|buzzer|HOME RUN|GRAND SLAM|WALK-OFF|GOAL|hat trick/i;
const isHighlight = (e: FeedEvent) => e.kind === 'big' || e.kind === 'turnover' || (e.kind === 'score' && BIG.test(e.text));

/**
 * The game, played back so you can watch it. The server has already played it; this reveals the play-by-play
 * over about two and a half minutes with a running clock, the score, a momentum meter and the cards making plays.
 */
export function GameWatch({ game, onDone }: { game: Game; onDone: () => void }) {
  const r = game.result!;
  const feed = r.feed!;
  const reg = r.regulationSeconds!;
  const total = r.gameSeconds || feed[feed.length - 1].elapsed;
  const gamePerReal = reg / WATCH_SECONDS;
  const reduce = useReducedMotion();
  const you = game.yourSide;
  const them: Side = you === 'Home' ? 'Away' : 'Home';

  const saved = useRef(watchProgress(game.id));
  const [t, setT] = useState(() => Math.min(saved.current?.t ?? 0, total));
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [phase, setPhase] = useState<'live' | 'final'>(t >= total ? 'final' : 'live');
  const tRef = useRef(t);
  tRef.current = t;

  // The clock.
  useEffect(() => {
    if (phase !== 'live') return;
    const iv = setInterval(() => {
      setT((x) => Math.min(total, x + (TICK_MS / 1000) * speed * gamePerReal));
    }, TICK_MS);
    return () => clearInterval(iv);
  }, [phase, speed, total, gamePerReal]);

  useEffect(() => {
    if (phase === 'live' && t >= total) setPhase('final');
  }, [t, total, phase]);

  // Remember where we are.
  useEffect(() => {
    const iv = setInterval(() => saveWatch(game.id, tRef.current, false), 2000);
    return () => {
      clearInterval(iv);
      saveWatch(game.id, tRef.current, tRef.current >= total);
    };
  }, [game.id, total]);

  // The Home Screen widget plays along while you watch, and goes back to your next game when you leave.
  useEffect(() => {
    showLiveGame(game, phase === 'final' ? total : tRef.current, speed);
  }, [game, phase, speed, total]);
  useEffect(() => () => endLiveGame(game.id), [game.id]);

  // Playback keeps going while the app is in the background (the widget did), so catch up on return.
  useEffect(() => {
    let away: number | null = null;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        away ??= Date.now();
        return;
      }
      if (away === null) return;
      const gone = (Date.now() - away) / 1000;
      away = null;
      if (phase !== 'live') return;
      const next = Math.min(total, tRef.current + gone * speed * gamePerReal);
      setT(next);
      showLiveGame(game, next, speed);
    });
    return () => sub.remove();
  }, [game, phase, speed, total, gamePerReal]);

  const shown = useMemo(() => {
    let n = 0;
    while (n < feed.length && feed[n].elapsed <= t) n++;
    return Math.max(1, n);
  }, [feed, t]);
  const last = feed[shown - 1];

  // A buzz for the plays that matter, once each.
  const buzzed = useRef(shown);
  useEffect(() => {
    if (shown <= buzzed.current) return;
    const fresh = feed.slice(buzzed.current, shown);
    buzzed.current = shown;
    if (fresh.length > 4) return; // skipping, not watching
    const e = fresh.find(isHighlight) ?? fresh.find((x) => x.kind === 'score' && game.league !== 'NBA');
    if (e) {
      const style = isHighlight(e) ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium;
      Haptics.impactAsync(style).catch(() => {});
    } else if (fresh.some((x) => x.kind === 'period')) Haptics.selectionAsync().catch(() => {});
  }, [shown, feed, game.league]);

  const pool = useMemo(() => new Map(game.pool.map((c) => [c.id, c])), [game.pool]);
  const team = (side: Side) =>
    game.pool.filter((c) => c.draftedBy === side).sort((a, b) => (a.pickNumber ?? 0) - (b.pickNumber ?? 0));
  const yourTeam = useMemo(() => team(you), [game.pool, you]); // eslint-disable-line react-hooks/exhaustive-deps
  const theirTeam = useMemo(() => team(them), [game.pool, them]); // eslint-disable-line react-hooks/exhaustive-deps

  // Momentum: who has scored more over the last stretch of game time.
  const momentum = useMemo(() => {
    const window = reg / 12;
    let mine = 0;
    let theirs = 0;
    for (let i = shown - 1; i > 0 && feed[i].elapsed >= t - window; i--) {
      const dh = feed[i].homeScore - feed[i - 1].homeScore;
      const da = feed[i].awayScore - feed[i - 1].awayScore;
      if (you === 'Home') {
        mine += dh;
        theirs += da;
      } else {
        mine += da;
        theirs += dh;
      }
    }
    const scale = game.league === 'NFL' ? 14 : game.league === 'MLB' ? 3 : game.league === 'NHL' ? 2 : 12;
    return Math.max(-1, Math.min(1, (mine - theirs) / scale));
  }, [shown, t, feed, reg, you, game.league]);

  // Hot hands: three or more scoring or big plays among the recent ones.
  const hot = useMemo(() => {
    const counts = new Map<string, number>();
    for (let i = Math.max(0, shown - 18); i < shown; i++) {
      const e = feed[i];
      if (e.poolCardId && (e.kind === 'score' || e.kind === 'big')) counts.set(e.poolCardId, (counts.get(e.poolCardId) ?? 0) + 1);
    }
    return new Set([...counts].filter(([, n]) => n >= 3).map(([id]) => id));
  }, [shown, feed]);

  // The card in the spotlight: the latest play that names a card.
  const spot = useMemo(() => {
    for (let i = shown - 1; i >= Math.max(0, shown - 3); i--) if (feed[i].poolCardId) return i;
    return -1;
  }, [shown, feed]);
  const active = spot >= 0 ? feed[spot].poolCardId : null;

  // The clock runs down from the last play shown, and never past the next one.
  const next = shown < feed.length && feed[shown].period === last.period ? feed[shown] : null;
  const period = last.period;
  const clock = t >= total ? 0 : Math.max(next?.clock ?? 0, last.clock - (t - last.elapsed));
  const yourScore = you === 'Home' ? last.homeScore : last.awayScore;
  const theirScore = you === 'Home' ? last.awayScore : last.homeScore;

  const skip = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setT(total);
    setPhase('final');
  };

  const mvp = useMemo(() => {
    if (!r.mvpPlayer) return null;
    const line = r.playerStats.find((p) => p.playerName === r.mvpPlayer);
    return (line && pool.get(line.poolCardId)) ?? game.pool.find((c) => c.playerName === r.mvpPlayer && c.draftedBy) ?? null;
  }, [r, pool, game.pool]);

  return (
    <View style={{ flex: 1 }}>
      <TeamStrip cards={theirTeam} active={active} hot={hot} side="top" reduce={reduce} />

      <Scoreboard
        league={game.league}
        period={period}
        clock={clock}
        outs={last.outs ?? null}
        bases={last.bases ?? null}
        you={yourScore}
        them={theirScore}
        themName={game.opponentName}
        final={phase === 'final'}
        momentum={momentum}
      />

      <View style={s.stage}>
        {spot >= 0 ? (
          <Spotlight key={spot} event={feed[spot]} card={pool.get(feed[spot].poolCardId!) ?? null} yours={feed[spot].side === you} reduce={reduce} />
        ) : (
          <Animated.Text key={shown} entering={FadeIn} style={s.stageText}>
            {last.text}
          </Animated.Text>
        )}
      </View>

      <TeamStrip cards={yourTeam} active={active} hot={hot} side="bottom" reduce={reduce} />

      {phase === 'live' ? (
        <View style={s.controls}>
          <Pressable onPress={() => setSpeed((v) => (v === 1 ? 2 : 1))} style={[s.ctrl, speed === 2 && s.ctrlOn]}>
            <Ionicons name="play-forward" size={15} color={speed === 2 ? colors.bg : colors.text} />
            <Text style={[s.ctrlText, speed === 2 && { color: colors.bg }]}>{speed === 2 ? '2x' : '1x'}</Text>
          </Pressable>
          <Pressable onPress={skip} style={s.ctrl}>
            <Ionicons name="play-skip-forward" size={15} color={colors.text} />
            <Text style={s.ctrlText}>Skip to final</Text>
          </Pressable>
        </View>
      ) : null}

      <Feed feed={feed} shown={shown} you={you} league={game.league} pool={pool} />

      {phase === 'final' ? <Finale game={game} mvp={mvp} you={yourScore} them={theirScore} reduce={reduce} onDone={() => {
        saveWatch(game.id, total, true);
        onDone();
      }} /> : null}
    </View>
  );
}

function Scoreboard({
  league,
  period,
  clock,
  outs,
  bases,
  you,
  them,
  themName,
  final,
  momentum,
}: {
  league: string;
  period: number;
  clock: number;
  outs: number | null;
  bases: number | null;
  you: number;
  them: number;
  themName: string;
  final: boolean;
  momentum: number;
}) {
  const m = useSharedValue(0);
  useEffect(() => {
    m.value = withSpring(momentum, { damping: 16, stiffness: 80 });
  }, [momentum, m]);
  const fill = useAnimatedStyle(() => ({
    width: `${Math.abs(m.value) * 50}%`,
    left: m.value >= 0 ? '50%' : `${50 - Math.abs(m.value) * 50}%`,
    backgroundColor: m.value >= 0 ? colors.gold : colors.red,
  }));
  return (
    <View style={s.board}>
      <View style={s.boardRow}>
        <View style={s.boardSide}>
          <Text style={s.boardName} numberOfLines={1}>
            {themName}
          </Text>
          <Score value={them} />
        </View>
        <View style={s.boardMid}>
          <Text style={[s.period, final && { color: colors.gold }]}>{final ? 'FINAL' : periodName(league, period)}</Text>
          {final ? null : league === 'MLB' ? (
            <Diamond outs={outs ?? 0} bases={bases ?? 0} />
          ) : hasClock(league, period) ? (
            <Text style={s.clock}>{clockText(clock)}</Text>
          ) : null}
        </View>
        <View style={s.boardSide}>
          <Text style={[s.boardName, { color: colors.gold }]}>You</Text>
          <Score value={you} />
        </View>
      </View>
      <View style={s.momentum}>
        <Animated.View style={[s.momentumFill, fill]} />
        <View style={s.momentumMid} />
      </View>
      <View style={s.momentumLabels}>
        <Text style={s.momentumText}>{momentum < -0.35 ? `${themName} on a run` : ' '}</Text>
        <Text style={[s.momentumText, { color: colors.gold }]}>{momentum > 0.35 ? 'You have the momentum' : ' '}</Text>
      </View>
    </View>
  );
}

/** Baseball: runners on base and outs, in place of a clock. */
function Diamond({ outs, bases }: { outs: number; bases: number }) {
  const base = (on: boolean, style: object) => <View style={[s.base, style, on && s.baseOn]} />;
  return (
    <View style={{ alignItems: 'center', marginTop: 4 }}>
      <View style={s.diamond}>
        {base((bases & 2) !== 0, { top: 0, left: 11 })}
        {base((bases & 4) !== 0, { top: 11, left: 0 })}
        {base((bases & 1) !== 0, { top: 11, left: 22 })}
      </View>
      <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[s.out, i < Math.min(outs, 3) && s.outOn]} />
        ))}
      </View>
    </View>
  );
}

/** A score that pops when it changes. */
function Score({ value }: { value: number }) {
  const pop = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.value = withSequence(withTiming(1.25, { duration: 120 }), withSpring(1, { damping: 10 }));
  }, [value, pop]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return <Animated.Text style={[s.score, st]}>{value}</Animated.Text>;
}

const TeamStrip = memo(function TeamStrip({
  cards,
  active,
  hot,
  side,
  reduce,
}: {
  cards: PoolCard[];
  active: string | null;
  hot: Set<string>;
  side: 'top' | 'bottom';
  reduce: boolean;
}) {
  const { width } = useWindowDimensions();
  const w = Math.min(64, (width - 40 - 4 * 8) / 5);
  return (
    <View style={[s.strip, side === 'top' ? { marginBottom: 6 } : { marginTop: 6 }]}>
      {cards.map((c) => (
        <StripCard key={c.id} card={c} w={w} active={c.id === active} hot={hot.has(c.id)} toward={side === 'top' ? 1 : -1} reduce={reduce} />
      ))}
    </View>
  );
});

function StripCard({ card, w, active, hot, toward, reduce }: { card: PoolCard; w: number; active: boolean; hot: boolean; toward: 1 | -1; reduce: boolean }) {
  const lift = useSharedValue(0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    lift.value = reduce ? (active ? 1 : 0) : withSpring(active ? 1 : 0, { damping: 13, stiffness: 160 });
  }, [active, lift, reduce]);
  useEffect(() => {
    if (hot && !reduce) pulse.value = withRepeat(withSequence(withTiming(1, { duration: 650 }), withTiming(0.2, { duration: 650 })), -1);
    else pulse.value = withTiming(hot ? 1 : 0, { duration: 200 });
  }, [hot, pulse, reduce]);
  const glowColor = hot ? '#FF8A3D' : card.traits && isRare(card.traits) ? TIER_COLOR[card.traits.tier] : tierColor(card.overall);
  const st = useAnimatedStyle(() => ({
    transform: [{ translateY: toward * 10 * lift.value }, { scale: 1 + 0.14 * lift.value }],
    shadowOpacity: Math.max(lift.value * 0.9, pulse.value * 0.8),
    borderColor: lift.value > 0.5 || pulse.value > 0.1 ? glowColor : colors.border,
  }));
  return (
    <Animated.View style={[s.stripCard, { width: w, height: w / CARD_RATIO, shadowColor: glowColor }, st]}>
      <CardArt card={card} />
      <LinearGradient colors={['transparent', 'rgba(5,6,9,0.9)']} style={s.stripShade} />
      <Text style={[s.stripOvr, { color: tierColor(card.overall) }]}>{card.overall}</Text>
      <Text style={s.stripName} numberOfLines={1}>
        {card.playerName.split(' ').slice(-1)[0]}
      </Text>
      {hot ? (
        <View style={s.flame}>
          <Ionicons name="flame" size={11} color="#FF8A3D" />
        </View>
      ) : null}
    </Animated.View>
  );
}

/** The card that just made the play, slid into the middle with its line. Big plays flip and shine. */
function Spotlight({ event, card, yours, reduce }: { event: FeedEvent; card: PoolCard | null; yours: boolean; reduce: boolean }) {
  const enter = useSharedValue(reduce ? 1 : 0);
  const flip = useSharedValue(0);
  const shine = useSharedValue(0);
  const big = isHighlight(event);
  useEffect(() => {
    if (reduce) return;
    enter.value = withSpring(1, { damping: 15, stiffness: 140 });
    if (big) {
      flip.value = withDelay(120, withTiming(1, { duration: 650, easing: Easing.inOut(Easing.cubic) }));
      shine.value = withDelay(450, withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }));
    }
  }, [enter, flip, shine, big, reduce]);
  const cardStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { perspective: 900 },
      { translateY: interpolate(enter.value, [0, 1], [yours ? 70 : -70, 0]) },
      { scale: interpolate(enter.value, [0, 1], [0.7, 1]) },
      { rotateY: `${flip.value * 360}deg` },
    ],
  }));
  const shineStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(shine.value, [0, 1], [-120, 160]) }, { rotate: '20deg' }],
    opacity: shine.value > 0 && shine.value < 1 ? 1 : 0,
  }));
  const color = event.kind === 'turnover' ? colors.red : big ? colors.gold : event.kind === 'score' ? colors.green : colors.textDim;
  const cw = 84;
  return (
    <View style={s.spot}>
      {card ? (
        <Animated.View style={[s.spotCard, { width: cw, height: cw / CARD_RATIO, borderColor: big ? colors.gold : yours ? colors.goldDeep : colors.border, shadowColor: color }, cardStyle]}>
          <CardArt card={card} />
          <FoilShimmer tier={card.traits?.tier} play={big} />
          <Animated.View style={[s.spotShine, shineStyle]}>
            <LinearGradient colors={['transparent', 'rgba(255,255,255,0.6)', 'transparent']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
          </Animated.View>
        </Animated.View>
      ) : null}
      <Animated.View entering={reduce ? FadeIn : FadeInDown.delay(120)} style={{ flex: 1, marginLeft: 14 }}>
        {card ? (
          <Text style={s.spotName} numberOfLines={1}>
            {card.playerName}
          </Text>
        ) : null}
        {card?.traits ? <TraitBadges traits={card.traits} size="xs" max={3} parallel={false} style={{ marginTop: 3 }} /> : null}
        <Text style={[s.spotText, { color: big ? colors.text : colors.textDim }, big && { fontWeight: '900' }]} numberOfLines={4}>
          {event.text}
        </Text>
        {big ? <Text style={[s.spotTag, { color }]}>{event.kind === 'turnover' ? 'TURNOVER' : 'BIG PLAY'}</Text> : null}
      </Animated.View>
    </View>
  );
}

const Feed = memo(function Feed({
  feed,
  shown,
  you,
  league,
  pool,
}: {
  feed: FeedEvent[];
  shown: number;
  you: Side;
  league: string;
  pool: Map<string, PoolCard>;
}) {
  const rows = useMemo(() => {
    const out: { e: FeedEvent; i: number }[] = [];
    for (let i = shown - 1; i >= 0 && out.length < 60; i--) out.push({ e: feed[i], i });
    return out;
  }, [feed, shown]);
  return (
    <ScrollView style={s.feed} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
      {rows.map(({ e, i }) => {
        const mine = e.side === you;
        const yourScore = you === 'Home' ? e.homeScore : e.awayScore;
        const theirScore = you === 'Home' ? e.awayScore : e.homeScore;
        const card = e.poolCardId ? pool.get(e.poolCardId) : undefined;
        const marker =
          e.kind === 'period' || e.kind === 'final'
            ? colors.textMuted
            : e.kind === 'turnover'
              ? colors.red
              : isHighlight(e)
                ? colors.gold
                : e.kind === 'score'
                  ? colors.green
                  : e.side === ''
                    ? colors.border
                    : mine
                      ? colors.goldDeep
                      : colors.surfaceHigh;
        return (
          <Animated.View key={i} entering={i === shown - 1 ? FadeInDown.duration(260) : undefined} style={[s.row, (e.kind === 'period' || e.kind === 'final') && s.rowBreak]}>
            <View style={[s.marker, { backgroundColor: marker }]} />
            <Text style={s.rowTime}>
              {periodName(league, e.period, true)}
              {hasClock(league, e.period) ? ` ${clockText(e.clock)}` : ''}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={[s.rowText, (e.kind === 'score' || isHighlight(e)) && { color: colors.text, fontWeight: '700' }]}>{e.text}</Text>
              {card?.traits && isRare(card.traits) ? <TraitBadges traits={card.traits} size="xs" max={2} parallel={false} style={{ marginTop: 3 }} /> : null}
            </View>
            {e.kind === 'score' || e.kind === 'period' || e.kind === 'final' ? (
              <Text style={s.rowScore}>
                {yourScore}-{theirScore}
              </Text>
            ) : null}
          </Animated.View>
        );
      })}
    </ScrollView>
  );
});

/** The final whistle: the final score, then the MVP card zooms in. Tap to see the box score and recap. */
function Finale({ game, mvp, you, them, reduce, onDone }: { game: Game; mvp: PoolCard | null; you: number; them: number; reduce: boolean; onDone: () => void }) {
  const win = game.outcome === 'win';
  const glow = useSharedValue(0);
  useEffect(() => {
    Haptics.notificationAsync(win ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (!reduce) glow.value = withDelay(600, withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0.4, { duration: 900 })), -1));
    const t = setTimeout(onDone, 5200);
    return () => clearTimeout(t);
    // Once, when the whistle goes.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const glowStyle = useAnimatedStyle(() => ({ shadowOpacity: glow.value }));
  const cw = 150;
  return (
    <Animated.View entering={FadeIn.duration(350)} exiting={FadeOut} style={s.finale}>
      <Pressable style={s.finaleInner} onPress={onDone}>
        <Animated.Text entering={ZoomIn.springify()} style={[s.finaleBanner, { color: win ? colors.gold : game.outcome === 'loss' ? colors.red : colors.textDim }]}>
          {win ? 'Victory' : game.outcome === 'loss' ? 'Defeat' : 'Tie game'}
        </Animated.Text>
        <Animated.Text entering={FadeIn.delay(200)} style={s.finaleScore}>
          {you} - {them}
        </Animated.Text>
        {mvp ? (
          <Animated.View entering={reduce ? FadeIn.delay(700) : ZoomIn.delay(700).springify().damping(12)} style={{ alignItems: 'center', marginTop: 24 }}>
            <Animated.View style={[s.mvpCard, { width: cw, height: cw / CARD_RATIO }, glowStyle]}>
              <CardArt card={mvp} />
              <FoilShimmer tier={mvp.traits?.tier ?? 'epic'} play />
            </Animated.View>
            <View style={s.mvpTag}>
              <Ionicons name="star" size={14} color={colors.bg} />
              <Text style={s.mvpTagText}>MVP · {mvp.playerName}</Text>
            </View>
          </Animated.View>
        ) : null}
        <Text style={s.finaleHint}>Tap for the box score</Text>
      </Pressable>
    </Animated.View>
  );
}

const s = themed(() => StyleSheet.create({
  board: { backgroundColor: colors.bgRaised, borderRadius: radius.lg, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border },
  boardRow: { flexDirection: 'row', alignItems: 'center' },
  boardSide: { flex: 1, alignItems: 'center' },
  boardName: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
  boardMid: { alignItems: 'center', width: 92 },
  period: { color: colors.textDim, fontWeight: '900', letterSpacing: 1.5, fontSize: 13 },
  clock: { color: colors.text, fontWeight: '900', fontSize: 24, fontVariant: ['tabular-nums'], marginTop: 2 },
  diamond: { width: 32, height: 22 },
  base: { position: 'absolute', width: 10, height: 10, borderWidth: 1.5, borderColor: colors.textMuted, transform: [{ rotate: '45deg' }] },
  baseOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  out: { width: 7, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: colors.textMuted },
  outOn: { backgroundColor: colors.red, borderColor: colors.red },
  score: { color: colors.text, fontSize: 44, fontWeight: '900', fontVariant: ['tabular-nums'] },
  momentum: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceHigh, marginTop: 10, overflow: 'hidden' },
  momentumFill: { position: 'absolute', top: 0, bottom: 0 },
  momentumMid: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: colors.bg },
  momentumLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  momentumText: { color: colors.red, fontSize: 11, fontWeight: '800' },
  stage: { minHeight: 132, justifyContent: 'center', marginTop: 10 },
  stageText: { color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  spot: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  spotCard: {
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 2,
    backgroundColor: colors.surface,
    shadowOpacity: 0.8,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
  },
  spotShine: { position: 'absolute', top: -40, bottom: -40, width: 50 },
  spotName: { color: colors.text, fontWeight: '900', fontSize: 17 },
  spotText: { marginTop: 6, fontSize: 15, lineHeight: 20 },
  spotTag: { marginTop: 6, fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  strip: { flexDirection: 'row', justifyContent: 'center', gap: 8, zIndex: 2 },
  stripCard: {
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1.5,
    backgroundColor: colors.surface,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  stripShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  stripOvr: { position: 'absolute', top: 3, right: 4, fontWeight: '900', fontSize: 12, textShadowColor: '#000', textShadowRadius: 4 },
  stripName: { position: 'absolute', left: 3, right: 3, bottom: 3, color: colors.text, fontSize: 9.5, fontWeight: '800', textAlign: 'center' },
  flame: { position: 'absolute', top: 3, left: 3 },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 12 },
  ctrl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ctrlOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  ctrlText: { color: colors.text, fontWeight: '800', fontSize: 13 },
  feed: { flex: 1, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 7, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowBreak: { backgroundColor: colors.bgRaised },
  marker: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  rowTime: { color: colors.textMuted, fontSize: 11, fontWeight: '700', width: 58, marginTop: 2, fontVariant: ['tabular-nums'] },
  rowText: { color: colors.textDim, fontSize: 14, lineHeight: 19 },
  rowScore: { color: colors.textMuted, fontSize: 12, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
  finale: { position: 'absolute', top: -space(3), left: -space(5), right: -space(5), bottom: 0, backgroundColor: 'rgba(5,6,9,0.9)', zIndex: 10 },
  finaleInner: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  finaleBanner: { fontSize: 18, fontWeight: '900', letterSpacing: 5, textTransform: 'uppercase' },
  finaleScore: { color: colors.text, fontSize: 56, fontWeight: '900', fontVariant: ['tabular-nums'], marginTop: 6 },
  mvpCard: {
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.gold,
    backgroundColor: colors.surface,
    shadowColor: colors.gold,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 0 },
  },
  mvpTag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.gold, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginTop: 14 },
  mvpTagText: { color: colors.bg, fontWeight: '900' },
  finaleHint: { color: colors.textMuted, marginTop: 28, fontSize: 13 },
}));
