import { Platform } from 'react-native';

export const colors = {
  bg: '#0A0C11',
  bgRaised: '#11141C',
  surface: '#161A24',
  surfaceHigh: '#1E2330',
  border: '#272D3B',
  text: '#F5F2EA',
  textDim: '#A3A9B8',
  textMuted: '#6B7284',
  gold: '#E9B95C',
  goldDeep: '#B88A2E',
  teal: '#4FD1C5',
  red: '#F26D6D',
  green: '#5BD08A',
  blue: '#6EA8FE',
  purple: '#B392F0',
};

/** Overall rating → tier color, like a card's frame. */
export function tierColor(overall: number): string {
  if (overall >= 90) return colors.purple;
  if (overall >= 84) return colors.gold;
  if (overall >= 76) return colors.teal;
  if (overall >= 68) return colors.blue;
  return colors.textDim;
}

export function tierName(overall: number): string {
  if (overall >= 90) return 'Legend';
  if (overall >= 84) return 'Elite';
  if (overall >= 76) return 'Starter';
  if (overall >= 68) return 'Rotation';
  return 'Prospect';
}

export const radius = { sm: 8, md: 14, lg: 22, xl: 28 };
export const space = (n: number) => n * 4;

export const font = {
  display: Platform.select({ ios: 'System', default: 'sans-serif-condensed' }),
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }),
};

/** A trading card is 2.5 x 3.5 inches. */
export const CARD_RATIO = 2.5 / 3.5;
