import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../../../components/Avatar';
import { CardPicker, ChemistryRow, slotNote, SpotRow, teamOverall, type PickTarget } from '../../../components/LineupParts';
import { Button, ErrorText, Screen, Segmented } from '../../../components/ui';
import { api } from '../../../lib/api';
import { refreshWidgets } from '../../../lib/widgets';
import { chemistryFor } from '../../../lib/chemistry';
import { useApi } from '../../../lib/hooks';
import { useMySports } from '../../../lib/sports';
import { colors, radius, space, themed } from '../../../lib/theme';
import { asPlayLeague, PLAY_LEAGUES, type Card, type Friend, type Game, type GameType, type Lineup, type LineupSlot, type PlayLeague } from '../../../lib/types';

type Opp = 'ai' | 'friend';
type Difficulty = 'easy' | 'normal' | 'hard';

export default function NewGame() {
  const params = useLocalSearchParams<{ type?: string; league?: string }>();
  const [type, setType] = useState<GameType>(params.type === 'draft' ? 'draft' : 'lineup');
  const mySports = useMySports();
  const [league, setLeagueRaw] = useState<PlayLeague>(asPlayLeague(params.league) ?? mySports[0]);
  // My sports, plus the one this screen was opened for if it's not among them.
  const leagues = PLAY_LEAGUES.filter((l) => mySports.includes(l) || l === league);
  /** Cards swapped in for this game only, by spot. A null means leave the spot open. */
  const [swaps, setSwaps] = useState<Record<string, Card | null>>({});
  const [picking, setPicking] = useState<PickTarget | null>(null);
  const setLeague = (l: PlayLeague) => {
    setLeagueRaw(l);
    setSwaps({});
  };
  const [opp, setOpp] = useState<Opp>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [friendId, setFriendId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { data: friends } = useApi<Friend[]>('/friends');
  const accepted = (friends ?? []).filter((f) => f.status === 'accepted');
  const { data: lineup } = useApi<Lineup>(type === 'lineup' ? `/lineups/${league}` : null);
  const { data: cards } = useApi<Card[]>(type === 'lineup' ? `/cards?league=${league}&sort=overall` : null);
  const usable = useMemo(() => (cards ?? []).filter((c) => c.playable && c.ratingsReady), [cards]);
  const swapped = Object.keys(swaps).length > 0;

  /** Who plays each spot in this game: a swap, else the default lineup. */
  const team = useMemo(() => {
    if (!lineup) return [];
    return lineup.starters.map((slot) => {
      const swap = slot.slot in swaps;
      return { slot, card: swap ? swaps[slot.slot]! : slot.playsToday, swap };
    });
  }, [lineup, swaps]);

  const chemistry = useMemo(() => chemistryFor(team.map((t) => ({ team: t.card?.team, year: t.card?.year }))), [team]);

  const where = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of team) if (t.card) m.set(t.card.id, t.slot.slot);
    for (const c of lineup?.bench ?? []) if (!m.has(c.id)) m.set(c.id, 'Bench');
    return m;
  }, [team, lineup]);

  /** Puts a card in a spot for this game; if it was in another spot, that spot gets the card it replaces. */
  const swapIn = (card: Card | null, target: PickTarget) => {
    setPicking(null);
    if (target.kind !== 'slot') return;
    const next = { ...swaps };
    const here = team.find((t) => t.slot.slot === target.slot.slot);
    if (card) {
      const from = team.find((t) => t.card?.id === card.id && t.slot.slot !== target.slot.slot);
      if (from) next[from.slot.slot] = here?.card && fits(here.card, from.slot) ? here.card : null;
    }
    const base = lineup?.starters.find((sl) => sl.slot === target.slot.slot)?.playsToday ?? null;
    if ((card?.id ?? null) === (base?.id ?? null)) delete next[target.slot.slot];
    else next[target.slot.slot] = card;
    for (const k of Object.keys(next)) {
      const b = lineup?.starters.find((sl) => sl.slot === k)?.playsToday ?? null;
      if ((next[k]?.id ?? null) === (b?.id ?? null)) delete next[k];
    }
    setSwaps(next);
  };

  /** This game's team for the server: every spot as it'll play, and the bench minus anyone moved up. */
  const gameLineup = () => {
    const starters: Record<string, string | null> = {};
    for (const t of team) starters[t.slot.slot] = t.card?.id ?? null;
    const used = new Set(Object.values(starters).filter(Boolean));
    return { starters, bench: (lineup?.bench ?? []).map((c) => c.id).filter((id) => !used.has(id)) };
  };

  const create = async () => {
    setError(null);
    if (opp === 'friend' && !friendId) return setError('Pick a friend to challenge.');
    if (type === 'lineup' && lineup && !lineup.ready && !swapped)
      return setError(`Set at least ${lineup.minPlayers} cards in your ${league} lineup first.`);
    setBusy(true);
    try {
      const game = await api<Game>('/games', {
        body: {
          league,
          type,
          mode: opp,
          friendUserId: opp === 'friend' ? friendId : null,
          difficulty: opp === 'ai' ? difficulty : null,
          lineup: type === 'lineup' && swapped ? gameLineup() : null,
        },
      });
      refreshWidgets({ force: true }).catch(() => {});
      router.replace(`/game/${game.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={s.label}>Game</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Choice icon="list-outline" title="Lineup game" body="Your saved lineup plays" on={type === 'lineup'} onPress={() => setType('lineup')} />
        <Choice icon="shuffle-outline" title="Draft Duel" body="Draft from both binders" on={type === 'draft'} onPress={() => setType('draft')} />
      </View>

      {leagues.length > 1 ? (
        <>
          <Text style={s.label}>League</Text>
          <Segmented value={league} onChange={setLeague} options={leagues.map((l) => ({ value: l, label: l }))} />
        </>
      ) : null}

      {type === 'lineup' && lineup ? (
        <>
          <View style={s.teamHead}>
            <Text style={[s.label, { marginTop: 0, marginBottom: 0, flex: 1 }]}>Your team</Text>
            <Text style={[s.teamOvr]}>{teamOverall(team.map((t) => t.card))} OVR</Text>
          </View>
          <Text style={s.help}>
            {swapped
              ? 'Swaps are for this game only. Your default lineup stays the same.'
              : lineup.ready
                ? `Your default ${league} lineup. Tap a spot to swap a card in for this game.`
                : `Your ${league} lineup needs at least ${lineup.minPlayers} cards. Tap a spot to add one for this game, or set your default.`}
          </Text>
          <View style={{ gap: 8, marginTop: 12 }}>
            {team.map((t) => (
              <SpotRow
                key={t.slot.slot}
                code={t.slot.slot}
                label={t.slot.label}
                accepts={t.slot.accepts}
                card={t.card}
                note={t.swap ? 'Swapped in for this game' : slotNote(t.slot)}
                highlight={t.swap}
                onPress={() => setPicking({ kind: 'slot', slot: t.slot })}
                right={<Ionicons name="swap-horizontal" size={18} color={t.swap ? colors.gold : colors.textMuted} />}
              />
            ))}
          </View>
          <View style={{ marginTop: 10 }}>
            <ChemistryRow chemistry={chemistry} compact />
          </View>
          <View style={s.teamLinks}>
            {swapped ? (
              <Pressable onPress={() => setSwaps({})} hitSlop={8}>
                <Text style={s.link}>Back to default</Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable onPress={() => router.push(`/lineup/${league}`)} hitSlop={8}>
              <Text style={s.link}>Edit default lineup</Text>
            </Pressable>
          </View>
          <CardPicker
            target={picking}
            cards={usable}
            where={where}
            current={picking?.kind === 'slot' ? team.find((t) => t.slot.slot === picking.slot.slot)?.card?.id : null}
            clearLabel="Leave this spot open for this game"
            onClose={() => setPicking(null)}
            onPick={(c) => picking && swapIn(c, picking)}
          />
        </>
      ) : null}

      <Text style={s.label}>Opponent</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Choice icon="hardware-chip-outline" title="Binder Bot" body="Plays right away" on={opp === 'ai'} onPress={() => setOpp('ai')} />
        <Choice icon="people-outline" title="A friend" body={type === 'lineup' ? 'Their lineup plays yours' : 'They get an invite'} on={opp === 'friend'} onPress={() => setOpp('friend')} />
      </View>

      {opp === 'ai' ? (
        <>
          <Text style={s.label}>Difficulty</Text>
          <Segmented
            value={difficulty}
            onChange={setDifficulty}
            options={[
              { value: 'easy', label: 'Easy' },
              { value: 'normal', label: 'Normal' },
              { value: 'hard', label: 'Hard' },
            ]}
          />
          <Text style={s.help}>
            {type === 'lineup'
              ? "The bot fields a lineup of real players near your lineup's level. Hard brings better ones."
              : "The bot brings real cards near your binder's level. Hard brings better ones."}
          </Text>
        </>
      ) : (
        <>
          <Text style={s.label}>Friend</Text>
          {accepted.length ? (
            <View style={{ gap: 8 }}>
              {accepted.map((f) => (
                <Pressable key={f.user.id} onPress={() => setFriendId(f.user.id)} style={[s.friend, friendId === f.user.id && s.friendOn]}>
                  <Avatar name={f.user.displayName} url={f.user.avatarUrl} size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.friendName}>{f.user.displayName}</Text>
                    <Text style={s.friendUser}>@{f.user.username}</Text>
                  </View>
                  {friendId === f.user.id ? <Ionicons name="checkmark-circle" size={22} color={colors.gold} /> : null}
                </Pressable>
              ))}
            </View>
          ) : (
            <Text style={s.help}>No friends yet. Add one by username on the You tab, then challenge them here.</Text>
          )}
        </>
      )}

      <View style={s.how}>
        <Text style={s.howTitle}>How it works</Text>
        {type === 'lineup' ? (
          <>
            <Text style={s.howLine}>1. Each side plays their default lineup, with any swaps made for this game.</Text>
            <Text style={s.howLine}>2. An open spot goes to a bench card who fits, or a walk-on if nobody does.</Text>
            <Text style={s.howLine}>3. Cards from the same team or year add a small chemistry boost.</Text>
            <Text style={s.howLine}>4. We play the game out from the ratings and write the recap.</Text>
          </>
        ) : (
          <>
            <Text style={s.howLine}>1. Each side brings cards from their binder into one pool.</Text>
            <Text style={s.howLine}>2. You take turns drafting five, from either side's cards.</Text>
            <Text style={s.howLine}>3. We play the game out from the ratings and write the recap.</Text>
          </>
        )}
      </View>

      <ErrorText message={error} />
      <Button title={opp === 'ai' ? 'Start game' : 'Send challenge'} onPress={create} loading={busy} style={{ marginTop: 12 }} />
    </Screen>
  );
}

function Choice({ icon, title, body, on, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.choice, on && s.choiceOn]}>
      <Ionicons name={icon} size={24} color={on ? colors.gold : colors.textDim} />
      <Text style={[s.choiceTitle, on && { color: colors.text }]}>{title}</Text>
      <Text style={s.choiceBody}>{body}</Text>
    </Pressable>
  );
}

function fits(card: Card, slot: LineupSlot) {
  return !card.position || slot.accepts.includes(card.position.toUpperCase());
}

const s = themed(() => StyleSheet.create({
  label: { color: colors.textDim, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 22, marginBottom: 10 },
  help: { color: colors.textMuted, marginTop: 10, lineHeight: 19 },
  choice: { flex: 1, padding: space(4), borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 6 },
  choiceOn: { borderColor: colors.gold, backgroundColor: colors.goldTint },
  choiceTitle: { color: colors.textDim, fontWeight: '800', fontSize: 16 },
  choiceBody: { color: colors.textMuted, fontSize: 13 },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  friendOn: { borderColor: colors.gold },
  friendName: { color: colors.text, fontWeight: '700' },
  friendUser: { color: colors.textMuted, fontSize: 13 },
  how: { marginTop: 26, padding: space(4), borderRadius: radius.md, backgroundColor: colors.bgRaised, gap: 6 },
  howTitle: { color: colors.text, fontWeight: '800', marginBottom: 4 },
  howLine: { color: colors.textDim, lineHeight: 20 },
  teamHead: { flexDirection: 'row', alignItems: 'center', marginTop: 22 },
  teamOvr: { color: colors.gold, fontWeight: '900', fontSize: 15 },
  teamLinks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  link: { color: colors.gold, fontWeight: '800' },
}));
