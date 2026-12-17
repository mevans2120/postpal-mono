import {
  CopyString, MetaSchema,
  InterpreterSchema, MedRailSchema, CanCantSchema, CycleSchema, NextSchema,
  DayContentSchema, OnboardingSchema, ONBOARDING_TOKENS,
  ProcedureContentSchema, SEVERITY_COUNT
} from './schema';
import { avcUfe, demoPae } from './index';

describe('CopyString', () => {
  it('accepts plain text and em/b markup', () => {
    expect(CopyString.parse('Cramping in waves')).toBe('Cramping in waves');
    expect(CopyString.parse('call if it reaches <b>101°F</b>')).toContain('<b>');
    expect(CopyString.parse('eases <em>from here</em>')).toContain('<em>');
  });
  it('rejects any other tag', () => {
    expect(() => CopyString.parse('<script>alert(1)</script>')).toThrow();
    expect(() => CopyString.parse('a <span>styled</span> word')).toThrow();
    expect(() => CopyString.parse('line<br>break')).toThrow();
  });
});

describe('MetaSchema', () => {
  it('requires clinic identity and the shared clinical lines', () => {
    expect(() => MetaSchema.parse({ id: 'avc-ufe', clinic: 'AVC' })).toThrow();
    expect(MetaSchema.parse({
      id: 'avc-ufe',
      clinic: 'Advanced Vascular Centers',
      procedure: 'Uterine fibroid embolization (UFE)',
      contactName: 'Carrie, PA-C',
      selfCareDefault: 'Try what is on today’s page.',
      emergencyLine: 'Sudden severe pain? <b>Call 911.</b>'
    }).contactName).toBe('Carrie, PA-C');
  });
});

describe('leaf schemas', () => {
  it('parses a prototype-shaped interpreter, care optional', () => {
    const parsed = InterpreterSchema.parse({
      tag: 'EXPECTED ON DAY 1',
      head: 'Strong, wave-like cramping is the procedure working.',
      body: 'Day 1 cramping is often like a strong period.',
      threshold: 'call if pain is <b>not controlled by your scheduled medicines</b>'
    });
    expect(parsed.care).toBeUndefined();
  });

  it('parses a med rail with 3-tuple rows and meter', () => {
    const rail = MedRailSchema.parse({
      title: 'Your medicines · day 1',
      groups: [
        { label: 'THIS MORNING', rows: [['8:00', 'Ibuprofen 800', 'taken 8:10 ✓']], done: true },
        { label: 'NEXT · IN 40 MIN', rows: [['1:00', 'Ibuprofen 800|take with food', 'LOG']], now: true }
      ],
      meter: [0, 4000, 'TYLENOL TODAY'],
      quiet: 'After the 9:00 doses, nothing until morning. Rest.',
      paired: 'Tasha is paired and can log doses for you.'
    });
    expect(rail.groups[1].now).toBe(true);
  });

  it('constrains next.tone and next.sheet to enums', () => {
    expect(() => NextSchema.parse({ label: 'x', sub: 'y', tone: 'mauve', sheet: 'medrail' })).toThrow();
    expect(() => NextSchema.parse({ label: 'x', sub: 'y', tone: 'pine', sheet: 'popover' })).toThrow();
    expect(NextSchema.parse({ label: 'Cycle 1 check-in', sub: 'when your period ends', tone: 'pine', sheet: 'cycle' }).sheet).toBe('cycle');
  });

  it('parses cancant and cycle sheets', () => {
    expect(CanCantSchema.parse({
      title: 'What you can do — and not yet',
      back: 'driving ✓',
      notYet: [['Baths, pools & hot tubs', '4 days — Feb 26']],
      footnote: 'Cleared dates come from your clinic’s discharge instructions.'
    }).notYet).toHaveLength(1);
    expect(CycleSchema.parse({
      title: 'Your first period since UFE — how did it compare?',
      options: ['Lighter', 'Same', 'Heavier'],
      footnote: 'Heavier for the first one or two cycles is common.'
    }).options).toHaveLength(3);
  });
});

// Typed as `any` deliberately: tests mutate the fixture into invalid shapes
// (delete required keys, assign wrong sheet kinds) to exercise the cross-checks,
// which a DayContent type would reject at compile time.
function validDay(): any {
  return {
    eyebrow: 'DAY 1 · MORNING CHECK-IN',
    heroFull: 'Cramping in waves is expected today.',
    heroShort: 'Cramping is expected.',
    chips: ['Nothing new', 'Fever or chills', 'Something else…'],
    feel: [{ body: 'Most women feel wiped out today.' }],
    turn: 'eating & energy',
    back: null,
    notYet: 'driving <b>24h</b>',
    meds: null,
    ahead: [{ k: 'TONIGHT', v: 'cramping eases' }],
    next: { label: 'Next dose', sub: 'in 40 min', tone: 'clay', sheet: 'medrail' },
    medrail: {
      title: 'Your medicines · day 1',
      groups: [
        { label: 'NEXT · IN 40 MIN', rows: [['1:00', 'Ibuprofen 800', 'LOG']], now: true }
      ],
      meter: [0, 4000, 'TYLENOL TODAY'],
      quiet: 'After the 9:00 doses, nothing until morning.',
      paired: null
    },
    interpreters: {
      'Fever or chills': {
        tag: 'CHECK TODAY',
        head: 'A low fever can be part of recovery.',
        body: 'Post-embolization syndrome often brings one.',
        threshold: 'call if it reaches <b>101°F</b>'
      }
    }
  };
}

describe('DayContentSchema cross-checks', () => {
  it('accepts a complete day', () => {
    expect(() => DayContentSchema.parse(validDay())).not.toThrow();
  });
  it('rejects a symptom chip with no interpreter', () => {
    const day = validDay();
    day.chips.push('Nausea');                          // no matching interpreter
    expect(() => DayContentSchema.parse(day)).toThrow(/interpreter/);
  });
  it('rejects next.sheet pointing at a missing sheet object', () => {
    const day = validDay();
    delete day.medrail;                                // next.sheet === 'medrail'
    expect(() => DayContentSchema.parse(day)).toThrow(/next\.sheet/);
  });
  it('rejects meds.sheet pointing at a missing sheet object', () => {
    const day = validDay();
    day.meds = { k: 'SO FAR', line: 'x', sheet: 'cycle' };  // no cycle object
    expect(() => DayContentSchema.parse(day)).toThrow(/meds\.sheet/);
  });
  it('rejects back and notYet both null', () => {
    const day = validDay();
    day.back = null; day.notYet = null;
    expect(() => DayContentSchema.parse(day)).toThrow(/back.*notYet|notYet.*back/);
  });
});

const validOnboarding = {
  welcome: { hero: 'Hi {firstName}. Your clinic set up PostPal for your procedure on {procedureDate}.', sub: 'It has your clinic’s instructions.', cta: 'Continue' },
  details: {
    eyebrow: 'YOUR DETAILS', hero: 'Is this right?', cta: "Yes, that's right", wrongCta: "No, something's wrong",
    wrongHero: 'Let your clinic know.', wrongBody: 'Tell them what needs changing.', wrongCta2: 'Continue'
  },
  how: { eyebrow: 'HOW IT WORKS', hero: 'Starting the day after your procedure:', points: ['A check-in.', 'A page.', 'Symptom look-up.'], cta: 'Go to my Daybook' }
};

describe('OnboardingSchema', () => {
  it('accepts the three-step onboarding block', () => {
    expect(OnboardingSchema.parse(validOnboarding)).toBeTruthy();
  });
  it('rejects an unknown template token', () => {
    const bad = { ...validOnboarding, welcome: { ...validOnboarding.welcome, hero: 'Hi {lastName}' } };
    expect(() => OnboardingSchema.parse(bad)).toThrow(/unknown template token \{lastName\}/);
  });
  it('requires at least one how-it-works point', () => {
    const bad = { ...validOnboarding, how: { ...validOnboarding.how, points: [] } };
    expect(() => OnboardingSchema.parse(bad)).toThrow();
  });
  it('exports the allowed tokens', () => {
    expect(ONBOARDING_TOKENS).toEqual(['firstName', 'procedureDate']);
  });
});

const validMeta = {
  id: 'avc-ufe',
  clinic: 'Advanced Vascular Centers',
  procedure: 'Uterine fibroid embolization (UFE)',
  contactName: 'Carrie, PA-C',
  selfCareDefault: 'Try what is on today’s page.',
  emergencyLine: 'Sudden severe pain? <b>Call 911.</b>'
};

describe('check-in symptoms', () => {
  const symptoms = { cramping: { label: 'Cramping' }, nausea: { label: 'Nausea' } };

  it('accepts a day with symptoms, ranges and interpreter links', () => {
    const base = validDay();
    const day = { ...base, checkin: { symptoms: [
      { id: 'cramping', usual: [1, 3] },
      { id: 'nausea', interpreter: Object.keys(base.interpreters)[0] }
    ] } };
    expect(() => DayContentSchema.parse(day)).not.toThrow();
  });

  it('rejects a usual range outside None..Severe or inverted', () => {
    for (const usual of [[-1, 2], [0, SEVERITY_COUNT], [2, 1]]) {
      const day = { ...validDay(), checkin: { symptoms: [{ id: 'cramping', usual }] } };
      expect(() => DayContentSchema.parse(day)).toThrow();
    }
  });

  it('rejects an interpreter link with no matching interpreter', () => {
    const day = { ...validDay(), checkin: { symptoms: [{ id: 'cramping', interpreter: 'Nope' }] } };
    expect(() => DayContentSchema.parse(day)).toThrow(/no matching interpreter/);
  });

  it('rejects a duplicate symptom on one day', () => {
    const day = { ...validDay(), checkin: { symptoms: [{ id: 'cramping' }, { id: 'cramping' }] } };
    expect(() => DayContentSchema.parse(day)).toThrow(/duplicate symptom/);
  });

  it('accepts a procedure whose day symptoms are all in the catalogue', () => {
    const day = { ...validDay(), checkin: { symptoms: [{ id: 'cramping', usual: [1, 3] }, { id: 'nausea' }] } };
    expect(() => ProcedureContentSchema.parse({ meta: validMeta, symptoms, days: { 1: day } })).not.toThrow();
  });

  it('rejects a day symptom missing from the procedure catalogue', () => {
    const proc = { meta: validMeta, symptoms, days: { 1: { ...validDay(), checkin: { symptoms: [{ id: 'fever' }] } } } };
    expect(() => ProcedureContentSchema.parse(proc)).toThrow(/unknown symptom \\?"fever\\?" on day 1/);  // Zod 4 JSON-escapes the quotes
  });

  it('a choice symptom: call options need a note, and it may not have a usual range', () => {
    const site = { label: 'Puncture site', options: [{ label: 'Looks fine' }, { label: 'Swelling or a lump', call: true }] };
    expect(() => ProcedureContentSchema.parse({ meta: validMeta, symptoms: { site }, days: { 1: validDay() } })).toThrow(/needs the clinic's note/);
    const ok = { ...site, options: [{ label: 'Looks fine' }, { label: 'Swelling or a lump', call: true, note: 'Call today.' }] };
    const day = { ...validDay(), checkin: { symptoms: [{ id: 'site', usual: [0, 1] }] } };
    expect(() => ProcedureContentSchema.parse({ meta: validMeta, symptoms: { site: ok }, days: { 1: day } })).toThrow(/can't have a usual range/);
  });

  it('a procedure with no symptoms and no checkin still parses (demo-pae)', () => {
    expect(() => ProcedureContentSchema.parse({ meta: validMeta, days: { 1: validDay() } })).not.toThrow();
  });
});

describe('shipped symptom catalogues', () => {
  // The history chart has seven symptom colours (sym-1 … sym-7), one per
  // catalogue position, and never cycles them. More symptoms need more colours.
  it.each([['avcUfe', avcUfe], ['demoPae', demoPae]])('%s has at most 7 symptoms', (_name, content) => {
    expect(Object.keys(content.symptoms ?? {}).length).toBeLessThanOrEqual(7);
  });
});
