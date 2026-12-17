import { screen, fireEvent } from '@testing-library/react-native';
import type { DayAnswers } from '../store';
import { renderWithStore } from '../test-utils';
import { NoteField, NoteRow } from './NoteField';

const renderField = (initialAnswers: Record<number, DayAnswers> = { 1: { symptoms: { cramping: 1 } } }) =>
  renderWithStore(1, <NoteField />, { initialAnswers });

const LINK = 'Anything else today? Add a note';

describe('NoteField', () => {
  it('starts as the quiet link; tapping it opens the input with its placeholder', () => {
    renderField();
    expect(screen.queryByLabelText('Your note')).toBeNull();
    fireEvent.press(screen.getByText(LINK));
    expect(screen.getByLabelText('Your note').props.placeholder).toBe('A few words is plenty');
  });

  it('Enter submits the note', () => {
    const store = renderField();
    fireEvent.press(screen.getByText(LINK));
    fireEvent.changeText(screen.getByLabelText('Your note'), 'sore shoulder');
    fireEvent(screen.getByLabelText('Your note'), 'submitEditing');
    expect(store.getState().answers[1].note).toBe('sore shoulder');
    expect(screen.getByText('sore shoulder')).toBeTruthy();
    expect(screen.queryByLabelText('Your note')).toBeNull();
  });

  it('back cancels without saving and clears the draft', () => {
    const store = renderField();
    fireEvent.press(screen.getByText(LINK));
    fireEvent.changeText(screen.getByLabelText('Your note'), 'half a thought');
    fireEvent.press(screen.getByLabelText('Cancel the note'));
    expect(store.getState().answers[1].note).toBeUndefined();
    expect(screen.getByText(LINK)).toBeTruthy();
    fireEvent.press(screen.getByText(LINK));
    expect(screen.getByLabelText('Your note').props.value).toBe('');
  });

  it('note it is disabled while the draft is empty or whitespace', () => {
    const store = renderField();
    fireEvent.press(screen.getByText(LINK));
    expect(screen.getByLabelText('note it')).toHaveProp('accessibilityState', { disabled: true });
    fireEvent.changeText(screen.getByLabelText('Your note'), '   ');
    expect(screen.getByLabelText('note it')).toHaveProp('accessibilityState', { disabled: true });
    fireEvent.press(screen.getByLabelText('note it'));
    fireEvent(screen.getByLabelText('Your note'), 'submitEditing');
    expect(store.getState().answers[1].note).toBeUndefined();
    expect(screen.getByLabelText('Your note')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Your note'), 'ok');
    expect(screen.getByLabelText('note it')).toHaveProp('accessibilityState', { disabled: false });
  });

  it('editing a saved note starts the input with the saved text', () => {
    const store = renderField({ 1: { symptoms: {}, note: 'sore shoulder' } });
    expect(screen.queryByText(LINK)).toBeNull();
    fireEvent.press(screen.getByLabelText('Edit your note'));
    expect(screen.getByLabelText('Your note').props.value).toBe('sore shoulder');
    fireEvent.changeText(screen.getByLabelText('Your note'), 'sore left shoulder');
    fireEvent.press(screen.getByLabelText('note it'));
    expect(store.getState().answers[1].note).toBe('sore left shoulder');
  });
  it('with a saved note, saving an empty draft deletes it', () => {
    const store = renderField({ 1: { symptoms: {}, note: 'sore shoulder' } });
    fireEvent.press(screen.getByLabelText('Edit your note'));
    fireEvent.changeText(screen.getByLabelText('Your note'), '  ');
    expect(screen.getByLabelText('note it')).toHaveProp('accessibilityState', { disabled: false });
    fireEvent.press(screen.getByLabelText('note it'));
    expect(store.getState().answers[1].note).toBeUndefined();
    expect(screen.queryByLabelText('Your note')).toBeNull();
    expect(screen.getByText(LINK)).toBeTruthy();
  });

  it('with no saved note, note it stays disabled while the draft is empty', () => {
    const store = renderField();
    fireEvent.press(screen.getByText(LINK));
    expect(screen.getByLabelText('note it')).toHaveProp('accessibilityState', { disabled: true });
    fireEvent.press(screen.getByLabelText('note it'));
    expect(store.getState().answers[1].note).toBeUndefined();
    expect(screen.getByLabelText('Your note')).toBeTruthy();
  });
});

describe('NoteRow', () => {
  it('without onEdit has no edit link', () => {
    renderWithStore(1, <NoteRow text="sore shoulder" />);
    expect(screen.getByText('Note')).toBeTruthy();
    expect(screen.getByText('sore shoulder')).toBeTruthy();
    expect(screen.queryByLabelText('Edit your note')).toBeNull();
  });
});
