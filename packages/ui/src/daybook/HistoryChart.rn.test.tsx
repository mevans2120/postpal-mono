import { screen, fireEvent, within } from '@testing-library/react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { avcUfe } from '@postpal/content';
import { colors } from '../../tokens';
import { MIN_CHART_UNITS, symptomLoad, symptomsByDayFrom } from '../derive';
import type { DayAnswers } from '../store';
import { renderWithStore } from '../test-utils';
import { HistoryChart, stackBlocks, chartUnit, PLOT_HEIGHT, BASELINE } from './HistoryChart';

const answers: Record<number, DayAnswers> = {
  1: { symptoms: { cramping: 2, fever: 0, nausea: 3, tiredness: null } },
  2: { symptoms: { cramping: 1, fever: 1, nausea: 0, tiredness: 2 } },
  3: { symptoms: { cramping: 3, fever: 1, nausea: null, tiredness: 3 } }
};

const symptomsByDay = symptomsByDayFrom(avcUfe);
const renderChart = (today = 3, initialAnswers: Record<number, DayAnswers> = answers) =>
  renderWithStore(today, <HistoryChart content={avcUfe} />, { initialAnswers, symptomsByDay });

/** react-native-svg's Rect is a library host component with no role; find blocks by testID. */
const opacityOf = (testID: string): unknown => screen.getByTestId(testID).props.opacity;

/** A symptom row: labelled by the symptom, hinted with what a tap does. */
const ROW_HINT = 'Follows it across the days';
const row = (label: string) => screen.getByLabelText(label, { exact: true });
/** The nearest host (native) ancestor: what a row and its under-row lines share. */
const hostParent = (node: ReactTestInstance): ReactTestInstance | null => {
  let up = node.parent;
  while (up && typeof up.type !== 'string') up = up.parent;
  return up;
};
const rowLabels = () => screen.queryAllByHintText(ROW_HINT).map((r) => r.props.accessibilityLabel as string);

describe('HistoryChart', () => {
  it('shows one tappable day per answered day, today selected with its answers', () => {
    renderChart();
    expect(screen.getByText('Your symptoms so far')).toBeTruthy();
    expect(screen.getByLabelText('Day 1: show answers')).toBeTruthy();
    expect(screen.getByLabelText('Day 2: show answers')).toBeTruthy();
    expect(screen.getByLabelText('Today: show answers')).toBeTruthy();
    expect(screen.getByLabelText('Today: show answers').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText('DAY 3')).toBeTruthy(); // today's column, by its number…
    expect(screen.getByText('today')).toBeTruthy(); // …marked today under it
    expect(screen.getByText('TODAY')).toBeTruthy(); // the details header
    expect(screen.getByText('skipped')).toBeTruthy(); // today's nausea
    expect(screen.getByText('Cramping')).toBeTruthy();
    expect(screen.getByText('Tap a symptom to follow it across the days.')).toBeTruthy();
    expect(screen.getByText("change today's answers →")).toBeTruthy();
  });

  it('on day 1 the axis is Day 1–5, today at the left and the rest still to come (A1, A2)', () => {
    renderChart(1, { 1: answers[1] });
    expect(screen.getByText('DAY 1')).toBeTruthy();
    for (const d of [2, 3, 4, 5]) {
      expect(screen.getByText(`DAY ${d}`, { includeHiddenElements: true })).toBeTruthy();
      expect(screen.queryByText(`DAY ${d}`)).toBeNull(); // hidden from VoiceOver
    }
    expect(screen.getByLabelText('Today: show answers')).toBeTruthy();
    // Days still to come are labels, not buttons, and never read as "no check-in".
    expect(screen.queryByLabelText(/^Day [2-5]:/)).toBeNull();
    expect(screen.queryByTestId('ring-2')).toBeNull();
  });

  it('after day 5 the axis is the last five days, all of them past or today', () => {
    renderChart(9, {});
    for (const d of [5, 6, 7, 8]) expect(screen.getByLabelText(`Day ${d}: no check-in`)).toBeTruthy();
    expect(screen.getByLabelText('Today: no check-in')).toBeTruthy();
    expect(screen.queryByText('DAY 4')).toBeNull();
  });

  it('lists the day in its check-in order with the answer for each', () => {
    // Day 3's content asks cramping, fever, nausea, tiredness…; these answers were stored out of order.
    renderChart(3, { ...answers, 3: { symptoms: { tiredness: 3, nausea: null, cramping: 3, fever: 1, site: 2 } } });
    expect(rowLabels()).toEqual(['Cramping', 'Fever or chills', 'Nausea', 'Tiredness', 'Puncture site']);
    expect(screen.getByText('severe · more than usual')).toBeTruthy(); // cramping, above day 3's [1, 2]
    expect(screen.getByText('severe')).toBeTruthy(); // tiredness, inside day 3's [1, 3]
    expect(screen.getByText('mild')).toBeTruthy();
    expect(screen.getByText('skipped')).toBeTruthy();
    // a choice symptom shows its own answer
    expect(screen.getByText('swelling or a lump · call your clinic')).toBeTruthy();
    // Day 2 has no content, so its rows fall back to the order they were answered in.
    fireEvent.press(screen.getByLabelText('Day 2: show answers'));
    expect(rowLabels()).toEqual(['Cramping', 'Fever or chills', 'Nausea', 'Tiredness']);
  });

  it('tapping an earlier day shows that day, without a change link', () => {
    renderChart();
    fireEvent.press(screen.getByLabelText('Day 2: show answers'));
    expect(screen.getAllByText('DAY 2')).toHaveLength(2); // column label + details header
    expect(screen.getByLabelText('Day 2: show answers').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText('none')).toBeTruthy(); // day 2 nausea
    expect(screen.queryByText("change today's answers →")).toBeNull();
  });

  it("the change link reopens today's check-in", () => {
    const store = renderChart();
    fireEvent.press(screen.getByText("change today's answers →"));
    expect(store.getState()).toMatchObject({ phase: 'checkin', checkinStep: 0 });
  });

  it('has a spoken summary of what she reported each day', () => {
    renderChart();
    expect(
      screen.getByLabelText(
        'Your symptoms: day 1 moderate cramping, severe nausea (more than usual); day 2 mild cramping, mild fever or chills, moderate tiredness; today severe cramping (more than usual), mild fever or chills, severe tiredness'
      )
    ).toBeTruthy();
  });

  it('the spoken summary says when her clinic asks her to call', () => {
    renderChart(1, { 1: { symptoms: { cramping: 2, site: 2 } } });
    expect(
      screen.getByLabelText('Your symptoms: today moderate cramping, puncture site swelling or a lump (call your clinic)')
    ).toBeTruthy();
  });

  it('a row above the usual range says so, and its link opens what the clinic says (R3)', () => {
    const store = renderChart();
    const value = screen.getByText('severe · more than usual');
    expect(value.props.className).toContain('text-clay-deep');
    expect(value.props.className).toContain('font-sans-semibold');
    expect(screen.getAllByText('what your clinic says →')).toHaveLength(1); // fever and tiredness sit inside their ranges
    const link = screen.getByLabelText('What your clinic says about cramping');
    fireEvent.press(link);
    expect(store.getState().sheet).toEqual({ kind: 'interpreter', payload: { key: 'Cramping more' } });
    // the link is its own target: the row was not followed
    expect(row('Cramping').props.accessibilityState).toMatchObject({ selected: false });
    // tapping the row itself still follows the symptom
    fireEvent.press(row('Cramping'));
    expect(row('Cramping').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('the link is its own 44pt target below the row, not reaching into it', () => {
    renderChart();
    const link = screen.getByLabelText('What your clinic says about cramping');
    // Real height rather than slop, and no negative margin pulling it up over the row.
    expect(link.props.className).toEqual(expect.stringContaining('min-h-11'));
    expect(link.props.className).toEqual(expect.stringContaining('justify-center'));
    expect(link.props.className).toEqual(expect.stringContaining('self-start'));
    expect(link.props.className).toEqual(expect.stringContaining('pl-[15px]'));
    expect(link.props.className).not.toMatch(/(^|\s)-m[ty]?-/);
    expect(link.props.hitSlop).toBeUndefined();
    // A sibling of the row, not nested in it, so neither target contains the other.
    const cramping = row('Cramping');
    expect(within(cramping).queryByText('what your clinic says →')).toBeNull();
    expect(hostParent(cramping) === hostParent(link)).toBe(true);
    expect(cramping.props.className).toContain('min-h-11');
    // The row sits its content low to read with the link; a row without one stays centred.
    expect(cramping.props.className).toContain('items-end');
    expect(row('Fever or chills').props.className).toContain('items-center');
  });

  it('a row above the range with no interpreter has no link', () => {
    renderChart(3, { 3: { symptoms: { cramping: 1, nausea: 3 } } }); // day 3 nausea usually 0–1, no interpreter
    expect(screen.getByText('severe · more than usual')).toBeTruthy();
    expect(screen.queryByText('what your clinic says →')).toBeNull();
  });

  it('a row below the usual range shows only the answer (R2)', () => {
    renderChart(1, { 1: { symptoms: { cramping: 1, fever: 0 } } }); // day 1 cramping usually 2–3
    expect(screen.getByText('mild')).toBeTruthy();
    expect(screen.getByText('none')).toBeTruthy();
    expect(screen.queryByText(/more than usual/)).toBeNull();
    expect(screen.queryByText('what your clinic says →')).toBeNull();
  });

  it("a call row shows the clinic's note under it and no contact name (R1)", () => {
    renderChart(1, { 1: { symptoms: { cramping: 2, site: 2 } } });
    const value = screen.getByText('swelling or a lump · call your clinic');
    expect(value.props.className).toContain('font-sans-bold');
    expect(value.props.className).toContain('text-clay-deep');
    expect(screen.getByText(avcUfe.symptoms!.site.options![2].note!)).toBeTruthy();
    expect(screen.queryByText(/Carrie/)).toBeNull();
    expect(screen.queryByText(new RegExp(avcUfe.meta.contactName))).toBeNull();
    // words only: no phone button (M3)
    expect(screen.queryByRole('button', { name: /^Call/ })).toBeNull();
  });

  it('a call answer without a note adds no empty line under the row', () => {
    const site = avcUfe.symptoms!.site;
    const options = site.options!.map((o, i) => (i === 2 ? { ...o, note: '' } : o));
    const content = { ...avcUfe, symptoms: { ...avcUfe.symptoms, site: { ...site, options } } };
    renderWithStore(1, <HistoryChart content={content} />, {
      initialAnswers: { 1: { symptoms: { site: 2 } } },
      symptomsByDay
    });
    expect(screen.getByText('swelling or a lump · call your clinic')).toBeTruthy();
    // The row's container holds the row alone: no empty Text after it.
    expect(hostParent(row('Puncture site'))?.children).toHaveLength(1);
  });

  it("an earlier day in front shows that day's flags and links", () => {
    const store = renderChart();
    fireEvent.press(screen.getByLabelText('Day 1: show answers'));
    expect(screen.getByText('severe · more than usual')).toBeTruthy(); // day 1 nausea, above [0, 2]
    expect(screen.getByText('moderate')).toBeTruthy(); // day 1 cramping, inside [2, 3]
    fireEvent.press(screen.getByLabelText('What your clinic says about nausea'));
    expect(store.getState().sheet).toEqual({ kind: 'interpreter', payload: { key: 'Nausea' } });
  });

  it('each row reads its answer to VoiceOver', () => {
    renderChart();
    expect(row('Cramping').props.accessibilityHint).toBe(ROW_HINT);
    expect(row('Cramping').props.accessibilityValue).toEqual({ text: 'severe, more than usual' });
    expect(row('Nausea').props.accessibilityValue).toEqual({ text: 'skipped' });
  });

  it('day 1 shows one column, and no follow hint until there are two checked-in days', () => {
    renderChart(1, { 1: answers[1] });
    expect(screen.getAllByLabelText(/: (show answers|no check-in)$/)).toHaveLength(1);
    expect(screen.getByLabelText('Today: show answers')).toBeTruthy();
    expect(screen.queryByText('Tap a symptom to follow it across the days.')).toBeNull();
    expect(screen.getByText("change today's answers →")).toBeTruthy();
  });

  it('the follow hint counts checked-in days, not columns', () => {
    renderChart(4, { 4: answers[3] }); // days 1–3 are empty slots
    expect(screen.queryByText('Tap a symptom to follow it across the days.')).toBeNull();
  });

  it("today's note renders as literal text, never parsed as markup", () => {
    renderChart(1, { 1: { ...answers[1], note: '<b>evil</b>' } });
    expect(screen.getByText('<b>evil</b>')).toBeTruthy();
  });

  it('a day with nothing reported reads "nothing reported" and shows a stub', () => {
    renderChart(2, { 1: answers[1], 2: { symptoms: { cramping: 0, nausea: null } } });
    expect(screen.getByLabelText(/; today nothing reported$/)).toBeTruthy();
    expect(screen.getByTestId('stub-2')).toBeTruthy();
    expect(screen.queryByTestId('stub-1')).toBeNull();
  });

  it('stacks one block per reported symptom, in catalogue order', () => {
    renderChart();
    expect(screen.getByTestId('block-1-cramping')).toBeTruthy();
    expect(screen.getByTestId('block-1-nausea')).toBeTruthy();
    expect(screen.queryByTestId('block-1-fever')).toBeNull(); // None
    expect(screen.queryByTestId('block-1-tiredness')).toBeNull(); // skipped
    // cramping is first in the catalogue, so it sits at the bottom (largest y)
    expect(screen.getByTestId('block-1-cramping').props.y).toBeGreaterThan(screen.getByTestId('block-1-nausea').props.y);
  });

  it('a call answer gets an ink outline', () => {
    renderChart(2, { 1: answers[1], 2: { symptoms: { site: 2 } } }); // Swelling or a lump
    expect(screen.getByTestId('block-2-site').props.strokeWidth).toBe(1.5);
    expect(screen.getByTestId('block-1-cramping').props.strokeWidth).toBeUndefined();
  });

  it('a day with no check-in is an empty slot that says so when tapped (S2)', () => {
    renderChart(4, { 1: answers[1], 2: answers[2], 4: answers[3] });
    expect(screen.getByTestId('ring-3')).toBeTruthy();
    expect(screen.queryByLabelText('Day 3: show answers')).toBeNull();
    expect(screen.getByLabelText(/; day 3 no check-in; /)).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Day 3: no check-in'));
    expect(screen.getByText('No check-in this day.')).toBeTruthy();
    expect(screen.queryByText('Tap a symptom to follow it across the days.')).toBeNull();
    expect(screen.queryByText("change today's answers →")).toBeNull();
    expect(rowLabels()).toEqual([]);
    expect(screen.queryByText(/missed/i)).toBeNull();
  });

  it('the day in front is full colour and other days are softened', () => {
    renderChart();
    expect(opacityOf('block-3-cramping')).toBe(1);
    expect(opacityOf('block-2-cramping')).toBe(0.32);
    fireEvent.press(screen.getByLabelText('Day 2: show answers'));
    expect(opacityOf('block-2-cramping')).toBe(1);
    expect(opacityOf('block-2-tiredness')).toBe(1);
    expect(opacityOf('block-3-cramping')).toBe(0.32);
  });

  it('tapping a symptom row follows it across days', () => {
    renderChart();
    fireEvent.press(row('Tiredness'));
    expect(row('Tiredness').props.accessibilityState).toMatchObject({ selected: true });
    expect(opacityOf('block-2-tiredness')).toBe(1);
    expect(opacityOf('block-3-tiredness')).toBe(1);
    expect(opacityOf('block-3-cramping')).toBe(0.14);
    expect(opacityOf('block-1-cramping')).toBe(0.14);
    fireEvent.press(row('Tiredness'));
    expect(opacityOf('block-3-cramping')).toBe(1);
    expect(opacityOf('block-2-tiredness')).toBe(0.32);
  });

  it('tapping a day stops following the symptom', () => {
    renderChart(4, { 1: answers[1], 2: answers[2], 4: answers[3] });
    fireEvent.press(row('Tiredness'));
    expect(opacityOf('block-4-cramping')).toBe(0.14);
    fireEvent.press(screen.getByLabelText('Day 3: no check-in'));
    // Day 3 is in front with no blocks; every other day is softened, the followed symptom included.
    expect(opacityOf('block-4-tiredness')).toBe(0.32);
    expect(opacityOf('block-4-cramping')).toBe(0.32);
    fireEvent.press(screen.getByLabelText('Today: show answers'));
    expect(opacityOf('block-4-cramping')).toBe(1);
    expect(opacityOf('block-4-tiredness')).toBe(1);
    expect(opacityOf('block-2-tiredness')).toBe(0.32);
    expect(opacityOf('block-1-cramping')).toBe(0.32);
  });

  it('the empty-slot ring uses the strong line colour so it shows on white', () => {
    renderChart(4, { 1: answers[1], 2: answers[2], 4: answers[3] });
    // react-native-svg hands the host an opaque ARGB integer for a colour prop.
    const argb = parseInt(`ff${colors['line-strong'].slice(1)}`, 16);
    expect(screen.getByTestId('ring-3').props.stroke).toMatchObject({ payload: argb });
  });

  it("the call outline is inset so its stroke isn't clipped by the Svg", () => {
    renderChart(2, { 1: answers[1], 2: { symptoms: { site: 2 } } });
    const call = screen.getByTestId('block-2-site').props;
    expect(call.x).toBe(0.75);
    expect(call.width).toBe(30 - 1.5);
    const plain = stackBlocks([{ id: 'site', units: 3, call: true }], chartUnit(Math.max(symptomLoad(answers[1], avcUfe.symptoms!), 3)))[0];
    expect(call.y).toBeCloseTo(plain.y + 0.75);
    expect(call.height).toBeCloseTo(plain.height - 1.5);
  });
});

describe('chart geometry', () => {
  it('scales to the busiest day shown, never below MIN_CHART_UNITS', () => {
    expect(chartUnit(2)).toBe(PLOT_HEIGHT / MIN_CHART_UNITS);
    expect(chartUnit(10)).toBe(PLOT_HEIGHT / 10);
  });

  it('stacks blocks bottom first with a 2px gap, and the tallest day fits the plot', () => {
    const unit = chartUnit(10);
    const blocks = stackBlocks(
      [{ id: 'a', units: 3, call: false }, { id: 'b', units: 7, call: true }],
      unit
    );
    expect(blocks[0]).toMatchObject({ id: 'a', height: 3 * unit - 2 });
    expect(blocks[0].y + blocks[0].height).toBeCloseTo(BASELINE - 1);
    expect(blocks[1].y + blocks[1].height).toBeCloseTo(blocks[0].y - 2);
    expect(blocks[1].call).toBe(true);
    expect(blocks[1].y).toBeGreaterThanOrEqual(BASELINE - PLOT_HEIGHT);
  });
});
