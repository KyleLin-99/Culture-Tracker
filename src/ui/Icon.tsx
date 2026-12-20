import Svg, { Path } from 'react-native-svg';

// Simple stroke icons drawn for this app (24×24 grid).
const PATHS = {
  home: 'M4 11l8-7 8 7v9H4z',
  strains: 'M12 3v7M12 10l-6 5v6M12 10l6 5v6M12 10v11',
  scan: 'M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M7 12h10',
  lab: 'M9 3h6M10 3v6L5 19a1 1 0 001 2h12a1 1 0 001-2l-5-10V3',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-3.5-3.5',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3 3 0 100 6 3 3 0 000-6',
  note: 'M5 19h4L19 9l-4-4L5 15zM13 7l4 4',
  label: 'M4 4h8l8 8-8 8-8-8zM8 8h.01',
  backups: 'M9 3h6M10 3v15a2 2 0 004 0V3M10 12h4',
  transfer: 'M12 2v8c0 4-5 5-5 10M12 10c0 4 5 5 5 10M4 17l3 3 3-3M14 17l3 3 3-3',
  root: 'M12 2v8c0 4-5 5-5 10M12 10c0 4 5 5 5 10',
  sparkle: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  sprout: 'M12 21V11M12 13C12 8 8 7 4 7c0 4 3 6 8 6M12 11c0-4 3-6 7-6 0 4-3 6-7 6',
  plus: 'M12 5v14M5 12h14',
  people: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 010 6.5M18 14c2 .6 3 2.6 3 6',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-1-3-2 .3-1.3-1.3.3-2-3-1-1 2h-2l-1-2-3 1 .3 2L6 7.3 4 7 3 10l2 1v2l-2 1 1 3 2-.3 1.3 1.3-.3 2 3 1 1-2h2l1 2 3-1-.3-2 1.3-1.3 2 .3 1-3-2-1z',
  account: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-7 8-7s8 3 8 7',
  feedback: 'M4 5h16v11H9l-5 4z',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7.5h.01',
  signout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  recipe: 'M6 3h10l3 3v15H6zM9 9h7M9 13h7M9 17h4',
  batch: 'M5 8h14M7 8v11a2 2 0 002 2h6a2 2 0 002-2V8M9 4h6l1 4H8z',
  trace: 'M4 18c4 0 4-12 8-12s4 12 8 12M4 18h16',
  stats: 'M5 20V10M12 20V4M19 20v-7',
  print: 'M7 9V3h10v6M6 18H4v-8h16v8h-2M7 14h10v7H7z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  moon: 'M20 14A8 8 0 1110 4a7 7 0 0010 10z',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  chevron: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  warning: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  refresh: 'M20 11a8 8 0 10-2.3 5.7M20 4v7h-7',
  share: 'M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  archive: 'M4 5h16v4H4zM6 9v10h12V9M10 13h4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, color, strokeWidth = 2 }: { name: IconName; size?: number; color: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={PATHS[name]} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
