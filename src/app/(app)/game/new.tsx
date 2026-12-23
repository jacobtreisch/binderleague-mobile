import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ErrorText, Screen, Segmented } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useApi } from '../../../lib/hooks';
import { colors, radius, space } from '../../../lib/theme';
import type { Friend, Game, GameType, Lineup } from '../../../lib/types';

type Opp = 'ai' | 'friend';
type Difficulty = 'easy' | 'normal' | 'hard';

export default function NewGame() {
  const [type, setType] = useState<GameType>('lineup');
  const [league, setLeague] = useState<'NFL' | 'NBA'>('NFL');
  const [opp, setOpp] = useState<Opp>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [friendId, setFriendId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { data: friends } = useApi<Friend[]>('/friends');
  const accepted = (friends ?? []).filter((f) => f.status === 'accepted');
  const { data: lineup } = useApi<Lineup>(type === 'lineup' ? `/lineups/${league}` : null);

  const create = async () => {
    setError(null);
    if (opp === 'friend' && !friendId) return setError('Pick a friend to challenge.');
    if (type === 'lineup' && lineup && !lineup.ready)
      return setError(`Set at least ${lineup.minPlayers} cards in your ${league} lineup first.`);
    setBusy(true);
    try {
      const game = await api<Game>('/games', {
        body: { league, type, mode: opp, friendUserId: opp === 'friend' ? friendId : null, difficulty: opp === 'ai' ? difficulty : null },
      });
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

      <Text style={s.label}>League</Text>
      <Segmented
        value={league}
        onChange={setLeague}
        options={[
          { value: 'NFL', label: 'NFL' },
          { value: 'NBA', label: 'NBA' },
        ]}
      />

      {type === 'lineup' && lineup ? (
        <Pressable onPress={() => router.push(`/lineup/${league}`)} style={[s.lineup, !lineup.ready && { borderColor: colors.goldDeep }]}>
          <Ionicons name={lineup.ready ? 'checkmark-circle' : 'alert-circle'} size={20} color={lineup.ready ? colors.green : colors.gold} />
          <Text style={s.lineupText}>
            {lineup.ready
              ? `Your ${league} lineup is set: ${lineup.starters.filter((x) => x.playsToday).length} of ${lineup.starters.length} spots, ${lineup.bench.length} on the bench.`
              : `Your ${league} lineup needs at least ${lineup.minPlayers} cards. Tap to set it.`}
          </Text>
          <Text style={s.lineupEdit}>Edit</Text>
        </Pressable>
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
                  <View style={s.avatar}>
                    <Text style={s.avatarText}>{f.user.displayName.slice(0, 1).toUpperCase()}</Text>
                  </View>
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
            <Text style={s.howLine}>1. Each side plays the lineup they saved for this league.</Text>
            <Text style={s.howLine}>2. An open spot goes to a bench card who fits, or a walk-on if nobody does.</Text>
            <Text style={s.howLine}>3. We play the game out from the ratings and write the recap.</Text>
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

const s = StyleSheet.create({
  label: { color: colors.textDim, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 22, marginBottom: 10 },
  help: { color: colors.textMuted, marginTop: 10, lineHeight: 19 },
  choice: { flex: 1, padding: space(4), borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 6 },
  choiceOn: { borderColor: colors.gold, backgroundColor: '#221C10' },
  choiceTitle: { color: colors.textDim, fontWeight: '800', fontSize: 16 },
  choiceBody: { color: colors.textMuted, fontSize: 13 },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  friendOn: { borderColor: colors.gold },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.gold, fontWeight: '900', fontSize: 16 },
  friendName: { color: colors.text, fontWeight: '700' },
  friendUser: { color: colors.textMuted, fontSize: 13 },
  how: { marginTop: 26, padding: space(4), borderRadius: radius.md, backgroundColor: colors.bgRaised, gap: 6 },
  howTitle: { color: colors.text, fontWeight: '800', marginBottom: 4 },
  howLine: { color: colors.textDim, lineHeight: 20 },
  lineup: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  lineupText: { flex: 1, color: colors.textDim, lineHeight: 19 },
  lineupEdit: { color: colors.gold, fontWeight: '800' },
});
