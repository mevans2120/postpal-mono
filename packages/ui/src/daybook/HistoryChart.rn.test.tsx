import { screen, fireEvent } from '@testing-library/react-native';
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

describe('HistoryChart', () => {
  it('shows one tappable day per answered day, today selected with its answers', () => {
    renderChart();
    expect(screen.getByText('Your symptoms so far')).toBeTruthy();
    expect(screen.getByLabelText('Day 1: show answers')).toBeTruthy();
    expect(screen.getByLabelText('Day 2: show answers')).toBeTruthy();
    expect(screen.getByLabelText('Today: show answers')).toBeTruthy();
    expect(screen.getByLabelText('Today: show answers').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getAllByText('TODAY').length).toBeGreaterThanOrEqual(2); // column label + details header
    expect(screen.getByText('Skipped')).toBeTruthy(); // today's nausea
    expect(screen.getByText('Cramping')).toBeTruthy();
    expect(screen.getByText('Tap a symptom to follow it across the days.')).toBeTruthy();
    expect(screen.getByText("change today's answers →")).toBeTruthy();
  });

  it('lists the day in its check-in order with the answer for each', () => {
    // Day 3's content asks cramping, fever, nausea, tiredness…; these answers were stored out of order.
    renderChart(3, { ...answers, 3: { symptoms: { tiredness: 3, nausea: null, cramping: 3, fever: 1, site: 2 } } });
    const rowLabels = () =>
      screen.getAllByLabelText(/: follow across days$/).map((r) => r.props.accessibilityLabel as string);
    expect(rowLabels()).toEqual([
      'Cramping: follow across days',
      'Fever or chills: follow across days',
      'Nausea: follow across days',
      'Tiredness: follow across days',
      'Puncture site: follow across days'
    ]);
    expect(screen.getAllByText('Severe')).toHaveLength(2);
    expect(screen.getByText('Mild')).toBeTruthy();
    expect(screen.getByText('Skipped')).toBeTruthy();
    expect(screen.getByText('Swelling or a lump')).toBeTruthy(); // a choice symptom shows its own answer
    // Day 2 has no content, so its rows fall back to the order they were answered in.
    fireEvent.press(screen.getByLabelText('Day 2: show answers'));
    expect(rowLabels()).toEqual([
      'Cramping: follow across days',
      'Fever or chills: follow across days',
      'Nausea: follow across days',
      'Tiredness: follow across days'
    ]);
  });

  it('tapping an earlier day shows that day, without a change link', () => {
    renderChart();
    fireEvent.press(screen.getByLabelText('Day 2: show answers'));
    expect(screen.getAllByText('DAY 2')).toHaveLength(2); // column label + details header
    expect(screen.getByLabelText('Day 2: show answers').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText('None')).toBeTruthy(); // day 2 nausea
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
        'Your symptoms: day 1 moderate cramping, severe nausea; day 2 mild cramping, mild fever or chills, moderate tiredness; today severe cramping, mild fever or chills, severe tiredness'
      )
    ).toBeTruthy();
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
    expect(screen.queryByLabelText(/follow across days/)).toBeNull();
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
    const row = screen.getByLabelText('Tiredness: follow across days');
    fireEvent.press(row);
    expect(screen.getByLabelText('Tiredness: follow across days').props.accessibilityState).toMatchObject({ selected: true });
    expect(opacityOf('block-2-tiredness')).toBe(1);
    expect(opacityOf('block-3-tiredness')).toBe(1);
    expect(opacityOf('block-3-cramping')).toBe(0.14);
    expect(opacityOf('block-1-cramping')).toBe(0.14);
    fireEvent.press(screen.getByLabelText('Tiredness: follow across days'));
    expect(opacityOf('block-3-cramping')).toBe(1);
    expect(opacityOf('block-2-tiredness')).toBe(0.32);
  });

  it('tapping a day stops following the symptom', () => {
    renderChart(4, { 1: answers[1], 2: answers[2], 4: answers[3] });
    fireEvent.press(screen.getByLabelText('Tiredness: follow across days'));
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
