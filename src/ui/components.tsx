import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from './Icon';
import { family, font, radius, space, statusTone, TAP } from './theme';
import { makeStyles, useTheme } from './ThemeProvider';

/** Shared text and layout styles, built for the current palette. */
export const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xl * 2 },
  center: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: font.small, fontFamily: family.bodyMedium, color: c.muted, letterSpacing: 0.3 },
  eyebrow: { fontSize: 13, fontFamily: family.bodyMedium, color: c.muted, letterSpacing: 0.8, textTransform: 'uppercase' },
  input: {
    minHeight: TAP,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.card,
    paddingHorizontal: space.lg,
    fontSize: font.body,
    fontFamily: family.body,
    color: c.text,
  },
  card: {
    backgroundColor: c.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: c.border,
    padding: space.lg,
    gap: space.xs,
  },
  code: { fontSize: font.code, fontFamily: family.monoBold, color: c.text, letterSpacing: -0.5 },
  codeSmall: { fontSize: 18, fontFamily: family.monoBold, color: c.text },
  title: { fontSize: font.title, fontFamily: family.display, color: c.text },
  heading: { fontSize: 20, fontFamily: family.heading, color: c.text },
  body: { fontSize: font.body, fontFamily: family.body, color: c.text, lineHeight: 24 },
  bodyStrong: { fontSize: font.body, fontFamily: family.bodyStrong, color: c.text },
  muted: { fontSize: font.small, fontFamily: family.body, color: c.muted, lineHeight: 20 },
  link: { fontSize: font.body, fontFamily: family.bodyMedium, color: c.link },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
}));

export function Screen({ children, scroll = true, padded = true }: { children: ReactNode; scroll?: boolean; padded?: boolean }) {
  const s = useStyles();
  const content = padded ? s.content : { paddingBottom: space.xl * 2 };
  return (
    <SafeAreaView style={s.screen} edges={['bottom', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[content, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Loading() {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Loading">
      <ActivityIndicator size="large" color={c.primary} />
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  busy?: boolean;
  icon?: IconName;
  /** Spoken name when it differs from the visible title. */
  accessibilityLabel?: string;
};

export function Button({ title, onPress, variant = 'primary', disabled, busy, icon, accessibilityLabel }: ButtonProps) {
  const { c } = useTheme();
  const off = disabled || busy;
  const look = {
    primary: { bg: c.primary, edge: c.primaryEdge, fg: c.onPrimary },
    secondary: { bg: c.card, edge: c.borderStrong, fg: c.text },
    danger: { bg: c.dangerBg, edge: c.danger, fg: c.danger },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        {
          minHeight: variant === 'primary' ? 60 : TAP,
          borderRadius: radius.lg,
          paddingHorizontal: space.lg,
          flexDirection: 'row',
          gap: space.sm,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: look.bg,
          borderWidth: 1,
          borderColor: look.edge,
        },
        (pressed || off) && { opacity: 0.6 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={look.fg} />
      ) : (
        <>
          {icon && <Icon name={icon} color={look.fg} />}
          <Text style={{ fontSize: variant === 'primary' ? 18 : font.body, fontFamily: family.bodyStrong, color: look.fg }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** A square action under the main button: icon over a short label. */
export function ActionTile({
  label,
  icon,
  onPress,
  accessibilityLabel,
  disabled,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 64,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: pressed ? c.cardAlt : c.card,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Icon name={icon} color={c.link} />
      <Text style={{ fontSize: 13, fontFamily: family.bodyMedium, color: c.text }}>{label}</Text>
    </Pressable>
  );
}

/** A row in a menu (Lab, More): icon, title, optional line under it, chevron. */
export function LinkRow({
  title,
  subtitle,
  icon,
  onPress,
  danger,
}: {
  title: string;
  subtitle?: string;
  icon: IconName;
  onPress: () => void;
  danger?: boolean;
}) {
  const { c } = useTheme();
  const fg = danger ? c.danger : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: TAP + 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
        backgroundColor: pressed ? c.cardAlt : 'transparent',
      })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: danger ? c.dangerBg : c.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} color={danger ? c.danger : c.link} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: font.body, fontFamily: family.bodyMedium, color: fg }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: font.small, fontFamily: family.body, color: c.muted }}>{subtitle}</Text> : null}
      </View>
      {!danger && <Icon name="chevron" size={18} color={c.muted} />}
    </Pressable>
  );
}

/** A group of LinkRows on one card, with thin lines between. */
export function Menu({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const items = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View style={{ backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      {items.map((child, i) => (
        <View key={i} style={i > 0 ? { borderTopWidth: 1, borderTopColor: c.border } : undefined}>
          {child}
        </View>
      ))}
    </View>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.muted} style={s.input} {...props} />
    </View>
  );
}

export function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text style={s.label}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected, checked: selected }}
              // react-native-web ignores accessibilityState; aria-checked reaches browsers and screen readers.
              aria-checked={selected}
              onPress={() => onChange(o.value)}
              style={{
                minHeight: 48,
                paddingHorizontal: space.lg,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: selected ? c.primaryEdge : c.borderStrong,
                backgroundColor: selected ? c.primary : c.card,
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: font.body, fontFamily: selected ? family.bodyStrong : family.body, color: selected ? c.onPrimary : c.text }}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Stepper({ label, value, onChange, min = 1, max = 100 }: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
}) {
  const s = useStyles();
  const { c } = useTheme();
  const btn = { width: TAP, height: TAP, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <View style={{ gap: space.xs }}>
      <Text style={s.label}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <Pressable accessibilityRole="button" style={btn} onPress={() => onChange(Math.max(min, value - 1))} accessibilityLabel="One fewer">
          <Text style={{ fontSize: 28, color: c.text }}>−</Text>
        </Pressable>
        <Text style={[s.code, { minWidth: 48, textAlign: 'center' }]}>{value}</Text>
        <Pressable accessibilityRole="button" style={btn} onPress={() => onChange(Math.min(max, value + 1))} accessibilityLabel="One more">
          <Text style={{ fontSize: 28, color: c.text }}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function Card({
  children,
  onPress,
  accessibilityLabel,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const { c } = useTheme();
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [s.card, pressed && { backgroundColor: c.cardAlt }, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

/** Text that takes you somewhere: "‹ All strains", "Blue Oyster ›". Full tap height for gloved hands. */
export function LinkText({ title, onPress }: { title: string; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }, pressed && { opacity: 0.6 }]}
    >
      <Text style={s.link}>{title}</Text>
    </Pressable>
  );
}

export function StatusPill({ status, label }: { status: string; label: string }) {
  const { c } = useTheme();
  const t = statusTone(c, status);
  return (
    <View style={{ alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: t.bg }}>
      <Text style={{ fontSize: 13, fontFamily: family.bodyStrong, color: t.fg }}>{label}</Text>
    </View>
  );
}

/** An error, with a way to try again when there is one. */
export function ErrorText({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  const { c } = useTheme();
  if (!children) return null;
  return (
    <View
      accessibilityRole="alert"
      style={{ backgroundColor: c.dangerBg, borderRadius: radius.md, padding: space.md, gap: space.sm, flexDirection: 'row', alignItems: 'center' }}
    >
      <Icon name="warning" color={c.danger} />
      <Text style={{ flex: 1, color: c.danger, fontSize: font.body, fontFamily: family.body }}>{children}</Text>
      {onRetry && (
        <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm }}>
          <Text style={{ color: c.danger, fontSize: font.body, fontFamily: family.bodyStrong }}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const s = useStyles();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.sm, gap: space.sm }}>
      <Text accessibilityRole="header" style={s.heading}>
        {children}
      </Text>
      {right}
    </View>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <Text style={s.muted}>{children}</Text>;
}

/** "Are you sure?" in place, for anything that can't be undone. */
export function ConfirmPanel({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  busy,
  cancelLabel = 'Keep',
}: {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  cancelLabel?: string;
}) {
  const s = useStyles();
  return (
    <View style={{ gap: space.sm }}>
      <Text style={s.body}>{message}</Text>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button title={confirmLabel} variant="danger" busy={busy} onPress={onConfirm} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title={cancelLabel} variant="secondary" onPress={onCancel} />
        </View>
      </View>
    </View>
  );
}
