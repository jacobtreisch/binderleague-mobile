import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { CardReveal } from '../../../components/CardReveal';
import { XpBurst } from '../../../components/Level';
import { Button, ErrorText, Screen } from '../../../components/ui';
import { useApi } from '../../../lib/hooks';
import type { Card } from '../../../lib/types';
import { takeGain } from '../../../lib/xp';

export default function Reveal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: card, error } = useApi<Card>(`/cards/${id}`);
  const [gain] = useState(() => takeGain(id));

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
