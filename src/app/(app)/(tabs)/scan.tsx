import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Button, ErrorText, Screen, Title } from '../../../components/ui';
import { api, photoPart } from '../../../lib/api';
import { getPhoto } from '../../../lib/photos';
import { CARD_RATIO, colors, radius } from '../../../lib/theme';
import type { Scan } from '../../../lib/types';

const FRAME_W = 220;
const FRAME_H = FRAME_W / CARD_RATIO;

function ScanFrame({ uri, busy }: { uri: string | null; busy: boolean }) {
  const line = useSharedValue(0);
  useEffect(() => {
    line.value = busy ? withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, true) : 0;
  }, [busy, line]);
  const lineStyle = useAnimatedStyle(() => ({ transform: [{ translateY: line.value * (FRAME_H - 4) }], opacity: busy ? 1 : 0 }));

  return (
    <View style={s.frame}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={s.placeholder}>
          <Ionicons name="card-outline" size={44} color={colors.goldDeep} />
          <Text style={s.placeholderText}>Front of the card</Text>
        </View>
      )}
      {[s.tl, s.tr, s.bl, s.br].map((corner, i) => (
        <View key={i} style={[s.corner, corner]} />
      ))}
      <Animated.View style={[s.line, lineStyle]}>
        <LinearGradient colors={['transparent', colors.gold, 'transparent']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}

export default function ScanTab() {
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async (source: 'camera' | 'library') => {
    setError(null);
    let photo: string | null;
    try {
      photo = await getPhoto(source);
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    if (!photo) return;
    setUri(photo);
    setBusy(true);
    try {
      const form = new FormData();
      form.append('front', photoPart(photo, 'front.jpg'));
      const scan = await api<Scan>('/scans', { form });
      router.push(`/scan/${scan.scanId}`);
      setUri(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll tab>
      <Title sub="Snap the front of a card. We read it, straighten it and add it to your binder.">Scan a card</Title>
      <View style={{ alignItems: 'center', marginVertical: 12 }}>
        <ScanFrame uri={uri} busy={busy} />
        <Text style={s.status}>{busy ? 'Reading your card…' : 'Lay it flat on a plain surface, in good light.'}</Text>
      </View>
      <ErrorText message={error} />
      <View style={{ gap: 12, marginTop: 8 }}>
        <Button title="Take a photo" icon="camera" onPress={() => start('camera')} loading={busy} />
        <Button title="Choose from photos" icon="images-outline" kind="secondary" onPress={() => start('library')} disabled={busy} />
      </View>
      <View style={s.tips}>
        <Tip icon="crop-outline" text="Don't worry about angles. We crop and straighten it for you, and you can adjust it after." />
        <Tip icon="sync-outline" text="If we're not sure about a card, we'll ask for a photo of the back." />
        <Tip icon="american-football-outline" text="NFL and NBA cards get ratings for games. Other cards still go in your binder." />
      </View>
    </Screen>
  );
}

function Tip({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={s.tip}>
      <Ionicons name={icon} size={18} color={colors.gold} />
      <Text style={s.tipText}>{text}</Text>
    </View>
  );
}

const C = 26;
const s = StyleSheet.create({
  frame: { width: FRAME_W, height: FRAME_H, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  placeholderText: { color: colors.textMuted, fontWeight: '600' },
  corner: { position: 'absolute', width: C, height: C, borderColor: colors.gold },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: radius.md },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: radius.md },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: radius.md },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: radius.md },
  line: { position: 'absolute', left: 0, right: 0, top: 0, height: 4 },
  status: { color: colors.textDim, marginTop: 14, textAlign: 'center' },
  tips: { marginTop: 28, gap: 14 },
  tip: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  tipText: { color: colors.textDim, flex: 1, lineHeight: 20 },
});
