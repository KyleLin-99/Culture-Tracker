import { describe, expect, it } from '@jest/globals';

import { contrast, dark, light, resolveScheme, statusTone, type Palette } from '../theme';

// WCAG 2.2 AA: text 4.5:1, edges that carry meaning 3:1 (1.4.11).
const TEXT = 4.5;
const EDGE = 3;

describe.each([
  ['dark', dark],
  ['light', light],
] as [string, Palette][])('%s palette', (_name, c) => {
  it.each([
    ['text on bg', c.text, c.bg],
    ['text on surface', c.text, c.surface],
    ['text on card', c.text, c.card],
    ['text on deepest soil', c.text, c.strata[4]],
    ['text on nav', c.text, c.nav],
    ['muted on bg', c.muted, c.bg],
    ['muted on card', c.muted, c.card],
    ['muted on surface', c.muted, c.surface],
    ['muted on deepest soil', c.muted, c.strata[4]],
    ['link on bg', c.link, c.bg],
    ['link on surface', c.link, c.surface],
    ['text on primary button', c.onPrimary, c.primary],
    ['active pill', c.active, c.activeBg],
    ['danger pill', c.danger, c.dangerBg],
    ['warn pill', c.warn, c.warnBg],
    ['quiet pill', c.quiet, c.quietBg],
    ['danger text on card', c.danger, c.card],
  ])('%s is readable', (_label, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(TEXT);
  });

  it('input and outlined-button edges stand out from cards and the ground', () => {
    expect(contrast(c.borderStrong, c.card)).toBeGreaterThanOrEqual(EDGE);
    expect(contrast(c.borderStrong, c.bg)).toBeGreaterThanOrEqual(EDGE);
  });

  it('the main button stands out from the ground', () => {
    expect(contrast(c.primaryEdge, c.bg)).toBeGreaterThanOrEqual(EDGE);
    expect(contrast(c.primaryEdge, c.surface)).toBeGreaterThanOrEqual(EDGE);
  });

  it('every palette has the same keys', () => {
    expect(Object.keys(c).sort()).toEqual(Object.keys(dark).sort());
  });
});

describe('statusTone', () => {
  it('maps each status to its pill colors', () => {
    expect(statusTone(dark, 'active')).toEqual({ fg: dark.active, bg: dark.activeBg });
    expect(statusTone(dark, 'contaminated')).toEqual({ fg: dark.danger, bg: dark.dangerBg });
    expect(statusTone(light, 'warn')).toEqual({ fg: light.warn, bg: light.warnBg });
    expect(statusTone(light, 'archived')).toEqual({ fg: light.quiet, bg: light.quietBg });
  });
});

describe('contrast', () => {
  it('matches known values', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
    expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });
});

describe('resolveScheme', () => {
  it('follows the phone unless the person chose', () => {
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('dark');
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });
});
