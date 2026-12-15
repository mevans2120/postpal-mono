import { screen, fireEvent } from '@testing-library/react-native';
import { avcUfe, getDay } from '@postpal/content';
import { renderWithStore } from '../test-utils';
import { FACE_LABELS } from '../primitives/faces';
import { CheckIn } from './CheckIn';

describe('CheckIn', () => {
  it('renders five faces, each reachable by its FACE_LABELS accessibility label', () => {
    renderWithStore(1, <CheckIn day={getDay(avcUfe, 1)} />);
    expect(screen.getAllByRole('button')).toHaveLength(5);
    for (const label of FACE_LABELS) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
  });

  // Interim (Task 5): the store has no face any more; a tap skips the step.
  // Task 6 rewrites this view and these tests.
  it('pressing a face skips the only symptom and lands on the page', () => {
    const store = renderWithStore(1, <CheckIn day={getDay(avcUfe, 1)} />, { symptomsByDay: { 1: ['cramping'] } });
    fireEvent.press(screen.getByLabelText('an okay day'));
    expect(store.getState().phase).toBe('page');
    expect(store.getState().answers[1]).toEqual({ symptoms: { cramping: null } });
  });

  it('calm budget — no note-taking UI competes with the face ask', () => {
    renderWithStore(1, <CheckIn day={getDay(avcUfe, 1)} />);
    expect(screen.queryByText('ANYTHING TO NOTE TODAY?')).toBeNull();
    expect(screen.queryByText('Nothing new')).toBeNull();
  });
});
