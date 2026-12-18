# Check-in Rating + History Chart Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the one-tap face check-in with a symptoms-only check-in: one screen per likely symptom for the day (None / Mild / Moderate / Severe, or skip), landing straight on today's page. There is no overall-feeling question and there are no faces. From day 2, today's page charts how much she reported each day, and tapping a day shows its answers.

**Architecture:** Symptoms are clinic content. Each procedure has a symptom catalogue, and each day lists which symptoms to ask about, optionally with a usual range and an interpreter to link to. The store keeps every day's answers for the session, like `logged`, and steps through the check-in with a `checkinStep`. Pure helpers in `derive.ts` do the range checks, the per-day load, and which days the chart shows (`chartDays`, with `isCheckedIn` deciding which of them count as answered). The UI swaps `CheckIn` and the noted phase for symptom screens, swaps the receipts on today's page for an answers card or the history chart, and removes the face glyphs.

**Tech Stack:** Zod (`packages/content`), Zustand vanilla store, React Native + NativeWind, `react-native-svg` (already a dependency), Jest (`content`, `ui` node, `ui-rn` with jest-expo + RNTL).

**Design source of truth:** `docs/design/checkin-rating-concepts-121126/`
- `checkin-symptoms-only.html`: the check-in screens and the day-1 answers card. Its day-3 chart is superseded.
- `checkin-chart-stacked-final.html`: **the chart** (D7): stacked bars, muted per-symptom colours, the day in front in full colour.
- `checkin-rating-concept-2b-one-at-a-time-revised.html`: the answer layout and carry-forward pill. Ignore its feeling step and faces; they were dropped.
- `checkin-rating-overview.md`: decisions and open questions.

---

## Decisions this plan takes (confirm before Task 1)

| # | Decision | Why |
|---|---|---|
| D0 | **No overall-feeling question and no faces anywhere.** The check-in asks only about the day's likely symptoms. `faces.ts`, `FaceGlyph.tsx` and their tests are deleted. | Agreed with Jay (Dec 14): asking her to sum up how she feels is subjective; concrete symptoms aren't. |
| D1 | **The "noted" phase goes away**: the "Anything to note today?" step and its chips. The check-in ends on today's page. **The free-text note stays, as a secondary action:** a quiet `Anything else today? Add a note` link under today's answers on today's page, never a check-in step. "Feeling something?" (Next bar → interpreter sheet) is unchanged. | Concept 2b lands on today's page with no extra step, and the symptom screens now do the chips' job on days 1–5. The note is the only place for something we didn't think to ask about (the old "Something else…" chip), so it stays, but nothing blocks landing on the page. |
| D2 | **Usual ranges are optional content.** If a day's symptom has no `usual`, no range check or flag is shown. The AVC/UFE ranges added in Task 2 are **placeholders**, marked `// PLACEHOLDER — needs clinic sign-off` (confirmed Dec 15: ship placeholders for now). | Every clinical claim comes from the clinic. The schema can ship before the numbers do. |
| D3 | **Answers live in the store for the session**, like `logged`. The demo app seeds earlier days with `initialAnswers`. No persistence or backend. | Prototype scope; the chart needs history to show. |
| D4 | **Symptom labels come from a procedure-level catalogue** (`content.symptoms`), not from each day. | A past day (e.g. a seeded day 2 with no content) still needs labels in the tap-for-details list. |
| D5 | **A day without `checkin` has nothing to ask, so it opens straight on today's page** (demo-pae), with no answers card. | Keeps the "second procedure with zero UI changes" guarantee. |
| D6 | **Revised Dec 18 (A1–A3, `2026-12-18-chart-day-axis.md`):** the axis always has five slots, Day 1–5 until day 5, so day 1 starts at the left; days after today are faint labels only (no ring, not tappable, skipped by VoiceOver); every column shows its day number, with "today" under today's. **Revised Dec 15 (R4):** the chart shows from day 1, as soon as today is answered; the answers card is gone. **The chart appears once she has answered today and 2 or more of the days it shows, and it shows the last 5 calendar days** (today and the 4 before it, never before day 1). Answers older than those 5 days don't count toward the 2. A day counts as answered once any symptom has been answered or skipped. A day she didn't check in is an empty slot, not left out (decided Dec 15, S2: it's fine not to log every day). Day 1 shows the answers card instead. | "One check-in isn't a history"; five columns fit the phone. |
| D8 | **Revised Dec 15 (R1):** no call box and no "Call {contact}" line; the row reads "… · call your clinic" with the clinic's note under it. **Some symptoms have their own answers instead of None–Severe.** The puncture site asks *what she sees*: `Looks fine` / `A bruise` / `Swelling or a lump` / `Bleeding or oozing`. An answer can be marked `call`, which puts a **"call your clinic today"** line on today's page with the clinic's own instruction. | AVC's UFE packet (`care-tracker-monorepo/docs/beta-test-dr-constantino/procedureinformationavc/UAE.pdf` p.1): check the site for swelling or bleeding; call if "a ball builds up under the skin" or for "light bleeding/oozing". A bruise is expected (our day-1 copy). Severity doesn't describe that. |
| D9 | **Added from the packet:** the puncture site (days 1–3, D8) and constipation (days 2–5, None–Severe; packet p.3: the pain medicines cause it). | Both come from the clinic's own discharge instructions, not invented. |
| D7 | **Revised Dec 15 (R3, R2):** flags live in the chart rows ("{level} · more than usual"), and only answers above the range are flagged. **Chart form: stacked bars in muted per-symptom colours** (decided Dec 14). One bar per day; each reported symptom is a block as tall as its units (`symptomUnits`: None 0 → Severe 3, choice symptoms 0/1/3, skipped 0), stacked in catalogue order. The bars scale to the busiest day shown (at least 6 units). The day in front (today on mount, or the tapped day) is in full colour and the other days soften; there are no labels in the chart and no selection box. Tapping a symptom in the details list fades every other symptom. | The user chose muted colours over one-colour and labelled versions; the list underneath names the blocks, so colour is never the only cue. |

Copy rules carried in: state facts, never how she feels; feedback names the range ("usual for day 3"), never a verdict; no "improving". The chart title is `Your symptoms so far`.

**Task order:** 1, 2, 4, 5, 6, 7, 8, **3**, 9, 10. Task 3 removes the faces and runs after Task 8, once nothing imports them.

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

  it('a choice symptom: call options need a note, and it may not have a usual range', () => {
    const site = { label: 'Puncture site', options: [{ label: 'Looks fine' }, { label: 'Swelling or a lump', call: true }] };
    expect(() => ProcedureContentSchema.parse({ meta: baseMeta, symptoms: { site }, days: { 1: baseDay } })).toThrow(/needs the clinic's note/);
    const ok = { ...site, options: [{ label: 'Looks fine' }, { label: 'Swelling or a lump', call: true, note: 'Call today.' }] };
    const day = { ...baseDay, checkin: { symptoms: [{ id: 'site', usual: [0, 1] }] } };
    expect(() => ProcedureContentSchema.parse({ meta: baseMeta, symptoms: { site: ok }, days: { 1: day } })).toThrow(/can't have a usual range/);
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

/** An answer of a choice symptom (D8). `call` = her clinic asks her to call today; `note` is the clinic's instruction. */
export const SymptomOptionSchema = z.object({ label: z.string(), call: z.boolean().optional(), note: CopyString.optional() })
  .refine((o) => !o.call || o.note, { message: 'a call option needs the clinic\'s note' });
/** No `options` = the None..Severe scale. With `options`, answers are option indexes (0 = the "fine" answer). */
export const SymptomSchema = z.object({ label: z.string(), options: z.array(SymptomOptionSchema).min(2).max(6).optional() });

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

On `ProcedureContentSchema`, add `symptoms: z.record(z.string(), SymptomSchema).optional()` and a `superRefine` that reports `unknown symptom "<id>" on day <n>` for any day symptom not in `symptoms`, and `symptom "<id>" has its own answers, so it can't have a usual range` when a choice symptom has `usual` (choice symptoms flag through `call` instead). Export the types `Symptom`, `CheckinSymptom` and `Checkin`.

**Step 4: Run:** `npx jest --selectProjects content`. Expected: all PASS.

**Step 5: Commit:** `git add packages/content && git commit -m "feat(content): symptom catalogue and per-day check-in schema"`

---

## Task 2: AVC/UFE symptom content (placeholder ranges)

**Files:**
- Modify: `packages/content/src/avc-ufe/index.ts` (add `symptoms`)
- Modify: `packages/content/src/avc-ufe/days/day-0{1,3,5}.ts`, `day-10.ts`, `day-20.ts` (add `checkin`)
- Test: `packages/content/src/avc-ufe/avc-ufe.test.ts` (create if no such test exists; otherwise append to the existing content test)

**Content** (the ids, labels and interpreter keys are real, and every `usual` is a PLACEHOLDER):

Catalogue: `cramping: Cramping`, `fever: Fever or chills`, `nausea: Nausea`, `tiredness: Tiredness`, `discharge: Discharge`, `constipation: Constipation`, and the choice symptom `site` (D8), worded from the clinic's packet (UAE.pdf p.1):

```ts
site: { label: 'Puncture site', options: [
  { label: 'Looks fine' },
  { label: 'A bruise' },
  { label: 'Swelling or a lump', call: true,
    note: 'Your clinic asks you to call if a lump builds up under the skin at or near the puncture site.' },
  { label: 'Bleeding or oozing', call: true,
    note: 'Lie down and have someone press on the site for 20 minutes. Your clinic asks you to call about any bleeding or oozing, and to call 911 if it is heavy and won\'t stop.' }
] }
```

The `note` wording is ours, paraphrasing the packet; show it to the clinic with the ranges.

| Day | Symptom → usual (interpreter) |
|---|---|
| 1 | cramping [2,3] (`Cramping is intense`) · fever [0,1] (`Fever or chills`) · nausea [0,2] (`Nausea`) · tiredness [1,3] · site |
| 3 | cramping [1,2] (`Cramping more`) · fever [0,1] (`Still feverish`) · nausea [0,1] · tiredness [1,3] (`Tired all day`) · site · constipation [0,2] |
| 5 | cramping [0,2] (`Cramping more`) · fever [0,0] (`Warm / feverish`) · tiredness [1,2] · discharge [0,2] (`Discharge changed`) · constipation [0,2] |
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

**Question count:** days 1 and 3 become 5 and 6 questions. Note it in the PR, because it's the first thing to trim if the walk-through in Task 10 feels long (nausea from day 3 is the obvious candidate).

The clinic's packet also gives a pain goal of "less than 5 (1–10 scale)". Add it to the open questions as the basis for cramping's real usual range.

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

## Task 3: Remove the faces (D0)

**Files:**
- Delete: `packages/ui/src/primitives/faces.ts`, `packages/ui/src/primitives/FaceGlyph.tsx`, `packages/ui/src/primitives/faces.rn.test.tsx`
- Modify: every importer (`grep -rn "faces'\|FaceGlyph" packages apps`): today `CheckIn.tsx`, `NotedView.tsx`, `TodayPage.tsx` and some tests. Those files are rewritten or deleted in Tasks 6 and 8.

This task runs **after Task 8**: until the check-in and today's page are rewritten, they still import the faces. Doing it last keeps every commit green.

**Step 1:** `git rm` the three files.
**Step 2:** `npm run typecheck` and `npm test`. Expected: PASS, with no remaining importers. Any hit means Task 6 or 8 left a face behind; fix it there.
**Step 3:** `grep -rn "a good day\|a hard day\|FACE_" packages apps docs/daybook-prototype-one-pager.md`. Expected: no hits outside `docs/design` and `docs/plans`.
**Step 4: Commit:** `refactor(ui): remove the face glyphs`

---

## Task 4: Pure helpers: severity copy, range check, load, history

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
import { rangeStatus, symptomLoad, symptomUnits, isCheckedIn, chartDays, outsideRange } from './derive';
import type { DayAnswers } from './store';

const a = (symptoms: Record<string, number | null>): DayAnswers => ({ symptoms });

it('rangeStatus: usual / outside / null when the clinic gave no range', () => {
  expect(rangeStatus(2, [1, 2])).toBe('usual');
  expect(rangeStatus(3, [1, 2])).toBe('outside');
  expect(rangeStatus(0, [1, 2])).toBe('outside');   // less than usual is also outside (outsideRange still never flags None)
  expect(rangeStatus(2, undefined)).toBeNull();
});
it('choice symptoms: first answer adds 0, a call answer adds 3, any other answer adds 1', () => {
  const cat = { site: { label: 'Puncture site', options: [{ label: 'Looks fine' }, { label: 'A bruise' }, { label: 'Swelling or a lump', call: true, note: 'x' }] } };
  expect(symptomLoad(a({ site: 0 }), cat)).toBe(0);
  expect(symptomLoad(a({ site: 1 }), cat)).toBe(1);
  expect(symptomLoad(a({ site: 2, cramping: 2 }), cat)).toBe(5);
});
it('callFlags lists answers her clinic asks her to call about', () => {
  const cat = { site: { label: 'Puncture site', options: [{ label: 'Looks fine' }, { label: 'Swelling or a lump', call: true, note: 'Call.' }] } };
  const day = { checkin: { symptoms: [{ id: 'site' }] } };
  expect(callFlags(day as never, cat, a({ site: 1 }))).toEqual([{ id: 'site', option: 'Swelling or a lump', note: 'Call.' }]);
  expect(callFlags(day as never, cat, a({ site: 0 }))).toEqual([]);
});
it('symptomLoad adds levels; skipped counts as nothing', () => {
  expect(symptomLoad(a({ cramping: 3, fever: 1, nausea: null, tiredness: 3 }))).toBe(7);
  expect(symptomLoad(a({}))).toBe(0);
});
it('symptomUnits stacks in catalogue order and leaves out zero answers', () => {
  const cat = {
    cramping: { label: 'Cramping' },
    fever: { label: 'Fever or chills' },
    site: { label: 'Puncture site', options: [{ label: 'Looks fine' }, { label: 'A bruise' }, { label: 'Swelling or a lump', call: true, note: 'x' }] }
  } as never;
  expect(symptomUnits(a({ site: 1, cramping: 2, fever: 0 }), cat)).toEqual([
    { id: 'cramping', units: 2, call: false },
    { id: 'site', units: 1, call: false }
  ]);
  expect(symptomUnits(a({ site: 2 }), cat)).toEqual([{ id: 'site', units: 3, call: true }]);
});
it('isCheckedIn: once any symptom is answered or skipped', () => {
  expect(isCheckedIn(undefined)).toBe(false);
  expect(isCheckedIn(a({}))).toBe(false);
  expect(isCheckedIn(a({ cramping: null }))).toBe(true); // a skip still counts as answered
});
it('chartDays: the last 5 calendar days up to today, never before day 1 (S2)', () => {
  expect(chartDays(2)).toEqual([1, 2]);
  expect(chartDays(5)).toEqual([1, 2, 3, 4, 5]);
  expect(chartDays(9)).toEqual([5, 6, 7, 8, 9]);
});
it('outsideRange lists answered symptoms outside the day range, in day order', () => {
  const day = { checkin: { symptoms: [
    { id: 'cramping', usual: [1, 2] as [number, number], interpreter: 'Cramping more' },
    { id: 'fever', usual: [0, 1] as [number, number] },
    { id: 'nausea' }
  ] } };
  const out = outsideRange(day as never, a({ cramping: 3, fever: 1, nausea: 3 }));
  expect(out).toEqual([{ id: 'cramping', level: 3, interpreter: 'Cramping more' }]);
});
it('outsideRange never flags None, even below the usual range; Mild below a range still is', () => {
  const day = { checkin: { symptoms: [
    { id: 'cramping', usual: [2, 3] as [number, number] },
    { id: 'tiredness', usual: [2, 3] as [number, number] }
  ] } };
  expect(outsideRange(day as never, a({ cramping: 0, tiredness: 1 }))).toEqual([{ id: 'tiredness', level: 1 }]);
});
```

**Step 2:** `npx jest --selectProjects ui derive`. Expected: FAIL.

**Step 3: Implement** in `derive.ts`. `DayAnswers` is the type defined in Task 5; define it there first, or temporarily here and move it.

```ts
export type RangeStatus = 'usual' | 'outside' | null;
export const rangeStatus = (level: number, usual?: readonly [number, number]): RangeStatus =>
  usual ? (level >= usual[0] && level <= usual[1] ? 'usual' : 'outside') : null;

export const MIN_CHART_UNITS = 6;  // chart scale floor (D7)
/** One answer's units. Choice symptoms (D8): first answer 0, a `call` answer 3, any other 1. Scale symptoms: their level. Skipped: 0. */
export function answerUnits(id: string, v: number | null | undefined, catalogue: Record<string, Symptom> = {}): number {
  if (v == null) return 0;
  const opts = catalogue[id]?.options;
  return opts ? (v === 0 ? 0 : opts[v]?.call ? 3 : 1) : v;
}
/** Stack blocks for one day, bottom first, in catalogue order; zero-unit answers are left out. */
export function symptomUnits(ans: DayAnswers, catalogue: Record<string, Symptom>): { id: string; units: number; call: boolean }[] {
  return Object.keys(catalogue).flatMap((id) => {
    const v = ans.symptoms[id];
    const units = answerUnits(id, v, catalogue);
    return units ? [{ id, units, call: v != null && !!catalogue[id].options?.[v]?.call }] : [];
  });
}
export function symptomLoad(ans: DayAnswers, catalogue: Record<string, Symptom> = {}): number {
  return Object.entries(ans.symptoms).reduce<number>((n, [id, v]) => n + answerUnits(id, v, catalogue), 0);
}

export interface CallItem { id: string; option: string; note: string }
export function callFlags(day: Pick<DayContent, 'checkin'>, catalogue: Record<string, Symptom>, ans: DayAnswers): CallItem[] {
  return (day.checkin?.symptoms ?? []).flatMap((s) => {
    const v = ans.symptoms[s.id];
    const opt = v == null ? undefined : catalogue[s.id]?.options?.[v];
    return opt?.call ? [{ id: s.id, option: opt.label, note: opt.note! }] : [];
  });
}

/** A day counts as checked in once any symptom is answered or skipped (D6). */
export const isCheckedIn = (ans: DayAnswers | undefined): ans is DayAnswers =>
  !!ans && Object.keys(ans.symptoms).length > 0;

/** The chart's columns (D6, S2): calendar days, so a day with no check-in is an empty slot. */
export const chartDays = (today: number, max = 5): number[] =>
  Array.from({ length: Math.min(max, today) }, (_, i) => today - Math.min(max, today) + 1 + i);

export interface OutsideItem { id: string; level: number; interpreter?: string }
/** None (level 0) is never outside, even below a range: having none of a symptom is not something to flag. Mild below a range still is. */
export function outsideRange(day: Pick<DayContent, 'checkin'>, ans: DayAnswers): OutsideItem[] {
  return (day.checkin?.symptoms ?? []).flatMap((s) => {
    const level = ans.symptoms[s.id];
    return level != null && level > 0 && rangeStatus(level, s.usual) === 'outside'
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
- Remove `face`, `note`, `noteInputOpen`, `noteDraft`, `selectFace`, `reopenNoted`, `submitNote`, `cancelNote` and `setNoteDraft`. There is no feeling state (D0).
- Add:

```ts
export interface DayAnswers { symptoms: Record<string, number | null>; note?: string } // null = skipped
// state
checkinStep: number;                    // index into the day's symptoms
answers: Record<number, DayAnswers>;    // NOT in fresh(): survives switchDay/finishOnboarding, like logged
// actions
rateSymptom: (level: number | null) => void;   // null = Skip
reopenCheckin: () => void;                       // back to step 0, answers kept
setNote: (text: string) => void;                 // D1: today's free-text note; '' clears it
// options
export interface DaybookStoreOptions {
  onboarding?: boolean;
  /** Symptom ids asked on each day, in order (from content). Absent day = nothing to ask (D5). */
  symptomsByDay?: Record<number, string[]>;
  /** Seed earlier days (demo). */
  initialAnswers?: Record<number, DayAnswers>;
}
```

- `fresh(day)` (and so the initial state, `switchDay` and `finishOnboarding`) starts at `phase: 'checkin'`, `checkinStep: 0`, unless the day has no symptoms, in which case it starts at `phase: 'page'` (D5).
- `rateSymptom(level)`: record it for the symptom at `checkinStep`. On the last symptom go to `phase: 'page'`; otherwise go to `checkinStep + 1`.
- `chooseChip`: keep only the interpreter branch (`openSheet('interpreter', { key, origin: 'feel' })` semantics). `NOTHING_NEW` and `SOMETHING_ELSE` just close the sheet.
- `resolveInterpreter`: always just closes (no `chips` origin any more). Drop `'chips'` from `SheetPayload.origin`.
- `answers` is kept across `fresh()`. Re-checking in on a day overwrites only the symptoms she re-answers, and keeps her note.
- `setNote(text)`: trims and stores `answers[day].note`; an empty string removes it. Works in any phase (the link is on today's page).

**Step 1: Failing tests.** Replace the `selectFace`, note, chip-routing and receipt-reopen tests (lines 10–64 and 81–91 today) with:

```ts
const opts = { symptomsByDay: { 3: ['cramping', 'fever'] } };

it('steps through each symptom to the page, recording answers', () => {
  const s = createDaybookStore(3, opts);
  expect(s.getState()).toMatchObject({ phase: 'checkin', checkinStep: 0 });
  s.getState().rateSymptom(3);
  expect(s.getState().checkinStep).toBe(1);
  s.getState().rateSymptom(null);            // skip the last one
  expect(s.getState().phase).toBe('page');
  expect(s.getState().answers[3]).toEqual({ symptoms: { cramping: 3, fever: null } });
});
it('a day with no symptoms opens straight on the page', () => {
  expect(createDaybookStore(5, opts).getState().phase).toBe('page');
});
it('reopenCheckin returns to step 0 with answers kept', () => {
  const s = createDaybookStore(3, opts);
  s.getState().rateSymptom(2); s.getState().rateSymptom(1);
  s.getState().reopenCheckin();
  expect(s.getState()).toMatchObject({ phase: 'checkin', checkinStep: 0 });
  expect(s.getState().answers[3].symptoms.cramping).toBe(2);
});
it('answers survive switchDay and finishOnboarding; initialAnswers seed them', () => {
  const s = createDaybookStore(3, { ...opts, initialAnswers: { 1: { symptoms: { cramping: 2 } } } });
  s.getState().switchDay(5);
  s.getState().startOnboarding(); s.getState().finishOnboarding();
  expect(s.getState().answers[1].symptoms.cramping).toBe(2);
});
it('setNote stores a trimmed note on today, survives a re-check-in, and clears with an empty string', () => {
  const s = createDaybookStore(3, opts);
  s.getState().rateSymptom(1); s.getState().rateSymptom(0);
  s.getState().setNote('  sore shoulder from lying flat ');
  expect(s.getState().answers[3].note).toBe('sore shoulder from lying flat');
  s.getState().reopenCheckin(); s.getState().rateSymptom(2); s.getState().rateSymptom(0);
  expect(s.getState().answers[3].note).toBe('sore shoulder from lying flat');
  s.getState().setNote('');
  expect(s.getState().answers[3].note).toBeUndefined();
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

## Task 6: Check-in screens (one symptom per screen)

**Files:**
- Modify (rewrite): `packages/ui/src/daybook/CheckIn.tsx`
- Test (rewrite): `packages/ui/src/daybook/CheckIn.rn.test.tsx`

**Spec (`checkin-symptoms-only.html` screens 1–2):**
- **Eyebrow:** `{day.eyebrow} · {step+1} OF {n}` ("DAY 1 · MORNING CHECK-IN · 1 OF 4").
- **Carry-forward pill** (from step 2 on): a pine-soft pill for the previous answer, e.g. `✓ Cramping: moderate` or `✓ Cramping: skipped`. The range check is not shown here; it appears on today's page (avoids anchoring).
- **Question:** `{label} today?` (serif, `text-[26px] leading-[34px]`, `accessibilityRole="header"`), sub `Pick the closest, or skip.`
- **Choice symptoms (D8):** the same screen, but the answers are the symptom's own `options` (labels only, no descriptions), e.g. "Puncture site today?" → Looks fine / A bruise / Swelling or a lump / Bleeding or oozing. The answer stored is the option index.
- **Answers:** four full-width answers that share the remaining height (`flex-1` each, max ~110px). `SEVERITY[i].label` sits on the left and `SEVERITY[i].description` on the right in muted 11.5px, with `accessibilityState={{ selected }}`. A previously chosen level is preselected with a pine border.
- **Skip:** a `Skip` text button (`accessibilityRole="button"`).
- **Progress:** `ProgressDots count={n} current={step}` at the bottom.
- **Scroll and announce:** the ScrollView is keyed by step so each screen starts at the top. Announce the question on step change like Onboarding does (`AccessibilityInfo.announceForAccessibility`, prevKey ref, no announce on mount).
- **Labels:** these come from `content.symptoms[id].label`, so `CheckIn` takes `content` (or the catalogue) as a prop.
- **No hero on these screens:** the hero moves to today's page, as in the concept.

**Step 1: Failing tests** (use `renderWithStore(day, ui, opts)` with `symptomsByDay` for day 1):

```ts
it('opens on the first symptom, with no feeling question and no faces', () => {
  expect(screen.getByText('Cramping today?')).toBeTruthy();
  expect(screen.getByText('DAY 1 · MORNING CHECK-IN · 1 OF 4')).toBeTruthy();
  expect(screen.queryByText(/feeling overall|today feel/i)).toBeNull();
  for (const l of ['None', 'Mild', 'Moderate', 'Severe']) expect(screen.getByText(l)).toBeTruthy();
});
it('answering moves to the next symptom with the carry-forward pill', () => {
  fireEvent.press(screen.getByText('Moderate'));
  expect(screen.getByText('Fever or chills today?')).toBeTruthy();
  expect(screen.getByText('✓ Cramping: moderate')).toBeTruthy();
});
it('rating the last symptom (or skipping it) leaves the check-in', () => { /* press through; assert store phase === 'page' */ });
it('a choice symptom shows its own answers', () => {
  // step to the puncture site
  expect(screen.getByText('Puncture site today?')).toBeTruthy();
  for (const l of ['Looks fine', 'A bruise', 'Swelling or a lump', 'Bleeding or oozing']) expect(screen.getByText(l)).toBeTruthy();
  expect(screen.queryByText('Severe')).toBeNull();
});
it('progress dots count the symptoms', () => { /* 1 dot-on + 3 dots on day 1 */ });
```

**Step 2:** `npx jest --selectProjects ui-rn CheckIn`. Expected: FAIL.
**Step 3:** Implement. Tailwind and tokens only.
**Step 4:** Expected: PASS.
**Step 5: Commit:** `feat(ui): one-symptom-per-screen check-in`

---

## Task 7: History chart + tap for details

Chart form is decided (D7): stacked bars, muted per-symptom colours.

**Files:**
- Create: `packages/ui/src/daybook/HistoryChart.tsx`
- Modify: `packages/ui/tokens.js` (symptom colours)
- Test: `packages/ui/src/daybook/HistoryChart.rn.test.tsx`

**Spec (`checkin-chart-stacked-final.html`):**
- **Card:** white, `rounded-[16px]`, line border, title `Your symptoms so far` (serif italic, muted).
- **Colours:** add seven tokens `sym-1` … `sym-7` to `tokens.js`: `#b5603f`, `#45ad8f`, `#b98a24`, `#7f9ce0`, `#bc5d84`, `#97bd5c`, `#7b60b5`. A symptom's colour is its position in the procedure's catalogue (first symptom `sym-1`, and so on), so a symptom keeps its colour every day; never cycle. This palette passed the dataviz validator (light mode) for colour-blind separation only because the details list names every block; keep the list. Add a content test that every catalogue has at most 7 symptoms.
- **Columns:** one per day from `chartDays(today)`, evenly spaced, with labels `DAY n` and `TODAY` below (muted; pine for the day in front). No axis, gridlines, numbers, legend or labels in the plot.
- **Bars:** 30px wide. Blocks come from `symptomUnits(ans, content.symptoms)`, bottom first. Each block is `units × unit` tall, where `unit = plotHeight / max(MIN_CHART_UNITS, largest load shown)`, with a 2px surface gap between blocks and rx 2. A `call` block gets a 1.5px ink outline. A day with nothing reported shows a 3px muted stub so it can still be tapped.
- **A day with no check-in (S2, `checkin-later-days.html` S2/S4):** no bar; a small hollow ring (`line-strong`, #cbbfb0, 1.2px) on the baseline, and its `DAY n` label one step lighter. It is still tappable (`accessibilityLabel="Day n: no check-in"`); its details panel reads `No check-in this day.` (muted), with no rows, no hint and no change link. The spoken summary reads "day n no check-in". Never call it missed.
- **The day in front:** today on mount, or the tapped day. Its blocks are at full opacity; every other day's blocks are at 0.32. No ring or box.
- **Tapping a day:** each day is a `Pressable` over its column, with a hit target of at least 44pt and `accessibilityLabel="{Day n|Today}: show answers"`.
  - Absolute `top`/`left`, block heights and the colours come from computed geometry as inline `style`/SVG props. That's technically necessary (dynamic values), so add the justifying comment, as MedRailSheet does.
- **Details below the chart:**
  - **Header:** `TODAY`/`DAY n` (pine, 10px bold).
  - **Rows:** one per symptom in that day's answers, in `symptomsByDay` order, falling back to insertion order. Each starts with a 9px rounded chip in the symptom's colour, then the catalogue label, then `SEVERITY[level].label` (or, for a choice symptom, its option label), or `Skipped`. A `call` answer is shown in clay-deep. None and Skipped are muted; Mild and up are ink semibold.
  - **Following a symptom:** tapping a row highlights that symptom: its blocks on every day go to full opacity, everything else to 0.14, and the row goes bold. Tapping it again clears it. Below the rows, a muted hint: `Tap a symptom to follow it across the days.`
  - **Change link:** only today's panel has `change today's answers →`, which calls `reopenCheckin`.
- **Screen readers:** an `accessibilityLabel` on the card lists each day's reported symptoms, e.g. "Your symptoms: day 1 moderate cramping, severe nausea; day 2 …; today severe cramping, mild fever or chills, severe tiredness". A day with nothing reported reads "nothing reported". Rows are buttons labelled "{Symptom}: follow across days".

**Step 1: Failing tests:**

```ts
const answers = {
  1: { symptoms: { cramping: 2, fever: 0, nausea: 3, tiredness: null } },
  2: { symptoms: { cramping: 1, fever: 1, nausea: 0, tiredness: 2 } },
  3: { symptoms: { cramping: 3, fever: 1, nausea: null, tiredness: 3 } }
};
it('shows one tappable day per answered day, today selected with its answers', () => {
  expect(screen.getByLabelText('Day 1: show answers')).toBeTruthy();
  expect(screen.getByLabelText('Today: show answers')).toBeTruthy();
  expect(screen.getByText('Skipped')).toBeTruthy();            // today's nausea
  expect(screen.getByText("change today's answers →")).toBeTruthy();
});
it('tapping an earlier day shows that day, without a change link', () => {
  fireEvent.press(screen.getByLabelText('Day 2: show answers'));
  expect(screen.getByText('DAY 2')).toBeTruthy();
  expect(screen.queryByText("change today's answers →")).toBeNull();
});
it('has a spoken summary of what she reported each day', () => {
  expect(screen.getByLabelText(/Your symptoms: day 1 moderate cramping, severe nausea/)).toBeTruthy();
});
it('stacks one block per reported symptom, in catalogue order', () => {
  /* testIDs "block-{day}-{symptomId}": day 1 has cramping and nausea blocks, no fever block (None) */
});
it('a day with no check-in is an empty slot that says so when tapped (S2)', () => {
  /* answers for days 1, 2, 4; today = 4 */
  fireEvent.press(screen.getByLabelText('Day 3: no check-in'));
  expect(screen.getByText('No check-in this day.')).toBeTruthy();
  expect(screen.queryByText('Tap a symptom to follow it across the days.')).toBeNull();
});
it('the day in front is full colour and other days are softened', () => {
  fireEvent.press(screen.getByLabelText('Day 2: show answers'));
  /* block-2-* opacity 1; block-3-* opacity 0.32 */
});
it('tapping a symptom row follows it across days', () => {
  fireEvent.press(screen.getByLabelText('Tiredness: follow across days'));
  /* block-*-tiredness opacity 1; block-*-cramping opacity 0.14; press again clears */
});
```

**Step 2:** `npx jest --selectProjects ui-rn HistoryChart`. Expected: FAIL.
**Step 3:** Implement. Pure geometry lives in small functions in the same file (or `derive.ts`) so it's testable without the renderer.
**Step 4:** Expected: PASS.
**Step 5: Commit:** `feat(ui): symptom history chart with day details`

---

## Task 8: Today's page: answers card or chart, range flags; remove the noted phase

**Files:**
- Create: `packages/ui/src/daybook/AnswersCard.tsx` (day-1 receipt), `packages/ui/src/daybook/NoteField.tsx` (the inline note input, moved out of `NotedView`)
- Modify: `packages/ui/src/daybook/TodayPage.tsx`, `packages/ui/src/daybook/Daybook.tsx`, `packages/ui/src/sheets/FeelSheet.tsx` (doc comment only)
- Delete: `packages/ui/src/daybook/NotedView.tsx`, `packages/ui/src/daybook/NotedView.rn.test.tsx`
- Test: `packages/ui/src/daybook/TodayPage.rn.test.tsx`, `packages/ui/src/daybook/daybook.rn.test.tsx`

**Spec (`checkin-symptoms-only.html` screen 3 and the day-3 page):**
- **Top of the page:** `HeroBlock`, then:
  - **Today answered, but fewer than 2 answered days within `chartDays(today)`** → `AnswersCard`: one row per symptom, e.g. `moderate · usual for day 1` / `severe · outside the usual` (clay-deep) / `none` / `skipped`, plus `change →` (`reopenCheckin`). There is no "Feeling" row. The range text appears only when the day has a `usual`.
  - **No answers at all** (a day without `checkin`, D5) → no card.
  - **Today answered and 2 or more answered days within `chartDays(today)`** → `HistoryChart`.
- **Call flags (D8), first and above any range flags:** for each `callFlags` item, one clay-soft line headed **`{Option} at the {label lowercased}.`** (e.g. "Swelling or a lump at the puncture site."), then the option's `note`, then `Call {meta.contactName} today.` No phone button (deviation #3 holds; decided Dec 15, M3: no call button).
  - **Answers card:** a call answer reads e.g. `swelling or a lump · call your clinic` in clay-deep.
- **Range flags:** for each `outsideRange` item, one clay-soft line: **`{Severity} {label lowercased} is outside the usual range for day {n}.`** `What your clinic says →`. When the item has an `interpreter`, tapping opens `openSheet('interpreter', { key, origin: 'feel' })`; without one, show the sentence alone with no link.
- **The note, a secondary action (D1):** under today's answers (the answers card, or the chart's details when today is in front), a muted text link `Anything else today? Add a note` (`text-mut`, 12.5px, no button chrome), after `change today's answers →`. Tapping it opens the inline input from today's `NotedView` (move it into a small `NoteField` component: placeholder `A few words is plenty`, `note it` / `back`), which calls `setNote`. Once saved, the link is replaced by the note itself in a `Note` row (ink, regular weight) with `edit` beside it. Earlier days show their note as a `Note` row with no edit. The chart's spoken summary appends "note: {text}".
- **Remove:** the face receipt and the note receipt. The four chapters below stay unchanged.
- **Daybook:**
  - Phase dispatch is `checkin` → `CheckIn`, `page` → `TodayPage`.
  - Build `symptomsByDay` from `content.days` (`day.checkin?.symptoms.map(s => s.id)`) once per mount and pass it, with the new `initialAnswers` prop, to `createDaybookStore`.
  - Add `initialAnswers?: Record<number, DayAnswers>` to `DaybookProps`.

**Step 1: Failing tests:**

```ts
// TodayPage
it('day 1 (no history) shows the answers card with range text', () => { /* "moderate · usual for day 1" */ });
it('with two or more answered days shows the chart instead of the card', () => { /* "Your symptoms so far" present, card absent */ });
it('an answer outside the range adds one flag that opens its interpreter', () => {
  // day 3, cramping 3 → "Severe cramping is outside the usual range for day 3."
  fireEvent.press(screen.getByLabelText(/What your clinic says/));
  expect(store.getState().sheet?.payload?.key).toBe('Cramping more');
});
it('no flag and no range text when the day has no usual ranges', () => { /* fixture without usual */ });
it('the note is a link under today\'s answers, not a step; saving shows it as a row', () => {
  fireEvent.press(screen.getByText('Anything else today? Add a note'));
  fireEvent.changeText(screen.getByLabelText('Your note'), 'sore shoulder');
  fireEvent.press(screen.getByLabelText('note it'));
  expect(screen.getByText('sore shoulder')).toBeTruthy();
  expect(screen.queryByText('Anything else today? Add a note')).toBeNull();
});
it('a lump at the puncture site shows the call line with the clinic note, above range flags', () => {
  // day 1, site = 2
  expect(screen.getByText(/Swelling or a lump at the puncture site\./)).toBeTruthy();
  expect(screen.getByText(/lump builds up under the skin/)).toBeTruthy();
  expect(screen.getByText(/Call Carrie, PA-C today\./)).toBeTruthy();
});
// daybook shell
it('check-in walks the symptoms → today page with no feeling question and no "Anything to note" step', () => { ... });
```

Update the existing `daybook.rn.test.tsx` flows that press a face and expect the noted view: they now `Skip` through the symptoms and expect today's page. Then run **Task 3** (remove the faces).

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
1. **demo-pae test:** it has no `checkin`, so each day opens straight on today's page with no answers card (D5). Update its flow test to assert that, with no faces or check-in screens. Run it: it FAILS before the update and PASSES after.
2. **Demo app:** pass `initialAnswers` for day 2 (day 2 only, so the first check-in starts blank: day 2 cramping 1, fever 1, nausea 0, tiredness 2, site 1, constipation 1).
   - The day switcher jumping to day 3 then shows a 3-point chart once she checks in.
   - Add a comment that the seed is demo-only.
   - Seeding a day 2 that has no content is fine: labels come from the catalogue (D4).
3. **One-pager:** replace the description of the face plus "Anything to note today?" step with the symptoms-only flow, and note that the ranges are placeholders pending clinic sign-off.
4. **Commit:** `feat(app): seed demo check-in history; docs for the new check-in`

---

## Task 10: Verify end to end

1. `npm test` (all three projects), `npm run typecheck` and `npm run build`. All must pass.
2. Make sure Metro is running on 8081 (`lsof -i :8081`; reuse it if it is), then relaunch: `xcrun simctl terminate booted com.mevans212.app; xcrun simctl launch booted com.mevans212.app`.
3. **Walk:**
   - Onboarding → day 1 check-in: 5 symptom screens (no feeling question, no faces; the 5th is the puncture site with its own answers), then today's page with the answers card.
   - Re-check in on day 1 with "Swelling or a lump": the call line appears above the range lines, with the clinic's note.
   - Long-press the switcher → Day 3 → check in with cramping Severe: the chart with 3 days, a flag line that opens the "Cramping more" interpreter, and tapping day 1 swaps the details.
4. Check against the design files that every screen fills the phone with no clipped text at the 4-answer layout on the smallest simulator (iPhone SE).
5. Use VoiceOver (or the accessibility inspector) to confirm the question announcement on each step and the chart's spoken summary.
6. Open a PR from `feat/checkin-build`. Its description must call out D0 (no feeling question or faces), D1 (note step removed; the note is now a link on today's page) and D2 (placeholder ranges).

---

## Open questions (do not block the build)

- **Real usual ranges per symptom per day**, from the clinic, to replace the placeholders in Task 2. The packet's pain goal ("less than 5 on a 1–10 scale") is the place to start for cramping.
- **The clinic's sign-off on the puncture-site wording** (D8 notes), and on whether a cool, numb or discoloured leg (a call trigger in the packet) should be its own question.
- Whether Carrie's record (the clinic side) receives the answers. Out of scope here; the store shape (`answers`) is what it would read.
- **Days 6–20** (not in this build; see `checkin-rating-overview.md`, "Days 6–20"): which days ask, which questions retire and arrive, the two day-20 symptoms (first period, passed tissue), and the seven-colour cap. Decided Dec 15: past day 5 the chart shows the last 5 days (option A), and skipped days show as empty slots within those 5 calendar days (option S2).
