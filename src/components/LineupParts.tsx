import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { mediaUrl } from '../lib/api';
import { colors, radius, space, tierColor, themed } from '../lib/theme';
import type { Card, Chemistry, Lineup, LineupSlot, PlayLeague } from '../lib/types';
import { LeagueIcon } from './LeagueIcon';
import { CardTile } from './CardTile';
import { TraitBadges } from './TraitBadges';
import { Button, OverallBadge } from './ui';

/** The rating a walk-on plays at, as on the server. */
export const WALK_ON = 40;

/** The team's rating: the average of whoever plays each spot, walk-ons counted at 40. */
export function teamOverall(cards: (Card | null)[]): number {
  if (!cards.length) return 0;
  return Math.round(cards.reduce((sum, c) => sum + (c ? c.overall : WALK_ON), 0) / cards.length);
}

export function CardThumb({ card, size = 48 }: { card: Card | null; size?: number }) {
  const h = size * 1.4;
  if (!card)
    return (
      <View style={[s.thumb, s.thumbEmpty, { width: size, height: h }]}>
        <Ionicons name="add" size={20} color={colors.textMuted} />
      </View>
    );
  if (!card.images.cropped)
    return (
      <LinearGradient colors={['#1E2433', '#0E1118']} style={[s.thumb, { width: size, height: h, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={s.initials}>{initials(card.playerName)}</Text>
      </LinearGradient>
    );
  return (
    <Image
      source={{ uri: mediaUrl(card.images.cropped) }}
      style={[s.thumb, { width: size, height: h }]}
      contentFit={card.grade ? 'contain' : 'cover'}
    />
  );
}

export function initials(name: string | null | undefined) {
  return (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

/**
 * One spot in a lineup: the position code, who plays it, and a note when someone fills in. The right side holds
 * whatever the screen needs, like a Swap label.
 */
export function SpotRow({
  code,
  label,
  accepts,
  card,
  note,
  highlight,
  right,
  onPress,
  disabled,
}: {
  code: string;
  label: string;
  accepts: string[];
  card: Card | null;
  note?: string | null;
  highlight?: boolean;
  right?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const bar = card ? tierColor(card.overall) : colors.border;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      style={({ pressed }) => [s.spot, highlight && s.spotHighlight, pressed && { opacity: 0.85 }]}
    >
      <View style={[s.bar, { backgroundColor: bar }]} />
      <View style={s.codeBox}>
        <Text style={s.code}>{code}</Text>
      </View>
      <CardThumb card={card} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[s.name, !card && { color: colors.textMuted }]} numberOfLines={1}>
          {card?.playerName ?? 'Walk-on'}
        </Text>
        <Text style={s.meta} numberOfLines={1}>
          {card ? [card.position, card.year].filter(Boolean).join(' · ') : `${label} · takes ${accepts.join(', ')}`}
        </Text>
        {card ? <TraitBadges traits={card.traits} max={3} parallel={false} style={{ marginTop: 4 }} /> : null}
        {note ? (
          <Text style={s.note} numberOfLines={2}>
            {note}
          </Text>
        ) : null}
      </View>
      <OverallBadge overall={card?.overall ?? WALK_ON} size={34} />
      {right}
    </Pressable>
  );
}

/** A spot's note on the saved lineup: who fills in when the starter can't play. */
export function slotNote(slot: LineupSlot): string | null {
  const plays = slot.playsToday;
  if (!slot.card) return plays ? `Open spot, ${plays.playerName} fills in from the bench` : 'Open spot, a walk-on plays here';
  if (slot.fromBench && plays) return `${slot.card.playerName} can't play, ${plays.playerName} fills in`;
  if (!plays) return `${slot.card.playerName} can't play, a walk-on plays here`;
  return null;
}

/** The top of a lineup: the league, the team rating and a line on where it stands. */
export function LineupHeader({ league, overall, title, line, ready }: { league: PlayLeague; overall: number; title: string; line: string; ready: boolean }) {
  return (
    <LinearGradient colors={[colors.goldTint, colors.surface]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.header}>
      <View style={s.headerIcon}>
        <LeagueIcon league={league} size={22} color={colors.bg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.headerTitle}>{title}</Text>
        <Text style={[s.headerLine, ready ? { color: colors.textDim } : { color: colors.gold }]}>{line}</Text>
      </View>
      <View style={{ alignItems: 'center' }}>
        <Text style={[s.teamOvr, { color: tierColor(overall) }]}>{overall || '-'}</Text>
        <Text style={s.teamOvrLabel}>TEAM</Text>
      </View>
    </LinearGradient>
  );
}

/**
 * Team chemistry for a lineup: what links the cards and the boost it gives. Small on purpose: +1 each for two
 * cards from the same team or year, +2 for three or more, at most +3 a player and +10 a team.
 */
export function ChemistryRow({ chemistry, compact }: { chemistry: Chemistry | null | undefined; compact?: boolean }) {
  const total = chemistry?.total ?? 0;
  const links = chemistry?.links ?? [];
  return (
    <View style={[s.chem, total > 0 && s.chemOn]}>
      <View style={[s.chemIcon, total > 0 && { backgroundColor: colors.gold }]}>
        <Ionicons name="flask" size={16} color={total > 0 ? colors.bg : colors.textMuted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.chemTitle}>{total > 0 ? `Team chemistry +${total}` : 'No team chemistry yet'}</Text>
        <Text style={s.chemLine} numberOfLines={compact ? 1 : 3}>
          {links.length
            ? links.map((l) => `${l.text} (+${l.bonus} each)`).join(', ')
            : 'Two cards from the same team or the same year give each a small boost.'}
        </Text>
      </View>
    </View>
  );
}

export type PickTarget = { kind: 'slot'; slot: LineupSlot } | { kind: 'bench' };

/** A sheet of your cards to put in a spot or on the bench. `where` says where each card is now. */
export function CardPicker({
  target,
  cards,
  where,
  current,
  onClose,
  onPick,
  clearLabel = 'Leave this spot open',
}: {
  target: PickTarget | null;
  cards: Card[];
  where: Map<string, string>;
  /** The card in the spot now, if any. */
  current?: string | null;
  onClose: () => void;
  onPick: (c: Card | null) => void;
  clearLabel?: string;
}) {
  const { width } = useWindowDimensions();
  const tile = (width - space(5) * 2 - 12 * 2) / 3;

  const list = useMemo(() => {
    if (!target) return [];
    if (target.kind === 'bench') return cards.filter((c) => !where.has(c.id));
    const accepts = target.slot.accepts;
    return cards.filter((c) => !c.position || accepts.includes(c.position.toUpperCase()));
  }, [target, cards, where]);

  const title = target?.kind === 'slot' ? `${target.slot.label} (${target.slot.accepts.join(', ')})` : 'Add to the bench';

  return (
    <Modal visible={!!target} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={s.sheet}>
        <View style={s.sheetHead}>
          <Text style={s.sheetTitle} numberOfLines={1}>
            {title}
          </Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={s.link}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: space(5), paddingTop: 0, paddingBottom: space(12) }}>
          {target?.kind === 'slot' && current ? (
            <Button title={clearLabel} kind="secondary" icon="remove-circle-outline" onPress={() => onPick(null)} style={{ marginBottom: 16 }} />
          ) : null}
          {list.length ? (
            <View style={s.grid}>
              {list.map((c) => {
                const at = where.get(c.id);
                const here = c.id === current;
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
              {target?.kind === 'bench' ? 'Every card with ratings is already in your lineup.' : 'None of your cards with ratings can play this spot yet.'}
            </Text>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Where each card sits in a saved lineup, for the picker. */
export function whereInLineup(lineup: Lineup): Map<string, string> {
  const m = new Map<string, string>();
  for (const sl of lineup.starters) if (sl.card) m.set(sl.card.id, sl.slot);
  for (const c of lineup.bench) m.set(c.id, 'Bench');
  return m;
}

const s = themed(() => StyleSheet.create({
  thumb: { borderRadius: 6, backgroundColor: colors.surfaceHigh },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
  initials: { color: colors.goldDeep, fontWeight: '900', fontSize: 15 },
  spot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingRight: 12,
    paddingLeft: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  spotHighlight: { borderColor: colors.gold, backgroundColor: colors.goldTint },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  codeBox: { width: 40, alignItems: 'center' },
  code: { color: colors.gold, fontWeight: '900', fontSize: 14, letterSpacing: 0.6 },
  name: { color: colors.text, fontWeight: '800', fontSize: 15 },
  meta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  note: { color: colors.gold, fontSize: 12, marginTop: 3 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: space(4), borderRadius: radius.lg, borderWidth: 1, borderColor: colors.goldDeep },
  headerIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: colors.text, fontWeight: '900', fontSize: 18 },
  headerLine: { marginTop: 3, lineHeight: 19, fontSize: 13 },
  teamOvr: { fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'] },
  teamOvrLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  sheet: { flex: 1, backgroundColor: colors.bg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space(5), gap: 12 },
  sheetTitle: { flex: 1, color: colors.text, fontWeight: '800', fontSize: 18 },
  link: { color: colors.gold, fontWeight: '800', fontSize: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  at: { color: colors.textMuted, fontSize: 11, marginTop: 4, textAlign: 'center' },
  help: { color: colors.textMuted, marginTop: 8, lineHeight: 19 },
  chem: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chemOn: { borderColor: colors.goldDeep, backgroundColor: colors.goldTint },
  chemIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  chemTitle: { color: colors.text, fontWeight: '800', fontSize: 14 },
  chemLine: { color: colors.textMuted, fontSize: 12, marginTop: 2, lineHeight: 17 },
}));
