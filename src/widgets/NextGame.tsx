import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/**
 * Your next game: a game playing right now (while you watch it, the score keeps going here), a friend's challenge
 * waiting for you, your pick in a draft, or your last result. Tapping it opens that game, or Play.
 *
 * Like Card of the Day, this layout runs inside the widget and can only use the Expo UI pieces imported above.
 * The app works out which game to show (src/lib/widgets.ts).
 */
export type NextGameProps = {
  state: 'live' | 'challenge' | 'yourTurn' | 'waiting' | 'final' | 'idle' | 'signedOut';
  url: string;
  /** NFL, NBA, MLB or NHL, or "" when there's no game. */
  league: string;
  /** The short tag at the top: LIVE, CHALLENGE, YOUR PICK, WAITING, FINAL, PLAY. */
  label: string;
  /** The main line, e.g. "Sam challenged you" or "Won 31-17". */
  title: string;
  /** e.g. "NFL lineup game vs Sam". */
  sub: string;
  opponent: string;
  /** Scores show only for live and final games. */
  youScore: number | null;
  themScore: number | null;
  /** e.g. "Q3 4:12", "Bot 7th", "P2", "Final". */
  period: string;
  lastPlay: string;
  /** Your win-loss record, e.g. "12-4". */
  record: string;
};

export const nextGamePlaceholder: NextGameProps = {
  state: 'signedOut',
  url: 'binderleague://play',
  league: '',
  label: 'PLAY',
  title: 'Sign in to Binder League',
  sub: '',
  opponent: '',
  youScore: null,
  themScore: null,
  period: '',
  lastPlay: '',
  record: '',
};

const NextGameLayout = (p: NextGameProps, env: WidgetEnvironment) => {
  'widget';
  const BG = '#0A0C11';
  const TEXT = '#F5F2EA';
  const DIM = '#A3A9B8';
  const MUTED = '#6B7284';
  const GOLD = '#E9B95C';
  const RED = '#F26D6D';
  const GREEN = '#5BD08A';
  const family = env.widgetFamily ?? 'systemSmall';

  const icon =
    p.league === 'NBA'
      ? 'basketball.fill'
      : p.league === 'MLB'
        ? 'baseball.fill'
        : p.league === 'NHL'
          ? 'hockey.puck.fill'
          : p.league === 'NFL'
            ? 'football.fill'
            : 'sportscourt.fill';
  const tagColor = p.state === 'live' ? RED : p.state === 'challenge' || p.state === 'yourTurn' ? GOLD : p.state === 'final' ? GREEN : DIM;
  const hasScore = p.youScore !== null && p.themScore !== null;
  const youAhead = hasScore && (p.youScore as number) > (p.themScore as number);
  const themAhead = hasScore && (p.themScore as number) > (p.youScore as number);

  const Tag = () => (
    <HStack spacing={6}>
      <Text
        modifiers={[
          font({ size: 10, weight: 'black' }),
          foregroundStyle(BG),
          padding({ horizontal: 6, vertical: 2 }),
          background(tagColor),
          clipShape('capsule'),
        ]}
      >
        {p.label}
      </Text>
      <Spacer />
      <Image systemName={icon} size={13} color={MUTED} />
    </HStack>
  );

  const ScoreRow = (r: { name: string; score: number; lead: boolean }) => (
    <HStack spacing={6}>
      <Text modifiers={[font({ size: 14, weight: r.lead ? 'heavy' : 'semibold' }), foregroundStyle(r.lead ? TEXT : DIM), lineLimit(1)]}>{r.name}</Text>
      <Spacer />
      <Text modifiers={[font({ size: 24, weight: 'black', design: 'rounded' }), monospacedDigit(), foregroundStyle(r.lead ? TEXT : DIM)]}>{String(r.score)}</Text>
    </HStack>
  );

  if (family === 'systemMedium') {
    return (
      <VStack alignment="leading" spacing={6} modifiers={[containerBackground(BG, 'widget'), widgetURL(p.url)]}>
        <Tag />
        {hasScore ? (
          <HStack alignment="center" spacing={14}>
            <VStack alignment="leading" spacing={2}>
              <ScoreRow name="You" score={p.youScore as number} lead={youAhead} />
              <ScoreRow name={p.opponent || 'Them'} score={p.themScore as number} lead={themAhead} />
            </VStack>
            <VStack alignment="trailing" spacing={4}>
              <Text modifiers={[font({ size: 13, weight: 'heavy' }), monospacedDigit(), foregroundStyle(p.state === 'live' ? RED : DIM)]}>{p.period}</Text>
              {p.sub ? <Text modifiers={[font({ size: 11 }), foregroundStyle(MUTED), lineLimit(2)]}>{p.sub}</Text> : null}
            </VStack>
          </HStack>
        ) : (
          <VStack alignment="leading" spacing={3}>
            <Text modifiers={[font({ size: 18, weight: 'heavy' }), foregroundStyle(TEXT), lineLimit(2), minimumScaleFactor(0.8)]}>{p.title}</Text>
            {p.sub ? <Text modifiers={[font({ size: 12 }), foregroundStyle(DIM), lineLimit(1)]}>{p.sub}</Text> : null}
          </VStack>
        )}
        <Spacer />
        <HStack spacing={6}>
          <Text modifiers={[font({ size: 11 }), foregroundStyle(MUTED), lineLimit(1)]}>{p.lastPlay || (p.record ? 'Record ' + p.record : '')}</Text>
          <Spacer />
        </HStack>
      </VStack>
    );
  }

  // Small
  return (
    <VStack alignment="leading" spacing={4} modifiers={[containerBackground(BG, 'widget'), widgetURL(p.url)]}>
      <Tag />
      <Spacer />
      {hasScore ? (
        <VStack alignment="leading" spacing={0}>
          <ScoreRow name="You" score={p.youScore as number} lead={youAhead} />
          <ScoreRow name={p.opponent || 'Them'} score={p.themScore as number} lead={themAhead} />
          <Text modifiers={[font({ size: 11, weight: 'heavy' }), monospacedDigit(), foregroundStyle(p.state === 'live' ? RED : DIM)]}>{p.period}</Text>
        </VStack>
      ) : (
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: 15, weight: 'heavy' }), foregroundStyle(TEXT), lineLimit(3), minimumScaleFactor(0.8)]}>{p.title}</Text>
          {p.sub ? <Text modifiers={[font({ size: 11 }), foregroundStyle(DIM), lineLimit(2)]}>{p.sub}</Text> : null}
        </VStack>
      )}
    </VStack>
  );
};

export default createWidget<NextGameProps>('NextGame', NextGameLayout, nextGamePlaceholder);
