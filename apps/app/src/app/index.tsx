import { Daybook } from '@postpal/ui';
import type { DayAnswers } from '@postpal/ui';
import { avcUfe } from '@postpal/content';

// Opens on onboarding, as a patient would first see it; the dev day switcher
// still jumps straight to any day. Demo patient: procedure 4 days out (local calendar), so onboarding reads "IN 4 DAYS".
const inFourDays = new Date();
inFourDays.setDate(inFourDays.getDate() + 4);
const pad = (n: number) => String(n).padStart(2, '0');
const procedureDate = `${inFourDays.getFullYear()}-${pad(inFourDays.getMonth() + 1)}-${pad(inFourDays.getDate())}`;

// Demo only: seeded answers for days 1 and 2, so jumping to day 3 and checking
// in shows a three-day chart. Day 2 has no content; its labels come from the
// procedure's symptom catalogue (D4). null = skipped; site 1 = "A bruise".
const initialAnswers: Record<number, DayAnswers> = {
  1: { symptoms: { cramping: 2, fever: 0, nausea: 3, tiredness: null, site: 1 } },
  2: { symptoms: { cramping: 1, fever: 1, nausea: 0, tiredness: 2, site: 1, constipation: 1 } }
};

export default function Index() {
  return (
    <Daybook
      content={avcUfe}
      startWithOnboarding
      initialAnswers={initialAnswers}
      patient={{ firstName: 'Maya', procedureDate }}
    />
  );
}
