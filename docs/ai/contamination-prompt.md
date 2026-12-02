# AI contamination check (flag `ai_contamination`)

A person taps **Check for contamination** under a photo. The `analyze-photo` Edge Function sends that one photo (plus the medium and age of the culture) to Claude and stores the answer in `photo_analyses`. **The AI only suggests.** A person confirms or rejects; confirming a named contaminant only pre-fills the normal "Mark contaminated" form. Nothing is changed automatically.

## How a call is made

1. The app calls `analyze-photo` with the photo's event id, using the person's own session (no service role).
2. The function reads the photo event under row-level security, then calls `reserve_ai_call` (checks the `ai_contamination` flag, that the person can write in the lab, and the daily cap `ai_calls_per_day`).
3. It downloads the file, calls the Claude Messages API with the `report_plate` tool, and saves the result with `save_photo_analysis`.
4. If anything fails after reserving, `release_ai_call` gives the call back and the app shows an error.

Code: `supabase/functions/_shared/contamination.ts` (prompt, tool, parsing; pure and unit-tested) and `supabase/functions/analyze-photo/index.ts`.

## Setup (once)

```powershell
npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
npx supabase secrets set ANALYSIS_MODEL=claude-sonnet-5-5   # optional; this is the default
npx supabase functions deploy analyze-photo
```

Then turn on `ai_contamination` in the back office (early access first). Daily caps per person: standard 5, paid 1 30, paid 2 100, special 200 (`plan_limits`, key `ai_calls_per_day`).

## The prompt is versioned

`PROMPT_VERSION` (now `contamination-v1`) is stored with every analysis. Whenever you change the system prompt, the tool or the model, bump it and re-run the evaluation below so results can be compared.

## Measuring it

Photos you have confirmed are the test set.

1. Make a folder (outside git) with `.jpg` files and a `labels.json`:
   ```json
   [{ "file": "plate1.jpg", "contaminant": "trichoderma", "medium": "agar", "daysOld": 6 },
    { "file": "plate2.jpg", "contaminant": "none", "medium": "agar", "daysOld": 4 }]
   ```
   `contaminant` is one of `none`, `trichoderma`, `cobweb_mold`, `other_mold`, `bacteria`, `yeast`.
2. Run (one API call per photo; refuses more than 100):
   ```powershell
   $env:ANTHROPIC_API_KEY="sk-ant-..."
   node --experimental-strip-types scripts/eval-contamination.mjs C:\path\to\folder
   ```
3. Read the report. The number that matters most is **contaminated plates called clean**; "unclear" answers are not counted as wrong. Scoring lives in `supabase/functions/_shared/evaluate.ts` (tested in `src/domain/__tests__/evaluate.test.ts`).

## Known limits

- Results are online-only (no local copy on the phone).
- Photos are shrunk to 1,600 px before upload; very small contamination may not be visible.
- This is a growing-aid, not a safety check: never use it to decide whether something is safe to eat.
