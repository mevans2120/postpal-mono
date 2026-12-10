import { Daybook } from '@postpal/ui';
import { avcUfe } from '@postpal/content';

// Demo patient: procedure 4 days out, so onboarding reads "IN 4 DAYS".
// toISOString() is UTC, so in a US evening this can be a day off; fine for a demo.
const procedureDate = new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10);

export default function Index() {
  return (
    <Daybook
      content={avcUfe}
      initialDay={5}
      statusLabel="Maya · UFE Feb 12"
      patient={{ firstName: 'Maya', procedureDate }}
    />
  );
}
