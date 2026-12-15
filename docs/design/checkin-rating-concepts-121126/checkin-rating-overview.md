# Check-in rating — design concepts (Dec 11, 2026)

## Design challenge
The morning check-in asks one overall question (five faces), then leaves the lower half of the screen empty. Explore a rating section that lines up with the symptoms that are likely on that day and uses the screen better, without breaking the no-assumptions copy rule.

## Constraints carried in
- House tokens and type (Petrona + Albert Sans, clay/pine on paper). These concepts differ in **interaction model**, not brand.
- No assumptions: every symptom has a "None" answer, and the rating stays optional.
- "Benchmark against the range": feedback compares an answer with the clinic's usual range for that day ("usual for day 1"). It never judges her.
- **The ranges in the mockups are placeholders.** Real ranges must come from the clinic's protocol, like every other clinical claim in the app.

## Concept 1: Symptom ledger (data-dense)
Faces stay on top. Below them is one None–Severe row per likely symptom, with the usual range as a thin green underline and a check on each answer as she taps.
- **Strengths:** everything on one screen; fastest for someone who wants to log it all.
- **Tradeoffs:** five questions at once on the foggiest days; showing the range before she answers may sway the answer; the segment buttons are small.
- File: `checkin-rating-concept-1-symptom-ledger.html`

## Concept 2: One at a time (conversational)
The overall day first, then one screen per symptom. Each has four full-height answers described by what the symptom does to her day (the PRO-CTCAE approach). Each answer carries forward as a small receipt, and the flow ends on a summary card.
- **Strengths:** keeps the "one ask per screen" calm budget; the largest tap targets; the range shows only after she answers.
- **Tradeoffs:** five taps minimum instead of one; needs a "Nothing else today" exit.
- File: `checkin-rating-concept-2-one-at-a-time.html`

## Concept 3: Recovery tracks (the stretch)
One small chart per symptom: the usual range across days 1–20 as a shaded band, with today's column of tap points.
- **Strengths:** the most information on screen; whether an answer is typical is visible without any copy; could double as a history view.
- **Tradeoffs:** the most effort to read, especially in the first days; tap points are below a comfortable touch size; needs a version for screen readers; drops the overall faces question.
- File: `checkin-rating-concept-3-recovery-tracks.html`

## Recommendation
Concept 2, or a hybrid: concept 2's one-at-a-time flow on days 1–3, switching to concept 1's single-screen ledger from day 5, once she's less foggy and already knows the questions.

## Open questions
- Which symptoms per day? The likely set should come from the clinic content (`days/*.ts`), not be hard-coded.
- Where do the answers go? Today only the face is stored. Symptom ratings need a store field and a place on Carrie's record.
- Does "outside the usual range" link to the existing interpreter sheet for that symptom? (The mockups assume yes.)

## Concept 2b: One at a time, revised (chosen direction)
Concept 2 with three changes from feedback:
- **Screen 1 asks how she's feeling overall.** "How are you feeling overall?" with the answers Good, Pretty good, Okay, Pretty hard and Hard, instead of "How does today feel?" with labels about the day.
- **The faces differ.** Good has closed happy eyes and an open grin; Pretty good has dot eyes and a gentle smile. Hard has worried brows and a deep frown; Pretty hard has a slight frown.
- **No summary screen.** The last answer goes straight to today's page. Her answers become the receipt at the top, and anything outside the usual range gets one clay line linking to what the clinic says.
- File: `checkin-rating-concept-2b-one-at-a-time-revised.html`
- **Check-in chart (from day 2):** "Your check-ins so far" replaces the receipt. It shows overall feeling as one line across the face scale, plus a symptom grid with the answer written in every cell and shaded on one clay ramp. Today's column is outlined in pine and serves as the receipt. It shows her own answers only, with no verdict or comparison. Day 1 keeps the plain receipt.
- **Simpler chart variants:** `checkin-chart-variants.html` has four versions: faces in a row, faces on a line, yesterday → today, and symptoms as dots.
- **Symptom cue:** `checkin-chart-symptom-cue.html` shows faces on a line with a halo (or dots) for how much she reported each day; tap a face to see that day's answers.

## Decision (Dec 11, 2026)
- **Check-in flow:** concept 2b. Overall feeling first, then one screen per symptom, then straight to today's page.
- **Chart from day 2:** faces on a line with the **halo** cue (`checkin-chart-symptom-cue.html`, option 1). Tapping a face shows that day's answers below the chart, and only today's can be changed.

## Revised decision (Dec 14, 2026): symptoms only
Agreed with Jay: no overall-feeling question and no faces. The check-in asks only about the day's likely symptoms (`checkin-symptoms-only.html`). From day 2 the chart shows how much she reported each day, with a tap for each day's answers. Chart form: decided Dec 14 as stacked bars in muted per-symptom colours (see below). This replaces the feeling step and the faces-with-halo chart above.

## Flows over five days (Dec 14, 2026)
`checkin-flows.html` shows the symptoms-only check-in over days 1–5 for two patients: a happy path that stays inside the usual range, and a call-the-clinic path with a lump at the puncture site on day 2 (a call trigger in AVC's UAE packet). A toggle switches every chart between bars and dots on a line, and frame 2d proposes a "Call Carrie, PA-C" button (declined Dec 15: no call button; the call line stays words only). Days 2 and 4, and every range, are placeholders.
- **Stacked bars:** `checkin-chart-stacked.html` shows Flow 2 day 5 as stacked bars: A (a validated colour per symptom, with a legend), A2 (tap a symptom to follow it across days), and B (one colour, blocks split by gaps).
- **Stacked bars, calm:** `checkin-chart-stacked-calm.html` drops the bright colours. E uses a muted per-symptom palette (validated) with labels beside today's bar. Today's blocks are labelled beside the bar; C uses two alternating clay tones, and D uses neutral blocks where a tapped symptom turns clay.
- **Stacked bars, muted (chosen):** `checkin-chart-stacked-final.html` keeps the muted per-symptom colours, drops the labels in the chart and the box around today. The day in front (today by default, or a tapped day) is in full colour; other days are softened.

## Days 6–20 (thinking, not in the build plan yet)
Storyboard: `checkin-later-days.html` (day 10; day 20 asking first whether the period has started, then how heavy, with charts A and B; a day-20 call for passed tissue; day 24 handing off to the existing Cycle 1 check-in; and skipped days as empty slots).

**Decided Dec 15:** chart A (the last 5 days, not the sideways scroll) and S2 (skipped days are empty slots in the last 5 calendar days).

**Revised Dec 15 after the first simulator walk** (`docs/plans/2026-12-15-checkin-landing-revisions.md`): the chart from day 1 replaces the answers card; flags sit in the chart rows and only for answers above the usual range; no "Call Carrie" box; a tapped answer fills with a ✓ before the check-in moves on.

Content exists for days 1, 3, 5, 10 and 20 only. The build plan gives days 10 and 20 a check-in (day 10: cramping, tiredness, discharge; day 20: cramping, discharge), but the storyboards stop at day 5.

1. **Which days ask.** Each content day's questions carry forward until the next content day: day 5's on days 5–9, day 10's on 10–19, day 20's from 20. She is asked every morning she opens the app, but the list shrinks, so a day-14 check-in is three taps.
2. **Questions retire and arrive.** The puncture site and nausea retire after day 3, constipation after day 5 (it follows the pain medicines), fever after day 5 unless the clinic wants it longer. Day 20 adds two symptoms from our own day-20 interpreter copy, both needing clinic sign-off:
   - **First period:** `Not yet` / `Started` / `Heavier than usual` / `Soaking a pad an hour` (call).
   - **Passed some tissue:** `No` / `Yes` (call: the interpreter already says "Call Carrie today either way").
3. **The seven-colour cap.** The catalogue would grow to nine. Symptoms that are never asked within the same five answered days can share a colour slot (site ↔ first period, nausea ↔ passed tissue). Content would name each symptom's slot, and a test would fail if two symptoms sharing a slot can ever appear in the same chart.
4. **The chart past day 5.** "Last 5 answered days" means day 20 shows days 16–20: small, quiet bars without the early peak. Options: keep it (simplest, and it's her recent days that matter); or let the chart scroll sideways with today at the right edge, so the whole recovery is one swipe back.
