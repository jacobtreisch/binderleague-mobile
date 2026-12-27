import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { cardSubtitle } from '../../../components/CardTile';
import { GradeFields, gradeForm, gradeInput, type GradeForm } from '../../../components/GradeFields';
import { BoostList, FoilShimmer, TIER_COLOR, TraitBadges } from '../../../components/TraitBadges';
import { RatingBars } from '../../../components/RatingBars';
import { Button, ErrorText, OverallBadge, Panel, Screen, Segmented } from '../../../components/ui';
import { api, mediaUrl } from '../../../lib/api';
import { refreshWidgets } from '../../../lib/widgets';
import { useApi } from '../../../lib/hooks';
import { CARD_RATIO, colors, radius, tierColor, tierName, themed } from '../../../lib/theme';
import { LEAGUE_NAMES, type Card } from '../../../lib/types';

type View_ = 'card' | 'photo' | 'back';

export default function CardDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: card, setData: setCard, error } = useApi<Card>(`/cards/${id}`);
  const [view, setView] = useState<View_>('card');
  const [busy, setBusy] = useState(false);
  const [grade, setGrade] = useState<GradeForm | null>(null);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [gradeBusy, setGradeBusy] = useState(false);
  const { width } = useWindowDimensions();
  const imgW = Math.min(width * 0.68, 300);

  if (!card)
    return (
      <Screen edges={[]}>
        <ErrorText message={error} />
      </Screen>
    );

  const src = view === 'card' ? card.images.cropped : view === 'photo' ? card.images.original : card.images.back;
  const views: { value: View_; label: string }[] = [
    { value: 'card', label: 'Card' },
    { value: 'photo', label: 'Your photo' },
    ...(card.images.back ? [{ value: 'back' as View_, label: 'Back' }] : []),
  ];
  const rated = card.playable && card.ratingsReady;
  const tier = card.traits?.tier;
  const c = tier === 'legendary' || tier === 'epic' ? TIER_COLOR[tier] : rated ? tierColor(card.overall) : colors.border;
  const slab = !!card.grade;

  const editGrade = () => {
    setGradeError(null);
    setGrade(card.grade ? gradeForm(card.grade, true) : { ...gradeForm(null, false), graded: true });
  };
  const saveGrade = async () => {
    if (!grade) return;
    const g = gradeInput(grade);
    if (g.error) return setGradeError(g.error);
    setGradeBusy(true);
    setGradeError(null);
    try {
      const next = g.input
        ? await api<Card>(`/cards/${card.id}/grade`, { method: 'PUT', body: g.input })
        : await api<Card>(`/cards/${card.id}/grade`, { method: 'DELETE' });
      setCard(next);
      setGrade(null);
    } catch (e) {
      setGradeError((e as Error).message);
    } finally {
      setGradeBusy(false);
    }
  };
  const removeGrade = () =>
    Alert.alert('Remove the grade?', 'The grade bonus comes off and the picture goes back to card shape.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setGradeBusy(true);
          try {
            setCard(await api<Card>(`/cards/${card.id}/grade`, { method: 'DELETE' }));
            setGrade(null);
          } catch (e) {
            setGradeError((e as Error).message);
          } finally {
            setGradeBusy(false);
          }
        },
      },
    ]);

  const remove = () =>
    Alert.alert('Remove this card?', `${card.playerName} will come out of your binder.`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await api(`/cards/${card.id}`, { method: 'DELETE' });
            refreshWidgets({ force: true }).catch(() => {});
            router.back();
          } catch (e) {
            Alert.alert("Couldn't remove it", (e as Error).message);
            setBusy(false);
          }
        },
      },
    ]);

  return (
    <Screen scroll edges={['bottom']}>
      <View style={{ alignItems: 'center' }}>
        <View
          style={[
            s.image,
            { width: imgW, height: view === 'card' ? imgW / CARD_RATIO : imgW * 1.33, borderColor: view === 'card' ? c : colors.border },
          ]}
        >
          <Image
            source={{ uri: mediaUrl(src) }}
            style={StyleSheet.absoluteFill}
            contentFit={view === 'card' && !slab ? 'cover' : 'contain'}
            transition={150}
          />
          {view === 'card' ? <FoilShimmer tier={tier} /> : null}
        </View>
        {views.length > 1 ? (
          <View style={{ alignSelf: 'stretch', marginTop: 14 }}>
            <Segmented value={view} onChange={setView} options={views} />
          </View>
        ) : null}
      </View>

      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{card.playerName}</Text>
          <Text style={s.sub}>{cardSubtitle(card)}</Text>
          <Text style={s.sub}>
            {[card.team, card.cardNumber ? `#${card.cardNumber}` : null, LEAGUE_NAMES[card.league]].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {rated ? <OverallBadge overall={card.overall} size={60} /> : null}
      </View>
      <TraitBadges traits={card.traits} size="lg" style={{ marginTop: 12 }} />

      {!card.playable ? (
        <Panel style={{ marginTop: 18 }}>
          <Text style={s.panelTitle}>Game mode not supported yet</Text>
          <Text style={s.panelBody}>{card.unplayableReason ?? 'Only NFL, NBA, MLB and NHL cards play in games for now.'}</Text>
        </Panel>
      ) : !card.ratingsReady ? (
        <Panel style={{ marginTop: 18 }}>
          <Text style={s.panelTitle}>Ratings are on the way</Text>
          <Text style={s.panelBody}>We couldn't finish this card's ratings yet. Check back in a bit.</Text>
        </Panel>
      ) : (
        <Panel style={{ marginTop: 18 }}>
          <View style={s.ratingHead}>
            <Text style={[s.tier, { color: c }]}>{tierName(card.overall)}</Text>
            <Text style={s.position}>
              {card.positionName ?? card.position}
              {card.statsSeason ? ` · rated on ${card.statsSeason}` : ''}
            </Text>
          </View>
          <RatingBars ratings={card.ratings} />
          {card.traits?.boosts.length ? (
            <View style={s.boosts}>
              <Text style={s.boostsTitle}>What adds to this card</Text>
              <BoostList traits={card.traits} boost={card.boost} />
              {card.grade && card.grade.bonus > 0 ? (
                <Text style={s.boostFoot}>
                  {card.cardOverall} for the card, +{card.grade.bonus} for your {card.grade.badge}, {card.overall} for your copy.
                </Text>
              ) : null}
            </View>
          ) : null}
          {card.scoutingNote ? <Text style={s.note}>{card.scoutingNote}</Text> : null}
          {card.needsReview ? (
            <View style={s.review}>
              <Ionicons name="time-outline" size={16} color={colors.gold} />
              <Text style={s.reviewText}>
                {card.reviewReason ?? 'This season is recent, so these ratings are marked for a second look and may change.'}
              </Text>
            </View>
          ) : null}
        </Panel>
      )}

      <Panel style={{ marginTop: 18 }}>
        <View style={s.gradeHead}>
          <Text style={s.panelTitle}>Grade</Text>
          {!grade ? (
            <Text style={s.gradeLink} onPress={editGrade}>
              {card.grade ? 'Fix' : 'Add a grade'}
            </Text>
          ) : null}
        </View>
        {grade ? (
          <View style={{ marginTop: 12 }}>
            <GradeFields value={grade} onChange={setGrade} />
            <ErrorText message={gradeError} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Button title="Cancel" kind="ghost" onPress={() => setGrade(null)} style={{ flex: 1 }} disabled={gradeBusy} />
              <Button title="Save" onPress={saveGrade} loading={gradeBusy} style={{ flex: 1 }} />
            </View>
            {card.grade ? <Button title="Remove the grade" kind="danger" onPress={removeGrade} disabled={gradeBusy} style={{ marginTop: 10 }} /> : null}
          </View>
        ) : card.grade ? (
          <Text style={s.panelBody}>
            {card.grade.badge}
            {card.grade.label ? ` · ${card.grade.label}` : ''}
            {card.grade.certNumber ? ` · cert ${card.grade.certNumber}` : ''}
            {card.grade.bonus > 0 ? `\nAdds ${card.grade.bonus} to your copy's overall.` : ''}
          </Text>
        ) : (
          <Text style={s.panelBody}>Raw card. If it's in a graded slab, add the grade for a boost.</Text>
        )}
      </Panel>

      <View style={{ gap: 10, marginTop: 24 }}>
        <Button
          title="Adjust crop"
          icon="crop"
          kind="secondary"
          onPress={() => router.push({ pathname: '/crop', params: { kind: 'card', id: card.id } })}
        />
        <Button title="Remove from binder" kind="danger" onPress={remove} loading={busy} />
      </View>
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  image: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 2, backgroundColor: colors.surface },
  head: { flexDirection: 'row', alignItems: 'center', marginTop: 22, gap: 12 },
  name: { color: colors.text, fontSize: 26, fontWeight: '900' },
  sub: { color: colors.textDim, marginTop: 3 },
  boosts: { marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 10 },
  boostsTitle: { color: colors.textMuted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  boostFoot: { color: colors.textDim, fontSize: 12 },
  gradeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gradeLink: { color: colors.gold, fontWeight: '800' },
  ratingHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 },
  tier: { fontWeight: '900', fontSize: 18, textTransform: 'uppercase', letterSpacing: 1 },
  position: { color: colors.textDim, fontSize: 13 },
  note: { color: colors.textDim, marginTop: 12, fontStyle: 'italic', lineHeight: 20 },
  review: { flexDirection: 'row', gap: 8, marginTop: 14, alignItems: 'flex-start' },
  reviewText: { color: colors.textDim, flex: 1, fontSize: 13, lineHeight: 18 },
  panelTitle: { color: colors.text, fontWeight: '800', fontSize: 16 },
  panelBody: { color: colors.textDim, marginTop: 4, lineHeight: 20 },
}));
