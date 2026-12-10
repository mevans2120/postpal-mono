import { screen, fireEvent } from '@testing-library/react-native';
import { avcUfe } from '@postpal/content';
import { renderWithStore } from '../test-utils';
import { Onboarding } from './Onboarding';

const patient = { firstName: 'Maya', procedureDate: '2027-02-12' };
const today = new Date(2027, 1, 8);
const mount = () =>
  renderWithStore(1, <Onboarding content={avcUfe} patient={patient} today={today} />, { onboarding: true });
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('Onboarding', () => {
  it('welcome: clinic eyebrow, filled hero, step 1 of 3', () => {
    mount();
    expect(screen.getByText('ADVANCED VASCULAR CENTERS')).toBeTruthy();
    expect(screen.getByText('Hi Maya. Your clinic set up PostPal for your procedure on February 12.')).toBeTruthy();
    expect(screen.getByLabelText('Step 1 of 3')).toBeTruthy();
  });

  it('details: shows procedure, date with countdown, and clinic', () => {
    mount();
    press('Continue');
    expect(screen.getByText('Uterine fibroid embolization (UFE)')).toBeTruthy();
    expect(screen.getByText(/February 12/)).toBeTruthy();
    expect(screen.getByText('IN 4 DAYS')).toBeTruthy();
    expect(screen.getByText('Advanced Vascular Centers')).toBeTruthy();
  });

  it("No, something's wrong: swaps to the clinic note, flags, and Continue advances", () => {
    const store = mount();
    press('Continue');
    press("No, something's wrong");
    expect(store.getState().detailsFlagged).toBe(true);
    expect(screen.getByText('Let your clinic know.')).toBeTruthy();
    expect(screen.queryByText('IN 4 DAYS')).toBeNull();
    press('Continue');
    expect(screen.getByText('HOW IT WORKS')).toBeTruthy();
  });

  it('how it works lists the three points and hands off to the day-1 check-in', () => {
    const store = mount();
    press('Continue');
    press("Yes, that's right");
    expect(screen.getByText('Each morning, a one-tap check-in.')).toBeTruthy();
    expect(screen.getByLabelText('Step 3 of 3')).toBeTruthy();
    press('Go to my Daybook');
    expect(store.getState()).toMatchObject({ phase: 'checkin', day: 1 });
  });

  it('no clinic-contact action anywhere in the flow', () => {
    mount();
    for (const cta of ['Continue', "Yes, that's right"]) {
      expect(screen.queryByText(/call/i)).toBeNull();
      press(cta);
    }
    expect(screen.queryByText(/call/i)).toBeNull();
  });
});
