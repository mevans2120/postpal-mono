// Daybook composes the store, the dev day switcher, and the body for the
// current phase: either onboarding (which replaces the whole body), or the
// swapped day view, the Next bar, and the sheet host. Native has no server
// components / client boundary to declare here — RNW and the RN renderers
// both just run this tree.
import { useRef, useState } from 'react';
import type { ProcedureContent } from '@postpal/content';
import { getDay } from '@postpal/content';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { createDaybookStore, DaybookStoreContext, useDaybook } from '../store';
import type { DayAnswers, DaybookStore } from '../store';
import { symptomsByDayFrom } from '../derive';
import { CheckIn } from './CheckIn';
import { TodayPage } from './TodayPage';
import { NextBar } from './NextBar';
import { DaySwitcher } from './DaySwitcher';
import { SheetHost } from '../sheets/SheetHost';
import { Onboarding } from '../onboarding/Onboarding';
import type { Patient } from '../onboarding/Onboarding';

export interface DaybookProps {
  content: ProcedureContent;
  /** Which day's check-in to open on (defaults to day 5, the prototype's start). */
  initialDay?: number;
  /** The patient's identity and procedure date; required for onboarding. */
  patient?: Patient;
  /** "Now" for date facts (countdown). Defaults to the mount time; injectable for tests and demos. */
  today?: Date;
  /** Open on the onboarding phase. Requires `patient` and `content.onboarding`. */
  startWithOnboarding?: boolean;
  /** Seed earlier days' check-in answers (demo history for the chart). */
  initialAnswers?: Record<number, DayAnswers>;
}

/**
 * The Daybook shell. Owns the store (created ONCE per mount), provides it via
 * context, and renders the 430px column with the dev day switcher on top.
 *
 * In the `onboard` phase the body is the <Onboarding> view alone: it replaces
 * the scroll view, the Next bar, and the sheet host. Otherwise the body is
 * exactly one day view (check-in / page), the Next bar, and the sheet
 * host. There is no in-app status line (the prototype's fake "9:41" + identity
 * row): the device's own status bar already shows the time.
 *
 * Phase dispatch mounts exactly ONE view — this one-view-per-phase model is
 * required for useSettle (its keyed first-render detection depends on the view
 * remounting on phase change), so we never keep both mounted and toggle.
 */
export function Daybook({
  content,
  initialDay = 5,
  patient,
  today,
  startWithOnboarding = false,
  initialAnswers
}: DaybookProps) {
  const canOnboard = Boolean(patient && content.onboarding);
  if (startWithOnboarding && !canOnboard) {
    // Developer misuse: fail loudly rather than silently showing the check-in.
    throw new Error(
      '<Daybook startWithOnboarding> requires a `patient` prop and content with an `onboarding` block.'
    );
  }

  // Computed once per mount, not every render, so the countdown is stable.
  const [mountedAt] = useState(() => new Date());
  const now = today ?? mountedAt;

  const storeRef = useRef<DaybookStore>(undefined);
  if (!storeRef.current) {
    storeRef.current = createDaybookStore(initialDay, {
      onboarding: startWithOnboarding,
      symptomsByDay: symptomsByDayFrom(content),
      initialAnswers
    });
  }

  // BottomSheetModalProvider lives HERE, inside the store context — not up in
  // the app root — because @gorhom/bottom-sheet renders sheet content through a
  // portal hosted by the nearest provider. Hosted above the store (e.g. in the
  // Expo _layout), the portaled SheetBody loses DaybookStoreContext and its
  // useDaybook throws. Nesting it here keeps the portal inside the store scope.
  return (
    <DaybookStoreContext.Provider value={storeRef.current}>
      <BottomSheetModalProvider>
        <View className="flex-1 items-center bg-paper">
          <View className="w-full max-w-[430px] flex-1">
            <SafeAreaView edges={['top', 'bottom']} className="flex-1">
              <DaySwitcher content={content} canOnboard={canOnboard} />
              <DaybookBody content={content} patient={patient} today={now} />
            </SafeAreaView>
          </View>
        </View>
      </BottomSheetModalProvider>
    </DaybookStoreContext.Provider>
  );
}

interface DaybookBodyProps {
  content: ProcedureContent;
  patient?: Patient;
  today: Date;
}

function DaybookBody({ content, patient, today }: DaybookBodyProps) {
  const dayNum = useDaybook((s) => s.day);
  const phase = useDaybook((s) => s.phase);
  const day = getDay(content, dayNum);
  // Keys the phase view by day:phase. Reanimated `entering` animations only
  // fire on mount, so this makes a phase change OR a same-phase day switch
  // remount the view, re-firing the settle animations — the RN analog of the
  // DOM re-emitting the settle classes.
  const key = `${dayNum}:${phase}`;

  // Onboarding replaces the whole body (scroll view, Next bar).
  // No SheetHost: nothing opens a sheet during onboarding. The phase is only
  // reachable when canOnboard (startWithOnboarding is guarded in <Daybook>, and
  // the Setup pill only renders when canOnboard), so `patient` should be set;
  // without one, render nothing rather than assert it.
  if (phase === 'onboard') {
    return patient ? <Onboarding content={content} patient={patient} today={today} /> : null;
  }

  // CheckIn owns its ScrollView (keyed by step, answers sharing the height),
  // so it takes the scroll view's place rather than nesting inside it.
  return (
    <>
      {phase === 'checkin' ? (
        <CheckIn key={key} day={day} content={content} />
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pt-[22px] pb-6"
          showsVerticalScrollIndicator={false}
        >
          <TodayPage key={key} day={day} content={content} />
        </ScrollView>
      )}
      <NextBar day={day} />
      <SheetHost content={content} />
    </>
  );
}
