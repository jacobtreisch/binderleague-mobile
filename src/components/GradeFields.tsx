import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, themed } from '../lib/theme';
import { GRADING_COMPANIES, type GradeInput } from '../lib/types';
import { Field, Toggle } from './ui';

export type GradeForm = { graded: boolean; company: string; grade: string; label: string; cert: string };

export const emptyGrade: GradeForm = { graded: false, company: 'PSA', grade: '', label: '', cert: '' };

export function gradeForm(g: { company?: string | null; grade?: number | null; label?: string | null; certNumber?: string | null } | null | undefined, graded: boolean): GradeForm {
  if (!graded || !g) return emptyGrade;
  return {
    graded: true,
    company: g.company && (GRADING_COMPANIES as readonly string[]).includes(g.company) ? g.company : 'OTHER',
    grade: g.grade != null ? String(g.grade) : '',
    label: g.label ?? '',
    cert: g.certNumber ?? '',
  };
}

/** The grade to send, or an error message. Null when the card isn't graded. */
export function gradeInput(f: GradeForm): { input: GradeInput | null; error?: string } {
  if (!f.graded) return { input: null };
  const raw = f.grade.trim();
  let grade: number | null = null;
  if (raw) {
    const n = Number(raw.replace(',', '.'));
    if (!Number.isFinite(n) || n < 1 || n > 10 || Math.round(n * 10) !== n * 10)
      return { input: null, error: 'The grade should be a number from 1 to 10, like 9.5. Leave it empty for Authentic.' };
    grade = n;
  }
  return { input: { company: f.company, grade, label: f.label.trim() || null, certNumber: f.cert.trim() || null } };
}

export function GradeFields({ value, onChange }: { value: GradeForm; onChange: (f: GradeForm) => void }) {
  const set = <K extends keyof GradeForm>(k: K, v: GradeForm[K]) => onChange({ ...value, [k]: v });
  return (
    <View>
      <Toggle label="Graded slab" value={value.graded} onChange={(v) => set('graded', v)} />
      {value.graded ? (
        <View style={{ marginTop: 12 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
            {GRADING_COMPANIES.map((c) => (
              <Pressable key={c} onPress={() => set('company', c)} style={[s.chip, value.company === c && s.chipOn]}>
                <Text style={[s.chipText, value.company === c && { color: colors.bg }]}>{c === 'OTHER' ? 'Other' : c}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Field label="Grade" value={value.grade} onChangeText={(v) => set('grade', v)} keyboardType="decimal-pad" placeholder="10" />
            </View>
            <View style={{ flex: 1.4 }}>
              <Field label="Label words" value={value.label} onChangeText={(v) => set('label', v)} placeholder="Gem Mint" />
            </View>
          </View>
          <Field label="Cert number" value={value.cert} onChangeText={(v) => set('cert', v)} autoCapitalize="characters" />
          <Text style={s.note}>A 10 adds 3 to this copy's overall, 9.5 adds 2 and 9 adds 1. We read the label but don't check the cert number.</Text>
        </View>
      ) : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: colors.textDim, fontWeight: '700' },
  note: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 },
}));
