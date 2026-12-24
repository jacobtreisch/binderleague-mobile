import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { colors, themed } from '../lib/theme';

export function BrandMark({ small }: { small?: boolean }) {
  const size = small ? 64 : 92;
  return (
    <View style={{ alignItems: 'center' }}>
      <LinearGradient
        colors={[colors.goldLight, colors.gold, colors.goldDeep]}
        style={[s.mark, { width: size, height: size * 1.4, borderRadius: size * 0.16 }]}
      >
        <View style={[s.inner, { borderRadius: size * 0.12 }]}>
          <Text style={[s.mono, { fontSize: size * 0.42 }]}>BL</Text>
        </View>
      </LinearGradient>
      {!small ? <Text style={s.word}>BINDER LEAGUE</Text> : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  mark: { padding: 4, transform: [{ rotate: '-6deg' }] },
  inner: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  mono: { color: colors.gold, fontWeight: '900', letterSpacing: -1 },
  word: { color: colors.text, marginTop: 22, fontSize: 24, fontWeight: '900', letterSpacing: 5 },
}));
