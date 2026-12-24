import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Avatar } from '../../../components/Avatar';
import { CardTile } from '../../../components/CardTile';
import { Button, ErrorText, Field, Screen } from '../../../components/ui';
import { api, photoPart } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { useApi } from '../../../lib/hooks';
import { getSquarePhoto } from '../../../lib/photos';
import { colors, radius, space, themed } from '../../../lib/theme';
import type { Card, User } from '../../../lib/types';

const BIO_MAX = 160;

export default function EditProfile() {
  const { user, setUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [picture, setPicture] = useState<'photo' | 'card' | 'remove' | null>(null);
  const [pickingCard, setPickingCard] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: cards, loading: cardsLoading } = useApi<Card[]>(pickingCard ? '/cards?sort=overall' : null);
  const { width } = useWindowDimensions();
  const cols = 4;
  const gap = space(2);
  const tileW = (width - space(5) * 2 - gap * (cols - 1)) / cols;

  const changed =
    displayName.trim() !== (user?.displayName ?? '') || username.trim().replace(/^@/, '') !== (user?.username ?? '') || bio.trim() !== (user?.bio ?? '');

  const fromPhoto = async (source: 'camera' | 'library') => {
    setError(null);
    const uri = await getSquarePhoto(source).catch(() => null);
    if (!uri) return;
    setPicture('photo');
    try {
      const fd = new FormData();
      fd.append('photo', photoPart(uri, 'avatar.jpg'));
      setUser(await api<User>('/me/avatar', { form: fd }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPicture(null);
    }
  };

  const fromCard = async (card: Card) => {
    setError(null);
    setPicture('card');
    try {
      setUser(await api<User>('/me/avatar/card', { method: 'PUT', body: { cardId: card.id } }));
      setPickingCard(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPicture(null);
    }
  };

  const removePicture = () =>
    Alert.alert('Remove your picture?', 'Friends will see your first initial instead.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setPicture('remove');
          try {
            setUser(await api<User>('/me/avatar', { method: 'DELETE' }));
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setPicture(null);
          }
        },
      },
    ]);

  const choosePhoto = () =>
    Alert.alert('New picture', undefined, [
      { text: 'Take a photo', onPress: () => fromPhoto('camera') },
      { text: 'Choose from photos', onPress: () => fromPhoto('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const save = async () => {
    const name = displayName.trim();
    const handle = username.trim().replace(/^@/, '');
    if (!name) return setError('Add a name so friends know who you are.');
    if (!handle) return setError('Pick a username.');
    setError(null);
    setSaving(true);
    try {
      const body: Record<string, string> = {};
      if (name !== user?.displayName) body.displayName = name;
      if (handle !== user?.username) body.username = handle;
      if (bio.trim() !== (user?.bio ?? '')) body.bio = bio.trim();
      setUser(await api<User>('/me', { method: 'PATCH', body }));
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen scroll edges={[]}>
      <View style={s.top}>
        <View>
          <Avatar name={displayName || user?.displayName} url={user?.avatarUrl} size={112} ring />
          {picture ? (
            <View style={s.busy}>
              <ActivityIndicator color={colors.text} />
            </View>
          ) : null}
        </View>
        <View style={s.pictureButtons}>
          <Chip icon="camera-outline" label="Photo" onPress={choosePhoto} disabled={!!picture} />
          <Chip icon="albums-outline" label="Use a card" onPress={() => setPickingCard((v) => !v)} disabled={!!picture} on={pickingCard} />
          {user?.avatarUrl ? <Chip icon="trash-outline" label="Remove" onPress={removePicture} disabled={!!picture} /> : null}
        </View>
      </View>

      {pickingCard ? (
        <View style={s.cards}>
          <Text style={s.cardsTitle}>Pick a card for your picture</Text>
          <Text style={s.cardsSub}>It uses the top middle of the card, where the player usually is.</Text>
          {cardsLoading && !cards ? (
            <ActivityIndicator color={colors.gold} style={{ marginVertical: 20 }} />
          ) : cards?.length ? (
            <View style={[s.cardGrid, { gap }]}>
              {cards.slice(0, 40).map((c) => (
                <CardTile key={c.id} card={c} width={tileW} onPress={() => fromCard(c)} selected={user?.avatarCardId === c.id} />
              ))}
            </View>
          ) : (
            <Text style={s.cardsSub}>Add a card to your binder first, then you can use it here.</Text>
          )}
        </View>
      ) : null}

      <View style={{ marginTop: space(5) }}>
        <Field label="Name" value={displayName} onChangeText={setDisplayName} maxLength={40} autoCorrect={false} returnKeyType="next" />
        <Field
          label="Username"
          value={username}
          onChangeText={(v) => setUsername(v.replace(/\s/g, ''))}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={24}
        />
        <Field
          label="Bio"
          value={bio}
          onChangeText={(v) => setBio(v.slice(0, BIO_MAX))}
          multiline
          maxLength={BIO_MAX}
          placeholder="What you collect, your teams, your best pull"
        />
        <Text style={[s.count, bio.length >= BIO_MAX && { color: colors.red }]}>
          {bio.length} / {BIO_MAX}
        </Text>
      </View>

      <ErrorText message={error} />
      <Button title="Save" icon="checkmark" onPress={save} loading={saving} disabled={!changed || saving} style={{ marginTop: space(2) }} />
    </Screen>
  );
}

function Chip({ icon, label, onPress, disabled, on }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; disabled?: boolean; on?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [s.chip, on && s.chipOn, (pressed || disabled) && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={16} color={on ? colors.gold : colors.text} />
      <Text style={[s.chipText, on && { color: colors.gold }]}>{label}</Text>
    </Pressable>
  );
}

const s = themed(() =>
  StyleSheet.create({
    top: { alignItems: 'center', gap: space(4), paddingTop: space(4) },
    busy: { ...StyleSheet.absoluteFill, borderRadius: 56, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
    pictureButtons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    chipOn: { borderColor: colors.gold, backgroundColor: colors.goldTint },
    chipText: { color: colors.text, fontWeight: '700' },
    cards: { marginTop: space(5), padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    cardsTitle: { color: colors.text, fontWeight: '800', fontSize: 16 },
    cardsSub: { color: colors.textMuted, marginTop: 4, marginBottom: 12, lineHeight: 19 },
    cardGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    count: { color: colors.textMuted, fontSize: 12, textAlign: 'right', marginTop: -space(2), marginBottom: space(2) },
  }),
);
