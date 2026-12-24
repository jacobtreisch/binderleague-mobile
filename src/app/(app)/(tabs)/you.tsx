import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { LevelBar } from '../../../components/Level';
import { TrophyShelf } from '../../../components/Trophies';
import { Button, ErrorText, Field, Panel, Screen, Title } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { useApi } from '../../../lib/hooks';
import { colors, radius, space } from '../../../lib/theme';
import type { Friend, TrophyCase, User } from '../../../lib/types';

export default function You() {
  const { user, signOut, setUser } = useAuth();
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

  const editName = () =>
    Alert.prompt?.('Your name', 'This is what friends see.', async (value) => {
      if (!value?.trim()) return;
      try {
        setUser(await api<User>('/me', { method: 'PATCH', body: { displayName: value.trim() } }));
      } catch (e) {
        setError((e as Error).message);
      }
    }, 'plain-text', user?.displayName);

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
      <Panel style={s.profile}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{user?.displayName.slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Pressable onPress={editName} disabled={!Alert.prompt}>
            <Text style={s.name}>{user?.displayName}</Text>
          </Pressable>
          <Text style={s.handle}>@{user?.username}</Text>
        </View>
      </Panel>

      {user?.level ? (
        <Panel style={{ marginTop: 12 }}>
          <LevelBar level={user.level} />
          <Text style={s.xpHow}>Earn XP for every new card you add, with extra for rookies, numbered cards, autos and patches. Playing a game earns XP too, and winning earns more.</Text>
        </Panel>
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
      <View style={s.rowAvatar}>
        <Text style={s.rowAvatarText}>{f.user.displayName.slice(0, 1).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowName}>{f.user.displayName}</Text>
        <Text style={s.rowHandle}>@{f.user.username}</Text>
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#221C10', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.goldDeep },
  avatarText: { color: colors.gold, fontSize: 24, fontWeight: '900' },
  name: { color: colors.text, fontSize: 20, fontWeight: '800' },
  handle: { color: colors.textDim, marginTop: 2 },
  xpHow: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: 12 },
  section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 28, marginBottom: 12 },
  sub: { color: colors.textMuted, fontWeight: '700', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.8 },
  note: { color: colors.green, marginTop: 10, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  rowAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  rowAvatarText: { color: colors.gold, fontWeight: '900' },
  rowName: { color: colors.text, fontWeight: '700' },
  rowHandle: { color: colors.textMuted, fontSize: 13 },
  accept: { backgroundColor: colors.gold, paddingHorizontal: space(3), paddingVertical: 6, borderRadius: 999 },
  acceptText: { color: colors.bg, fontWeight: '800' },
});
