import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { labelDate, MEDIUM_LABEL, STATUS_LABEL } from '@/domain/cultureCode';
import { rootsLayout } from '@/domain/roots';
import type { TreeRow } from '@/domain/types';

import { family, font, radius, space } from './theme';
import { useTheme } from './ThemeProvider';

const ROW = 56;
const TOP = 34; // room for the ground line and the little mushroom at the top of the tree
const STEP = 22; // indent per generation
const X0 = 22;

/**
 * A family tree drawn as roots growing down from the first culture. The path
 * to the highlighted culture is the thick chanterelle root; other relatives
 * branch off as thin hyphae. Every row is a real, tappable list item.
 */
export function TreeList({
  rows,
  highlightId,
  readOnly = false,
}: {
  rows: TreeRow[];
  highlightId?: string;
  /** A shared, signed-out view: rows don't open cultures, and initials aren't shown. */
  readOnly?: boolean;
}) {
  const { c } = useTheme();
  const nodes = rootsLayout(rows, highlightId);
  if (nodes.length === 0) return null;

  const maxLevel = Math.max(...nodes.map((n) => n.level));
  const width = X0 + maxLevel * STEP + 16;
  const groundWidth = 900; // the card clips it: the ground runs edge to edge
  const height = TOP + nodes.length * ROW;
  const at = (i: number) => ({ x: X0 + nodes[i].level * STEP, y: TOP + i * ROW + ROW / 2 });

  return (
    <View style={{ borderRadius: radius.lg, backgroundColor: c.strata[1], borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      <Svg
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        width={groundWidth}
        height={height}
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        <Path d={`M0 ${TOP - 4} C${width * 0.4} ${TOP - 7} ${width * 0.7} ${TOP - 2} ${groundWidth} ${TOP - 5}`} stroke={c.ground} strokeWidth={1.4} fill="none" />
        <Path d={`M${X0} ${TOP - 4} V${TOP - 16}`} stroke={c.hypha} strokeWidth={3} strokeLinecap="round" />
        <Path d={`M${X0 - 12} ${TOP - 15} C${X0 - 12} ${TOP - 29} ${X0 + 12} ${TOP - 29} ${X0 + 12} ${TOP - 15} Z`} fill={c.primary} />
        <Path d={`M${X0} ${TOP - 4} V${at(0).y}`} stroke={nodes[0].onSpine ? c.primary : c.hypha} strokeWidth={nodes[0].onSpine ? 3.4 : 1.3} opacity={nodes[0].onSpine ? 1 : 0.55} />
        {nodes.map((n, i) => {
          if (n.parentIndex == null) return null;
          const p = at(n.parentIndex);
          const q = at(i);
          const spine = n.onSpine;
          return (
            <Path
              key={n.row.id}
              d={`M${p.x} ${p.y} C${p.x} ${q.y - (q.y - p.y) * 0.35} ${q.x - 8} ${q.y} ${q.x} ${q.y}`}
              stroke={spine ? c.primary : c.hypha}
              strokeWidth={spine ? Math.max(1.8, 3.4 - n.level * 0.4) : 1.3}
              strokeLinecap="round"
              fill="none"
              opacity={spine ? 1 : 0.55}
            />
          );
        })}
        {nodes.map((n, i) => {
          const q = at(i);
          const here = n.row.id === highlightId;
          const fill = n.row.status === 'contaminated' ? c.danger : n.onSpine ? c.primary : c.quiet;
          return (
            <G key={n.row.id}>
              {here && <Circle cx={q.x} cy={q.y} r={12} fill="none" stroke={c.primary} opacity={0.45} />}
              <Circle cx={q.x} cy={q.y} r={here ? 7 : n.onSpine ? 5 : 4} fill={fill} />
            </G>
          );
        })}
      </Svg>

      <View style={{ paddingTop: TOP }}>
        {nodes.map((n) => {
          const r = n.row;
          const here = r.id === highlightId;
          const inactive = r.status !== 'active';
          return (
            <Pressable
              key={r.id}
              testID={`tree-row-${r.code}`}
              accessibilityRole={readOnly ? undefined : 'button'}
              accessibilityLabel={`${r.code}${here ? ', this culture' : ''}${inactive ? `, ${STATUS_LABEL[r.status]}` : ''}`}
              disabled={readOnly}
              onPress={() => router.push({ pathname: '/items/[id]', params: { id: r.id } })}
              style={({ pressed }) => ({
                height: ROW,
                justifyContent: 'center',
                paddingLeft: X0 + n.level * STEP + 18,
                paddingRight: space.md,
                backgroundColor: pressed ? c.cardAlt : 'transparent',
              })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <Text
                  style={{
                    fontSize: font.body,
                    fontFamily: family.monoBold,
                    color: here ? c.onPrimary : r.status === 'contaminated' ? c.danger : c.text,
                    backgroundColor: here ? c.primary : 'transparent',
                    paddingHorizontal: here ? 8 : 0,
                    paddingVertical: here ? 2 : 0,
                    borderRadius: 8,
                    overflow: 'hidden',
                    textDecorationLine: r.status === 'discarded' ? 'line-through' : 'none',
                  }}
                >
                  {r.code}
                </Text>
                {inactive && <Text style={{ fontSize: font.small, fontFamily: family.bodyMedium, color: r.status === 'contaminated' ? c.danger : c.muted }}>{STATUS_LABEL[r.status]}</Text>}
              </View>
              <Text style={{ fontSize: font.small, fontFamily: family.body, color: c.muted }} numberOfLines={1}>
                {MEDIUM_LABEL[r.medium]} · {labelDate(r.made_on)}
                {readOnly ? '' : ` · ${r.initials}`}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
