import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { CardReveal } from '../../../components/CardReveal';
import { Button, ErrorText, Screen } from '../../../components/ui';
import { useApi } from '../../../lib/hooks';
import type { Card } from '../../../lib/types';

export default function Reveal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: card, error } = useApi<Card>(`/cards/${id}`);

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <ErrorText message={error} />
      {card ? (
        <>
          <CardReveal card={card} />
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
