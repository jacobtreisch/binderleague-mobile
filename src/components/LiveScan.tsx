import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CardCameraView,
  type CardCameraHandle,
  type CardCameraStatus,
  type CardCapture,
} from '../../modules/card-camera';
import { getPhoto } from '../lib/photos';
import { colors, radius, themed } from '../lib/theme';
import type { CardLimit } from '../lib/types';
import { BinderFull } from './BinderFull';

const STATUS_TEXT: Record<CardCameraStatus, string> = {
  searching: 'Point at a card',
  hold: 'Hold still…',
  ready: 'Ready',
  capturing: 'Got it',
};

const STATUS_ICON: Record<CardCameraStatus, keyof typeof Ionicons.glyphMap> = {
  searching: 'scan-outline',
  hold: 'hand-left-outline',
  ready: 'checkmark-circle-outline',
  capturing: 'checkmark-circle',
};

/**
 * The live card camera (development and store builds on iOS): it outlines the card it sees and takes the photo by
 * itself once the card holds still and is in focus. The shutter and the photo library still work.
 */
export function LiveScan({
  focused,
  busy,
  error,
  limit,
  onDismissError,
  onPhoto,
}: {
  /** False while another tab or screen is showing, so the camera stops. */
  focused: boolean;
  busy: boolean;
  error: string | null;
  limit: CardLimit | null;
  onDismissError: () => void;
  onPhoto: (uri: string, corners?: number[]) => void;
}) {
  const insets = useSafeAreaInsets();
  const camera = useRef<CardCameraHandle>(null);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [status, setStatus] = useState<CardCameraStatus>('searching');
  const [shot, setShot] = useState<string | null>(null);
  const [torch, setTorch] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      let perm = await ImagePicker.getCameraPermissionsAsync();
      if (!perm.granted && perm.canAskAgain) perm = await ImagePicker.requestCameraPermissionsAsync();
      setPermission(perm.granted ? 'granted' : 'denied');
    })();
  }, []);

  // Back on this tab after a scan: clear the frozen photo so the camera looks again.
  const wasFocused = useRef(focused);
  useEffect(() => {
    if (focused && !wasFocused.current) setShot(null);
    wasFocused.current = focused;
  }, [focused]);

  const full = !!limit?.full;
  const paused = !focused || busy || !!shot || !!error || full || permission !== 'granted';

  const onCapture = useCallback(
    (e: { nativeEvent: CardCapture }) => {
      const { uri, corners } = e.nativeEvent;
      setShot(uri);
      setTorch(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onPhoto(uri, corners);
    },
    [onPhoto],
  );

  const pickFromLibrary = async () => {
    const uri = await getPhoto('library');
    if (uri) {
      setShot(uri);
      onPhoto(uri);
    }
  };

  const bottom = insets.bottom + (Platform.OS === 'ios' ? 64 : 112);

  return (
    <View style={s.root}>
      {CardCameraView && permission === 'granted' ? (
        <CardCameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          paused={paused}
          autoCapture
          torch={torch}
          accentColor={colors.gold}
          onStatus={(e) => setStatus(e.nativeEvent.status)}
          onCapture={onCapture}
          onCameraError={(e) => setCameraError(e.nativeEvent.message)}
        />
      ) : null}

      {shot ? (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(200)} style={StyleSheet.absoluteFill}>
          <Image source={{ uri: shot }} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={s.dim} />
        </Animated.View>
      ) : null}

      <LinearGradient colors={['rgba(10,12,17,0.85)', 'rgba(10,12,17,0)']} style={[s.topShade, { height: insets.top + 120 }]} pointerEvents="none" />
      <LinearGradient colors={['rgba(10,12,17,0)', 'rgba(10,12,17,0.9)']} style={[s.bottomShade, { height: bottom + 170 }]} pointerEvents="none" />

      <View style={[s.top, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
        <Text style={s.title}>Scan a card</Text>
        {busy ? (
          <StatusPill icon="sparkles" text="Reading your card…" tone={colors.gold} spinning />
        ) : permission === 'granted' && !full && !error ? (
          <StatusPill icon={STATUS_ICON[status]} text={STATUS_TEXT[status]} tone={status === 'searching' ? colors.textDim : colors.gold} />
        ) : null}
        {limit?.limit != null && !full ? (
          <Text style={s.count}>
            {limit.count} / {limit.limit} cards
          </Text>
        ) : null}
      </View>

      <View style={s.center} pointerEvents="box-none">
        {full && limit ? <BinderFull limit={limit} /> : null}
        {permission === 'denied' ? (
          <Notice
            icon="camera-outline"
            title="Camera is off"
            body="Turn on camera access for Binder League in Settings to scan cards. You can still add photos you already took."
            action="Open Settings"
            onAction={() => Linking.openSettings()}
          />
        ) : null}
        {error && !full ? (
          <Notice icon="alert-circle-outline" title="That didn't work" body={error} action="Try again" onAction={() => { setShot(null); onDismissError(); }} />
        ) : null}
        {cameraError && !error && !full && permission === 'granted' ? (
          <Notice icon="alert-circle-outline" title="Camera problem" body={cameraError} action="Dismiss" onAction={() => setCameraError(null)} />
        ) : null}
        {!busy && !shot && !error && !full && permission === 'granted' && status === 'searching' ? (
          <Text style={s.tip}>Lay the card flat on a plain surface, in good light. It snaps by itself when it holds still.</Text>
        ) : null}
      </View>

      <View style={[s.controls, { paddingBottom: bottom }]} pointerEvents="box-none">
        <RoundButton icon="images-outline" label="Photos" onPress={pickFromLibrary} disabled={busy || full} />
        <Shutter
          disabled={paused || !CardCameraView}
          capturing={status === 'capturing'}
          onPress={() => camera.current?.capture()}
        />
        <RoundButton
          icon={torch ? 'flashlight' : 'flashlight-outline'}
          label="Light"
          active={torch}
          onPress={() => setTorch((t) => !t)}
          disabled={paused}
        />
      </View>
    </View>
  );
}

function StatusPill({ icon, text, tone, spinning }: { icon: keyof typeof Ionicons.glyphMap; text: string; tone: string; spinning?: boolean }) {
  return (
    <Animated.View key={text} entering={FadeIn.duration(160)} style={[s.pill, { borderColor: tone + '66' }]}>
      {spinning ? <ActivityIndicator size="small" color={tone} /> : <Ionicons name={icon} size={16} color={tone} />}
      <Text style={[s.pillText, { color: tone }]}>{text}</Text>
    </Animated.View>
  );
}

function Shutter({ onPress, disabled, capturing }: { onPress: () => void; disabled: boolean; capturing: boolean }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = capturing ? withTiming(0.86, { duration: 90 }, () => (scale.value = withSpring(1))) : 1;
  }, [capturing, scale]);
  const inner = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Take the photo"
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      disabled={disabled}
      style={({ pressed }) => [s.shutter, { opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }]}
    >
      <Animated.View style={[s.shutterInner, inner]} />
    </Pressable>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  disabled,
  active,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.round, active && s.roundActive, { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}
    >
      <Ionicons name={icon} size={22} color={active ? colors.bg : colors.text} />
    </Pressable>
  );
}

function Notice({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <Animated.View entering={FadeIn.duration(180)} style={s.notice}>
      <Ionicons name={icon} size={28} color={colors.gold} />
      <Text style={s.noticeTitle}>{title}</Text>
      <Text style={s.noticeBody}>{body}</Text>
      <Pressable onPress={onAction} style={({ pressed }) => [s.noticeButton, { opacity: pressed ? 0.8 : 1 }]}>
        <Text style={s.noticeButtonText}>{action}</Text>
      </Pressable>
    </Animated.View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10,12,17,0.45)' },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0 },
  bottomShade: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', gap: 10 },
  title: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: 0.3 },
  count: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'rgba(17,20,28,0.72)',
  },
  pillText: { fontWeight: '700', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  tip: {
    position: 'absolute',
    bottom: 230,
    left: 32,
    right: 32,
    color: colors.textDim,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 19,
  },
  controls: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  shutter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.text },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(30,35,48,0.85)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  roundActive: { backgroundColor: colors.gold, borderColor: colors.gold },
  notice: {
    alignItems: 'center',
    gap: 8,
    padding: 22,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(17,20,28,0.92)',
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 340,
  },
  noticeTitle: { color: colors.text, fontWeight: '800', fontSize: 17 },
  noticeBody: { color: colors.textDim, textAlign: 'center', lineHeight: 20 },
  noticeButton: { marginTop: 8, backgroundColor: colors.gold, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999 },
  noticeButtonText: { color: colors.bg, fontWeight: '800' },
}));
