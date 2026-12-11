import { Daybook } from '@postpal/ui';
import { avcUfe } from '@postpal/content';

// Opens on onboarding, as a patient would first see it; the dev day switcher
// still jumps straight to any day. Demo patient: procedure 4 days out (local calendar), so onboarding reads "IN 4 DAYS".
const inFourDays = new Date();
inFourDays.setDate(inFourDays.getDate() + 4);
const pad = (n: number) => String(n).padStart(2, '0');
const procedureDate = `${inFourDays.getFullYear()}-${pad(inFourDays.getMonth() + 1)}-${pad(inFourDays.getDate())}`;

export default function Index() {
  return (
    <Daybook
      content={avcUfe}
      startWithOnboarding
      statusLabel="Maya · UFE Feb 12"
      patient={{ firstName: 'Maya', procedureDate }}
    />
  );
}
