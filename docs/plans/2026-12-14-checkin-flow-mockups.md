# Check-in Flow Mockups Plan

**Goal:** Storyboard two patients through the symptoms-only check-in over several days: (1) a **happy path**, where every answer sits inside the usual range, and (2) a **call-the-clinic path**, where she reports a lump at the puncture site (a call trigger in AVC's own discharge packet) and the app points her to her clinic. The mockups should show how the check-in, today's page and the chart feel day after day, not just one screen at a time.

**Output:** one static HTML page, `docs/design/checkin-rating-concepts-121126/checkin-flows.html`. It's made by the existing concept generator (`gen_concepts.py` in the session scratchpad), with the same house tokens, phone frame and components as `checkin-symptoms-only.html`. It's a design mockup only; no app code changes.

---

## Decisions to confirm

| # | Question | Proposed |
|---|---|---|
| M1 | **Which days?** The clinic content covers days 1, 3, 5, 10 and 20 only. | **Days 1–5 in a row.** Days 1, 3 and 5 use real content; days 2 and 4 use placeholder copy, labelled "PLACEHOLDER COPY" like the earlier day-2 mock. Alternative: days 1, 3, 5 only (all real content, but gaps between days). |
| M2 | **Which chart?** (D7 in the build plan is still open.) | **A toggle at the top of the page switches every chart between A (dots on a line) and B (bars)**, so you can judge both across a whole week rather than on one screen. |
| M3 | **What does "call the doctor" look like?** Today the app deliberately has **no call button** (InterpreterSheet "deviation #3"): the app says "Call today" in words, and the only escalation control is the 911 line. | **Mock it as the app works today**, and add one **alternative frame** with a "Call Carrie" button on the interpreter sheet, clearly labelled as a proposal, so you can decide whether deviation #3 still holds. |

---

## The two stories

Answers use the four levels (None, Mild, Moderate, Severe, or Skip), except the **puncture site**, which has its own answers: Looks fine / A bruise / Swelling or a lump / Bleeding or oozing (build plan D8, from the clinic packet). The "usual range" values are the build plan's **placeholders**; the page says so.

Questions per day (build plan D9):

| Day | Asks about |
|---|---|
| 1 | cramping · fever or chills · nausea · tiredness · puncture site |
| 2 *(placeholder)* | cramping · fever or chills · nausea · tiredness · puncture site · constipation |
| 3 | cramping · fever or chills · nausea · tiredness · puncture site · constipation |
| 4 *(placeholder)* | cramping · fever or chills · tiredness · constipation |
| 5 | cramping · fever or chills · tiredness · discharge · constipation |

### Flow 1: Happy path ("everything inside the usual range")

| Day | Answers | What she sees |
|---|---|---|
| 1 | cramping Severe · fever Mild · nausea Moderate · tiredness Moderate · site **A bruise** | All usual for day 1; a bruise is expected. Answers card, no flag. |
| 2 | Moderate · Mild · Mild · Moderate · site A bruise · constipation Mild | Chart appears (2 days), no flag. |
| 3 | Mild · Mild · None · Moderate · site Looks fine · constipation Mild | Chart of 3 days, lower. No flag. |
| 4 | Mild · None · Mild · None | No flag. |
| 5 | Mild · None · Mild · discharge Mild · constipation None | Chart of 5 days, visibly lower. No flag. |

The point to show: on a good run the app stays quiet. No flags or warnings, just her answers and the day's reading.

### Flow 2: Call the clinic ("a lump at the puncture site")

| Day | Answers | What she sees |
|---|---|---|
| 1 | Same as Flow 1, site **A bruise** | All usual. |
| 2 | Moderate · Mild · Mild · Moderate · site **Swelling or a lump** · constipation Mild | **The call line, above everything else:** "Swelling or a lump at the puncture site." Then the clinic's instruction ("Your clinic asks you to call if a lump builds up under the skin at or near the puncture site.") and "Call Carrie, PA-C today." The chart shows the day taller (a call answer adds 3 to the day). Tapping day 2 shows the answer in clay. |
| 3 | Mild · Mild · None · Moderate · site **A bruise** · constipation Moderate | After the call, the site reads as a bruise again. No call line; everything is inside the range. The chart steps back down. |
| 4 | Mild · None · Mild · Mild | No flag. |
| 5 | Mild · None · Mild · discharge Mild · constipation Mild | No flag. The chart shows the one tall day (2) and a calm week around it. |

The points to show:
- How the call line reads in context, and whether words alone are clear enough without a call button (M3).
- That the line comes straight from the clinic's own instruction, not from the app judging her.
- That the next day goes back to quiet: one flag on the day it happened, not a lasting warning.
- That the chart only shows what she reported. It never says "worse".

**Optional second trigger:** to also show the range-based flag inside this flow, day 5's fever could be Mild (outside day 5's 0–0), which opens the real day-5 "Warm / feverish" sheet. Proposed: **leave it out** and keep one clear story. The happy path and the existing concepts already show range flags.

---

## Page layout

- **Header:** title, a one-line summary of the two stories, the A/B chart toggle (M2), and a note that ranges and days 2 and 4 are placeholders.
- **One section per flow.** Each day is one row with a day label and a short caption: what she answered and what the app did.
- **Frames per row:**
  - **Day 1:** all four check-in screens once (in Flow 1 only, since they're identical in Flow 2), then today's page.
  - **Days 2–5:** one check-in frame (the last question, with its carry-forward pill) and today's page.
  - **Flagged day (Flow 2, day 2):** today's page with the call line, a second frame scrolled to show the chart with day 2's answers open, and the day-2 check-in frame on the puncture-site question with "Swelling or a lump" selected.
  - **M3 alternative:** one extra frame after day 2 showing the same call line with a "Call Carrie" button, labelled "PROPOSAL, not current behaviour".
- **Charts:** tapping a day shows its answers, as in the symptoms-only concept, and the selection works in every chart on the page.
- **Size:** about 14 frames in Flow 1 and about 13 in Flow 2. Rows scroll sideways like the earlier concept pages.

---

## Steps

1. Add the two stories' answer data and placeholder ranges for days 2 and 4 to the generator, alongside the existing `HIST`/`RANGES` data.
2. Factor the symptoms-only pieces into reusable functions: the check-in screen, today's page (answers card or chart, plus flags) and the chart with A/B marks.
3. Add the call-line component (heading, clinic note, "Call Carrie, PA-C today.") and the choice-symptom check-in screen (the puncture site's own answers).
4. Build `checkin-flows.html`: header and toggle, Flow 1 rows, Flow 2 rows, and the M3 proposal frame. The toggle and tap-for-details JS is shared.
5. Render it with headless Chrome. Check every frame for clipping and overflow, that the charts grow and shrink as the data says, and that the toggle works.
6. **Copy pass** with the no-assumptions rule: every caption and every line on screen states facts only.
7. Add a "Flows" entry to `checkin-rating-overview.md`, commit on `feat/checkin-rating`, and open the page for you.

## Not in scope

- Any app code. This only feeds the build plan (`2026-12-11-checkin-rating.md`).
- Writing real day-2 or day-4 content, or real ranges. Those come from the clinic.
