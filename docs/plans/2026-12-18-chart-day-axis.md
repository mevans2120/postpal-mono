# Chart day axis: left-aligned, days labelled (Dec 18)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or subagent-driven-development) to implement this plan task-by-task.

**Goal:** The history chart always has a five-day axis. Day 1 starts at the left edge, and every column is labelled with its day number. On day 1 the single bar sits at the left with days 2–5 waiting to its right, instead of floating in the middle of the card.

**Why it looks wrong today:** `chartDays(today)` returns only the days up to today (`[1]` on day 1, `[1, 2]` on day 2). Each column is `flex-1`, so one column takes the full width and its bar ends up centred. Its only label is "TODAY", so the x axis shows no day numbers.

**Architecture:** add one derive helper, `axisDays(today)`, which returns a fixed window of five days. HistoryChart draws a column for each axis day. Days up to today work as they do now (bar, ring or stub, all tappable). A day after today is a plain label with nothing drawn and no button. The spoken summary, the scale (`chartUnit`) and the details rows still use `chartDays`, so nothing in the future is read out or measured.

**Tech stack:** React Native, NativeWind, react-native-svg, and Jest (the `ui` and `ui-rn` projects).

---

## Decisions (confirmed Dec 18)

- **A1. Fixed five-slot axis.** Up to day 5 the axis is Day 1–5. After day 5 it's the last five days ending today, the same window as now. The columns stay `flex-1`, so five slots fill the card and day 1 sits at the left edge.
- **A2. Future days are labels only.** No ring (a ring means "no check-in", which a future day can't be yet), no bar and not tappable. The label is in `text-mut-soft`, like the existing empty-day label.
- **A3. Every column shows its day number.** Today is still marked (see Q2).
- Out of scope: the scale, the colours, the rows, and the follow behaviour.

## Questions (answered Dec 18: Q1 show them, Q2 DAY n + 'today')

- **Q1. Future slots on days 1–4: show them or not?**
  - **(Recommended) Show them**, as faint labels. This is what makes the axis read as days, and it shows her the five-day shape.
  - The alternative is to keep only the past days, as fixed-width columns packed to the left. That's simpler, but on day 1 it leaves one bar and a lot of blank card.
- **Q2. How is today labelled?**
  - **(Recommended)** "DAY 1" on the axis, with a small "today" in pine under it.
  - Keep "TODAY" in place of the number. Today then has no number on the axis.
  - Show the number only, marked as today by colour alone. That fails for colour-blind readers, so not recommended.

---

### Task 1: `axisDays` helper

**Files:**
- Modify: `packages/ui/src/derive.ts` (next to `chartDays`, ~line 120)
- Test: `packages/ui/src/derive.test.ts` (next to the `chartDays` test, ~line 124)

**Step 1: Write the failing test**

```ts
it('axisDays: five slots from day 1 until day 5, then the last five days (A1)', () => {
  expect(axisDays(1)).toEqual([1, 2, 3, 4, 5]);
  expect(axisDays(3)).toEqual([1, 2, 3, 4, 5]);
  expect(axisDays(5)).toEqual([1, 2, 3, 4, 5]);
  expect(axisDays(9)).toEqual([5, 6, 7, 8, 9]);
});
```

Add `axisDays` to the import list at the top of the test file.

**Step 2:** Run `npx jest --selectProjects ui -t axisDays`. Expected: FAIL, because `axisDays` is not exported.

**Step 3: Implement**

```ts
/** The chart's x axis (A1): five slots; until day 5 that's Day 1–5, with the days after today still to come. */
export const axisDays = (today: number, slots = 5): number[] => {
  const first = Math.max(1, today - slots + 1);
  return Array.from({ length: slots }, (_, i) => first + i);
};
```

**Step 4:** Run the same command. Expected: PASS.

**Step 5: Commit:** `feat(ui): axisDays for the chart's five-day axis`

### Task 2: HistoryChart draws the axis

**Files:**
- Modify: `packages/ui/src/daybook/HistoryChart.tsx` (column map, ~lines 181–256)
- Test: `packages/ui/src/daybook/HistoryChart.rn.test.tsx`

**Step 1: Write the failing tests**

```tsx
it('on day 1 the axis is Day 1–5, today at the left and the rest still to come (A1, A2)', () => {
  renderChart(1, { 1: answers[1] });
  for (const d of [1, 2, 3, 4, 5]) expect(screen.getByText(`DAY ${d}`)).toBeTruthy();
  expect(screen.getByLabelText('Today: show answers')).toBeTruthy();
  // Future days are labels, not buttons, and never read as "no check-in".
  expect(screen.queryByLabelText(/Day [2-5]:/)).toBeNull();
  expect(screen.queryByTestId('ring-2')).toBeNull();
});

it('after day 5 the axis is the last five days, all of them past or today', () => {
  renderChart(9, {});
  for (const d of [5, 6, 7, 8]) expect(screen.getByLabelText(`Day ${d}: no check-in`)).toBeTruthy();
  expect(screen.getByLabelText('Today: no check-in')).toBeTruthy();
});
```

Update the existing assertions that depend on the "TODAY" column label (the test at line 42 counts `getAllByText('TODAY')`) to match the Q2 answer. With the recommended answer, the column shows `DAY 3` plus `today`, and the details header still reads `TODAY`.

**Step 2:** Run `npx jest --selectProjects ui-rn HistoryChart`. Expected: the new tests FAIL.

**Step 3: Implement**

- `const axis = axisDays(today);` Map over `axis` for the columns. Keep `days = chartDays(today)` for `unit`, `front` and `spokenSummary`.
- For a day after today, render a plain `View` in place of the `Pressable`, with the same `min-w-11 flex-1 items-center pb-1` classes. Put an empty `View` the height of the Svg (`h-[131px]`, which is BASELINE + 1; add a comment tying it to BASELINE) above the label, so the labels line up. Mark it `accessibilityElementsHidden` and `importantForAccessibility="no-hide-descendants"`, so VoiceOver skips the days still to come. Its label uses `text-mut-soft`.
- Label (per Q2, recommended): `DAY {d}` on every column, and a second line `today` (`font-sans-bold text-[9px] text-pine`) under today's. Keep the existing colours: the front day in pine, an empty day in mut-soft, otherwise mut.
- The baseline rule is unchanged; it already spans the full width.

**Step 4:** Run `npx jest --selectProjects ui-rn`. Expected: everything passes.

**Step 5: Commit:** `feat(ui): chart has a five-day axis from day 1, labelled by day`

### Task 3: Docs

- `docs/plans/2026-12-11-checkin-rating.md` D6: add the note "Revised Dec 18 (A1–A3): five-slot axis from day 1; days after today are labels only."
- Commit: `docs(plans): chart day axis A1–A3`

### Task 4: Verify

- `npm test`, `npm run typecheck` and `npm run build`, all passing.
- Simulator, day 1: the bar sits in the left slot, Day 2–5 are faint labels and "today" sits under DAY 1. If possible, use the switcher to check day 3 (bars at days 1–3, labels for days 4 and 5).
- Push to `feat/checkin-build`, so PR #4 picks it up.
