import { describe, expect, it } from '@jest/globals';

import { report, score } from '../../../supabase/functions/_shared/evaluate';

const row = (expected: string, predicted: string) => ({ file: 'f.jpg', expected, predicted, confidence: 0.5 });

describe('scoring the prompt', () => {
  const s = score([
    row('trichoderma', 'trichoderma'), // right
    row('trichoderma', 'cobweb_mold'), // wrong contaminant, still caught
    row('bacteria', 'none'), // missed
    row('none', 'none'), // right
    row('none', 'yeast'), // false alarm
    row('cobweb_mold', 'unclear'), // can't tell
  ]);

  it('counts exact matches', () => {
    expect(s.total).toBe(6);
    expect(s.accuracy).toBeCloseTo(2 / 6);
  });

  it('separates contaminated from clean, leaving "unclear" out', () => {
    // decided = 5: trich/trich ok, trich/cobweb ok, bacteria/none wrong, none/none ok, none/yeast wrong
    expect(s.contaminatedVsClean).toBeCloseTo(3 / 5);
    expect(s.unclear).toBe(1);
  });

  it('names the costly mistake: a contaminated plate called clean', () => {
    expect(s.missed).toBe(1);
    expect(s.falseAlarms).toBe(1);
  });

  it('counts per confirmed class', () => {
    expect(s.perClass.trichoderma).toEqual({ n: 2, correct: 1 });
    expect(s.perClass.none).toEqual({ n: 2, correct: 1 });
  });

  it('handles no photos', () => {
    expect(score([])).toMatchObject({ total: 0, accuracy: 0, contaminatedVsClean: 0 });
  });

  it('prints a readable report', () => {
    const text = report(s, 'contamination-v1');
    expect(text).toContain('Prompt contamination-v1 on 6 confirmed photos');
    expect(text).toContain('exactly right: 33.3%');
    expect(text).toContain('contaminated plates called clean: 1');
    expect(text).toContain('trichoderma: 1/2');
  });
});
