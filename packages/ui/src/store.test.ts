import { createDaybookStore } from './store';

const opts = { symptomsByDay: { 3: ['cramping', 'fever'] } };
/** Every day the kept tests visit asks something, so each opens on the check-in. */
const everyDay = { symptomsByDay: { 1: ['cramping'], 3: ['cramping'], 5: ['cramping'], 10: ['cramping'] } };

describe('daybook store', () => {
  it('starts a fresh check-in on day 5', () => {
    const s = createDaybookStore(5, everyDay).getState();
    expect(s).toMatchObject({ day: 5, phase: 'checkin', checkinStep: 0, sheet: null });
  });
  it('steps through each symptom to the page, recording answers', () => {
    const s = createDaybookStore(3, opts);
    expect(s.getState()).toMatchObject({ phase: 'checkin', checkinStep: 0 });
    s.getState().rateSymptom(3);
    expect(s.getState().checkinStep).toBe(1);
    s.getState().rateSymptom(null);            // skip the last one
    expect(s.getState().phase).toBe('page');
    expect(s.getState().answers[3]).toEqual({ symptoms: { cramping: 3, fever: null } });
  });
  it('a day with no symptoms opens straight on the page', () => {
    expect(createDaybookStore(5, opts).getState().phase).toBe('page');
  });
  it('reopenCheckin returns to step 0 with answers kept', () => {
    const s = createDaybookStore(3, opts);
    s.getState().rateSymptom(2); s.getState().rateSymptom(1);
    s.getState().reopenCheckin();
    expect(s.getState()).toMatchObject({ phase: 'checkin', checkinStep: 0 });
    expect(s.getState().answers[3].symptoms.cramping).toBe(2);
  });
  it('reopenCheckin on a day with no symptoms stays on the page (D5)', () => {
    const s = createDaybookStore(5, opts);
    s.getState().reopenCheckin();
    expect(s.getState()).toMatchObject({ phase: 'page', checkinStep: 0 });
  });
  it('rateSymptom with no symptom at the step lands on the page and records nothing', () => {
    const s = createDaybookStore(5, opts);
    s.getState().rateSymptom(2);
    expect(s.getState().phase).toBe('page');
    expect(s.getState().answers).toEqual({});
  });
  it('answers survive switchDay and finishOnboarding; initialAnswers seed them', () => {
    const s = createDaybookStore(3, { ...opts, initialAnswers: { 1: { symptoms: { cramping: 2 } } } });
    s.getState().switchDay(5);
    s.getState().startOnboarding(); s.getState().finishOnboarding();
    expect(s.getState().answers[1].symptoms.cramping).toBe(2);
  });
  it('setNote stores a trimmed note on today, survives a re-check-in, and clears with an empty string', () => {
    const s = createDaybookStore(3, opts);
    s.getState().rateSymptom(1); s.getState().rateSymptom(0);
    s.getState().setNote('  sore shoulder from lying flat ');
    expect(s.getState().answers[3].note).toBe('sore shoulder from lying flat');
    s.getState().reopenCheckin(); s.getState().rateSymptom(2); s.getState().rateSymptom(0);
    expect(s.getState().answers[3].note).toBe('sore shoulder from lying flat');
    s.getState().setNote('');
    expect(s.getState().answers[3].note).toBeUndefined();
  });
  it('chips from the feel sheet open the interpreter; resolving just closes', () => {
    const s = createDaybookStore(3, opts);
    s.getState().chooseChip('Cramping more');
    expect(s.getState().sheet).toEqual({ kind: 'interpreter', payload: { key: 'Cramping more', origin: 'feel' } });
    s.getState().resolveInterpreter();
    expect(s.getState().sheet).toBeNull();
  });
  it('escalate swaps the open interpreter in place', () => {
    const store = createDaybookStore(1);
    store.getState().openSheet('interpreter', { key: 'Nausea', origin: 'feel' });
    store.getState().escalateInterpreter();
    expect(store.getState().sheet!.payload).toMatchObject({ key: 'Nausea', escalated: true });
  });
  it('switchDay resets to a fresh check-in and closes any sheet', () => {
    const store = createDaybookStore(1, everyDay);
    store.getState().rateSymptom(0);
    store.getState().openSheet('medrail', null);
    store.getState().switchDay(10);
    expect(store.getState()).toMatchObject({ day: 10, phase: 'checkin', checkinStep: 0, sheet: null });
  });
  it('logDose counts per day and survives nothing else', () => {
    const store = createDaybookStore(1);
    store.getState().logDose();
    store.getState().logDose();
    expect(store.getState().logged[1]).toBe(2);
    store.getState().switchDay(3);
    expect(store.getState().logged[3] ?? 0).toBe(0);   // per-day counts, day switch doesn't clear (session-scope)
  });
});

describe('onboarding', () => {
  it('starts in onboard step 0 when asked', () => {
    expect(createDaybookStore(1, { onboarding: true }).getState())
      .toMatchObject({ phase: 'onboard', onboardStep: 0, detailsFlagged: false, day: 1 });
  });
  it('defaults to the check-in (existing behavior unchanged)', () => {
    expect(createDaybookStore(5, everyDay).getState()).toMatchObject({ phase: 'checkin', onboardStep: 0 });
  });
  it('nextOnboardStep advances and clamps at the last step', () => {
    const store = createDaybookStore(1, { onboarding: true });
    for (let i = 0; i < 10; i++) store.getState().nextOnboardStep();
    expect(store.getState().onboardStep).toBe(2);
  });
  it('flagDetails records the flag without advancing', () => {
    const store = createDaybookStore(1, { onboarding: true });
    store.getState().nextOnboardStep();
    store.getState().flagDetails();
    expect(store.getState()).toMatchObject({ onboardStep: 1, detailsFlagged: true });
  });
  it('finishOnboarding lands on a fresh day-1 check-in', () => {
    const store = createDaybookStore(5, { ...everyDay, onboarding: true });
    store.getState().finishOnboarding();
    expect(store.getState()).toMatchObject({ phase: 'checkin', day: 1, checkinStep: 0, onboardStep: 0 });
  });
  it('detailsFlagged survives finishing onboarding and switching days', () => {
    const store = createDaybookStore(1, { onboarding: true });
    store.getState().flagDetails();
    store.getState().finishOnboarding();
    expect(store.getState().detailsFlagged).toBe(true);
    store.getState().switchDay(5);
    expect(store.getState().detailsFlagged).toBe(true);
  });
  it('startOnboarding clears a previous detailsFlagged', () => {
    const store = createDaybookStore(1, { onboarding: true });
    store.getState().flagDetails();
    store.getState().finishOnboarding();
    store.getState().startOnboarding();
    expect(store.getState().detailsFlagged).toBe(false);
  });
  it('startOnboarding re-enters from anywhere (dev Setup pill)', () => {
    const store = createDaybookStore(10, everyDay);
    store.getState().rateSymptom(1);
    store.getState().startOnboarding();
    expect(store.getState()).toMatchObject({ phase: 'onboard', onboardStep: 0, detailsFlagged: false, sheet: null });
  });
});
