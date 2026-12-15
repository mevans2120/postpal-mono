# Check-in landing revisions

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Do not start until the user approves this plan.

**Goal:** After the first simulator walk (Dec 15), make today's page calmer and the check-in clearer: one chart from day 1, flags inside the rows instead of clay boxes, only "worse than usual" flagged, no "Call Carrie" box, and a clear selected state in the check-in.

**Builds on:** `docs/plans/2026-12-11-checkin-rating.md` (branch `feat/checkin-build`, not yet merged). This changes D6, D7 and D8 of that plan as below.

**Tech stack:** as before: React Native, NativeWind, Zustand store, react-native-svg, Jest (`ui`, `ui-rn` projects).

---

## Decisions (agreed Dec 15)

| # | Decision | Replaces |
|---|---|---|
| R1 | **No call box.** The puncture-site "call" answer keeps its row text, `swelling or a lump · call your clinic` (clay-deep), with the clinic's note on a small line under it. No "Call Carrie, PA-C today." line anywhere, and no box. | D8's clay box ("{Option} at the {label}… Call {contact} today.") |
| R2 | **Only worse-than-usual is flagged.** An answer flags only when it is above the day's usual range. Below the range or inside it raises nothing, and the row shows just the answer (e.g. `mild`). | `outsideRange` flagging anything outside, in either direction |
| R3 | **Flags live in the rows, not boxes.** A row above the range reads e.g. `severe · more than usual` (clay-deep), with a small `what your clinic says →` line under it when the symptom has an interpreter. The clay range boxes below the chart go. | D8 / Task 8's one clay box per range flag |
| R4 | **The chart from day 1.** Today's answers are always the history chart, as soon as today is answered (day 1 shows one bar). `AnswersCard` is deleted. A day with no check-in shows nothing (D5, unchanged). | D6's "the chart appears once she has answered 2 or more days"; the day-1 answers card |
| R5 | **Clear selection in the check-in.** Tapping an answer fills it pine with a ✓ and white text, holds about 450ms, then moves to the next symptom. One tap per screen, as now. A preselected answer on re-check-in shows the same filled state. | the 2px pine border with an instant advance |

**Copy check:** "more than usual" states a fact against the clinic's range; no verdict, nothing about how she feels.

---

## Task 1: Flag only worse than usual (R2)

**Files:** `packages/ui/src/derive.ts`, `packages/ui/src/derive.test.ts`

- `rangeStatus(level, usual)` returns `'above' | 'usual' | 'below' | null` (null when there is no range or no answer).
- Rename `outsideRange` → `aboveRange`. It returns answers whose status is `'above'`. The "None below range isn't flagged" rule falls away, because below is never flagged.
- Tests: Mild below a [2,3] range → not flagged; Severe above [1,2] → flagged; inside → not flagged; no `usual` → not flagged; skipped → not flagged.
- Commit: `refactor(ui): flag only answers above the usual range`

## Task 2: Clear selected state in the check-in (R5)

**Files:** `packages/ui/src/daybook/CheckIn.tsx`, `CheckIn.rn.test.tsx`

- Local `picked` state. On tap: set `picked = i`, then after `SELECT_HOLD_MS = 450` call `rateSymptom(i)`. Further taps are ignored while a pick is held, so a double tap can't answer the next screen. Clear the timer on unmount.
- Selected or picked styling: `bg-pine border-pine`, label and description `text-card`, and a `✓` before the label. Unselected stays as now (`bg-card border-line`).
- `accessibilityState={{ selected }}` reflects `picked ?? chosen`.
- Skip advances immediately (no hold).
- Tests (fake timers): a tap shows the ✓ and selected state, and the step does not change before 450ms; after 450ms the answer is stored and the next symptom shows; a second tap during the hold is ignored; on re-check-in the stored answer shows filled with ✓.
- Commit: `feat(ui): filled, checked answer before the check-in moves on`

## Task 3: Chart rows carry the flags and the call note (R1, R3)

**Files:** `packages/ui/src/daybook/HistoryChart.tsx`, `HistoryChart.rn.test.tsx`

- HistoryChart takes the front day's content (`content.days` by day number) to read `usual` and `interpreter`.
- Row value:
  - call answer: `{option lowercased} · call your clinic` (clay-deep, bold, as now);
  - scale answer above range: `{level} · more than usual` (clay-deep, semibold);
  - otherwise: the answer alone (`mild`, `none`, `skipped`), styled as now.
- Under the row (indented to the label, 11.5px, clay-deep):
  - call answer: the option's `note` (the clinic's own words; no contact name);
  - above range with an interpreter: a `what your clinic says →` link (its own Pressable, min 44pt target via hitSlop) that calls `openSheet('interpreter', { key })`.
  - These lines show for the day in front, on earlier days too, because they describe that day's answers.
- Tapping the row itself still follows the symptom across days.
- The "Tap a symptom to follow it across the days." hint shows only when the chart has 2+ checked-in days.
- Spoken summary: an above-range answer adds "more than usual"; a call answer adds "call your clinic".
- Tests: above-range row text and link opens the interpreter; below-range row shows only `mild`; call row shows the note and no contact name; hint hidden with one day.
- Commit: `feat(ui): flags and the clinic's call note inside the chart rows`

## Task 4: Chart from day 1; remove the boxes and the answers card (R1, R3, R4)

**Files:** `packages/ui/src/daybook/TodayPage.tsx`, `TodayPage.rn.test.tsx`; delete `AnswersCard.tsx`; `daybook.rn.test.tsx` as needed

- TodayPage: `hasAnswers ? <HistoryChart …/> : null`. Drop the `showChart` gate, the call boxes and the range boxes, and their imports (`callFlags` may become unused in UI; keep it if the chart uses it, else remove it from `derive.ts` with its test).
- Delete `AnswersCard.tsx`; move or replace its tests (literal-text note, accessible rows) onto the chart where they still apply.
- Tests: day 1 after a check-in shows the chart with one `Today: show answers` column, and no `change →` card; no clay boxes; "Call Carrie" appears nowhere; a D5 day shows nothing.
- Commit: `feat(ui): today's answers are the chart from day 1; no flag boxes`

## Task 5: Plan, docs, verify

- Update `docs/plans/2026-12-11-checkin-rating.md` D6, D7, D8 with a pointer to R1–R5. Update `checkin-rating-overview.md` with one line.
- `npm test`, `npm run typecheck`, `npm run build`.
- Simulator walk: day 1 check-in (filled ✓ on tap, then advance), land on a one-bar chart with rows; choose Swelling or a lump: row says "call your clinic" with the clinic's note under it, and no box; cramping Severe on a day whose range is lower: row says "more than usual" with the clinic link. Day 3 via the switcher needs a long-press (full-screen control).
- Commit: `docs(plans): landing revisions R1–R5`

---

## Open points to confirm while building (defaults in bold)

1. The call note under the row: **shown inline** (always visible), or behind a `why →` link?
2. Hold before advancing: **450ms**.
3. Days with no check-in still have no note link (unchanged).
