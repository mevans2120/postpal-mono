import { screen, fireEvent } from '@testing-library/react-native';
import { avcUfe, getDay } from '@postpal/content';
import { renderWithStore } from '../test-utils';
import { deriveDayView } from '../derive';
import { TodayPage } from './TodayPage';

// With no symptomsByDay the store opens straight on the 'page' phase (D5), so
// TodayPage renders without driving a check-in first.
describe('TodayPage', () => {
  it('renders the full page on day 5: hero, four chapters, BACK/NOT YET, and the meds line; "open" opens the med rail', () => {
    const day5 = getDay(avcUfe, 5);
    const store = renderWithStore(5, <TodayPage day={day5} />);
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

    renderWithStore(1, <TodayPage day={day1} />);

    expect(screen.queryByText('BACK')).toBeNull();
    expect(screen.getByText('NOT YET')).toBeTruthy();
  });

  it('day 20: the meds chapter and the NOT YET row are absent (day-20.ts meds and notYet are null)', () => {
    const day20 = getDay(avcUfe, 20);
    expect(day20.meds).toBeNull();
    expect(day20.notYet).toBeNull();

    renderWithStore(20, <TodayPage day={day20} />);

    expect(screen.queryByText('Your medicines today')).toBeNull();
    expect(screen.queryByText('NOT YET')).toBeNull();
    // BACK is present on day 20 ("everything ✓ — all restrictions cleared on day 14")
    expect(screen.getByText('BACK')).toBeTruthy();
    expect(screen.getByText(day20.back!)).toBeTruthy();
  });
});
