import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, StyleSheet, Text, View } from 'react-native';
import { appVersion, checkForUpdate, dismiss, openStore, wasDismissed, type AppVersionInfo } from '../lib/appUpdate';
import { colors, radius, space, themed } from '../lib/theme';
import { BrandMark } from './BrandMark';
import { Button } from './ui';

const RECHECK_MS = 30 * 60 * 1000;

/**
 * Asks people on an old store version to update. The API's AppVersion settings decide: below Latest shows a pop-up
 * they can close; below Minimum covers the app with a full-screen "Please update" and no way past. Checks when the
 * app opens and when it comes back to the front (at most every 30 minutes, every time while an update is required).
 */
export function UpdatePrompt() {
  const [info, setInfo] = useState<AppVersionInfo | null>(null);
  const [showOffer, setShowOffer] = useState(false);
  const lastCheck = useRef(0);
  const required = useRef(false);

  const check = useCallback(async () => {
    const now = Date.now();
    if (!required.current && now - lastCheck.current < RECHECK_MS) return;
    lastCheck.current = now;
    const v = await checkForUpdate();
    if (!v) return;
    required.current = v.update === 'required';
    setInfo(v);
    setShowOffer(v.update === 'available' && !(await wasDismissed(v.latest)));
  }, []);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => sub.remove();
  }, [check]);

  if (info?.update === 'required') {
    return (
      <View style={[StyleSheet.absoluteFill, s.block]}>
        <BrandMark small />
        <View style={s.blockIcon}>
          <Ionicons name="arrow-up-circle" size={44} color={colors.gold} />
        </View>
        <Text style={s.title}>Please update Binder League</Text>
        <Text style={s.body}>
          This version ({appVersion}) no longer works. Update to {info.latest ?? 'the newest version'} to keep playing. Your binder and games are saved.
        </Text>
        <Button title="Update" icon="download" onPress={() => openStore(info)} style={{ alignSelf: 'stretch', marginTop: 24 }} />
      </View>
    );
  }

  const close = () => {
    setShowOffer(false);
    dismiss(info?.latest ?? null);
  };

  return (
    <Modal visible={showOffer} transparent animationType="fade" onRequestClose={close}>
      <View style={s.scrim}>
        <View style={s.card}>
          <Ionicons name="sparkles" size={28} color={colors.gold} />
          <Text style={s.title}>Update available</Text>
          <Text style={s.body}>Binder League {info?.latest} is in the store, with the newest features and fixes.</Text>
          <Button
            title="Update"
            icon="download"
            onPress={() => {
              setShowOffer(false);
              openStore(info);
            }}
            style={{ alignSelf: 'stretch', marginTop: 20 }}
          />
          <Button title="Not now" kind="secondary" onPress={close} style={{ alignSelf: 'stretch', marginTop: 10 }} />
        </View>
      </View>
    </Modal>
  );
}

const s = themed(() =>
  StyleSheet.create({
    block: { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: space(8), zIndex: 1000 },
    blockIcon: { marginTop: 32 },
    scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: space(6) },
    card: {
      alignSelf: 'stretch',
      alignItems: 'center',
      padding: space(6),
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    title: { color: colors.text, fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 12 },
    body: { color: colors.textDim, textAlign: 'center', marginTop: 8, lineHeight: 21 },
  }),
);
