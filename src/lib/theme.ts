import { File, Paths } from 'expo-file-system';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * App themes. Every theme is dark, and every screen reads its colors from `colors`, which switches in place when the
 * theme changes. `gold` is the theme's accent (it's gold in Midnight, the original look). Card tier colors never
 * change with the theme, so a Legend looks like a Legend everywhere.
 */
const midnight = {
  bg: '#0A0C11',
  bgRaised: '#11141C',
  surface: '#161A24',
  surfaceHigh: '#1E2330',
  border: '#272D3B',
  text: '#F5F2EA',
  textDim: '#A3A9B8',
  textMuted: '#6B7284',
  /** The accent: buttons, highlights, the selected tab. */
  gold: '#E9B95C',
  goldDeep: '#B88A2E',
  goldLight: '#F4CD7A',
  /** A dark wash of the accent, behind selected rows and chips. */
  goldTint: '#221C10',
  teal: '#4FD1C5',
  red: '#F26D6D',
  green: '#5BD08A',
  blue: '#6EA8FE',
  purple: '#B392F0',
  /** The XP bar and level badge, left to right. */
  xp: ['#4FD1C5', '#6EA8FE', '#B392F0'] as [string, string, string],
  /** The profile card's background, top left to bottom right. */
  hero: ['#1A2140', '#121726', '#0E1119'] as [string, string, string],
};

export type Palette = typeof midnight;
export type ThemeName = 'midnight' | 'turf' | 'hardwood' | 'ice';

export const THEMES: Record<ThemeName, { label: string; blurb: string; colors: Palette }> = {
  midnight: { label: 'Midnight', blurb: 'Navy and gold, the original', colors: midnight },
  turf: {
    label: 'Turf',
    blurb: 'Field green with a lime glow',
    colors: {
      ...midnight,
      bg: '#08110C',
      bgRaised: '#0C1711',
      surface: '#111F18',
      surfaceHigh: '#192A21',
      border: '#23382C',
      text: '#F1F6EE',
      textDim: '#A3B6A9',
      textMuted: '#6A8072',
      gold: '#A3E35F',
      goldDeep: '#629E2F',
      goldLight: '#CBF294',
      goldTint: '#162512',
      xp: ['#2FCB8A', '#A3E35F', '#ECF27A'],
      hero: ['#163A26', '#0F2318', '#0A150F'],
    },
  },
  hardwood: {
    label: 'Hardwood',
    blurb: 'Warm court brown and orange',
    colors: {
      ...midnight,
      bg: '#110C08',
      bgRaised: '#18110C',
      surface: '#201812',
      surfaceHigh: '#2A2018',
      border: '#3A2C20',
      text: '#F8EFE5',
      textDim: '#BEAA97',
      textMuted: '#85715F',
      gold: '#FF9248',
      goldDeep: '#C75E1E',
      goldLight: '#FFB98A',
      goldTint: '#2B180C',
      xp: ['#FF5D47', '#FF9248', '#FFCB62'],
      hero: ['#3D2414', '#24170E', '#16100A'],
    },
  },
  ice: {
    label: 'Ice',
    blurb: 'Rink slate with a cool blue',
    colors: {
      ...midnight,
      bg: '#070C13',
      bgRaised: '#0C141E',
      surface: '#111B28',
      surfaceHigh: '#192535',
      border: '#233146',
      text: '#EEF4FA',
      textDim: '#9FB1C6',
      textMuted: '#667A91',
      gold: '#5CC9F2',
      goldDeep: '#2A8EBA',
      goldLight: '#A8E6FB',
      goldTint: '#0D2131',
      xp: ['#5B7CFF', '#5CC9F2', '#9BF3E2'],
      hero: ['#14304A', '#0E1D2E', '#0A121D'],
    },
  },
};

export const THEME_ORDER: ThemeName[] = ['midnight', 'turf', 'hardwood', 'ice'];

let file: File | null = null;
function savedTheme(): ThemeName {
  try {
    file = new File(Paths.document, 'theme.json');
    if (file.exists) {
      const name = JSON.parse(file.textSync())?.theme;
      if (name in THEMES) return name as ThemeName;
    }
  } catch {}
  return 'midnight';
}

let current: ThemeName = savedTheme();

/** The current theme's colors. The object stays the same and its values switch when the theme changes. */
export const colors: Palette = { ...THEMES[current].colors };

let version = 0;
const listeners = new Set<(name: ThemeName) => void>();

export function themeName(): ThemeName {
  return current;
}

export function setTheme(name: ThemeName) {
  if (name === current || !(name in THEMES)) return;
  current = name;
  Object.assign(colors, THEMES[name].colors);
  version++;
  try {
    if (file && !file.exists) file.create();
    file?.write(JSON.stringify({ theme: name })).catch(() => {});
  } catch {}
  for (const l of listeners) l(name);
}

/** The current theme's name, updating when it changes. */
export function useThemeName(): ThemeName {
  const [name, setName] = useState(current);
  useEffect(() => {
    setName(current);
    listeners.add(setName);
    return () => {
      listeners.delete(setName);
    };
  }, []);
  return name;
}

/**
 * Styles that follow the theme. Wrap a module's `StyleSheet.create(...)` in this and use it the same way; the styles
 * are rebuilt from the new colors the first time they're read after a theme change.
 */
export function themed<T extends object>(make: () => T): T {
  let made = make();
  let at = version;
  const fresh = () => {
    if (at !== version) {
      made = make();
      at = version;
    }
    return made as Record<string | symbol, unknown>;
  };
  return new Proxy({} as T, {
    get: (_t, key) => fresh()[key],
    has: (_t, key) => key in fresh(),
    ownKeys: () => Reflect.ownKeys(fresh()),
    getOwnPropertyDescriptor: (_t, key) => {
      const d = Reflect.getOwnPropertyDescriptor(fresh(), key);
      return d ? { ...d, configurable: true } : undefined;
    },
  });
}

/** A hex color with some transparency: alpha('#E9B95C', 0.25). */
export function alpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Card tier colors. These stay the same in every theme. */
export const TIER = {
  legend: '#B392F0',
  elite: '#E9B95C',
  starter: '#4FD1C5',
  rotation: '#6EA8FE',
  prospect: '#A3A9B8',
};

/** Overall rating → tier color, like a card's frame. */
export function tierColor(overall: number): string {
  if (overall >= 90) return TIER.legend;
  if (overall >= 84) return TIER.elite;
  if (overall >= 76) return TIER.starter;
  if (overall >= 68) return TIER.rotation;
  return TIER.prospect;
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
