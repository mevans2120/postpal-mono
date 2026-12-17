import { screen, fireEvent } from '@testing-library/react-native';
import type { DayContent } from '@postpal/content';
import { avcUfe, getDay } from '@postpal/content';
import { renderWithStore } from '../test-utils';
import { deriveDayView, symptomsByDayFrom } from '../derive';
import type { DayAnswers } from '../store';
import { TodayPage } from './TodayPage';

const symptomsByDay = symptomsByDayFrom(avcUfe);
const renderPage = (n: number, initialAnswers: Record<number, DayAnswers> = {}, day: DayContent = getDay(avcUfe, n)) =>
  renderWithStore(n, <TodayPage day={day} content={avcUfe} />, { symptomsByDay, initialAnswers });

const day1Answers: DayAnswers = { symptoms: { cramping: 2, fever: 0, nausea: 3, tiredness: null, site: 1 } };

// With no symptomsByDay the store opens straight on the 'page' phase (D5), so
// TodayPage renders without driving a check-in first.
describe('TodayPage', () => {
  it('renders the full page on day 5: hero, four chapters, BACK/NOT YET, and the meds line; "open" opens the med rail', () => {
    const day5 = getDay(avcUfe, 5);
    const store = renderWithStore(5, <TodayPage day={day5} content={avcUfe} />);
    expect(store.getState().phase).toBe('page');

    // hero; the face and note receipts are gone (D0, D1)
    expect(screen.getByText(day5.eyebrow)).toBeTruthy();
    expect(screen.queryByLabelText('Change how today feels')).toBeNull();
    expect(screen.queryByLabelText('Change what you noted')).toBeNull();

    // all four chapter headings
    expect(screen.getByText("What's typical today")).toBeTruthy();
    expect(screen.getByText('What you can do — and not yet')).toBeTruthy();
    expect(screen.getByText('Your medicines today')).toBeTruthy();
    expect(screen.getByText("What's ahead")).toBeTruthy();

    // BACK and NOT YET rows (both present on day 5)
    expect(screen.getByText('BACK')).toBeTruthy();
    expect(screen.getByText(day5.back!)).toBeTruthy();
    expect(screen.getByText('NOT YET')).toBeTruthy();

    // the meds chapter's line, computed the same way the component does
    const medsLine = deriveDayView(day5, 0).medsLine;
    expect(screen.getByText(medsLine!)).toBeTruthy();

    fireEvent.press(screen.getByLabelText("Open today's medicine rail"));
    expect(store.getState().sheet?.kind).toBe('medrail');
  });

  it('day 1: the BACK row is absent (day-01.ts back is null; notYet is not)', () => {
    const day1 = getDay(avcUfe, 1);
    expect(day1.back).toBeNull();
    expect(day1.notYet).not.toBeNull();

    renderWithStore(1, <TodayPage day={day1} content={avcUfe} />);

    expect(screen.queryByText('BACK')).toBeNull();
    expect(screen.getByText('NOT YET')).toBeTruthy();
  });

  it('day 20: the meds chapter and the NOT YET row are absent (day-20.ts meds and notYet are null)', () => {
    const day20 = getDay(avcUfe, 20);
    expect(day20.meds).toBeNull();
    expect(day20.notYet).toBeNull();

    renderWithStore(20, <TodayPage day={day20} content={avcUfe} />);

    expect(screen.queryByText('Your medicines today')).toBeNull();
    expect(screen.queryByText('NOT YET')).toBeNull();
    // BACK is present on day 20 ("everything ✓ — all restrictions cleared on day 14")
    expect(screen.getByText('BACK')).toBeTruthy();
    expect(screen.getByText(day20.back!)).toBeTruthy();
  });

  it("day 1 after a check-in shows the chart with one column, and its link reopens the check-in (R4)", () => {
    const store = renderPage(1, { 1: day1Answers });
    expect(screen.getByText('Your symptoms so far')).toBeTruthy();
    expect(screen.getAllByLabelText(/^(Today|Day \d+): (show answers|no check-in)$/)).toHaveLength(1);
    expect(screen.getByLabelText('Today: show answers')).toBeTruthy();
    expect(screen.getByText('Cramping')).toBeTruthy();
    expect(screen.getByText('moderate')).toBeTruthy(); // inside day 1's [2, 3]: no range text
    expect(screen.getByText('none')).toBeTruthy();
    expect(screen.getByText('severe · more than usual')).toBeTruthy(); // nausea, above day 1's [0, 2]
    expect(screen.getByText('skipped')).toBeTruthy();
    expect(screen.getByText('a bruise')).toBeTruthy();
    expect(screen.queryByText(/^Feeling/)).toBeNull();
    // the old answers card is gone
    expect(screen.queryByText('change →')).toBeNull();
    expect(screen.queryByText(/usual for day/)).toBeNull();

    fireEvent.press(screen.getByLabelText("Change today's answers"));
    expect(store.getState()).toMatchObject({ phase: 'checkin', checkinStep: 0 });
  });

  it('with earlier answered days the chart shows them too', () => {
    renderPage(3, { 1: day1Answers, 3: { symptoms: { cramping: 1, fever: 0, nausea: 0, tiredness: 1, site: 0, constipation: 0 } } });
    expect(screen.getByText('Your symptoms so far')).toBeTruthy();
    expect(screen.getByLabelText('Day 1: show answers')).toBeTruthy();
    expect(screen.getByLabelText('Day 2: no check-in')).toBeTruthy();
    expect(screen.queryByText('change →')).toBeNull();
  });

  it('a day without a check-in (D5) shows nothing: no chart, no flags and no note link', () => {
    const { checkin: _none, ...noCheckin } = getDay(avcUfe, 1);
    renderPage(1, {}, noCheckin as DayContent);
    expect(screen.queryByLabelText("Change today's answers")).toBeNull();
    expect(screen.queryByText('Your symptoms so far')).toBeNull();
    expect(screen.queryByText('Anything else today? Add a note')).toBeNull();
    expect(screen.queryByText(/more than usual|call your clinic/)).toBeNull();
  });

  it('a day without a check-in (D5) after answered days shows no chart', () => {
    const { checkin: _none, ...noCheckin } = getDay(avcUfe, 3);
    renderPage(3, { 1: day1Answers, 2: { symptoms: { cramping: 1 } } }, noCheckin as DayContent);
    expect(screen.queryByText('Your symptoms so far')).toBeNull();
    expect(screen.queryByLabelText("Change today's answers")).toBeNull();
  });

  it('a checked-in day with no other answered day in the last 5 still shows the chart', () => {
    renderPage(20, { 3: { symptoms: { cramping: 1 } }, 20: { symptoms: { cramping: 1, discharge: 0 } } });
    expect(screen.getByText('Your symptoms so far')).toBeTruthy();
    expect(screen.getByLabelText('Today: show answers')).toBeTruthy();
    expect(screen.queryByLabelText('Day 3: show answers')).toBeNull(); // outside chartDays(20)
    expect(screen.getByLabelText("Change today's answers")).toBeTruthy();
  });

  it('an answer above the range is flagged in its row, not a box, and its link opens the interpreter (R3)', () => {
    const store = renderPage(3, { 3: { symptoms: { cramping: 3, fever: 0, nausea: 0, tiredness: 1, site: 0, constipation: 0 } } });
    expect(screen.getByText('severe · more than usual')).toBeTruthy();
    expect(screen.getAllByText(/more than usual/)).toHaveLength(1);
    expect(screen.queryByText(/outside the usual range/)).toBeNull();
    expect(screen.queryByText(/What your clinic says/)).toBeNull(); // the old box copy
    fireEvent.press(screen.getByLabelText('What your clinic says about cramping'));
    expect(store.getState().sheet).toEqual({ kind: 'interpreter', payload: { key: 'Cramping more' } });
  });

  it('an above-range answer without an interpreter is the row alone, with no link', () => {
    renderPage(3, { 3: { symptoms: { cramping: 1, fever: 0, nausea: 3, tiredness: 1, site: 0, constipation: 0 } } });
    expect(screen.getByText('severe · more than usual')).toBeTruthy();
    expect(screen.queryByText('what your clinic says →')).toBeNull();
  });

  it('no flag when the day has no usual ranges', () => {
    const day1 = getDay(avcUfe, 1);
    const noUsual = { ...day1, checkin: { symptoms: day1.checkin!.symptoms.map(({ usual: _u, ...s }) => s) } };
    // TodayPage gets the stripped day; the chart reads the day's ranges from content, so strip them there too.
    const content = { ...avcUfe, days: { ...avcUfe.days, 1: noUsual } };
    renderWithStore(1, <TodayPage day={noUsual} content={content} />, { symptomsByDay, initialAnswers: { 1: day1Answers } });
    expect(screen.getByText('moderate')).toBeTruthy();
    expect(screen.getByText('severe')).toBeTruthy();
    expect(screen.queryByText(/more than usual|usual for day|outside the usual/)).toBeNull();
  });

  it('a None answer below the usual range reads "none" and raises no flag', () => {
    // Day 1 cramping usually sits at 2–3; reporting none is not something to flag.
    renderPage(1, { 1: { symptoms: { cramping: 0 } } });
    expect(screen.getByText('none')).toBeTruthy();
    expect(screen.queryByText(/more than usual/)).toBeNull();
  });

  it('a Mild answer below the usual range reads "mild" and raises no flag (R2)', () => {
    // Day 1 cramping usually sits at 2–3; less than usual is never flagged.
    renderPage(1, { 1: { symptoms: { cramping: 1 } } });
    expect(screen.getByText('mild')).toBeTruthy();
    expect(screen.queryByText(/more than usual/)).toBeNull();
  });

  it("a lump at the puncture site is a row with the clinic's note under it; no call box, no contact name (R1)", () => {
    renderPage(1, { 1: { symptoms: { ...day1Answers.symptoms, site: 2 } } });
    expect(screen.getByText('swelling or a lump · call your clinic')).toBeTruthy();
    expect(screen.getByText('swelling or a lump · call your clinic').props.className).toContain('text-clay-deep');
    expect(screen.getByText(/lump builds up under the skin/)).toBeTruthy();
    expect(screen.queryByText('Swelling or a lump at the puncture site.')).toBeNull();
    // Day 1's own reading copy names Carrie, PA-C; no call line does.
    expect(screen.queryByText(/Call Carrie/)).toBeNull();
    expect(screen.queryByText(`Call ${avcUfe.meta.contactName} today.`)).toBeNull();
    expect(screen.queryByLabelText(/Call Carrie/)).toBeNull();
    // words only: no phone button (M3)
    expect(screen.queryByRole('button', { name: /^Call/ })).toBeNull();
  });

  it("the note is a link under today's answers, not a step; saving shows it as a row with edit", () => {
    const store = renderPage(1, { 1: day1Answers });
    expect(screen.queryByLabelText('Your note')).toBeNull();
    fireEvent.press(screen.getByText('Anything else today? Add a note'));
    fireEvent.changeText(screen.getByLabelText('Your note'), 'sore shoulder');
    fireEvent.press(screen.getByLabelText('note it'));
    expect(store.getState().answers[1].note).toBe('sore shoulder');
    expect(screen.getByText('Note')).toBeTruthy();
    expect(screen.getByText('sore shoulder')).toBeTruthy();
    expect(screen.getByLabelText('Edit your note')).toBeTruthy();
    expect(screen.queryByText('Anything else today? Add a note')).toBeNull();
  });

  it('the note link sits under the chart when today is in front', () => {
    renderPage(3, { 1: day1Answers, 3: { symptoms: { cramping: 1 } } });
    expect(screen.getByText('Anything else today? Add a note')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Day 1: show answers'));
    expect(screen.queryByText('Anything else today? Add a note')).toBeNull();
  });

  it('a user-entered note renders as literal text, never parsed as markup', () => {
    renderPage(1, { 1: { ...day1Answers, note: '<b>evil</b>' } });
    expect(screen.getByText('<b>evil</b>')).toBeTruthy();
  });

  it("an earlier day's note shows in the chart details (no edit) and the spoken summary, as literal text", () => {
    renderPage(3, { 1: { ...day1Answers, note: '<b>evil</b>' }, 3: { symptoms: { cramping: 1 } } });
    expect(screen.getByLabelText(/day 1 .*note: <b>evil<\/b>/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Day 1: show answers'));
    expect(screen.getByText('<b>evil</b>')).toBeTruthy();
    expect(screen.queryByLabelText('Edit your note')).toBeNull();
  });
});
