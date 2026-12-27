import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';
import { mediaUrl } from '../lib/api';
import { colors } from '../lib/theme';

/** A round profile picture, or the first letter of the name when there's no picture. */
export function Avatar({ name, url, size = 40, ring }: { name?: string | null; url?: string | null; size?: number; ring?: boolean }) {
  const uri = mediaUrl(url);
  const pad = ring ? Math.max(2, Math.round(size / 20)) : 0;
  const inner = size - pad * 2;
  const face = uri ? (
    <Image source={{ uri }} style={{ width: inner, height: inner, borderRadius: inner / 2, backgroundColor: colors.surfaceHigh }} contentFit="cover" transition={150} />
  ) : (
    <View style={{ width: inner, height: inner, borderRadius: inner / 2, backgroundColor: colors.goldTint, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.gold, fontWeight: '900', fontSize: inner * 0.42 }}>{(name ?? '?').slice(0, 1).toUpperCase()}</Text>
    </View>
  );
  if (!ring) return face;
  return (
    <LinearGradient colors={colors.xp} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ width: size, height: size, borderRadius: size / 2, padding: pad }}>
      <View style={{ flex: 1, borderRadius: inner / 2, backgroundColor: colors.bg, padding: 0, alignItems: 'center', justifyContent: 'center' }}>{face}</View>
    </LinearGradient>
  );
}
