// Forest floor + Underground: dark loam at night, oyster-cream at dawn.
// Built for a phone in a gloved hand: large text, large targets, high contrast.
// Colors live in two palettes with the same keys; read them with useTheme().
// The contrast of every text/background pair is checked in __tests__/theme.test.ts.

export type Palette = {
  /** Main ground. */
  bg: string;
  /** Topsoil band at the top of a screen, and screen headers. */
  surface: string;
  card: string;
  /** Pressed cards, quiet buttons. */
  cardAlt: string;
  /** Soil layers going down the screen, lightest (top) first. */
  strata: [string, string, string, string, string];
  nav: string;
  text: string;
  muted: string;
  /** Decorative lines and card edges. */
  border: string;
  /** Edges that carry meaning (inputs, outlined buttons): at least 3:1 against card. */
  borderStrong: string;
  /** Chanterelle: fills for the one main action. */
  primary: string;
  onPrimary: string;
  /** Edge of the main button, so it stands out from a light ground (3:1). */
  primaryEdge: string;
  /** Chanterelle as text and links. */
  link: string;
  active: string;
  activeBg: string;
  danger: string;
  dangerBg: string;
  warn: string;
  warnBg: string;
  quiet: string;
  quietBg: string;
  /** Mycelium threads, mushroom stems (decoration only). */
  hypha: string;
  moss: string;
  /** The soil line mushrooms grow from (decoration only). */
  ground: string;
  /** Contaminated mushroom cap (decoration only). */
  capDanger: string;
  /** Gill lines under chanterelle caps (decoration only). */
  gill: string;
  /** Status bar text. */
  statusBar: 'light' | 'dark';
};

export const dark: Palette = {
  bg: '#1E1A15',
  surface: '#26201A',
  card: '#2A241D',
  cardAlt: '#3A3127',
  strata: ['#1E1A15', '#1A1612', '#17130F', '#15110D', '#13100C'],
  nav: '#100D0A',
  text: '#F1E8D8',
  muted: '#B7AA95',
  border: '#4A4034',
  borderStrong: '#8A7A64',
  primary: '#E8A13A',
  onPrimary: '#1E1A15',
  primaryEdge: '#E8A13A',
  link: '#E8A13A',
  active: '#A9C27F',
  activeBg: '#2F3A22',
  danger: '#F29A80',
  dangerBg: '#3D221B',
  warn: '#F3BE6A',
  warnBg: '#3A2A18',
  quiet: '#B7AA95',
  quietBg: '#2E2821',
  hypha: '#EDE3CF',
  moss: '#8FA66B',
  ground: '#5A4E3F',
  capDanger: '#D9785A',
  gill: '#A8701F',
  statusBar: 'light',
};

export const light: Palette = {
  bg: '#F4F0E8',
  surface: '#EDE6D8',
  card: '#FFFDF8',
  cardAlt: '#ECE6DB',
  strata: ['#F4F0E8', '#EFE9DE', '#EAE3D6', '#E5DDCE', '#E0D7C6'],
  nav: '#EAE5DA',
  text: '#2F2419',
  muted: '#6B5A49',
  border: '#E3DACB',
  borderStrong: '#8C7D6C',
  primary: '#E8A13A',
  onPrimary: '#2F2419',
  primaryEdge: '#A8661A',
  link: '#8E4F0B',
  active: '#46652A',
  activeBg: '#E2EAD2',
  danger: '#A0381F',
  dangerBg: '#F7E0D7',
  warn: '#7A4F00',
  warnBg: '#FBF0DD',
  quiet: '#6B5A49',
  quietBg: '#ECE6DB',
  hypha: '#8C7D6C',
  moss: '#6F8A4C',
  ground: '#A89A88',
  capDanger: '#C2603F',
  gill: '#B8741C',
  statusBar: 'dark',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const font = {
  code: 28,
  title: 22,
  body: 17,
  small: 14,
};

/** Font files loaded in the root layout (@expo-google-fonts). Use these, not fontWeight. */
export const family = {
  display: 'Fraunces_700Bold',
  heading: 'Fraunces_500Medium',
  body: 'WorkSans_400Regular',
  bodyMedium: 'WorkSans_500Medium',
  bodyStrong: 'WorkSans_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
};

export const radius = { sm: 12, md: 16, lg: 18, pill: 999 };

/** Minimum height for anything tappable. */
export const TAP = 56;

export type ThemePreference = 'system' | 'light' | 'dark';

/** Which palette to use: the person's choice, or the phone's setting (dark when unknown). */
export function resolveScheme(preference: ThemePreference, system: string | null | undefined): 'light' | 'dark' {
  if (preference !== 'system') return preference;
  return system === 'light' ? 'light' : 'dark';
}

export type Tone = { fg: string; bg: string };

/** Colors for a culture status (or 'warn'). */
export function statusTone(c: Palette, status: string): Tone {
  switch (status) {
    case 'active':
      return { fg: c.active, bg: c.activeBg };
    case 'contaminated':
      return { fg: c.danger, bg: c.dangerBg };
    case 'warn':
      return { fg: c.warn, bg: c.warnBg };
    default:
      return { fg: c.quiet, bg: c.quietBg };
  }
}

// --- Contrast (WCAG 2.2) ---------------------------------------------------------

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Contrast ratio between two #RRGGBB colors, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
