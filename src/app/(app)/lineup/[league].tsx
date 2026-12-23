import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CardTile } from '../../../components/CardTile';
import { Button, Empty, ErrorText, OverallBadge, Screen } from '../../../components/ui';
import { api, mediaUrl } from '../../../lib/api';
import { useApi } from '../../../lib/hooks';
import { colors, radius, space } from '../../../lib/theme';
import type { Card, Lineup, LineupSlot } from '../../../lib/types';
import { TraitBadges } from '../../../components/TraitBadges';

type Picking = { kind: 'slot'; slot: LineupSlot } | { kind: 'bench' } | null;

/** Your saved team for one league: a card in each spot, plus a few on the bench who fill in when a spot is open. */
export default function LineupScreen() {
  const { league: raw } = useLocalSearchParams<{ league: string }>();
  const league = raw?.toUpperCase() === 'NBA' ? 'NBA' : 'NFL';
  const { data: lineup, setData, error: loadError } = useApi<Lineup>(`/lineups/${league}`);
  const { data: cards } = useApi<Card[]>(`/cards?league=${league}&sort=overall`);
  const [picking, setPicking] = useState<Picking>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
    for (const s of lineup!.starters) starters[s.slot] = s.card?.id ?? null;
    return { starters, bench: lineup!.bench.map((c) => c.id) };
  };

  /** Puts a card in a spot (or on the bench), moving it out of wherever it was. */
  const place = (card: Card | null, target: Exclude<Picking, null>) => {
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
  const open = lineup.starters.filter((s) => !s.playsToday).length;

  return (
    <Screen scroll edges={['bottom']}>
      <Stack.Screen options={{ title: `${league} lineup` }} />

      <View style={[s.status, lineup.ready ? s.statusReady : s.statusNot]}>
        <Ionicons name={lineup.ready ? 'checkmark-circle' : 'alert-circle'} size={20} color={lineup.ready ? colors.green : colors.gold} />
        <Text style={s.statusText}>
          {lineup.ready
            ? open
              ? `Ready to play. ${open === 1 ? 'One spot is' : `${open} spots are`} open, so a walk-on plays there.`
              : 'Ready to play. Every spot has one of your cards.'
            : `Put at least ${lineup.minPlayers} of your cards in the lineup to play lineup games. You have ${lineup.readyPlayers}.`}
        </Text>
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
      <View style={{ gap: 10 }}>
        {lineup.starters.map((slot) => (
          <SlotRow key={slot.slot} slot={slot} onPress={() => setPicking({ kind: 'slot', slot })} disabled={saving} />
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

      <Picker
        picking={picking}
        cards={usable}
        lineup={lineup}
        onClose={() => setPicking(null)}
        onPick={(c) => picking && place(c, picking)}
      />
    </Screen>
  );
}

function SlotRow({ slot, onPress, disabled }: { slot: LineupSlot; onPress: () => void; disabled: boolean }) {
  const plays = slot.playsToday;
  let note: string | null = null;
  if (!slot.card) note = plays ? `Open spot, ${plays.playerName} fills in from the bench` : 'Open spot, a walk-on plays here';
  else if (slot.fromBench && plays) note = `${slot.card.playerName} can't play, ${plays.playerName} fills in`;
  else if (!plays) note = `${slot.card.playerName} can't play, a walk-on plays here`;

  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [s.slot, pressed && { opacity: 0.85 }]}>
      <View style={s.slotTag}>
        <Text style={s.slotCode}>{slot.slot}</Text>
      </View>
      {plays ? <Thumb card={plays} /> : <View style={[s.thumb, s.thumbEmpty]}><Ionicons name="add" size={20} color={colors.textMuted} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={s.slotName} numberOfLines={1}>
          {slot.card?.playerName ?? (plays ? plays.playerName : 'Empty')}
        </Text>
        <Text style={s.slotMeta} numberOfLines={1}>
          {slot.label} · takes {slot.accepts.join(', ')}
        </Text>
        {plays ? <TraitBadges traits={plays.traits} max={3} parallel={false} style={{ marginTop: 4 }} /> : null}
        {note ? (
          <Text style={s.slotNote} numberOfLines={2}>
            {note}
          </Text>
        ) : null}
      </View>
      {plays ? <OverallBadge overall={plays.overall} size={34} /> : null}
    </Pressable>
  );
}

function Thumb({ card }: { card: Card }) {
  return <Image source={{ uri: mediaUrl(card.images.cropped) }} style={s.thumb} contentFit={card.grade ? 'contain' : 'cover'} />;
}

function CardRow({ card, children }: { card: Card; children?: React.ReactNode }) {
  return (
    <View style={s.cardRow}>
      <Thumb card={card} />
      <View style={{ flex: 1 }}>
        <Text style={s.slotName} numberOfLines={1}>
          {card.playerName}
        </Text>
        <Text style={s.slotMeta} numberOfLines={1}>
          {[card.position, card.year, card.setName].filter(Boolean).join(' · ')}
        </Text>
        <TraitBadges traits={card.traits} max={3} parallel={false} style={{ marginTop: 4 }} />
      </View>
      <OverallBadge overall={card.overall} size={30} />
      {children}
    </View>
  );
}

function Picker({ picking, cards, lineup, onClose, onPick }: {
  picking: Picking;
  cards: Card[];
  lineup: Lineup;
  onClose: () => void;
  onPick: (c: Card | null) => void;
}) {
  const { width } = useWindowDimensions();
  const tile = (width - space(5) * 2 - 12 * 2) / 3;

  const where = useMemo(() => {
    const m = new Map<string, string>();
    for (const sl of lineup.starters) if (sl.card) m.set(sl.card.id, sl.slot);
    for (const c of lineup.bench) m.set(c.id, 'Bench');
    return m;
  }, [lineup]);

  const list = useMemo(() => {
    if (!picking) return [];
    if (picking.kind === 'bench') return cards.filter((c) => !where.has(c.id));
    const accepts = picking.slot.accepts;
    return cards.filter((c) => !c.position || accepts.includes(c.position.toUpperCase()));
  }, [picking, cards, where]);

  const title = picking?.kind === 'slot' ? `${picking.slot.label} (${picking.slot.accepts.join(', ')})` : 'Add to the bench';

  return (
    <Modal visible={!!picking} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={s.sheet}>
        <View style={s.sheetHead}>
          <Text style={s.sheetTitle} numberOfLines={1}>
            {title}
          </Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={s.add}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: space(5), paddingTop: 0, paddingBottom: space(12) }}>
          {picking?.kind === 'slot' && picking.slot.card ? (
            <Button title="Leave this spot open" kind="secondary" icon="remove-circle-outline" onPress={() => onPick(null)} style={{ marginBottom: 16 }} />
          ) : null}
          {list.length ? (
            <View style={s.grid}>
              {list.map((c) => {
                const at = where.get(c.id);
                const here = picking?.kind === 'slot' && at === picking.slot.slot;
                return (
                  <View key={c.id} style={{ width: tile }}>
                    <CardTile card={c} width={tile} selected={here} onPress={() => onPick(c)} />
                    {at && !here ? <Text style={s.at}>Now: {at}</Text> : null}
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={s.help}>
              {picking?.kind === 'bench'
                ? 'Every card with ratings is already in your lineup.'
                : "None of your cards with ratings can play this spot yet."}
            </Text>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  status: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: space(3), borderRadius: radius.md, borderWidth: 1, marginTop: 8 },
  statusReady: { borderColor: '#24533A', backgroundColor: '#0F1D16' },
  statusNot: { borderColor: colors.goldDeep, backgroundColor: '#221C10' },
  statusText: { flex: 1, color: colors.text, lineHeight: 20 },
  section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 24, marginBottom: 12 },
  benchHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 },
  add: { color: colors.gold, fontWeight: '800', fontSize: 16 },
  help: { color: colors.textMuted, marginTop: 8, lineHeight: 19 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  slotTag: { width: 44, alignItems: 'center' },
  slotCode: { color: colors.gold, fontWeight: '900', fontSize: 15, letterSpacing: 0.5 },
  thumb: { width: 40, height: 56, borderRadius: 6, backgroundColor: colors.surfaceHigh },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
  slotName: { color: colors.text, fontWeight: '800' },
  slotMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  slotNote: { color: colors.gold, fontSize: 12, marginTop: 3 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  sheet: { flex: 1, backgroundColor: colors.bg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space(5), gap: 12 },
  sheetTitle: { flex: 1, color: colors.text, fontWeight: '800', fontSize: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  at: { color: colors.textMuted, fontSize: 11, marginTop: 4, textAlign: 'center' },
});
