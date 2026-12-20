import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from './ThemeProvider';

// Decoration only: every drawing here is hidden from screen readers.
const hidden = { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

const WAVES = [
  'M391-1H-1V6C40 2 90 10 150 7S270 2 330 8 380 7 391 6',
  'M391-1H-1V5C80 9 170 3 250 6S350 8 391 4',
  'M391-1H-1V7C60 3 150 9 230 5S340 4 391 7',
  'M391-1H-1V4C90 8 180 5 260 8S350 5 391 6',
  'M391-1H-1V6C70 9 160 4 240 7S340 9 391 5',
];

function specks(seed: number): string {
  return [0, 1, 2, 3, 4].map((i) => `M${((seed * 71 + i * 83) % 380) + 6} ${((seed + i * 3) % 4) + 4}h.01`).join('');
}

/** The wavy edge where one soil layer meets the next. */
export function SoilEdge({ above, below, variant = 0 }: { above: string; below: string; variant?: number }) {
  const { c } = useTheme();
  return (
    <Svg {...hidden} width="100%" height={12} viewBox="0 0 390 12" preserveAspectRatio="none" style={{ backgroundColor: below }}>
      <Path d={WAVES[variant % WAVES.length]} fill={above} stroke={c.border} strokeWidth={1} />
      <Path d={specks(variant + 1)} stroke={c.border} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

/** A thread of mycelium across the top of a screen. */
export function HyphaeThread() {
  const { c } = useTheme();
  return (
    <Svg {...hidden} width="100%" height={44} viewBox="0 0 390 44" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
      <Path d="M0 30 C60 38 92 18 150 26 S250 40 300 22 S370 12 390 18" stroke={c.moss} strokeWidth={1.2} fill="none" opacity={0.55} />
      <Path d="M150 26 C156 32 152 36 160 40 M300 22 C296 28 304 32 300 38" stroke={c.moss} strokeWidth={0.8} fill="none" opacity={0.5} />
      <Circle cx={160} cy={40} r={2} fill={c.moss} opacity={0.6} />
      <Circle cx={300} cy={38} r={2} fill={c.moss} opacity={0.6} />
    </Svg>
  );
}

export type MushroomKind = 'backups' | 'contaminated' | 'ready';

/** Mushrooms growing from the ground line, one group per "Needs you today" count. */
export function Mushrooms({ kind }: { kind: MushroomKind }) {
  const { c } = useTheme();
  if (kind === 'backups') {
    return (
      <Svg {...hidden} width={80} height={58} viewBox="0 0 80 58">
        <Path d="M24 31v27M56 41v17" stroke={c.hypha} strokeWidth={3.6} strokeLinecap="round" />
        <Path d="M8 31 C8 13 40 13 40 31 Z" fill={c.primary} />
        <Path d="M10 31 Q24 35 38 31" stroke={c.gill} strokeWidth={1.4} fill="none" />
        <Path d="M46 42 C46 31 68 31 68 42 Z" fill={c.primary} />
        <Path d="M48 42 Q57 45 66 42" stroke={c.gill} strokeWidth={1.2} fill="none" />
      </Svg>
    );
  }
  if (kind === 'contaminated') {
    return (
      <Svg {...hidden} width={80} height={58} viewBox="0 0 80 58">
        <Path d="M36 30c0 9-2 18 1 28" stroke={c.hypha} strokeWidth={3.6} strokeLinecap="round" fill="none" />
        <Path d="M16 34 C12 17 50 10 58 27 Z" fill={c.capDanger} />
        <Path d="M26 25h.01M37 19h.01M46 24h.01M32 29h.01" stroke={c.dangerBg} strokeWidth={3.6} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg {...hidden} width={80} height={58} viewBox="0 0 80 58">
      <Path d="M16 39v19M41 25v33M65 41v17" stroke={c.hypha} strokeWidth={3.6} strokeLinecap="round" />
      <Path d="M5 39 C5 28 27 28 27 39 Z" fill={c.active} />
      <Path d="M27 25 C27 9 55 9 55 25 Z" fill={c.active} />
      <Path d="M55 41 C55 32 75 32 75 41 Z" fill={c.active} />
    </Svg>
  );
}

/** Ground line under the three mushroom groups, with hyphae linking them below the soil. */
export function GroundWithHyphae() {
  const { c } = useTheme();
  return (
    <Svg {...hidden} width="100%" height={76} viewBox="0 0 350 76" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
      <Path d="M0 58 C60 55 110 60 175 57 S290 55 350 58" stroke={c.ground} strokeWidth={1.4} fill="none" />
      <Path d="M14 56h.01M18 55h.01M22 56h.01M120 56h.01M124 55h.01M228 55h.01M232 54h.01M236 55h.01M338 57h.01M342 56h.01" stroke={c.moss} strokeWidth={3} strokeLinecap="round" />
      <Path
        d="M40 59 C80 68 130 70 171 60M171 60 C210 70 250 68 295 59M72 59 C80 65 92 68 104 70M171 60 C168 66 172 70 164 74M270 59 C262 65 252 68 240 70M319 59 C326 65 334 67 344 68"
        stroke={c.hypha}
        strokeWidth={0.9}
        strokeLinecap="round"
        fill="none"
        opacity={0.5}
      />
    </Svg>
  );
}

/**
 * The thread down the left of a list of cultures, with a node for this row.
 * `linkUp`/`linkDown` draw a gold thread to the row above or below (parent and child).
 */
export function HyphaRail({ color, variant, linkUp, linkDown, height }: { color: string; variant: number; linkUp?: boolean; linkDown?: boolean; height: number }) {
  const { c } = useTheme();
  const mid = height / 2;
  const branch = [
    `M30 ${mid}C18 ${mid + 8} 12 ${mid + 15} 4 ${mid + 19}`,
    `M30 ${mid}C42 ${mid + 8} 46 ${mid + 15} 52 ${mid + 17}`,
    `M30 ${mid}C20 ${mid - 8} 16 ${mid - 15} 20 ${mid - 25}`,
    `M30 ${mid}C42 ${mid + 10} 44 ${mid + 19} 50 ${mid + 26}`,
  ][variant % 4];
  return (
    <Svg {...hidden} width={56} height={height} viewBox={`0 0 56 ${height}`} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Path d={`M30 0C24 ${mid / 2} 36 ${mid * 0.8} 30 ${mid}C24 ${mid * 1.4} 36 ${mid * 1.7} 30 ${height}${branch}`} stroke={c.hypha} strokeWidth={0.9} opacity={0.4} fill="none" />
      {linkUp && <Path d={`M12 0C12 ${mid * 0.35} 20 ${mid * 0.85} 30 ${mid}`} stroke={c.primary} strokeWidth={1.4} fill="none" opacity={0.85} />}
      {linkDown && <Path d={`M30 ${mid}C20 ${mid * 1.25} 12 ${mid * 1.6} 12 ${height}`} stroke={c.primary} strokeWidth={1.4} fill="none" opacity={0.85} />}
      <Circle cx={30} cy={mid} r={10} fill="none" stroke={color} opacity={0.4} />
      <Circle cx={30} cy={mid} r={5.5} fill={color} />
    </Svg>
  );
}
