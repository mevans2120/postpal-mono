import { ProcedureContentSchema } from '../schema';
import { day01 } from './days/day-01';
import { day03 } from './days/day-03';
import { day05 } from './days/day-05';
import { day10 } from './days/day-10';
import { day20 } from './days/day-20';
import { onboarding } from './onboarding';

// Parsed at module load, not just under Jest: importing @postpal/content (which
// apps/app and the test suite both do) throws if the content violates the
// schema's cross-reference refinements. Incomplete content = hard import failure
// (the app bundle / CI test run fails on load), not a soft runtime check.
export const avcUfe = ProcedureContentSchema.parse({
  meta: {
    id: 'avc-ufe',
    clinic: 'Advanced Vascular Centers',
    procedure: 'Uterine fibroid embolization (UFE)',
    contactName: 'Carrie, PA-C',
    // moved from ui constants (prototype lines 726–727) — clinical copy is content
    selfCareDefault: "Try what's on today's page, and check back in an hour.",
    emergencyLine: 'Sudden severe pain, heavy bleeding, or trouble breathing? <b>Call 911.</b>'
  },
  // The check-in's symptom catalogue (labels for every day, D4). The site
  // answers and call notes paraphrase the clinic's UFE packet (UAE.pdf p.1);
  // the notes need clinic sign-off along with the day ranges.
  symptoms: {
    cramping: { label: 'Cramping' },
    fever: { label: 'Fever or chills' },
    nausea: { label: 'Nausea' },
    tiredness: { label: 'Tiredness' },
    discharge: { label: 'Discharge' },
    constipation: { label: 'Constipation' },
    site: {
      label: 'Puncture site',
      options: [
        { label: 'Looks fine' },
        { label: 'A bruise' },
        {
          label: 'Swelling or a lump',
          call: true,
          note: 'Your clinic asks you to call if a lump builds up under the skin at or near the puncture site.'
        },
        {
          label: 'Bleeding or oozing',
          call: true,
          note: "Lie down and have someone press on the site for 20 minutes. Your clinic asks you to call about any bleeding or oozing, and to call 911 if it is heavy and won't stop."
        }
      ]
    }
  },
  days: { 1: day01, 3: day03, 5: day05, 10: day10, 20: day20 },
  onboarding
});
