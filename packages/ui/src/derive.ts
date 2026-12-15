import type { DayContent, MedRail, Next, OnboardingToken, ProcedureContent, Symptom } from '@postpal/content';
import type { DayAnswers } from './store';

export interface DayView {
  medrail: MedRail | undefined;
  next: Next;
  medsLine: string | undefined;
}

/* Pure port of the prototype's logNowDose() (daybook.html lines 635–675):
   strike the NOW dose into the done group, promote the first LATER row into
   NOW, and point next at the following dose. Operates on the mutable clones. */
function applyOneDose(rail: MedRail, next: Next, medsLine: string | undefined): string | undefined {
  const nowGroup = rail.groups.find((g) => g.now);
  if (!nowGroup || !nowGroup.rows.length) return medsLine;
  const [tm, name] = nowGroup.rows.shift()!;
  let doneGroup = rail.groups.find((g) => g.done);
  if (!doneGroup) {
    doneGroup = { label: 'EARLIER TODAY', rows: [], done: true };
    rail.groups.unshift(doneGroup);
  }
  doneGroup.label = 'EARLIER TODAY'; /* "THIS MORNING" no longer covers a 1:00 dose */
  doneGroup.rows.push([tm, name.split('|')[0], 'taken just now ✓']);
  /* first remaining scheduled (non-PRN) row becomes the NOW dose */
  const laterGroup = rail.groups.find(
    (g) => !g.done && !g.now && g.rows.length && g.rows[0][0] !== 'PRN'
  );
  let promoted: [string, string, string] | null = null;
  if (laterGroup) {
    promoted = laterGroup.rows.shift()!;
    if (!laterGroup.rows.length) rail.groups.splice(rail.groups.indexOf(laterGroup), 1);
    nowGroup.rows.push([promoted[0], promoted[1], 'LOG']);
    nowGroup.label = 'NEXT · LATER TODAY';
    next.label = promoted[1].split('|')[0];
    next.sub = `${promoted[0]} · later today`;
  } else {
    rail.groups.splice(rail.groups.indexOf(nowGroup), 1);
    /* terminal: the schedule is finished — don't leave the last medicine's
       name in the Next slot; flip it to a calm pine milestone instead */
    next.label = 'Medicines done';
    next.sub = 'nothing more until morning'; /* the label already says "done" — don't double it */
    next.tone = 'pine';
  }
  /* keep the page's meds chapter in step with the rail */
  if (medsLine !== undefined) {
    const counts = medsLine.match(/^(\d+) of (\d+) doses taken/);
    if (counts) {
      medsLine = promoted
        ? `${Number(counts[1]) + 1} of ${counts[2]} doses taken · next: ` +
          `${promoted[1].split('|')[0].replace(/^./, (c) => c.toLowerCase())} at ${promoted[0]}`
        : 'All scheduled doses taken today';
    }
  }
  return medsLine;
}

export function deriveDayView(day: DayContent, logged: number): DayView {
  const medrail: MedRail | undefined = day.medrail && structuredClone(day.medrail);
  const next: Next = structuredClone(day.next);
  let medsLine = day.meds?.line;
  for (let i = 0; i < logged && medrail; i++) {
    medsLine = applyOneDose(medrail, next, medsLine);
  }
  return { medrail, next, medsLine };
}

export function fillTemplate(copy: string, vars: Record<OnboardingToken, string>): string {
  return copy.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? vars[name as OnboardingToken] : m));
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export interface ProcedureDateFacts {
  longDate: string;              // "February 12"
  countdown: string | null;      // "IN 4 DAYS" | "TOMORROW" | "TODAY" | null once past
}

/** isoDate is a calendar date (YYYY-MM-DD), parsed as LOCAL midnight — never
 *  new Date(iso), which parses as UTC and shifts the day west of Greenwich.
 *  Math.round absorbs DST hour shifts between the two midnights. */
export function procedureDateFacts(isoDate: string, today: Date): ProcedureDateFacts {
  const [y, m, d] = isoDate.split('-').map(Number);
  const proc = new Date(y, m - 1, d);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((proc.getTime() - start.getTime()) / 86_400_000);
  const countdown = days > 1 ? `IN ${days} DAYS` : days === 1 ? 'TOMORROW' : days === 0 ? 'TODAY' : null;
  return { longDate: `${MONTHS[m - 1]} ${d}`, countdown };
}

export type RangeStatus = 'usual' | 'outside' | null;
export const rangeStatus = (level: number, usual?: readonly [number, number]): RangeStatus =>
  usual ? (level >= usual[0] && level <= usual[1] ? 'usual' : 'outside') : null;

export const MIN_CHART_UNITS = 6;  // chart scale floor (D7)
/** One answer's units. Choice symptoms (D8): first answer 0, a `call` answer 3, any other 1. Scale symptoms: their level. Skipped: 0. */
export function answerUnits(id: string, v: number | null | undefined, catalogue: Record<string, Symptom> = {}): number {
  if (v == null) return 0;
  const opts = catalogue[id]?.options;
  return opts ? (v === 0 ? 0 : opts[v]?.call ? 3 : 1) : v;
}
/** Stack blocks for one day, bottom first, in catalogue order; zero-unit answers are left out. */
export function symptomUnits(ans: DayAnswers, catalogue: Record<string, Symptom>): { id: string; units: number; call: boolean }[] {
  return Object.keys(catalogue).flatMap((id) => {
    const v = ans.symptoms[id];
    const units = answerUnits(id, v, catalogue);
    return units ? [{ id, units, call: v != null && !!catalogue[id].options?.[v]?.call }] : [];
  });
}
/** A day's total units: the sum of its chart blocks, so the chart's scale and its blocks always agree. */
export function symptomLoad(ans: DayAnswers, catalogue: Record<string, Symptom>): number {
  return symptomUnits(ans, catalogue).reduce((n, b) => n + b.units, 0);
}

export interface CallItem { id: string; option: string; note: string }
export function callFlags(day: Pick<DayContent, 'checkin'>, catalogue: Record<string, Symptom>, ans: DayAnswers): CallItem[] {
  return (day.checkin?.symptoms ?? []).flatMap((s) => {
    const v = ans.symptoms[s.id];
    const opt = v == null ? undefined : catalogue[s.id]?.options?.[v];
    // The schema guarantees a call option has a note.
    return opt?.call ? [{ id: s.id, option: opt.label, note: opt.note! }] : [];
  });
}

/** A day counts as checked in once any symptom is answered or skipped (D6). */
export const isCheckedIn = (ans: DayAnswers | undefined): ans is DayAnswers =>
  !!ans && Object.keys(ans.symptoms).length > 0;

/** Days she has answered (any symptom answered or skipped), up to today, last `max`, ascending (D6). */
export const historyDays = (answers: Record<number, DayAnswers>, today: number, max = 5): number[] =>
  Object.keys(answers).map(Number)
    .filter((d) => d <= today && isCheckedIn(answers[d]))
    .sort((x, y) => x - y)
    .slice(-max);

/** The chart's columns (D6, S2): calendar days, so a day with no check-in is an empty slot. */
export const chartDays = (today: number, max = 5): number[] =>
  Array.from({ length: Math.min(max, today) }, (_, i) => today - Math.min(max, today) + 1 + i);

export interface OutsideItem { id: string; level: number; interpreter?: string }
/**
 * Answered symptoms outside the day's usual range, in day order. None (level 0)
 * is never outside, even below a range: having none of a symptom is not
 * something to flag. Mild below a range still is.
 */
export function outsideRange(day: Pick<DayContent, 'checkin'>, ans: DayAnswers): OutsideItem[] {
  return (day.checkin?.symptoms ?? []).flatMap((s) => {
    const level = ans.symptoms[s.id];
    return level != null && level > 0 && rangeStatus(level, s.usual) === 'outside'
      ? [{ id: s.id, level, interpreter: s.interpreter }] : [];
  });
}

/** Each day's check-in symptom ids, in order, for the store (DaybookStoreOptions.symptomsByDay). Days without a check-in are left out (D5). */
export function symptomsByDayFrom(content: Pick<ProcedureContent, 'days'>): Record<number, string[]> {
  return Object.fromEntries(
    Object.entries(content.days).flatMap(([d, day]) =>
      day.checkin ? [[Number(d), day.checkin.symptoms.map((s) => s.id)]] : []
    )
  );
}
