import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, setTheme, THEME_ORDER, THEMES, themed, useThemeName } from '../lib/theme';

/** The app's themes as small previews. Tapping one switches the whole app to it. */
export function ThemePicker() {
  const current = useThemeName();
  return (
    <View style={s.grid}>
      {THEME_ORDER.map((name) => {
        const t = THEMES[name];
        const on = name === current;
        return (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${t.label} theme`}
            onPress={() => {
              if (on) return;
              Haptics.selectionAsync().catch(() => {});
              setTheme(name);
            }}
            style={[s.tile, { borderColor: on ? t.colors.gold : colors.border }]}
          >
            <LinearGradient colors={t.colors.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.preview}>
              <View style={[s.previewCard, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}>
                <View style={[s.previewDot, { backgroundColor: t.colors.gold }]} />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={[s.previewLine, { backgroundColor: t.colors.textDim, width: '70%' }]} />
                  <View style={[s.previewLine, { backgroundColor: t.colors.textMuted, width: '45%' }]} />
                </View>
              </View>
              <LinearGradient colors={t.colors.xp} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={s.previewXp} />
            </LinearGradient>
            <View style={[s.info, { backgroundColor: t.colors.bgRaised }]}>
              <View style={{ flex: 1 }}>
                <Text style={[s.name, { color: t.colors.text }]}>{t.label}</Text>
                <Text style={[s.blurb, { color: t.colors.textDim }]} numberOfLines={2}>
                  {t.blurb}
                </Text>
              </View>
              {on ? <Ionicons name="checkmark-circle" size={20} color={t.colors.gold} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    tile: { width: '48.5%', flexGrow: 1, borderRadius: radius.md, borderWidth: 2, overflow: 'hidden' },
    preview: { height: 78, padding: 10, justifyContent: 'space-between' },
    previewCard: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 7, borderRadius: 8, borderWidth: 1 },
    previewDot: { width: 16, height: 16, borderRadius: 8 },
    previewLine: { height: 4, borderRadius: 2 },
    previewXp: { height: 6, borderRadius: 3 },
    info: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 9 },
    name: { fontWeight: '800', fontSize: 15 },
    blurb: { fontSize: 12, marginTop: 1, lineHeight: 16 },
  }),
);
