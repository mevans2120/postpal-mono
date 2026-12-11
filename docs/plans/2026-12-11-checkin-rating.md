# Check-in Rating + History Chart Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the one-tap face check-in with the chosen concept 2b: overall feeling, then one screen per likely symptom, landing straight on today's page. From day 2, today's page shows her check-ins as faces on a line, with a halo for how much she reported and a tap to see each day's answers.

**Architecture:** Symptoms are clinic content. Each procedure has a symptom catalogue, and each day lists which symptoms to ask about, optionally with a usual range and an interpreter to link to. The store keeps every day's answers for the session, like `logged`, and steps through the check-in with a `checkinStep`. Pure helpers in `derive.ts` do the range checks, the halo load and history selection. The UI swaps `CheckIn` and the noted phase for step screens, and swaps the receipts on today's page for an answers card or the history chart.

**Tech Stack:** Zod (`packages/content`), Zustand vanilla store, React Native + NativeWind, `react-native-svg` (already a dependency), Jest (`content`, `ui` node, `ui-rn` with jest-expo + RNTL).

**Design source of truth:** `docs/design/checkin-rating-concepts-121126/`
- `checkin-rating-concept-2b-one-at-a-time-revised.html`: the check-in flow, the faces and the day-1 receipt.
- `checkin-chart-symptom-cue.html`, option 1 (halo): the history chart and tap-for-details.
- `checkin-rating-overview.md`: decisions and open questions.

---

## Decisions this plan takes (confirm before Task 1)

| # | Decision | Why |
|---|---|---|
| D1 | **The "noted" phase goes away**: the "Anything to note today?" chips and the free-text note. The check-in ends on today's page. "Feeling something?" (Next bar → interpreter sheet) is unchanged. | Concept 2b lands on today's page with no extra step. The symptom screens now do the chips' job. |
| D2 | **Usual ranges are optional content.** If a day's symptom has no `usual`, no range check or flag is shown. The AVC/UFE ranges added in Task 2 are **placeholders**, marked `// PLACEHOLDER — needs clinic sign-off`. | Every clinical claim comes from the clinic. The schema can ship before the numbers do. |
| D3 | **Answers live in the store for the session**, like `logged`. The demo app seeds earlier days with `initialAnswers`. No persistence or backend. | Prototype scope; the chart needs history to show. |
| D4 | **Symptom labels come from a procedure-level catalogue** (`content.symptoms`), not from each day. | A past day (e.g. a seeded day 2 with no content) still needs labels in the tap-for-details list. |
| D5 | **A day without `checkin` asks only the feeling step** (demo-pae). | Keeps the "second procedure with zero UI changes" guarantee. |
| D6 | **The chart appears once she has answers for 2 or more days up to today, and shows the last 5.** Day 1 shows the answers card instead. | Concept: "one check-in isn't a history"; five columns fit the phone. |

Copy rules carried in: state facts, never how she feels; feedback names the range ("usual for day 3"), never a verdict; no "improving".

---

## Task 1: Schema: symptom catalogue + per-day check-in

**Files:**
- Modify: `packages/content/src/schema.ts`
- Modify: `packages/content/src/index.ts` (export the new constants and types, if it re-exports schema names; check its export list)
- Test: `packages/content/src/schema.test.ts`

**Step 1: Write the failing tests** (append to `schema.test.ts`, reusing its existing minimal-day fixture; call it `baseDay` below and match the real name in the file):

```ts
import { SEVERITY_COUNT, ProcedureContentSchema, DayContentSchema } from './schema';

describe('check-in symptoms', () => {
  const symptoms = { cramping: { label: 'Cramping' }, nausea: { label: 'Nausea' } };

  it('accepts a day with symptoms, ranges and interpreter links', () => {
    const day = { ...baseDay, checkin: { symptoms: [
      { id: 'cramping', usual: [1, 3] },
      { id: 'nausea', interpreter: Object.keys(baseDay.interpreters)[0] }
    ] } };
    expect(() => DayContentSchema.parse(day)).not.toThrow();
  });

  it('rejects a usual range outside None..Severe or inverted', () => {
    for (const usual of [[-1, 2], [0, SEVERITY_COUNT], [2, 1]]) {
      const day = { ...baseDay, checkin: { symptoms: [{ id: 'cramping', usual }] } };
      expect(() => DayContentSchema.parse(day)).toThrow();
    }
  });

  it('rejects an interpreter link with no matching interpreter', () => {
    const day = { ...baseDay, checkin: { symptoms: [{ id: 'cramping', interpreter: 'Nope' }] } };
    expect(() => DayContentSchema.parse(day)).toThrow(/no matching interpreter/);
  });

  it('rejects a duplicate symptom on one day', () => {
    const day = { ...baseDay, checkin: { symptoms: [{ id: 'cramping' }, { id: 'cramping' }] } };
    expect(() => DayContentSchema.parse(day)).toThrow(/duplicate symptom/);
  });

  it('rejects a day symptom missing from the procedure catalogue', () => {
    const proc = { meta: baseMeta, symptoms, days: { 1: { ...baseDay, checkin: { symptoms: [{ id: 'fever' }] } } } };
    expect(() => ProcedureContentSchema.parse(proc)).toThrow(/unknown symptom "fever"/);
  });

  it('a procedure with no symptoms and no checkin still parses (demo-pae)', () => {
    expect(() => ProcedureContentSchema.parse({ meta: baseMeta, days: { 1: baseDay } })).not.toThrow();
  });
});
```

(`baseMeta`: reuse or add a minimal meta fixture alongside `baseDay`.)

**Step 2: Run:** `npx jest --selectProjects content -t "check-in symptoms"`. Expected: FAIL (`SEVERITY_COUNT` is not exported).

**Step 3: Implement** in `schema.ts`:

```ts
/** None, Mild, Moderate, Severe → 0..3. Labels/descriptions are UI copy (@postpal/ui severity.ts). */
export const SEVERITY_COUNT = 4;
const Level = z.number().int().min(0).max(SEVERITY_COUNT - 1);

export const SymptomSchema = z.object({ label: z.string() });

export const CheckinSymptomSchema = z.object({
  id: z.string(),
  /** Inclusive usual range for this day, from the clinic. Absent = no range check shown. */
  usual: z.tuple([Level, Level]).refine(([lo, hi]) => lo <= hi, { message: 'usual range is inverted' }).optional(),
  /** Interpreter key on the same day; the "outside the usual" line links to it. */
  interpreter: z.string().optional()
});
export const CheckinSchema = z.object({ symptoms: z.array(CheckinSymptomSchema).min(1) });
```

Add `checkin: CheckinSchema.optional()` to `DayContentSchema`. In its `superRefine` add:

```ts
const seen = new Set<string>();
for (const s of day.checkin?.symptoms ?? []) {
  if (seen.has(s.id)) ctx.addIssue({ code: 'custom', message: `duplicate symptom "${s.id}"` });
  seen.add(s.id);
  if (s.interpreter && !day.interpreters[s.interpreter]) {
    ctx.addIssue({ code: 'custom', message: `symptom "${s.id}" links to "${s.interpreter}", which has no matching interpreter` });
  }
}
```

On `ProcedureContentSchema`, add `symptoms: z.record(z.string(), SymptomSchema).optional()` and a `superRefine` that reports `unknown symptom "<id>" on day <n>` for any day symptom not in `symptoms`. Export the types `Symptom`, `CheckinSymptom` and `Checkin`.

**Step 4: Run:** `npx jest --selectProjects content`. Expected: all PASS.

**Step 5: Commit:** `git add packages/content && git commit -m "feat(content): symptom catalogue and per-day check-in schema"`

---

## Task 2: AVC/UFE symptom content (placeholder ranges)

**Files:**
- Modify: `packages/content/src/avc-ufe/index.ts` (add `symptoms`)
- Modify: `packages/content/src/avc-ufe/days/day-0{1,3,5}.ts`, `day-10.ts`, `day-20.ts` (add `checkin`)
- Test: `packages/content/src/avc-ufe/avc-ufe.test.ts` (create if no such test exists; otherwise append to the existing content test)

**Content** (the ids, labels and interpreter keys are real, and every `usual` is a PLACEHOLDER):

Catalogue: `cramping: Cramping`, `fever: Fever or chills`, `nausea: Nausea`, `tiredness: Tiredness`, `discharge: Discharge`.

| Day | Symptom → usual (interpreter) |
|---|---|
| 1 | cramping [2,3] (`Cramping is intense`) · fever [0,1] (`Fever or chills`) · nausea [0,2] (`Nausea`) · tiredness [1,3] |
| 3 | cramping [1,2] (`Cramping more`) · fever [0,1] (`Still feverish`) · nausea [0,1] · tiredness [1,3] (`Tired all day`) |
| 5 | cramping [0,2] (`Cramping more`) · fever [0,0] (`Warm / feverish`) · tiredness [1,2] · discharge [0,2] (`Discharge changed`) |
| 10 | cramping [0,1] (`Cramping twinges`) · tiredness [0,2] (`Still exhausted`) · discharge [0,2] (`Brown discharge`) |
| 20 | cramping [0,1] · discharge [0,1] (`Discharge still here`) |

Each day file gets, for example:

```ts
  // PLACEHOLDER — needs clinic sign-off: every `usual` range below.
  "checkin": { "symptoms": [
    { "id": "cramping", "usual": [2, 3], "interpreter": "Cramping is intense" },
    ...
  ] },
```

Copy the interpreter keys **exactly** from each day's `interpreters` (including `Warm / feverish` and the en dash in day 20's keys). The schema from Task 1 rejects any mismatch.

**Step 1: Failing test:**

```ts
import { avcUfe } from '..';
it('every AVC/UFE day asks about at least one catalogued symptom', () => {
  for (const day of Object.values(avcUfe.days)) {
    expect(day.checkin?.symptoms.length).toBeGreaterThan(0);
    for (const s of day.checkin!.symptoms) expect(avcUfe.symptoms![s.id]).toBeDefined();
  }
});
```

**Step 2:** `npx jest --selectProjects content`. Expected: FAIL.
**Step 3:** Add the content.
**Step 4:** `npx jest --selectProjects content`. Expected: PASS. A typo in an interpreter key fails at import, which is intended.
**Step 5: Commit:** `feat(content): AVC/UFE check-in symptoms (placeholder ranges)`

---

## Task 3: Faces: feeling labels and distinct ends

**Files:**
- Modify: `packages/ui/src/primitives/faces.ts`, `packages/ui/src/primitives/FaceGlyph.tsx`
- Test: `packages/ui/src/primitives/faces.rn.test.tsx`

**Spec** (from the 2b comparison row; viewBox 34):

| i | Label | Eyes | Brows | Mouth |
|---|---|---|---|---|
| 0 | Good | happy arcs `M10 14.5 Q12.5 11.5 15 14.5`, `M19 14.5 Q21.5 11.5 24 14.5` | – | open grin `M10 19 Q17 28.5 24 19 Z`, stroke + fill at 18% |
| 1 | Pretty good | dots | – | `M11 20.5 Q17 25 23 20.5` |
| 2 | Okay | dots | – | `M11.5 21.5 H22.5` |
| 3 | Pretty hard | dots | – | `M11.5 23.5 Q17 20.5 22.5 23.5` |
| 4 | Hard | dots | worried, inner ends high: `M9.5 12 L14.5 9.8`, `M24.5 12 L19.5 9.8` | `M10.5 25.5 Q17 18 23.5 25.5` |

**Step 1: Failing tests:**

```ts
import { FACE_LABELS, FACE_FEATURES, faceReceiptText } from './faces';
it('labels describe how she feels overall, not the day', () => {
  expect(FACE_LABELS).toEqual(['Good', 'Pretty good', 'Okay', 'Pretty hard', 'Hard']);
  expect(faceReceiptText(2)).toBe('okay');
});
it('the ends differ from their neighbours by more than the mouth', () => {
  expect(FACE_FEATURES[0].eyes).toBe('arcs');
  expect(FACE_FEATURES[1].eyes).toBe('dots');
  expect(FACE_FEATURES[4].brows).toBeDefined();
  expect(FACE_FEATURES[3].brows).toBeUndefined();
});
```

Also replace this file's existing label assertions with the above.

**Step 2:** `npx jest --selectProjects ui-rn faces`. Expected: FAIL.

**Step 3: Implement.** In `faces.ts`, replace `FACE_MOUTHS` with:

```ts
export interface FaceFeatures { eyes: 'dots' | 'arcs'; brows?: [string, string]; mouth: string; mouthFilled?: boolean }
export const FACE_FEATURES: FaceFeatures[] = [ /* the table above */ ];
export const FACE_COUNT = FACE_FEATURES.length;
export const FACE_LABELS = ['Good', 'Pretty good', 'Okay', 'Pretty hard', 'Hard'];
/** Her own word, lowercased for mid-sentence use ("Feeling: okay"). Never a comparison. */
export const faceReceiptText = (i: number): string => FACE_LABELS[i].toLowerCase();
```

In `FaceGlyph.tsx`, draw from `FACE_FEATURES[index]`: arcs as `Path`s (no fill), brows as `Path`s, and the mouth with `fill={mouthFilled ? stroke : 'none'}` and `fillOpacity={mouthFilled ? 0.18 : undefined}`. Keep the circle, selected treatment and sizes as they are. Run `grep -rn FACE_MOUTHS packages` and update every user.

**Step 4:** `npx jest --selectProjects ui-rn`. Expected: faces PASS. Other suites that assert the old labels ("a good day") will fail; fix those assertions to the new labels in this task.
**Step 5: Commit:** `feat(ui): feeling labels and distinct end faces`

---

## Task 4: Pure helpers: severity copy, range check, halo load, history

**Files:**
- Create: `packages/ui/src/severity.ts`
- Modify: `packages/ui/src/derive.ts`
- Test: `packages/ui/src/derive.test.ts` (node project)

```ts
// severity.ts: UI copy for the four levels (PRO-CTCAE-style: what it does to her day)
export const SEVERITY = [
  { label: 'None', description: 'not today' },
  { label: 'Mild', description: "noticeable, doesn't get in the way" },
  { label: 'Moderate', description: 'gets in the way of some things' },
  { label: 'Severe', description: 'hard to do much else' }
] as const;
```

**Step 1: Failing tests** (append to `derive.test.ts`):

```ts
import { rangeStatus, symptomLoad, historyDays, outsideRange } from './derive';
import type { DayAnswers } from './store';

const a = (feeling: number, symptoms: Record<string, number | null>): DayAnswers => ({ feeling, symptoms });

it('rangeStatus: usual / outside / null when the clinic gave no range', () => {
  expect(rangeStatus(2, [1, 2])).toBe('usual');
  expect(rangeStatus(3, [1, 2])).toBe('outside');
  expect(rangeStatus(0, [1, 2])).toBe('outside');   // less than usual is also outside
  expect(rangeStatus(2, undefined)).toBeNull();
});
it('symptomLoad adds levels; skipped counts as nothing', () => {
  expect(symptomLoad(a(2, { cramping: 3, fever: 1, nausea: null, tiredness: 3 }))).toBe(7);
  expect(symptomLoad(a(0, {}))).toBe(0);
});
it('historyDays: answered days up to today, last 5, ascending', () => {
  const ans = { 1: a(2, {}), 2: a(1, {}), 3: a(3, {}), 5: a(1, {}), 6: a(1, {}), 7: a(1, {}), 9: a(0, {}) };
  expect(historyDays(ans, 3)).toEqual([1, 2, 3]);
  expect(historyDays(ans, 9)).toEqual([3, 5, 6, 7, 9]);
  expect(historyDays({ 1: { feeling: null, symptoms: {} } }, 1)).toEqual([]); // no feeling = not answered
});
it('outsideRange lists answered symptoms outside the day range, in day order', () => {
  const day = { checkin: { symptoms: [
    { id: 'cramping', usual: [1, 2] as [number, number], interpreter: 'Cramping more' },
    { id: 'fever', usual: [0, 1] as [number, number] },
    { id: 'nausea' }
  ] } };
  const out = outsideRange(day as never, a(3, { cramping: 3, fever: 1, nausea: 3 }));
  expect(out).toEqual([{ id: 'cramping', level: 3, interpreter: 'Cramping more' }]);
});
```

**Step 2:** `npx jest --selectProjects ui derive`. Expected: FAIL.

**Step 3: Implement** in `derive.ts`. `DayAnswers` is the type defined in Task 5; define it there first, or temporarily here and move it.

```ts
export type RangeStatus = 'usual' | 'outside' | null;
export const rangeStatus = (level: number, usual?: readonly [number, number]): RangeStatus =>
  usual ? (level >= usual[0] && level <= usual[1] ? 'usual' : 'outside') : null;

export const symptomLoad = (ans: DayAnswers): number =>
  Object.values(ans.symptoms).reduce<number>((n, v) => n + (v ?? 0), 0);

export const historyDays = (answers: Record<number, DayAnswers>, today: number, max = 5): number[] =>
  Object.keys(answers).map(Number)
    .filter((d) => d <= today && answers[d].feeling !== null)
    .sort((x, y) => x - y)
    .slice(-max);

export interface OutsideItem { id: string; level: number; interpreter?: string }
export function outsideRange(day: Pick<DayContent, 'checkin'>, ans: DayAnswers): OutsideItem[] {
  return (day.checkin?.symptoms ?? []).flatMap((s) => {
    const level = ans.symptoms[s.id];
    return level != null && rangeStatus(level, s.usual) === 'outside'
      ? [{ id: s.id, level, interpreter: s.interpreter }] : [];
  });
}
```

**Step 4:** `npx jest --selectProjects ui`. Expected: PASS.
**Step 5: Commit:** `feat(ui): range, load and history helpers for the check-in`

---

## Task 5: Store: step through the check-in, keep answers per day

**Files:**
- Modify: `packages/ui/src/store.ts`, `packages/ui/src/index.ts` (export `DayAnswers`)
- Test: `packages/ui/src/store.test.ts`

**Shape changes:**
- `Phase` becomes `'onboard' | 'checkin' | 'page'` (D1: `noted` removed).
- Remove `face`, `note`, `noteInputOpen`, `noteDraft`, `selectFace`, `reopenNoted`, `submitNote`, `cancelNote` and `setNoteDraft`.
- Add:

```ts
export interface DayAnswers { feeling: number | null; symptoms: Record<string, number | null> } // null = skipped
// state
checkinStep: number;                    // 0 = feeling, 1..n = symptoms
answers: Record<number, DayAnswers>;    // NOT in fresh(): survives switchDay/finishOnboarding, like logged
// actions
chooseFeeling: (i: number) => void;
rateSymptom: (level: number | null) => void;   // null = Skip
reopenCheckin: () => void;                       // back to step 0, answers kept
// options
export interface DaybookStoreOptions {
  onboarding?: boolean;
  /** Symptom ids asked on each day, in order (from content). Absent day = feeling step only. */
  symptomsByDay?: Record<number, string[]>;
  /** Seed earlier days (demo). */
  initialAnswers?: Record<number, DayAnswers>;
}
```

- `chooseFeeling(i)`: set `answers[day].feeling = i`. If the day has no symptoms, go to `phase: 'page'`; otherwise go to `checkinStep: 1`.
- `rateSymptom(level)`: record it for the symptom at `checkinStep - 1`. On the last symptom go to `phase: 'page'`; otherwise go to `checkinStep + 1`.
- `chooseChip`: keep only the interpreter branch (`openSheet('interpreter', { key, origin: 'feel' })` semantics). `NOTHING_NEW` and `SOMETHING_ELSE` just close the sheet.
- `resolveInterpreter`: always just closes (no `chips` origin any more). Drop `'chips'` from `SheetPayload.origin`.
- `fresh(day)` resets `checkinStep: 0` and keeps `answers`. Re-checking in on a day overwrites only the fields she re-answers.

**Step 1: Failing tests.** Replace the `selectFace`, note, chip-routing and receipt-reopen tests (lines 10–64 and 81–91 today) with:

```ts
const opts = { symptomsByDay: { 3: ['cramping', 'fever'] } };

it('feeling → each symptom → page, recording answers', () => {
  const s = createDaybookStore(3, opts);
  s.getState().chooseFeeling(3);
  expect(s.getState()).toMatchObject({ phase: 'checkin', checkinStep: 1 });
  s.getState().rateSymptom(3);
  s.getState().rateSymptom(null);            // skip the last one
  expect(s.getState().phase).toBe('page');
  expect(s.getState().answers[3]).toEqual({ feeling: 3, symptoms: { cramping: 3, fever: null } });
});
it('a day with no symptoms goes straight from feeling to the page', () => {
  const s = createDaybookStore(5, opts);
  s.getState().chooseFeeling(1);
  expect(s.getState().phase).toBe('page');
});
it('reopenCheckin returns to step 0 with answers kept', () => {
  const s = createDaybookStore(3, opts);
  s.getState().chooseFeeling(3); s.getState().rateSymptom(2); s.getState().rateSymptom(1);
  s.getState().reopenCheckin();
  expect(s.getState()).toMatchObject({ phase: 'checkin', checkinStep: 0 });
  expect(s.getState().answers[3].feeling).toBe(3);
});
it('answers survive switchDay and finishOnboarding; initialAnswers seed them', () => {
  const s = createDaybookStore(3, { ...opts, initialAnswers: { 1: { feeling: 2, symptoms: {} } } });
  s.getState().switchDay(5);
  s.getState().startOnboarding(); s.getState().finishOnboarding();
  expect(s.getState().answers[1].feeling).toBe(2);
});
it('chips from the feel sheet open the interpreter; resolving just closes', () => {
  const s = createDaybookStore(3, opts);
  s.getState().chooseChip('Cramping more');
  expect(s.getState().sheet).toEqual({ kind: 'interpreter', payload: { key: 'Cramping more', origin: 'feel' } });
  s.getState().resolveInterpreter();
  expect(s.getState().sheet).toBeNull();
});
```

Keep the existing escalate, switchDay, logDose and onboarding tests, and drop any `face`/`note` expectations in them.

**Step 2:** `npx jest --selectProjects ui store`. Expected: FAIL.
**Step 3:** Implement as specified. Run `npm run typecheck`: every UI user of the removed fields will error, and that's the to-do list for Tasks 6–8. Temporarily stub `NotedView` usage in `Daybook.tsx` if needed to keep the build green inside this commit (Task 8 removes it).
**Step 4:** `npx jest --selectProjects ui`. Expected: PASS.
**Step 5: Commit:** `feat(ui): step-through check-in state with per-day answers`

---

## Task 6: Check-in screens (feeling + one symptom per screen)

**Files:**
- Modify (rewrite): `packages/ui/src/daybook/CheckIn.tsx`
- Test (rewrite): `packages/ui/src/daybook/CheckIn.rn.test.tsx`

**Spec (2b screens 1–3):**
- **Step 0:**
  - Eyebrow `day.eyebrow` ("DAY 3 · MORNING CHECK-IN").
  - Question `How are you feeling overall?` (serif, `text-[26px] leading-[34px]`, `accessibilityRole="header"`).
  - Five full-width rows that share the remaining height (`flex-1` each, max ~110px): a `FaceGlyph` (36) plus `FACE_LABELS[i]`, with `accessibilityLabel={FACE_LABELS[i]}` and `accessibilityState={{ selected }}`.
  - The selected row gets a pine border.
- **Steps 1..n:**
  - Eyebrow `DAY {n} · {step+1} OF {n+1}`.
  - A pine-soft carry-forward pill for the previous answer: `✓ Feeling: okay` on step 1, then `✓ Cramping: moderate`. The range check is not shown here; it appears on today's page (avoids anchoring).
  - Question `{label} today?` and sub `Pick the closest, or skip.`
  - Four full-width answers (`flex-1`): `SEVERITY[i].label` on the left and `SEVERITY[i].description` on the right in muted 11.5px. A previously chosen level is preselected.
  - A `Skip` text button (`accessibilityRole="button"`).
- **All steps:** `ProgressDots count={n+1} current={step}` at the bottom. The ScrollView is keyed by step so each screen starts at the top. Announce the question on step change like Onboarding does (`AccessibilityInfo.announceForAccessibility`, prevKey ref, no announce on mount).
- Labels come from `content.symptoms[id].label`, so `CheckIn` needs `content` (or the catalogue) as a prop.

**Step 1: Failing tests** (use `renderWithStore(day, ui, opts)` with `symptomsByDay` for day 3):

```ts
it('asks how she is feeling overall, with the five labels', () => {
  expect(screen.getByText('How are you feeling overall?')).toBeTruthy();
  for (const l of ['Good', 'Pretty good', 'Okay', 'Pretty hard', 'Hard']) expect(screen.getByLabelText(l)).toBeTruthy();
  expect(screen.queryByText(/today feel/i)).toBeNull();
});
it('choosing a feeling moves to the first symptom with the carry-forward pill', () => {
  fireEvent.press(screen.getByLabelText('Okay'));
  expect(screen.getByText('Cramping today?')).toBeTruthy();
  expect(screen.getByText('✓ Feeling: okay')).toBeTruthy();
  expect(screen.getByText("noticeable, doesn't get in the way")).toBeTruthy();
});
it('rating the last symptom (or skipping it) leaves the check-in', () => { /* press through; assert store phase === 'page' */ });
it('progress dots count feeling + symptoms', () => { /* 1 dot-on + n dots */ });
```

**Step 2:** `npx jest --selectProjects ui-rn CheckIn`. Expected: FAIL.
**Step 3:** Implement. Tailwind/tokens only; `FaceGlyph` sizes are numbers.
**Step 4:** Expected: PASS.
**Step 5: Commit:** `feat(ui): one-at-a-time check-in screens`

---

## Task 7: History chart with halo + tap for details

**Files:**
- Create: `packages/ui/src/daybook/HistoryChart.tsx`
- Test: `packages/ui/src/daybook/HistoryChart.rn.test.tsx`

**Spec (`checkin-chart-symptom-cue.html`, option 1):**
- **Card:** white, `rounded-[16px]`, line border, title `How you've felt` (serif italic, muted).
- **Columns:** one per day from `historyDays(answers, today)`, evenly spaced, with labels `DAY n` and `TODAY` (pine) below.
- **Placement:** each face sits at `y = 24 + feeling * 19` within a 138px plot (Good at the top).
- **Line:** a 2px `#cbbfb0` polyline (token `line-strong`; add it to `tokens.js` if missing) joins the faces in an absolutely positioned `Svg` behind the face buttons.
- **Halo:** a `Circle` behind each face, r = `15 + 2.2 * min(symptomLoad, 12)`, clay fill at 13% opacity. No halo when the load is 0.
- **Face buttons:** each face is a `Pressable` (`FaceGlyph` 30 on a white disc), with a hit target of at least 44pt and `accessibilityLabel="{Day n|Today}: {FACE_LABEL}. Show details"`.
  - Absolute `top`/`left` come from the computed geometry as an inline `style`. That's technically necessary (a dynamic value), so add the justifying comment, as MedRailSheet does.
- **Selection:** a 2px pine ring on the selected face. Today is selected on mount.
- **Details below the chart:**
  - **Header:** `TODAY`/`DAY n` (pine, 10px bold) with the feeling label (serif italic).
  - **Rows:** one per symptom in that day's answers, in `symptomsByDay` order, falling back to insertion order. Each shows the catalogue label and `SEVERITY[level].label`, or `Skipped` (muted). None and Skipped are muted; Mild and up are ink semibold.
  - **Change link:** only today's panel has `change today's answers →`, which calls `reopenCheckin`.
- **Screen readers:** an `accessibilityLabel` on the card summarising every day, e.g. "Your check-ins: day 1 okay, day 2 pretty good, today pretty hard".

**Step 1: Failing tests:**

```ts
const answers = {
  1: { feeling: 2, symptoms: { cramping: 2, fever: 0, nausea: 3, tiredness: null } },
  2: { feeling: 1, symptoms: { cramping: 1, fever: 1, nausea: 0, tiredness: 2 } },
  3: { feeling: 3, symptoms: { cramping: 3, fever: 1, nausea: null, tiredness: 3 } }
};
it('shows one face per answered day, today selected with its answers', () => {
  expect(screen.getByLabelText('Day 1: Okay. Show details')).toBeTruthy();
  expect(screen.getByLabelText('Today: Pretty hard. Show details')).toBeTruthy();
  expect(screen.getByText('Skipped')).toBeTruthy();            // today's nausea
  expect(screen.getByText("change today's answers →")).toBeTruthy();
});
it('tapping an earlier face shows that day, without a change link', () => {
  fireEvent.press(screen.getByLabelText('Day 2: Pretty good. Show details'));
  expect(screen.getByText('DAY 2')).toBeTruthy();
  expect(screen.queryByText("change today's answers →")).toBeNull();
});
it('has a spoken summary of every day', () => {
  expect(screen.getByLabelText(/Your check-ins: day 1 okay, day 2 pretty good, today pretty hard/)).toBeTruthy();
});
it('halo radius grows with load', () => { /* query halo circles by testID "halo-{day}", compare r props */ });
```

**Step 2:** `npx jest --selectProjects ui-rn HistoryChart`. Expected: FAIL.
**Step 3:** Implement. Pure geometry lives in small functions in the same file (or `derive.ts`) so it's testable without the renderer.
**Step 4:** Expected: PASS.
**Step 5: Commit:** `feat(ui): check-in history chart with halo and day details`

---

## Task 8: Today's page: answers card or chart, range flags; remove the noted phase

**Files:**
- Create: `packages/ui/src/daybook/AnswersCard.tsx` (day-1 receipt)
- Modify: `packages/ui/src/daybook/TodayPage.tsx`, `packages/ui/src/daybook/Daybook.tsx`, `packages/ui/src/sheets/FeelSheet.tsx` (doc comment only)
- Delete: `packages/ui/src/daybook/NotedView.tsx`, `packages/ui/src/daybook/NotedView.rn.test.tsx`
- Test: `packages/ui/src/daybook/TodayPage.rn.test.tsx`, `packages/ui/src/daybook/daybook.rn.test.tsx`

**Spec (2b screen 4 and the day-3 chart page):**
- **Top of the page:** `HeroBlock`, then:
  - **Fewer than 2 history days** → `AnswersCard`: rows `Feeling · okay`, then each symptom `moderate · usual for day 1` / `severe · outside the usual` (clay-deep) / `none` / `skipped`, plus `change →` (`reopenCheckin`). The range text appears only when the day has a `usual`.
  - **Otherwise** → `HistoryChart`.
- **Range flags:** for each `outsideRange` item, one clay-soft line: **`{Severity} {label lowercased} is outside the usual range for day {n}.`** `What your clinic says →`. When the item has an `interpreter`, tapping opens `openSheet('interpreter', { key, origin: 'feel' })`; without one, show the sentence alone with no link.
- **Remove:** the face receipt and the note receipt. The four chapters below stay unchanged.
- **Daybook:**
  - Phase dispatch is `checkin` → `CheckIn`, `page` → `TodayPage`.
  - Build `symptomsByDay` from `content.days` (`day.checkin?.symptoms.map(s => s.id)`) once per mount and pass it, with the new `initialAnswers` prop, to `createDaybookStore`.
  - Add `initialAnswers?: Record<number, DayAnswers>` to `DaybookProps`.

**Step 1: Failing tests:**

```ts
// TodayPage
it('day 1 (no history) shows the answers card with range text', () => { /* "moderate · usual for day 1" */ });
it('with two or more answered days shows the chart instead of the card', () => { /* "How you've felt" present, card absent */ });
it('an answer outside the range adds one flag that opens its interpreter', () => {
  // day 3, cramping 3 → "Severe cramping is outside the usual range for day 3."
  fireEvent.press(screen.getByLabelText(/What your clinic says/));
  expect(store.getState().sheet?.payload?.key).toBe('Cramping more');
});
it('no flag and no range text when the day has no usual ranges', () => { /* fixture without usual */ });
// daybook shell
it('check-in walks feeling → symptoms → today page with no "Anything to note" step', () => { ... });
```

Update the existing `daybook.rn.test.tsx` flows that press a face and expect the noted view: they now press a feeling, then `Skip` through the symptoms, and expect today's page.

**Step 2:** `npx jest --selectProjects ui-rn`. Expected: FAIL.
**Step 3:** Implement and delete the NotedView files with `git rm`.
**Step 4:** `npm test`. Expected: all PASS.
**Step 5: Commit:** `feat(ui): answers card, history chart and range flags on today's page`

---

## Task 9: Demo seeding, demo-pae, docs

**Files:**
- Modify: `apps/app/src/app/index.tsx`
- Test: `packages/ui/src/daybook/demo-pae.rn.test.tsx`
- Modify: `docs/daybook-prototype-one-pager.md` (the check-in section)

**Steps:**
1. **demo-pae test:** it has no `checkin`, so after choosing a feeling it must land straight on the page (D5). Update its flow test to press `Okay` and assert the page renders with the answers card showing only `Feeling · okay`. Run it: it FAILS before the update and PASSES after.
2. **Demo app:** pass `initialAnswers` for days 1 and 2 (the concept's data: day 1 okay with cramping 2, fever 0, nausea 3, tiredness skipped; day 2 pretty good with cramping 1, fever 1, nausea 0, tiredness 2).
   - The day switcher jumping to day 3 then shows a 3-point chart once she checks in.
   - Add a comment that the seed is demo-only.
   - Seeding a day 2 that has no content is fine: labels come from the catalogue (D4).
3. **One-pager:** replace the description of the face plus "Anything to note today?" step with the new flow, and note that the ranges are placeholders pending clinic sign-off.
4. **Commit:** `feat(app): seed demo check-in history; docs for the new check-in`

---

## Task 10: Verify end to end

1. `npm test` (all three projects), `npm run typecheck` and `npm run build`. All must pass.
2. Make sure Metro is running on 8081 (`lsof -i :8081`; reuse it if it is), then relaunch: `xcrun simctl terminate booted com.mevans212.app; xcrun simctl launch booted com.mevans212.app`.
3. **Walk:**
   - Onboarding → day 1 check-in: the feeling screen, 4 symptom screens, then today's page with the answers card.
   - Long-press the switcher → Day 3 → check in with cramping Severe: the chart with 3 faces and halos, a flag line that opens the "Cramping more" interpreter, and tapping the day 1 face swaps the details.
4. Check against the design files that every screen fills the phone with no clipped text at the 5-row feeling layout on the smallest simulator (iPhone SE).
5. Use VoiceOver (or the accessibility inspector) to confirm the question announcement on each step and the chart's spoken summary.
6. Open a PR from `feat/checkin-rating`. Its description must call out D1 (note step removed) and D2 (placeholder ranges).

---

## Open questions (do not block the build)

- **Real usual ranges per symptom per day**, from the clinic, to replace the placeholders in Task 2.
- Whether Carrie's record (the clinic side) receives the answers. Out of scope here; the store shape (`answers`) is what it would read.
- Whether the free-text note (D1) is missed enough to come back, for example as a "Something else to tell your clinic?" line after the last symptom.
