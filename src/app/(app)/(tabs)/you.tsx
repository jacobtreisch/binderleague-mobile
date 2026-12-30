import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Avatar } from '../../../components/Avatar';
import { LeagueIcon } from '../../../components/LeagueIcon';
import { LevelBar } from '../../../components/Level';
import { ThemePicker } from '../../../components/ThemePicker';
import { TrophyShelf } from '../../../components/Trophies';
import { Button, ErrorText, Field, Screen, Title } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { useApi } from '../../../lib/hooks';
import { useMySports } from '../../../lib/sports';
import { colors, radius, space, themed } from '../../../lib/theme';
import type { Friend, TrophyCase, User } from '../../../lib/types';

export default function You() {
  const { user, signOut, setUser } = useAuth();
  const mySports = useMySports();
  const { data: me } = useApi<User>('/me');
  useEffect(() => {
    if (me) setUser(me);
  }, [me, setUser]);
  const { data: friends, reload, error: loadError } = useApi<Friend[]>('/friends', 15000);
  const { data: trophies } = useApi<TrophyCase>('/me/trophies');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const incoming = (friends ?? []).filter((f) => f.status === 'pending' && f.incomingRequest);
  const outgoing = (friends ?? []).filter((f) => f.status === 'pending' && !f.incomingRequest);
  const accepted = (friends ?? []).filter((f) => f.status === 'accepted');

  const add = async () => {
    const name = username.trim().replace(/^@/, '');
    if (!name) return;
    setError(null);
    setNote(null);
    setBusy(true);
    try {
      const f = await api<Friend>('/friends/requests', { body: { username: name } });
      setNote(f.status === 'accepted' ? `You and ${f.user.displayName} are now friends.` : `Request sent to @${f.user.username}.`);
      setUsername('');
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const accept = async (f: Friend) => {
    await api(`/friends/${f.friendshipId}/accept`, { body: {} }).catch((e: Error) => setError(e.message));
    reload();
  };

  const remove = (f: Friend, label: string) =>
    Alert.alert(label, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: label,
        style: 'destructive',
        onPress: async () => {
          await api(`/friends/${f.friendshipId}`, { method: 'DELETE' }).catch((e: Error) => setError(e.message));
          reload();
        },
      },
    ]);

  const editProfile = () => router.push('/profile/edit');

  const deleteAccount = () =>
    Alert.alert(
      'Delete your account?',
      'This removes your binder, your games and your friends for good. It cannot be undone.',
      [
        { text: 'Keep my account', style: 'cancel' },
        {
          text: 'Delete for good',
          style: 'destructive',
          onPress: async () => {
            try {
              await api('/me', { method: 'DELETE' });
              await signOut();
            } catch (e) {
              setError((e as Error).message);
            }
          },
        },
      ],
    );

  return (
    <Screen scroll tab>
      <Title>You</Title>
      <LinearGradient colors={colors.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <View style={s.glow} pointerEvents="none" />
        <View style={s.profile}>
          <Pressable onPress={editProfile} accessibilityLabel="Change your profile picture">
            <Avatar name={user?.displayName} url={user?.avatarUrl} size={76} ring />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={s.name} numberOfLines={1}>
              {user?.displayName}
            </Text>
            <Text style={s.handle}>@{user?.username}</Text>
          </View>
        </View>
        {user?.bio ? (
          <Text style={s.bio}>{user.bio}</Text>
        ) : (
          <Pressable onPress={editProfile}>
            <Text style={s.bioEmpty}>Add a short bio so friends know what you collect.</Text>
          </Pressable>
        )}
        <Pressable onPress={editProfile} style={({ pressed }) => [s.editButton, pressed && { opacity: 0.7 }]} accessibilityRole="button">
          <Ionicons name="create-outline" size={16} color={colors.text} />
          <Text style={s.editText}>Edit profile</Text>
        </Pressable>

        {user?.level ? (
          <View style={s.levelBox}>
            <LevelBar level={user.level} />
          </View>
        ) : null}
      </LinearGradient>
      {user?.level ? (
        <Text style={s.xpHow}>Earn XP for every new card you add, with extra for rookies, numbered cards, autos and patches. Playing a game earns XP too, and winning earns more. So does each Daily Draft you finish.</Text>
      ) : null}

      <View style={{ marginTop: 12 }}>
        <TrophyShelf data={trophies ?? null} />
      </View>

      <Text style={s.section}>Friends</Text>
      <Field
        label="Add by username"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="their_username"
        onSubmitEditing={add}
        returnKeyType="send"
      />
      <Button title="Send request" icon="person-add-outline" kind="secondary" onPress={add} loading={busy} disabled={!username.trim()} />
      {note ? <Text style={s.note}>{note}</Text> : null}
      <ErrorText message={error ?? loadError} />

      {incoming.length ? (
        <View style={{ marginTop: 16, gap: 8 }}>
          <Text style={s.sub}>Requests</Text>
          {incoming.map((f) => (
            <FriendRow key={f.friendshipId} f={f}>
              <Pressable onPress={() => accept(f)} style={s.accept}>
                <Text style={s.acceptText}>Accept</Text>
              </Pressable>
              <Pressable onPress={() => remove(f, 'Decline')} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </FriendRow>
          ))}
        </View>
      ) : null}

      {accepted.length ? (
        <View style={{ marginTop: 16, gap: 8 }}>
          {accepted.map((f) => (
            <FriendRow key={f.friendshipId} f={f}>
              <Pressable onPress={() => remove(f, 'Remove friend')} hitSlop={8}>
                <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
              </Pressable>
            </FriendRow>
          ))}
        </View>
      ) : friends && !incoming.length ? (
        <Text style={[s.note, { color: colors.textMuted }]}>Tell a friend your username, @{user?.username}, so they can add you.</Text>
      ) : null}

      {outgoing.length ? (
        <View style={{ marginTop: 16, gap: 8 }}>
          <Text style={s.sub}>Waiting on</Text>
          {outgoing.map((f) => (
            <FriendRow key={f.friendshipId} f={f}>
              <Pressable onPress={() => remove(f, 'Cancel request')} hitSlop={8}>
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </Pressable>
            </FriendRow>
          ))}
        </View>
      ) : null}

      <Text style={s.section}>My sports</Text>
      <Pressable onPress={() => router.push('/sports')} style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {mySports.map((l) => (
            <LeagueIcon key={l} league={l} size={18} color={colors.gold} />
          ))}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.rowName}>{mySports.length === 4 ? 'All four sports' : mySports.join(', ')}</Text>
          <Text style={s.rowHandle}>Only you see this. Your binder keeps every card.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>

      <Text style={s.section}>Theme</Text>
      <ThemePicker />

      <Text style={s.section}>Account</Text>
      <View style={{ gap: 10 }}>
        <Button title="Sign out" kind="secondary" onPress={signOut} />
        <Button title="Delete account" kind="danger" onPress={deleteAccount} />
      </View>
    </Screen>
  );
}

function FriendRow({ f, children }: { f: Friend; children: React.ReactNode }) {
  return (
    <View style={s.row}>
      <Avatar name={f.user.displayName} url={f.user.avatarUrl} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={s.rowName}>{f.user.displayName}</Text>
        <Text style={s.rowHandle}>@{f.user.username}</Text>
      </View>
      {children}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space(4), borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  glow: { position: 'absolute', top: -80, right: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: colors.xp[2], opacity: 0.12 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  name: { color: colors.text, fontSize: 24, fontWeight: '900' },
  handle: { color: colors.textDim, marginTop: 2, fontWeight: '600' },
  bio: { color: colors.text, marginTop: 14, lineHeight: 21, fontSize: 15 },
  bioEmpty: { color: colors.textMuted, marginTop: 14, lineHeight: 20 },
  editButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  editText: { color: colors.text, fontWeight: '800' },
  levelBox: { marginTop: 16, padding: space(3), borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  xpHow: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: 10, marginHorizontal: 4 },
  section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 28, marginBottom: 12 },
  sub: { color: colors.textMuted, fontWeight: '700', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.8 },
  note: { color: colors.green, marginTop: 10, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  rowName: { color: colors.text, fontWeight: '700' },
  rowHandle: { color: colors.textMuted, fontSize: 13 },
  accept: { backgroundColor: colors.gold, paddingHorizontal: space(3), paddingVertical: 6, borderRadius: 999 },
  acceptText: { color: colors.bg, fontWeight: '800' },
}));
