import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CardPicker, CardThumb, ChemistryRow, LineupHeader, slotNote, SpotRow, teamOverall, whereInLineup, type PickTarget } from '../../../components/LineupParts';
import { TraitBadges } from '../../../components/TraitBadges';
import { Button, Empty, ErrorText, OverallBadge, Screen } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useApi } from '../../../lib/hooks';
import { colors, radius, themed } from '../../../lib/theme';
import { asPlayLeague, type Card, type Lineup } from '../../../lib/types';

/**
 * Your default team for one league: a card in each spot, plus a few on the bench who fill in when a spot is open.
 * Every lineup game starts from it, and you can swap cards for a single game when you start one.
 */
export default function LineupScreen() {
  const { league: raw } = useLocalSearchParams<{ league: string }>();
  const league = asPlayLeague(raw) ?? 'NFL';
  const { data: lineup, setData, error: loadError } = useApi<Lineup>(`/lineups/${league}`);
  const { data: cards } = useApi<Card[]>(`/cards?league=${league}&sort=overall`);
  const [picking, setPicking] = useState<PickTarget | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const where = useMemo(() => (lineup ? whereInLineup(lineup) : new Map<string, string>()), [lineup]);

  const save = async (starters: Record<string, string | null>, bench: string[]) => {
    setError(null);
    setSaving(true);
    try {
      setData(await api<Lineup>(`/lineups/${league}`, { method: 'PUT', body: { starters, bench } }));
      Haptics.selectionAsync().catch(() => {});
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const current = () => {
    const starters: Record<string, string | null> = {};
    for (const sl of lineup!.starters) starters[sl.slot] = sl.card?.id ?? null;
    return { starters, bench: lineup!.bench.map((c) => c.id) };
  };

  /** Puts a card in a spot (or on the bench), moving it out of wherever it was. */
  const place = (card: Card | null, target: PickTarget) => {
    const { starters, bench } = current();
    if (card) {
      for (const k of Object.keys(starters)) if (starters[k] === card.id) starters[k] = null;
    }
    let nextBench = card ? bench.filter((id) => id !== card.id) : bench;
    if (target.kind === 'slot') starters[target.slot.slot] = card?.id ?? null;
    else if (card) nextBench = [...nextBench, card.id];
    setPicking(null);
    save(starters, nextBench);
  };

  const removeFromBench = (id: string) => {
    const { starters, bench } = current();
    save(starters, bench.filter((b) => b !== id));
  };

  if (!lineup)
    return (
      <Screen edges={['bottom']}>
        <ErrorText message={loadError} />
      </Screen>
    );

  const usable = (cards ?? []).filter((c) => c.playable && c.ratingsReady);
  const open = lineup.starters.filter((sl) => !sl.playsToday).length;
  const line = lineup.ready
    ? open
      ? `Ready to play. ${open === 1 ? 'One spot is' : `${open} spots are`} open, so a walk-on plays there.`
      : 'Ready to play. Every lineup game starts with this team.'
    : `Put at least ${lineup.minPlayers} of your cards in it to play. You have ${lineup.readyPlayers}.`;

  return (
    <Screen scroll edges={['bottom']}>
      <Stack.Screen options={{ title: `${league} lineup` }} />

      <View style={{ marginTop: 8 }}>
        <LineupHeader
          league={league}
          title={`Default ${league} lineup`}
          overall={teamOverall(lineup.starters.map((sl) => sl.playsToday))}
          line={line}
          ready={lineup.ready}
        />
      </View>
      <View style={{ marginTop: 10 }}>
        <ChemistryRow chemistry={lineup.chemistry} />
      </View>
      <ErrorText message={error} />

      {!usable.length && cards ? (
        <Empty
          icon="albums-outline"
          title={`No ${league} cards with ratings yet`}
          body="Scan a few cards, then come back to set your lineup."
          action={<Button title="Scan a card" icon="scan" onPress={() => router.navigate('/scan')} />}
        />
      ) : null}

      <Text style={s.section}>Starters</Text>
      <View style={{ gap: 8 }}>
        {lineup.starters.map((slot) => (
          <SpotRow
            key={slot.slot}
            code={slot.slot}
            label={slot.label}
            accepts={slot.accepts}
            card={slot.playsToday}
            note={slotNote(slot)}
            onPress={() => setPicking({ kind: 'slot', slot })}
            disabled={saving}
            right={<Ionicons name="swap-horizontal" size={18} color={colors.textMuted} />}
          />
        ))}
      </View>

      <View style={s.benchHead}>
        <Text style={[s.section, { marginTop: 0, marginBottom: 0 }]}>
          Bench · {lineup.bench.length}/{lineup.benchMax}
        </Text>
        {lineup.bench.length < lineup.benchMax ? (
          <Pressable onPress={() => setPicking({ kind: 'bench' })} hitSlop={8} disabled={saving}>
            <Text style={s.add}>Add</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={s.help}>
        When a starter can't play, like a card you removed from your binder, the best bench card who fits that spot fills in. If nobody fits, a walk-on rated 40 plays it.
      </Text>
      <View style={{ gap: 8, marginTop: 10 }}>
        {lineup.bench.map((c) => (
          <CardRow key={c.id} card={c}>
            <Pressable onPress={() => removeFromBench(c.id)} hitSlop={8} disabled={saving}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </CardRow>
        ))}
      </View>

      <CardPicker
        target={picking}
        cards={usable}
        where={where}
        current={picking?.kind === 'slot' ? picking.slot.card?.id : null}
        onClose={() => setPicking(null)}
        onPick={(c) => picking && place(c, picking)}
      />
    </Screen>
  );
}

function CardRow({ card, children }: { card: Card; children?: React.ReactNode }) {
  return (
    <View style={s.cardRow}>
      <CardThumb card={card} size={40} />
      <View style={{ flex: 1 }}>
        <Text style={s.name} numberOfLines={1}>
          {card.playerName}
        </Text>
        <Text style={s.meta} numberOfLines={1}>
          {[card.position, card.year, card.setName].filter(Boolean).join(' · ')}
        </Text>
        <TraitBadges traits={card.traits} max={3} parallel={false} style={{ marginTop: 4 }} />
      </View>
      <OverallBadge overall={card.overall} size={30} />
      {children}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 24, marginBottom: 12 },
  benchHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 },
  add: { color: colors.gold, fontWeight: '800', fontSize: 16 },
  help: { color: colors.textMuted, marginTop: 8, lineHeight: 19 },
  name: { color: colors.text, fontWeight: '800' },
  meta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
}));
