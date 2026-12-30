import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { CardReveal } from '../../../components/CardReveal';
import { XpBurst } from '../../../components/Level';
import { Button, ErrorText, Panel, Screen } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { useApi } from '../../../lib/hooks';
import { useMySports } from '../../../lib/sports';
import { colors, themed } from '../../../lib/theme';
import { asPlayLeague, type Card, type PlayLeague, type User } from '../../../lib/types';
import { takeGain } from '../../../lib/xp';

export default function Reveal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: card, error } = useApi<Card>(`/cards/${id}`);
  const [gain] = useState(() => takeGain(id));
  const { setUser } = useAuth();
  const mySports = useMySports();
  const [sportNote, setSportNote] = useState<string | null>(null);
  const [turningOn, setTurningOn] = useState(false);
  const league = asPlayLeague(card?.league);
  // A card from a sport they left off My sports: offer to turn it on.
  const offSport = league && !mySports.includes(league) ? league : null;

  const turnOn = async (l: PlayLeague) => {
    setTurningOn(true);
    try {
      const me = await api<User>('/me/sports', { method: 'PUT', body: { sports: [...mySports, l] } });
      setUser(me);
      setSportNote(`${l} is on. Its lineups, games and Daily Draft now show up for you.`);
    } catch (e) {
      setSportNote((e as Error).message);
    } finally {
      setTurningOn(false);
    }
  };

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <ErrorText message={error} />
      {card ? (
        <>
          <CardReveal card={card} />
          {gain ? (
            <View style={{ marginTop: 24 }}>
              <XpBurst gain={gain} delay={2300} />
            </View>
          ) : null}
          {offSport || sportNote ? (
            <Animated.View entering={FadeIn.delay(2600)} style={{ marginTop: 24 }}>
              <Panel>
                {sportNote ? (
                  <Text style={s.note}>{sportNote}</Text>
                ) : offSport ? (
                  <>
                    <Text style={s.title}>Turn on {offSport}?</Text>
                    <Text style={s.body}>
                      {offSport} isn't in My sports, so its lineups, games and Daily Draft are hidden. This card is in your binder either way.
                    </Text>
                    <Button title={`Turn on ${offSport}`} kind="secondary" onPress={() => turnOn(offSport)} loading={turningOn} style={{ marginTop: 12 }} />
                  </>
                ) : null}
              </Panel>
            </Animated.View>
          ) : null}
          <Animated.View entering={FadeIn.delay(2600)} style={{ gap: 12, marginTop: 28 }}>
            <Button title="Scan another" icon="scan" onPress={() => router.replace('/scan')} />
            <Button title="Go to binder" kind="secondary" onPress={() => router.replace('/binder')} />
          </Animated.View>
        </>
      ) : (
        <View style={{ height: 400 }} />
      )}
    </Screen>
  );
}

const s = themed(() =>
  StyleSheet.create({
    title: { color: colors.text, fontWeight: '900', fontSize: 17 },
    body: { color: colors.textDim, marginTop: 6, lineHeight: 20 },
    note: { color: colors.green, lineHeight: 20, fontWeight: '700' },
  }),
);
