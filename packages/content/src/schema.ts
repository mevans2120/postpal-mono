import { z } from 'zod';

/**
 * Copy fields may contain ONLY <em> and <b> markup (rendered by
 * @postpal/ui renderCopy — never innerHTML). Anything else fails parse.
 */
export const CopyString = z.string().refine(
  (s) => !/<(?!\/?(em|b)>)/.test(s),
  { message: 'copy may only contain <em> and <b> tags' }
);

export const MetaSchema = z.object({
  id: z.string(),
  clinic: z.string(),
  procedure: z.string(),
  contactName: z.string(),
  selfCareDefault: CopyString,
  emergencyLine: CopyString
});

export const SheetKindSchema = z.enum(['medrail', 'cancant', 'cycle']);
export const ToneSchema = z.enum(['clay', 'pine']);

export const InterpreterSchema = z.object({
  tag: z.string(),
  head: CopyString,
  body: CopyString,
  threshold: CopyString,
  care: CopyString.optional()          // overrides meta.selfCareDefault (line 726)
});

export const MedRowSchema = z.tuple([z.string(), z.string(), z.string()]);
export const MedGroupSchema = z.object({
  label: z.string(),
  rows: z.array(MedRowSchema),
  done: z.boolean().optional(),
  now: z.boolean().optional()
});
export const MedRailSchema = z.object({
  title: z.string(),
  groups: z.array(MedGroupSchema),
  meter: z.tuple([z.number(), z.number(), z.string()]),
  quiet: CopyString,
  paired: z.string().nullable()
});

export const CanCantSchema = z.object({
  title: z.string(),
  back: z.string(),
  notYet: z.array(z.tuple([z.string(), z.string()])),
  footnote: z.string()
});

export const CycleSchema = z.object({
  title: z.string(),
  options: z.array(z.string()).min(2),
  footnote: z.string()
});

export const FeelEntrySchema = z.object({ body: CopyString, note: z.string().optional() });
export const AheadSchema = z.object({ k: z.string(), v: z.string(), details: z.boolean().optional() });
export const MedsLineSchema = z.object({ k: z.string(), line: z.string(), sheet: SheetKindSchema });
export const NextSchema = z.object({
  label: z.string(), sub: z.string(), tone: ToneSchema, sheet: SheetKindSchema
});

/** None, Mild, Moderate, Severe → 0..3. Labels/descriptions are UI copy (@postpal/ui severity.ts). */
export const SEVERITY_COUNT = 4;
const Level = z.number().int().min(0).max(SEVERITY_COUNT - 1);

/** An answer of a choice symptom (D8). `call` = her clinic asks her to call today; `note` is the clinic's instruction. */
export const SymptomOptionSchema = z.object({ label: z.string(), call: z.boolean().optional(), note: CopyString.optional() })
  .refine((o) => !o.call || o.note != null, { message: 'a call option needs the clinic\'s note' });
/** No `options` = the None..Severe scale. With `options`, answers are option indexes (0 = the "fine" answer). */
export const SymptomSchema = z.object({ label: z.string(), options: z.array(SymptomOptionSchema).min(2).max(6).optional() });

export const CheckinSymptomSchema = z.object({
  id: z.string(),
  /** Inclusive usual range for this day, from the clinic. Absent = no range check shown. */
  usual: z.tuple([Level, Level]).refine(([lo, hi]) => lo <= hi, { message: 'usual range is inverted' }).optional(),
  /** Interpreter key on the same day; the "outside the usual" line links to it. */
  interpreter: z.string().optional()
});
export const CheckinSchema = z.object({ symptoms: z.array(CheckinSymptomSchema).min(1) });

/**
 * Sentinel chip labels that route by identity rather than an interpreter (both
 * the user-facing label and the value passed to chooseChip). Single-sourced here
 * so @postpal/ui compares against these instead of re-hardcoding the literals.
 */
export const NOTHING_NEW = 'Nothing new';
export const SOMETHING_ELSE = 'Something else…';   // note U+2026 ellipsis

/** Chips that intentionally have no interpreter (prototype line 457). */
export const CHIPS_WITHOUT_INTERPRETERS = new Set([NOTHING_NEW, SOMETHING_ELSE]);

export const DayContentSchema = z.object({
  eyebrow: z.string(),
  heroFull: CopyString,
  heroShort: CopyString,
  chips: z.array(z.string()).min(1),
  feel: z.array(FeelEntrySchema).min(1),
  turn: z.string(),
  back: z.string().nullable(),
  notYet: CopyString.nullable(),
  meds: MedsLineSchema.nullable(),
  ahead: z.array(AheadSchema).min(1),
  next: NextSchema,
  medrail: MedRailSchema.optional(),
  cancant: CanCantSchema.optional(),
  cycle: CycleSchema.optional(),
  checkin: CheckinSchema.optional(),
  interpreters: z.record(z.string(), InterpreterSchema)
}).superRefine((day, ctx) => {
  for (const chip of day.chips) {
    if (!CHIPS_WITHOUT_INTERPRETERS.has(chip) && !day.interpreters[chip]) {
      ctx.addIssue({ code: 'custom', message: `chip "${chip}" has no matching interpreter` });
    }
  }
  if (!day[day.next.sheet]) {
    ctx.addIssue({ code: 'custom', message: `next.sheet "${day.next.sheet}" has no matching sheet object` });
  }
  if (day.meds && !day[day.meds.sheet]) {
    ctx.addIssue({ code: 'custom', message: `meds.sheet "${day.meds.sheet}" has no matching sheet object` });
  }
  if (day.back == null && day.notYet == null) {
    ctx.addIssue({ code: 'custom', message: 'day has neither "back" nor "notYet" — the can/can’t chapter would render bare' });
  }  const seen = new Set<string>();
  for (const s of day.checkin?.symptoms ?? []) {
    if (seen.has(s.id)) ctx.addIssue({ code: 'custom', message: `duplicate symptom "${s.id}"` });
    seen.add(s.id);
    if (s.interpreter && !day.interpreters[s.interpreter]) {
      ctx.addIssue({ code: 'custom', message: `symptom "${s.id}" links to "${s.interpreter}", which has no matching interpreter` });
    }
  }
});

/** Per-patient values filled into onboarding copy at render (@postpal/ui fillTemplate). */
export const ONBOARDING_TOKENS = ['firstName', 'procedureDate'] as const;
export type OnboardingToken = (typeof ONBOARDING_TOKENS)[number];

/** A CopyString that may also carry {firstName} / {procedureDate} tokens — no others. */
const TemplateCopy = CopyString.superRefine((s, ctx) => {
  for (const [, name] of s.matchAll(/\{(\w+)\}/g)) {
    if (!(ONBOARDING_TOKENS as readonly string[]).includes(name)) {
      ctx.addIssue({ code: 'custom', message: `unknown template token {${name}}` });
    }
  }
});

export const OnboardingSchema = z.object({
  welcome: z.object({ hero: TemplateCopy, sub: TemplateCopy, cta: z.string() }),
  details: z.object({
    eyebrow: z.string(), hero: TemplateCopy, cta: z.string(), wrongCta: z.string(),
    wrongHero: TemplateCopy, wrongBody: TemplateCopy, wrongCta2: z.string()
  }),
  how: z.object({ eyebrow: z.string(), hero: TemplateCopy, points: z.array(TemplateCopy).min(1), cta: z.string() })
});
export type Onboarding = z.infer<typeof OnboardingSchema>;

export const ProcedureContentSchema = z.object({
  meta: MetaSchema,
  /** Procedure-level symptom catalogue (D4): labels outlive the day that asked. */
  symptoms: z.record(z.string(), SymptomSchema).optional(),
  days: z.record(z.string(), DayContentSchema),
  onboarding: OnboardingSchema.optional()
}).superRefine((proc, ctx) => {
  for (const [n, day] of Object.entries(proc.days)) {
    for (const s of day.checkin?.symptoms ?? []) {
      const symptom = proc.symptoms?.[s.id];
      if (!symptom) {
        ctx.addIssue({ code: 'custom', message: `unknown symptom "${s.id}" on day ${n}` });
      } else if (symptom.options && s.usual) {
        // Choice symptoms flag through `call`, not a range.
        ctx.addIssue({ code: 'custom', message: `symptom "${s.id}" has its own answers, so it can't have a usual range` });
      }
    }
  }
});

export type Meta = z.infer<typeof MetaSchema>;
export type Interpreter = z.infer<typeof InterpreterSchema>;
export type MedRail = z.infer<typeof MedRailSchema>;
export type MedGroup = z.infer<typeof MedGroupSchema>;
export type CanCant = z.infer<typeof CanCantSchema>;
export type Cycle = z.infer<typeof CycleSchema>;
export type MedsLine = z.infer<typeof MedsLineSchema>;
export type Next = z.infer<typeof NextSchema>;
export type SheetKind = z.infer<typeof SheetKindSchema>;
export type Symptom = z.infer<typeof SymptomSchema>;
export type CheckinSymptom = z.infer<typeof CheckinSymptomSchema>;
export type Checkin = z.infer<typeof CheckinSchema>;
export type DayContent = z.infer<typeof DayContentSchema>;
export type ProcedureContent = z.infer<typeof ProcedureContentSchema>;
