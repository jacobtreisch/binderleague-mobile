import { HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  aspectRatio,
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  padding,
  resizable,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/**
 * Card of the Day: one card from your binder each day, with its rating and badges. Tapping it opens the card.
 *
 * The layout below runs inside the widget, not the app, so it can only use the Expo UI components and modifiers
 * imported above and plain JavaScript; it can't call anything else from the app. The app works out the props
 * (src/lib/widgets.ts) and saves the card's picture where the widget can read it.
 */
export type CardOfTheDayProps = {
  state: 'card' | 'empty' | 'signedOut';
  /** Deep link the widget opens. */
  url: string;
  name: string;
  /** Year, set and parallel, e.g. "2023 Prizm Silver". */
  line: string;
  /** Position and team, e.g. "QB · Packers". */
  meta: string;
  overall: number;
  tierColor: string;
  tierName: string;
  /** file:// URL of a small copy of the card's picture in the shared app group folder, or "". */
  image: string;
  /** Up to three short badges: "RC", "AUTO", "PATCH", "/25", "PSA 10". */
  badges: string[];
  /** The card's top ratings, best first. */
  ratings: { label: string; value: number }[];
};

export const cardOfTheDayPlaceholder: CardOfTheDayProps = {
  state: 'signedOut',
  url: 'binderleague://binder',
  name: 'Card of the Day',
  line: '',
  meta: '',
  overall: 0,
  tierColor: '#E9B95C',
  tierName: '',
  image: '',
  badges: [],
  ratings: [],
};

const CardOfTheDayLayout = (p: CardOfTheDayProps, env: WidgetEnvironment) => {
  'widget';
  const BG = '#0A0C11';
  const SURFACE = '#1E2330';
  const TEXT = '#F5F2EA';
  const DIM = '#A3A9B8';
  const MUTED = '#6B7284';
  const GOLD = '#E9B95C';
  const family = env.widgetFamily ?? 'systemSmall';
  const tint = p.tierColor || GOLD;

  const Heading = () => (
    <HStack spacing={4}>
      <Image systemName="sparkles" size={11} color={GOLD} />
      <Text modifiers={[font({ size: 11, weight: 'heavy' }), foregroundStyle(GOLD)]}>CARD OF THE DAY</Text>
      <Spacer />
    </HStack>
  );

  if (p.state !== 'card') {
    const msg = p.state === 'empty' ? 'Scan a card and it shows up here.' : 'Sign in to Binder League to see a card from your binder.';
    return (
      <VStack alignment="leading" spacing={6} modifiers={[containerBackground(BG, 'widget'), widgetURL(p.url)]}>
        <Heading />
        <Spacer />
        <Image systemName="rectangle.portrait.on.rectangle.portrait.angled" size={28} color={MUTED} />
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(DIM), lineLimit(3)]}>{msg}</Text>
      </VStack>
    );
  }

  const Picture = (s: { w: number; h: number }) =>
    p.image ? (
      <Image
        uiImage={p.image}
        modifiers={[resizable(), aspectRatio({ contentMode: 'fill' }), frame({ width: s.w, height: s.h }), clipShape('roundedRectangle', 8)]}
      />
    ) : (
      <ZStack modifiers={[frame({ width: s.w, height: s.h }), background(SURFACE), clipShape('roundedRectangle', 8)]}>
        <Text modifiers={[font({ size: Math.round(s.w / 3), weight: 'black' }), foregroundStyle(MUTED)]}>
          {p.name
            .split(' ')
            .map((x) => x.charAt(0))
            .join('')
            .slice(0, 2)
            .toUpperCase()}
        </Text>
      </ZStack>
    );

  const Overall = (s: { size: number }) => (
    <VStack spacing={0}>
      <Text modifiers={[font({ size: s.size, weight: 'black', design: 'rounded' }), foregroundStyle(tint)]}>{String(p.overall)}</Text>
      <Text modifiers={[font({ size: Math.max(8, Math.round(s.size / 3.2)), weight: 'heavy' }), foregroundStyle(DIM)]}>OVR</Text>
    </VStack>
  );

  const Badges = () =>
    p.badges.length ? (
      <HStack spacing={4}>
        {p.badges.map((b) => (
          <Text
            key={b}
            modifiers={[
              font({ size: 10, weight: 'heavy' }),
              foregroundStyle(BG),
              padding({ horizontal: 5, vertical: 2 }),
              background(b.indexOf('PSA') === 0 || b.indexOf('BGS') === 0 || b.indexOf('SGC') === 0 ? TEXT : GOLD),
              clipShape('capsule'),
            ]}
          >
            {b}
          </Text>
        ))}
      </HStack>
    ) : null;

  const Name = (s: { size: number }) => (
    <Text modifiers={[font({ size: s.size, weight: 'heavy' }), foregroundStyle(TEXT), lineLimit(2), minimumScaleFactor(0.8)]}>{p.name}</Text>
  );

  const Line = () => (p.line ? <Text modifiers={[font({ size: 11, weight: 'medium' }), foregroundStyle(DIM), lineLimit(1)]}>{p.line}</Text> : null);

  const Rating = (r: { label: string; value: number }) => (
    <HStack spacing={6}>
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(DIM), lineLimit(1)]}>{r.label}</Text>
      <Spacer />
      <Text modifiers={[font({ size: 13, weight: 'heavy', design: 'rounded' }), foregroundStyle(TEXT)]}>{String(r.value)}</Text>
    </HStack>
  );

  if (family === 'systemMedium') {
    return (
      <HStack spacing={12} modifiers={[containerBackground(BG, 'widget'), widgetURL(p.url)]}>
        <Picture w={86} h={120} />
        <VStack alignment="leading" spacing={4}>
          <Heading />
          <Name size={17} />
          <Line />
          <Spacer />
          <HStack alignment="bottom" spacing={8}>
            <Overall size={30} />
            <VStack alignment="leading" spacing={4}>
              <Badges />
              {p.meta ? <Text modifiers={[font({ size: 11 }), foregroundStyle(MUTED), lineLimit(1)]}>{p.meta}</Text> : null}
            </VStack>
            <Spacer />
          </HStack>
        </VStack>
      </HStack>
    );
  }

  if (family === 'systemLarge' || family === 'systemExtraLarge') {
    return (
      <VStack alignment="leading" spacing={10} modifiers={[containerBackground(BG, 'widget'), widgetURL(p.url)]}>
        <Heading />
        <HStack alignment="top" spacing={14}>
          <Picture w={128} h={178} />
          <VStack alignment="leading" spacing={6}>
            <Name size={20} />
            <Line />
            {p.meta ? <Text modifiers={[font({ size: 12 }), foregroundStyle(MUTED), lineLimit(1)]}>{p.meta}</Text> : null}
            <Badges />
            <Spacer />
            <HStack alignment="bottom" spacing={6}>
              <Overall size={40} />
              {p.tierName ? <Text modifiers={[font({ size: 13, weight: 'heavy' }), foregroundStyle(tint), padding({ bottom: 6 })]}>{p.tierName}</Text> : null}
            </HStack>
          </VStack>
        </HStack>
        <Spacer />
        <VStack alignment="leading" spacing={6}>
          {p.ratings.slice(0, 5).map((r) => (
            <Rating key={r.label} label={r.label} value={r.value} />
          ))}
        </VStack>
      </VStack>
    );
  }

  // Small: the picture, the overall and the name.
  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground(BG, 'widget'), widgetURL(p.url)]}>
      <HStack alignment="top" spacing={8}>
        <Picture w={52} h={72} />
        <VStack alignment="leading" spacing={2}>
          <Overall size={26} />
          {p.badges.length ? (
            <Text modifiers={[font({ size: 10, weight: 'heavy' }), foregroundStyle(GOLD), lineLimit(1)]}>{p.badges.slice(0, 2).join(' · ')}</Text>
          ) : null}
        </VStack>
        <Spacer />
      </HStack>
      <Spacer />
      <Name size={14} />
    </VStack>
  );
};

export default createWidget<CardOfTheDayProps>('CardOfTheDay', CardOfTheDayLayout, cardOfTheDayPlaceholder);
