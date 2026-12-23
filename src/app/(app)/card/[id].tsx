import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { cardSubtitle, rarityTags } from '../../../components/CardTile';
import { RatingBars } from '../../../components/RatingBars';
import { Button, ErrorText, OverallBadge, Panel, Pill, Screen, Segmented } from '../../../components/ui';
import { api, mediaUrl } from '../../../lib/api';
import { useApi } from '../../../lib/hooks';
import { CARD_RATIO, colors, radius, tierColor, tierName } from '../../../lib/theme';
import { LEAGUE_NAMES, type Card } from '../../../lib/types';

type View_ = 'card' | 'photo' | 'back';

export default function CardDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: card, error } = useApi<Card>(`/cards/${id}`);
  const [view, setView] = useState<View_>('card');
  const [busy, setBusy] = useState(false);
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
  const tags = rarityTags(card);
  const rated = card.playable && card.ratingsReady;
  const c = rated ? tierColor(card.overall) : colors.border;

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
          <Image source={{ uri: mediaUrl(src) }} style={StyleSheet.absoluteFill} contentFit={view === 'card' ? 'cover' : 'contain'} transition={150} />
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
      {tags.length ? (
        <View style={s.tags}>
          {tags.map((t) => (
            <Pill key={t} text={t} color={colors.gold} />
          ))}
        </View>
      ) : null}

      {!card.playable ? (
        <Panel style={{ marginTop: 18 }}>
          <Text style={s.panelTitle}>Game mode not supported yet</Text>
          <Text style={s.panelBody}>{card.unplayableReason ?? 'Only NFL and NBA cards play in games for now.'}</Text>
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
          {card.boost > 0 ? <Text style={s.boost}>Includes a +{card.boost} rarity boost</Text> : null}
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

const s = StyleSheet.create({
  image: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 2, backgroundColor: colors.surface },
  head: { flexDirection: 'row', alignItems: 'center', marginTop: 22, gap: 12 },
  name: { color: colors.text, fontSize: 26, fontWeight: '900' },
  sub: { color: colors.textDim, marginTop: 3 },
  tags: { flexDirection: 'row', gap: 6, marginTop: 12, flexWrap: 'wrap' },
  ratingHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 },
  tier: { fontWeight: '900', fontSize: 18, textTransform: 'uppercase', letterSpacing: 1 },
  position: { color: colors.textDim, fontSize: 13 },
  boost: { color: colors.gold, marginTop: 14, fontWeight: '700', fontSize: 13 },
  note: { color: colors.textDim, marginTop: 12, fontStyle: 'italic', lineHeight: 20 },
  review: { flexDirection: 'row', gap: 8, marginTop: 14, alignItems: 'flex-start' },
  reviewText: { color: colors.textDim, flex: 1, fontSize: 13, lineHeight: 18 },
  panelTitle: { color: colors.text, fontWeight: '800', fontSize: 16 },
  panelBody: { color: colors.textDim, marginTop: 4, lineHeight: 20 },
});
