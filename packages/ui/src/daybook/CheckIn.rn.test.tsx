import { AccessibilityInfo } from 'react-native';
import { screen, fireEvent } from '@testing-library/react-native';
import { avcUfe, getDay } from '@postpal/content';
import { renderWithStore } from '../test-utils';
import { symptomsByDayFrom } from '../derive';
import { CheckIn } from './CheckIn';

const symptomsByDay = symptomsByDayFrom(avcUfe);

const renderDay1 = () =>
  renderWithStore(1, <CheckIn day={getDay(avcUfe, 1)} content={avcUfe} />, { symptomsByDay });

describe('CheckIn', () => {
  it('opens on the first symptom, with no feeling question or face picker', () => {
    renderDay1();
    expect(screen.getByText('Cramping today?')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Cramping today?' })).toBeTruthy();
    expect(screen.getByText('Pick the closest, or skip.')).toBeTruthy();
    expect(screen.getByText('DAY 1 · MORNING CHECK-IN · 1 OF 5')).toBeTruthy();
    expect(screen.queryByText(/feeling overall|today feel/i)).toBeNull();
    expect(screen.queryByLabelText('an okay day')).toBeNull();
    for (const l of ['None', 'Mild', 'Moderate', 'Severe']) expect(screen.getByText(l)).toBeTruthy();
    expect(screen.getByText("noticeable, doesn't get in the way")).toBeTruthy();
  });

  it('has no carry-forward pill on the first symptom', () => {
    renderDay1();
    expect(screen.queryByText(/^✓/)).toBeNull();
  });

  it('answering moves to the next symptom with the carry-forward pill', () => {
    const store = renderDay1();
    fireEvent.press(screen.getByText('Moderate'));
    expect(screen.getByText('Fever or chills today?')).toBeTruthy();
    expect(screen.getByText('DAY 1 · MORNING CHECK-IN · 2 OF 5')).toBeTruthy();
    expect(screen.getByText('✓ Cramping: moderate')).toBeTruthy();
    expect(store.getState().answers[1].symptoms.cramping).toBe(2);
  });

  it('the carry-forward pill is announced as the last answer', () => {
    renderDay1();
    fireEvent.press(screen.getByText('Moderate'));
    expect(screen.getByLabelText('Last answer: Cramping, moderate')).toBeTruthy();
  });

  it('a skip carries forward as skipped', () => {
    const store = renderDay1();
    fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.getByText('✓ Cramping: skipped')).toBeTruthy();
    expect(store.getState().answers[1].symptoms.cramping).toBeNull();
  });

  it('a choice symptom shows its own answers and stores the option index', () => {
    const store = renderDay1();
    for (const l of ['Moderate', 'None', 'Mild']) fireEvent.press(screen.getByText(l));
    fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.getByText('Puncture site today?')).toBeTruthy();
    for (const l of ['Looks fine', 'A bruise', 'Swelling or a lump', 'Bleeding or oozing']) {
      expect(screen.getByText(l)).toBeTruthy();
    }
    expect(screen.queryByText('Severe')).toBeNull();
    expect(screen.queryByText('not today')).toBeNull();
    fireEvent.press(screen.getByText('A bruise'));
    expect(store.getState().answers[1].symptoms.site).toBe(1);
  });

  it('rating the last symptom (or skipping it) leaves the check-in', () => {
    const store = renderDay1();
    for (const l of ['Moderate', 'None', 'Severe']) fireEvent.press(screen.getByText(l));
    fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(store.getState().phase).toBe('page');
    expect(store.getState().answers[1]).toEqual({
      symptoms: { cramping: 2, fever: 0, nausea: 3, tiredness: null, site: null }
    });
  });

  it('a previously chosen answer is preselected when she re-checks in', () => {
    const store = renderDay1();
    fireEvent.press(screen.getByText('Moderate'));
    store.getState().reopenCheckin();
    expect(screen.getByRole('button', { name: /^Moderate/ })).toHaveProp('accessibilityState', { selected: true });
    expect(screen.getByRole('button', { name: /^Mild/ })).toHaveProp('accessibilityState', { selected: false });
  });

  it('progress dots count the symptoms', () => {
    renderDay1();
    expect(screen.getAllByTestId('dot-on')).toHaveLength(1);
    expect(screen.getAllByTestId('dot')).toHaveLength(4);
    expect(screen.getByLabelText('Step 1 of 5')).toBeTruthy();
  });

  it('announces the question on step change, not on first mount', () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    announce.mockClear();
    try {
      renderDay1();
      expect(announce).not.toHaveBeenCalled();
      fireEvent.press(screen.getByText('Mild'));
      expect(announce).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenCalledWith('Fever or chills today?');
    } finally {
      announce.mockRestore();
    }
  });

  it('calm budget: no hero and no note-taking UI on the symptom screens', () => {
    renderDay1();
    expect(screen.queryByText(/Cramping is usually strongest/)).toBeNull();
    expect(screen.queryByText('ANYTHING TO NOTE TODAY?')).toBeNull();
    expect(screen.queryByText('Nothing new')).toBeNull();
  });
});
