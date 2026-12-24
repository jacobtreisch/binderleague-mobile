import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GradeFields, gradeForm, gradeInput, type GradeForm } from '../../../components/GradeFields';
import { Button, ErrorText, Field, Panel, Screen, Toggle } from '../../../components/ui';
import { api, mediaUrl, photoPart } from '../../../lib/api';
import { refreshWidgets } from '../../../lib/widgets';
import { useAuth } from '../../../lib/auth';
import { useApi } from '../../../lib/hooks';
import { getPhoto } from '../../../lib/photos';
import { rememberGain } from '../../../lib/xp';
import { CARD_RATIO, colors, radius, themed } from '../../../lib/theme';
import { asPlayLeague, LEAGUE_NAMES, type Card, type ConfirmScan, type League, type Scan } from '../../../lib/types';

const LEAGUES: League[] = ['NFL', 'NBA', 'NCAA_FOOTBALL', 'NCAA_BASKETBALL', 'MLB', 'NHL', 'OTHER'];

type Form = {
  league: League;
  playerName: string;
  year: string;
  brand: string;
  setName: string;
  cardNumber: string;
  parallel: string;
  serialNumber: string;
  printRun: string;
  team: string;
  isRookie: boolean;
  isAutograph: boolean;
  isPatch: boolean;
  grade: GradeForm;
};

function toForm(scan: Scan): Form {
  const i = scan.identification;
  return {
    league: i.league === 'UNKNOWN' ? 'OTHER' : i.league,
    playerName: i.playerName ?? '',
    year: i.year ?? '',
    brand: i.brand ?? '',
    setName: i.setName ?? '',
    cardNumber: i.cardNumber ?? '',
    parallel: i.parallel ?? '',
    serialNumber: i.serialNumber ? String(i.serialNumber) : '',
    printRun: i.printRun ? String(i.printRun) : '',
    team: i.team ?? '',
    isRookie: i.isRookie,
    isAutograph: i.isAutograph,
    isPatch: i.isPatch,
    grade: gradeForm({ company: i.gradingCompany, grade: i.grade, label: i.gradeLabel, certNumber: i.certNumber }, !!i.isGraded),
  };
}

const orNull = (v: string) => (v.trim() ? v.trim() : null);
const numOrNull = (v: string) => {
  const n = parseInt(v.replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export default function ReviewScan() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, setUser } = useAuth();
  const { data: scan, setData: setScan, error: loadError } = useApi<Scan>(`/scans/${id}`);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'back' | 'confirm' | null>(null);

  useEffect(() => {
    if (scan && !form) setForm(toForm(scan));
  }, [scan, form]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const addBack = async (source: 'camera' | 'library') => {
    setError(null);
    const photo = await getPhoto(source).catch((e: Error) => {
      setError(e.message);
      return null;
    });
    if (!photo) return;
    setBusy('back');
    try {
      const fd = new FormData();
      fd.append('back', photoPart(photo, 'back.jpg'));
      const next = await api<Scan>(`/scans/${id}/back`, { form: fd });
      setScan(next);
      setForm(toForm(next));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const confirm = async () => {
    if (!form) return;
    setError(null);
    if (!form.playerName.trim()) return setError("Add the player's name.");
    const g = gradeInput(form.grade);
    if (g.error) return setError(g.error);
    const body: ConfirmScan = {
      league: form.league,
      playerName: form.playerName.trim(),
      year: orNull(form.year),
      brand: orNull(form.brand),
      setName: orNull(form.setName),
      cardNumber: orNull(form.cardNumber),
      parallel: orNull(form.parallel),
      serialNumber: numOrNull(form.serialNumber),
      printRun: numOrNull(form.printRun),
      team: orNull(form.team),
      isRookie: form.isRookie,
      isAutograph: form.isAutograph,
      isPatch: form.isPatch,
      grade: g.input,
    };
    setBusy('confirm');
    try {
      const card = await api<Card>(`/scans/${id}/confirm`, { body });
      if (card.xp) {
        rememberGain(card.id, card.xp);
        if (user) setUser({ ...user, level: card.xp.level });
      }
      refreshWidgets({ force: true }).catch(() => {});
      router.replace(`/reveal/${card.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  };

  const discard = () =>
    Alert.alert('Discard this scan?', "The photo won't be added to your binder.", [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          await api(`/scans/${id}`, { method: 'DELETE' }).catch(() => {});
          router.back();
        },
      },
    ]);

  if (!scan || !form)
    return (
      <Screen edges={[]}>
        <ErrorText message={loadError} />
      </Screen>
    );

  const id_ = scan.identification;
  const pickBackSource = () =>
    Alert.alert('Add the back', undefined, [
      { text: 'Take a photo', onPress: () => addBack('camera') },
      { text: 'Choose from photos', onPress: () => addBack('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  const playable = asPlayLeague(form.league) !== null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll edges={['bottom']}>
        <View style={s.top}>
          <Pressable onPress={() => router.push({ pathname: '/crop', params: { kind: 'scan', id } })} style={s.thumbWrap}>
            <Image source={{ uri: mediaUrl(scan.images.cropped) }} style={s.thumb} contentFit={id_.isGraded ? 'contain' : 'cover'} />
            <View style={s.cropBadge}>
              <Ionicons name="crop" size={14} color={colors.text} />
              <Text style={s.cropText}>Adjust</Text>
            </View>
          </Pressable>
          <View style={{ flex: 1, marginLeft: 16 }}>
            <Text style={s.found}>{id_.isSportsCard ? 'We think this is' : "We couldn't tell"}</Text>
            <Text style={s.player} numberOfLines={2}>
              {form.playerName || 'Unknown player'}
            </Text>
            <Text style={s.meta}>{[form.year, form.brand, form.setName].filter(Boolean).join(' · ')}</Text>
            <View style={s.confidence}>
              <View style={[s.confBar, { width: `${Math.round(id_.confidence * 100)}%`, backgroundColor: scan.needsBack ? colors.gold : colors.green }]} />
            </View>
            <Text style={s.confText}>{scan.needsBack ? 'Not fully sure' : 'Confident'}</Text>
          </View>
        </View>

        {scan.needsBack && !scan.hasBack ? (
          <Panel style={s.backPanel}>
            <Text style={s.backTitle}>A photo of the back will help</Text>
            <Text style={s.backBody}>
              {id_.unsureAbout.length ? `We're not sure about the ${id_.unsureAbout.join(', ')}. ` : ''}
              The back usually shows the year, set and card number.
            </Text>
            <Button title="Add the back" icon="camera-reverse-outline" kind="secondary" onPress={pickBackSource} loading={busy === 'back'} style={{ marginTop: 12 }} />
          </Panel>
        ) : null}

        <Text style={s.section}>League</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
          {LEAGUES.map((l) => (
            <Pressable key={l} onPress={() => set('league', l)} style={[s.chip, form.league === l && s.chipOn]}>
              <Text style={[s.chipText, form.league === l && { color: colors.bg }]}>{LEAGUE_NAMES[l]}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {!playable ? <Text style={s.note}>Game mode not supported yet for this card. It still goes in your binder.</Text> : null}

        <Text style={s.section}>Card</Text>
        <Field label="Player" value={form.playerName} onChangeText={(v) => set('playerName', v)} autoCapitalize="words" />
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Field label="Year" value={form.year} onChangeText={(v) => set('year', v)} placeholder="2023-24" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Card #" value={form.cardNumber} onChangeText={(v) => set('cardNumber', v)} autoCapitalize="characters" />
          </View>
        </View>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Field label="Brand" value={form.brand} onChangeText={(v) => set('brand', v)} placeholder="Panini" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Set" value={form.setName} onChangeText={(v) => set('setName', v)} placeholder="Prizm" />
          </View>
        </View>
        <Field label="Parallel" value={form.parallel} onChangeText={(v) => set('parallel', v)} placeholder="Base, Silver, Gold…" />
        <Field label="Team" value={form.team} onChangeText={(v) => set('team', v)} />
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Field label="Serial #" value={form.serialNumber} onChangeText={(v) => set('serialNumber', v)} keyboardType="number-pad" placeholder="12" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Numbered to" value={form.printRun} onChangeText={(v) => set('printRun', v)} keyboardType="number-pad" placeholder="99" />
          </View>
        </View>
        <View style={s.toggles}>
          <Toggle label="Rookie" value={form.isRookie} onChange={(v) => set('isRookie', v)} />
          <Toggle label="Auto" value={form.isAutograph} onChange={(v) => set('isAutograph', v)} />
          <Toggle label="Patch" value={form.isPatch} onChange={(v) => set('isPatch', v)} />
        </View>

        <Text style={s.section}>Grade</Text>
        <GradeFields value={form.grade} onChange={(v) => set('grade', v)} />

        <ErrorText message={error} />
        <Button title={busy === 'confirm' ? 'Building ratings…' : 'Add to binder'} icon="add-circle" onPress={confirm} loading={busy === 'confirm'} style={{ marginTop: 16 }} />
        <Button title="Discard" kind="ghost" onPress={discard} disabled={busy !== null} style={{ marginTop: 4 }} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const THUMB_W = 116;
const s = themed(() => StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  thumbWrap: { width: THUMB_W, height: THUMB_W / CARD_RATIO, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surface },
  thumb: { width: '100%', height: '100%' },
  cropBadge: {
    position: 'absolute',
    bottom: 6,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    backgroundColor: 'rgba(10,12,17,0.8)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  cropText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  found: { color: colors.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  player: { color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 2 },
  meta: { color: colors.textDim, marginTop: 2 },
  confidence: { height: 5, borderRadius: 3, backgroundColor: colors.surfaceHigh, marginTop: 10, overflow: 'hidden' },
  confBar: { height: '100%', borderRadius: 3 },
  confText: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  backPanel: { borderColor: colors.goldDeep, marginBottom: 8 },
  backTitle: { color: colors.text, fontWeight: '800', fontSize: 16 },
  backBody: { color: colors.textDim, marginTop: 4, lineHeight: 20 },
  section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 18, marginBottom: 10 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: colors.textDim, fontWeight: '700' },
  note: { color: colors.gold, marginTop: 10, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 12 },
  toggles: { flexDirection: 'row', gap: 10, marginTop: 4 },
}));
