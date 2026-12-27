import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { colors, tierColor, themed } from '../lib/theme';
import type { Rating } from '../lib/types';

/** A number that counts up from 0 after a delay. */
export function CountUp({ to, delay = 0, duration = 700, style }: { to: number; delay?: number; duration?: number; style?: object }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = Date.now() + delay;
    const tick = () => {
      const t = Math.min(1, Math.max(0, (Date.now() - start) / duration));
      setN(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay, duration]);
  return <Text style={style}>{n}</Text>;
}

function Bar({ rating, delay, animate }: { rating: Rating; delay: number; animate: boolean }) {
  const fill = useSharedValue(animate ? 0 : rating.value / 99);
  useEffect(() => {
    if (animate) fill.value = withDelay(delay, withTiming(rating.value / 99, { duration: 650, easing: Easing.out(Easing.cubic) }));
    else fill.value = rating.value / 99;
  }, [animate, delay, fill, rating.value]);
  const style = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const c = tierColor(rating.value);
  return (
    <View style={s.row}>
      <Text style={s.label} numberOfLines={1}>
        {rating.label}
      </Text>
      <View style={s.track}>
        <Animated.View style={[s.fill, { backgroundColor: c }, style]} />
      </View>
      {animate ? (
        <CountUp to={rating.value} delay={delay} duration={650} style={[s.value, { color: c }]} />
      ) : (
        <Text style={[s.value, { color: c }]}>{rating.value}</Text>
      )}
    </View>
  );
}

export function RatingBars({ ratings, animate = false, startDelay = 0 }: { ratings: Rating[]; animate?: boolean; startDelay?: number }) {
  return (
    <View style={{ gap: 10 }}>
      {ratings.map((r, i) => (
        <Bar key={r.key} rating={r} animate={animate} delay={startDelay + i * 180} />
      ))}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: colors.textDim, width: 108, fontSize: 13, fontWeight: '600' },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  value: { width: 30, textAlign: 'right', fontWeight: '800', fontSize: 15 },
}));
