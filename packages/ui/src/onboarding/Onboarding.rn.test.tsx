import { StrictMode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { avcUfe } from '@postpal/content';
import { createDaybookStore, DaybookStoreContext } from '../store';
import { renderWithStore } from '../test-utils';
import { Onboarding } from './Onboarding';

const patient = { firstName: 'Maya', procedureDate: '2027-02-12' };
const today = new Date(2027, 1, 8);
const mount = (p = patient) =>
  renderWithStore(1, <Onboarding content={avcUfe} patient={p} today={today} />, {
    onboarding: true,
    symptomsByDay: { 1: ['cramping'] } // day 1 has something to ask, so finishing opens the check-in
  });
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
    expect(screen.queryByRole('button', { name: "Yes, that's right" })).toBeNull();
    expect(screen.queryByRole('button', { name: "No, something's wrong" })).toBeNull();
    expect(screen.getByLabelText('Step 2 of 3')).toBeTruthy();
    press('Continue');
    expect(screen.getByText('HOW IT WORKS')).toBeTruthy();
  });

  it('how it works lists the three points and hands off to the day-1 check-in', () => {
    const store = mount();
    press('Continue');
    press("Yes, that's right");
    expect(screen.getByText('Each morning, a few questions about your symptoms.')).toBeTruthy();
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

  it('a past procedure date shows the date with no countdown', () => {
    mount({ firstName: 'Maya', procedureDate: '2027-02-01' });
    press('Continue');
    expect(screen.getByText('February 1')).toBeTruthy();
    expect(screen.queryByText(/·/)).toBeNull();
    expect(screen.queryByText(/TODAY|TOMORROW|IN \d+ DAYS/)).toBeNull();
  });

  it('announces the new hero on step change, not on first mount', () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    // jest-expo already mocks this as a shared jest.fn, so spyOn returns it
    // carrying earlier tests' calls; start from a clean slate.
    announce.mockClear();
    try {
      mount();
      expect(announce).not.toHaveBeenCalled();
      press('Continue');
      expect(announce).toHaveBeenCalledWith('Is this right?');
    } finally {
      announce.mockRestore();
    }
  });

  it("does not announce on first mount under StrictMode's double-invoked effects", () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    announce.mockClear();
    try {
      // StrictMode wraps the root, as an app's would. (Nested below the
      // provider, the test renderer didn't double-invoke the mount effect.)
      render(
        <StrictMode>
          <DaybookStoreContext.Provider value={createDaybookStore(1, { onboarding: true })}>
            <Onboarding content={avcUfe} patient={patient} today={today} />
          </DaybookStoreContext.Provider>
        </StrictMode>
      );
      expect(announce).not.toHaveBeenCalled();
      press('Continue');
      expect(announce).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenCalledWith('Is this right?');
    } finally {
      announce.mockRestore();
    }
  });
});
