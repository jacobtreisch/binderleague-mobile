import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, radius, space, tierColor, themed } from '../lib/theme';

/**
 * Props for a scroll view inside a tab. On iOS the system tab bar is Liquid Glass (or frosted on older iOS) and the
 * page scrolls under it, so the scroll view takes the bar's height as an inset by itself. Android gets padding.
 */
export const tabScroll = Platform.select({
  ios: { contentInsetAdjustmentBehavior: 'automatic' as const },
  default: {},
});
export const TAB_BAR_SPACE = Platform.OS === 'ios' ? 0 : 112;

export function Screen({
  children,
  scroll = false,
  tab = false,
  edges = ['top'],
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** A tab's page, which scrolls under the tab bar. */
  tab?: boolean;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.hero[1], colors.bg, colors.bg]}
        locations={[0, 0.35, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView edges={edges} style={{ flex: 1 }}>
        {scroll ? (
          <ScrollView
            {...(tab ? tabScroll : null)}
            contentContainerStyle={[styles.content, tab && { paddingBottom: space(8) + TAB_BAR_SPACE }, contentStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.content, { flex: 1 }, contentStyle]}>{children}</View>
        )}
      </SafeAreaView>
    </View>
  );
}

export function Title({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <View style={{ marginBottom: space(5) }}>
      <Text style={styles.title}>{children}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

export function T({ children, style, dim, muted, bold, size = 15 }: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  dim?: boolean;
  muted?: boolean;
  bold?: boolean;
  size?: number;
}) {
  return (
    <Text
      style={[
        { color: muted ? colors.textMuted : dim ? colors.textDim : colors.text, fontSize: size, lineHeight: size * 1.35 },
        bold && { fontWeight: '700' },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

type ButtonProps = {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: ComponentProps<typeof Ionicons>['name'];
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, kind = 'primary', loading, disabled, icon, style }: ButtonProps) {
  const off = disabled || loading;
  const fg = kind === 'primary' ? '#1A1206' : kind === 'danger' ? colors.red : colors.text;
  const inner = (
    <View style={styles.buttonInner}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </>
      )}
    </View>
  );
  return (
    <Pressable
      onPress={() => {
        if (off) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.button,
        kind === 'secondary' && styles.buttonSecondary,
        kind === 'ghost' && styles.buttonGhost,
        kind === 'danger' && styles.buttonDanger,
        { opacity: off ? 0.5 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        style,
      ]}
    >
      {kind === 'primary' ? (
        <LinearGradient colors={[colors.goldLight, colors.gold, colors.goldDeep]} style={styles.buttonGradient}>
          {inner}
        </LinearGradient>
      ) : (
        inner
      )}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ marginBottom: space(3) }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.gold}
        {...props}
        style={[styles.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, props.style]}
      />
    </View>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={[styles.toggle, value && styles.toggleOn]}>
      <Ionicons name={value ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={value ? colors.gold : colors.textMuted} />
      <Text style={[styles.toggleText, value && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onChange(o.value);
          }}
          style={[styles.segment, value === o.value && styles.segmentOn]}
        >
          <Text style={[styles.segmentText, value === o.value && { color: colors.bg }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Pill({ text, color = colors.textDim, filled }: { text: string; color?: string; filled?: boolean }) {
  return (
    <View style={[styles.pill, { borderColor: color }, filled && { backgroundColor: color }]}>
      <Text style={[styles.pillText, { color: filled ? colors.bg : color }]}>{text}</Text>
    </View>
  );
}

export function OverallBadge({ overall, size = 40 }: { overall: number; size?: number }) {
  const c = tierColor(overall);
  return (
    <View style={[styles.ovr, { width: size, height: size, borderRadius: size / 2, borderColor: c }]}>
      <Text style={{ color: c, fontWeight: '800', fontSize: size * 0.42 }}>{overall}</Text>
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

export function ErrorText({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <View style={styles.error}>
      <Ionicons name="alert-circle" size={16} color={colors.red} />
      <Text style={{ color: colors.red, marginLeft: 6, flex: 1 }}>{message}</Text>
    </View>
  );
}

export function Empty({ icon, title, body, action }: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={30} color={colors.gold} />
      </View>
      <Text style={[styles.title, { fontSize: 22, textAlign: 'center' }]}>{title}</Text>
      <Text style={[styles.sub, { textAlign: 'center', marginBottom: space(5) }]}>{body}</Text>
      {action}
    </View>
  );
}

export const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space(5), paddingBottom: space(10) },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  sub: { color: colors.textDim, fontSize: 15, marginTop: 4, lineHeight: 21 },
  button: { borderRadius: radius.md, overflow: 'hidden', minHeight: 52 },
  buttonGradient: { flex: 1, borderRadius: radius.md },
  buttonInner: { flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(5) },
  buttonSecondary: { backgroundColor: colors.surfaceHigh, borderWidth: 1, borderColor: colors.border },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#5A2A2E' },
  buttonText: { fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.8 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: space(4),
    paddingVertical: space(3.5),
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  toggleOn: { borderColor: colors.goldDeep, backgroundColor: colors.goldTint },
  toggleText: { color: colors.textDim, fontWeight: '600' },
  segmented: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 4, borderWidth: 1, borderColor: colors.border },
  segment: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: radius.sm },
  segmentOn: { backgroundColor: colors.gold },
  segmentText: { color: colors.textDim, fontWeight: '700', fontSize: 14 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  ovr: { borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(10,12,17,0.85)' },
  panel: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4) },
  error: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A1416', borderRadius: radius.sm, padding: space(3), marginVertical: space(2) },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(6), paddingVertical: space(12) },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.goldTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space(4),
  },
}));
