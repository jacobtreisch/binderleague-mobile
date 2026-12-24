import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CornerEditor, toArray, toPoints } from '../../components/CornerEditor';
import { Button, ErrorText, Screen } from '../../components/ui';
import { api, mediaUrl } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { colors, themed } from '../../lib/theme';
import type { Images } from '../../lib/types';

type Point = { x: number; y: number };

export default function Crop() {
  const { kind, id } = useLocalSearchParams<{ kind: 'scan' | 'card'; id: string }>();
  const base = kind === 'card' ? `/cards/${id}` : `/scans/${id}`;
  const { data, error: loadError } = useApi<{ images: Images }>(base);
  const [points, setPoints] = useState<Point[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (data && !points) setPoints(toPoints(data.images.corners));
  }, [data, points]);

  const onChange = useCallback((p: Point[]) => setPoints(p), []);

  const save = async () => {
    if (!points) return;
    setBusy(true);
    setError(null);
    try {
      await api(`${base}/crop`, { method: 'PUT', body: { corners: toArray(points) } });
      router.back();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const original = mediaUrl(data?.images.original);

  return (
    <Screen edges={['bottom']}>
      <Text style={s.help}>Drag the four dots onto the corners of the card. We'll straighten it to fit.</Text>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {original && points ? (
          <CornerEditor uri={original} points={points} onChange={onChange} maxWidth={width - 40} maxHeight={height * 0.6} />
        ) : null}
      </View>
      <ErrorText message={error ?? loadError} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button title="Reset" kind="secondary" style={{ flex: 1 }} onPress={() => data && setPoints(toPoints(data.images.corners))} />
        <Button title="Save crop" style={{ flex: 2 }} onPress={save} loading={busy} disabled={!points} />
      </View>
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  help: { color: colors.textDim, textAlign: 'center', lineHeight: 20, marginBottom: 12 },
}));
