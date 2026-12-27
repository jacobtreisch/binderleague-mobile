import { GlassView, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, themed } from '../lib/theme';

/** How much room to leave at the end of a scroll view so its last row clears the bar. */
export const FLOATING_BAR_SPACE = 112;

const glass = Platform.OS === 'ios' && (() => {
  try {
    return isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
})();

/**
 * A bar that floats over the bottom of the page, above the home indicator, in Liquid Glass where iOS has it and
 * frosted dark elsewhere. It stays put while the page scrolls under it.
 */
export function FloatingBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown.duration(180)}
      pointerEvents="box-none"
      style={[s.wrap, { bottom: Math.max(insets.bottom, 12) + 4 }]}
    >
      {glass ? (
        <GlassView glassEffectStyle="regular" colorScheme="dark" isInteractive style={s.bar}>
          {children}
        </GlassView>
      ) : (
        <View style={[s.bar, s.fallback]}>{children}</View>
      )}
    </Animated.View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14 },
  bar: {
    borderRadius: radius.xl,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
  },
  fallback: { backgroundColor: 'rgba(22,26,36,0.94)', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, elevation: 12 },
}));
