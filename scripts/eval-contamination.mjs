// Scores the contamination prompt against photos you have confirmed.
//
//   ANTHROPIC_API_KEY=... node --experimental-strip-types scripts/eval-contamination.mjs <folder>
//
// <folder> holds the photos (.jpg) and a labels.json like
//   [{ "file": "plate1.jpg", "contaminant": "trichoderma", "medium": "agar", "daysOld": 6 }, ...]
// where "contaminant" is what you confirmed (none, trichoderma, cobweb_mold,
// other_mold, bacteria, yeast). Keep the folder out of git: they are your photos.
// Each photo costs one API call; the run stops if you give it more than 100.
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { buildRequest, parseResult, PROMPT_VERSION, toBase64 } from '../supabase/functions/_shared/contamination.ts';
import { report, score } from '../supabase/functions/_shared/evaluate.ts';

const folder = process.argv[2];
const key = process.env.ANTHROPIC_API_KEY;
const model = process.env.ANALYSIS_MODEL || 'claude-sonnet-5-5';
if (!folder || !key) {
  console.error('Usage: ANTHROPIC_API_KEY=... node --experimental-strip-types scripts/eval-contamination.mjs <folder>');
  process.exit(1);
}

const labels = JSON.parse(await readFile(path.join(folder, 'labels.json'), 'utf8'));
if (labels.length > 100) {
  console.error('More than 100 photos: split them up so one run can\'t cost much.');
  process.exit(1);
}

const rows = [];
for (const l of labels) {
  const bytes = await readFile(path.join(folder, l.file));
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify(buildRequest(model, toBase64(new Uint8Array(bytes)), { medium: l.medium ?? null, daysOld: l.daysOld ?? null })),
  });
  if (!res.ok) {
    console.error(`${l.file}: the API answered ${res.status}`);
    continue;
  }
  const r = parseResult(await res.json());
  rows.push({ file: l.file, expected: l.contaminant, predicted: r.contaminant, confidence: r.confidence });
  console.log(`${l.file}: confirmed ${l.contaminant}, Claude said ${r.contaminant} (${r.confidence})`);
}
console.log(`\n${report(score(rows), PROMPT_VERSION)}`);
