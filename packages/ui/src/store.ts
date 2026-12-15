import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { createContext, useContext } from 'react';
import type { SheetKind } from '@postpal/content';
import { NOTHING_NEW, SOMETHING_ELSE } from '@postpal/content';

export type Phase = 'onboard' | 'checkin' | 'page';
/** Onboarding screens: welcome → details check → how it works. */
export const ONBOARD_STEPS = 3;
export type OpenSheetKind = SheetKind | 'interpreter' | 'feel';
export interface SheetPayload { key?: string; origin?: 'feel'; escalated?: boolean }
export interface OpenSheet { kind: OpenSheetKind; payload: SheetPayload | null }

/** One day's check-in answers: symptom id → level (or option index); null = skipped. */
export interface DayAnswers { symptoms: Record<string, number | null>; note?: string }

export interface DaybookState {
  day: number;
  phase: Phase;
  /** Index into the day's symptoms (DaybookStoreOptions.symptomsByDay). */
  checkinStep: number;
  /** Every day's answers for the session. Not in fresh(): survives switchDay/finishOnboarding, like logged. */
  answers: Record<number, DayAnswers>;
  heroExpanded: boolean;
  sheet: OpenSheet | null;
  logged: Record<number, number>;
  cycleAnswer: string | null;
  onboardStep: number;
  detailsFlagged: boolean;
  switchDay: (day: number) => void;
  /** Answer the symptom at checkinStep (null = Skip), then step on or land on the page. */
  rateSymptom: (level: number | null) => void;
  toggleHero: () => void;
  /** Back to step 0 of today's check-in; answers kept. A day with nothing to ask stays on the page. */
  reopenCheckin: () => void;
  chooseChip: (chip: string) => void;
  /** Today's free-text note (D1); trimmed, '' clears it. */
  setNote: (text: string) => void;
  openSheet: (kind: OpenSheet['kind'], payload?: SheetPayload | null) => void;
  closeSheet: () => void;
  resolveInterpreter: () => void;
  escalateInterpreter: () => void;
  logDose: () => void;
  answerCycle: (option: string) => void;
  startOnboarding: () => void;
  nextOnboardStep: () => void;
  flagDetails: () => void;
  finishOnboarding: () => void;
}

export interface DaybookStoreOptions {
  onboarding?: boolean;
  /** Symptom ids asked on each day, in order (from content). Absent day = nothing to ask (D5). */
  symptomsByDay?: Record<number, string[]>;
  /** Seed earlier days (demo). */
  initialAnswers?: Record<number, DayAnswers>;
}

export function createDaybookStore(initialDay: number, opts: DaybookStoreOptions = {}) {
  const symptomsFor = (day: number): string[] => opts.symptomsByDay?.[day] ?? [];
  // A day with nothing to ask opens straight on today's page (D5).
  const fresh = (day: number) => ({
    day, phase: (symptomsFor(day).length > 0 ? 'checkin' : 'page') as Phase, checkinStep: 0,
    heroExpanded: false, sheet: null, cycleAnswer: null, onboardStep: 0
  });

  return createStore<DaybookState>((set, get) => ({
    ...fresh(initialDay),
    ...(opts.onboarding ? { phase: 'onboard' as Phase } : {}),
    // Not in fresh(): the "something's wrong" flag must outlive finishOnboarding
    // and switchDay. Only re-entering onboarding clears it.
    detailsFlagged: false,
    logged: {},
    answers: { ...opts.initialAnswers },
    switchDay: (day) => set({ ...fresh(day) }),               // logged + answers survive: session-scope
    rateSymptom: (level) => {
      const { day, checkinStep, answers } = get();
      const ids = symptomsFor(day);
      const id = ids[checkinStep];
      if (id === undefined) { set({ phase: 'page' }); return; }   // nothing (left) to ask
      const prev = answers[day];
      // Re-checking in overwrites only the symptoms she re-answers, and keeps her note.
      const next: DayAnswers = { ...prev, symptoms: { ...prev?.symptoms, [id]: level } };
      const last = checkinStep >= ids.length - 1;
      set({
        answers: { ...answers, [day]: next },
        ...(last ? { phase: 'page' as Phase } : { checkinStep: checkinStep + 1 })
      });
    },
    toggleHero: () => set((s) => ({ heroExpanded: !s.heroExpanded })),
    reopenCheckin: () => {
      if (symptomsFor(get().day).length === 0) return;   // nothing to ask: stay on the page (D5)
      set({ phase: 'checkin', checkinStep: 0, heroExpanded: false });
    },
    chooseChip: (chip) => {
      // The chips live only on the "Feeling something?" sheet now (D1).
      if (chip === NOTHING_NEW || chip === SOMETHING_ELSE) set({ sheet: null });
      else set({ sheet: { kind: 'interpreter', payload: { key: chip, origin: 'feel' } } });
    },
    setNote: (text) => set((s) => {
      const t = text.trim();
      const { note: _dropped, ...rest } = s.answers[s.day] ?? { symptoms: {} };
      return { answers: { ...s.answers, [s.day]: t ? { ...rest, note: t } : rest } };
    }),
    openSheet: (kind, payload = null) => set({ sheet: { kind, payload } }),
    closeSheet: () => set({ sheet: null }),
    resolveInterpreter: () => set({ sheet: null }),
    escalateInterpreter: () => {
      const { sheet } = get();
      if (sheet?.kind !== 'interpreter' || !sheet.payload) return;
      set({ sheet: { kind: 'interpreter', payload: { ...sheet.payload, escalated: true } } });
    },
    logDose: () => set((s) => ({ logged: { ...s.logged, [s.day]: (s.logged[s.day] ?? 0) + 1 } })),
    answerCycle: (option) => set({ cycleAnswer: option }),
    startOnboarding: () => set({ ...fresh(1), phase: 'onboard', detailsFlagged: false }),
    nextOnboardStep: () => set((s) => ({ onboardStep: Math.min(s.onboardStep + 1, ONBOARD_STEPS - 1) })),
    flagDetails: () => set({ detailsFlagged: true }),
    finishOnboarding: () => set({ ...fresh(1) })           // logged + answers survive, like switchDay
  }));
}

export type DaybookStore = ReturnType<typeof createDaybookStore>;
export const DaybookStoreContext = createContext<DaybookStore | null>(null);
export function useDaybook<T>(selector: (s: DaybookState) => T): T {
  const store = useContext(DaybookStoreContext);
  if (!store) throw new Error('useDaybook must be used inside <Daybook>');
  return useStore(store, selector);
}
