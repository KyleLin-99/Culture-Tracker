// Scores the contamination prompt against photos a grower has confirmed.
// Pure (no network), so Jest tests it and scripts/eval-contamination.mjs uses it.

export type Labelled = { file: string; expected: string; predicted: string; confidence: number };

export type Score = {
  total: number;
  /** Share predicted exactly right (0 to 1). */
  accuracy: number;
  /** Share that were contaminated or clean correctly told apart, ignoring which contaminant. */
  contaminatedVsClean: number;
  /** A contaminated plate called clean: the costly mistake. */
  missed: number;
  /** A clean plate called contaminated. */
  falseAlarms: number;
  /** "unclear" answers (not counted as wrong for contaminatedVsClean). */
  unclear: number;
  perClass: Record<string, { n: number; correct: number }>;
};

const isContaminated = (c: string) => c !== 'none' && c !== 'unclear';

export function score(rows: Labelled[]): Score {
  const perClass: Score['perClass'] = {};
  let correct = 0;
  let decided = 0;
  let decidedRight = 0;
  let missed = 0;
  let falseAlarms = 0;
  let unclear = 0;
  for (const r of rows) {
    const cls = (perClass[r.expected] ??= { n: 0, correct: 0 });
    cls.n += 1;
    if (r.predicted === r.expected) {
      cls.correct += 1;
      correct += 1;
    }
    if (r.predicted === 'unclear') {
      unclear += 1;
      continue;
    }
    decided += 1;
    if (isContaminated(r.expected) === isContaminated(r.predicted)) decidedRight += 1;
    else if (isContaminated(r.expected)) missed += 1;
    else falseAlarms += 1;
  }
  return {
    total: rows.length,
    accuracy: rows.length ? correct / rows.length : 0,
    contaminatedVsClean: decided ? decidedRight / decided : 0,
    missed,
    falseAlarms,
    unclear,
    perClass,
  };
}

/** One readable block for the terminal. */
export function report(s: Score, promptVersion: string): string {
  const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
  const lines = [
    `Prompt ${promptVersion} on ${s.total} confirmed photos`,
    `  exactly right: ${pct(s.accuracy)}`,
    `  contaminated vs clean (excluding "unclear"): ${pct(s.contaminatedVsClean)}`,
    `  contaminated plates called clean: ${s.missed}   clean plates called contaminated: ${s.falseAlarms}   "unclear": ${s.unclear}`,
    '  by what the grower confirmed:',
    ...Object.entries(s.perClass).map(([k, v]) => `    ${k}: ${v.correct}/${v.n}`),
  ];
  return lines.join('\n');
}
