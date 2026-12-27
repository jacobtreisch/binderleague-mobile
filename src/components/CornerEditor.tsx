import { Image } from 'expo-image';
import { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { colors, themed, alpha } from '../lib/theme';

type Pt = { x: number; y: number };

/** Corners as [x,y] pairs, 0..1 of the photo: top-left, top-right, bottom-right, bottom-left. */
export function toPoints(corners: number[] | null | undefined): Pt[] {
  if (corners && corners.length === 8)
    return [0, 1, 2, 3].map((i) => ({ x: corners[i * 2], y: corners[i * 2 + 1] }));
  return [
    { x: 0.1, y: 0.08 },
    { x: 0.9, y: 0.08 },
    { x: 0.9, y: 0.92 },
    { x: 0.1, y: 0.92 },
  ];
}

export function toArray(points: Pt[]): number[] {
  return points.flatMap((p) => [p.x, p.y]);
}

const HANDLE = 34;

function Edge({ a, b }: { a: Pt; b: Pt }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx);
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: (a.x + b.x) / 2 - len / 2,
        top: (a.y + b.y) / 2 - 1,
        width: len,
        height: 2,
        backgroundColor: colors.gold,
        transform: [{ rotate: `${angle}rad` }],
      }}
    />
  );
}

function Handle({ pos, onMove, onStart }: { pos: Pt; onMove: (dx: number, dy: number) => void; onStart: () => void }) {
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => onStart(),
        onPanResponderMove: (_, g) => onMove(g.dx, g.dy),
        onPanResponderTerminationRequest: () => false,
      }),
    [onMove, onStart],
  );
  return (
    <View
      {...responder.panHandlers}
      hitSlop={12}
      style={[s.handle, { left: pos.x - HANDLE / 2, top: pos.y - HANDLE / 2 }]}
    >
      <View style={s.handleDot} />
    </View>
  );
}

/**
 * Shows the original photo with four handles to drag onto the card's corners.
 */
export function CornerEditor({
  uri,
  points,
  onChange,
  maxWidth,
  maxHeight,
}: {
  uri: string;
  points: Pt[];
  onChange: (p: Pt[]) => void;
  maxWidth: number;
  maxHeight: number;
}) {
  const [aspect, setAspect] = useState(3 / 4);
  const width = Math.min(maxWidth, maxHeight * aspect);
  const height = width / aspect;
  const start = useRef<Pt[]>(points);
  const latest = useRef(points);
  latest.current = points;

  const px = points.map((p) => ({ x: p.x * width, y: p.y * height }));

  const handlers = useMemo(
    () =>
      [0, 1, 2, 3].map((i) => ({
        onStart: () => {
          start.current = latest.current;
        },
        onMove: (dx: number, dy: number) => {
          const next = start.current.map((p, j) =>
            j === i
              ? { x: Math.min(1, Math.max(0, p.x + dx / width)), y: Math.min(1, Math.max(0, p.y + dy / height)) }
              : p,
          );
          onChange(next);
        },
      })),
    [width, height, onChange],
  );

  return (
    <View style={{ width, height, alignSelf: 'center' }}>
      <Image
        source={{ uri }}
        style={{ width, height, borderRadius: 6 }}
        contentFit="contain"
        onLoad={(e) => {
          const { width: w, height: h } = e.source;
          if (w && h) setAspect(w / h);
        }}
      />
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {px.map((p, i) => (
          <Edge key={`e${i}`} a={p} b={px[(i + 1) % 4]} />
        ))}
        {px.map((p, i) => (
          <Handle key={`h${i}`} pos={p} onStart={handlers[i].onStart} onMove={handlers[i].onMove} />
        ))}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  handle: {
    position: 'absolute',
    width: HANDLE,
    height: HANDLE,
    borderRadius: HANDLE / 2,
    backgroundColor: alpha(colors.gold, 0.25),
    borderWidth: 2,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
}));
