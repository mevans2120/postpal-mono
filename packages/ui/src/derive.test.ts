import {
  deriveDayView, fillTemplate, procedureDateFacts,
  rangeStatus, symptomLoad, symptomUnits, chartDays, aboveRange, callFlags,
  symptomsByDayFrom, isCheckedIn
} from './derive';
import type { DayAnswers } from './store';
import { avcUfe, getDay } from '@postpal/content';

describe('deriveDayView', () => {
  const day1 = () => getDay(avcUfe, 1);

  it('with 0 logged, returns content verbatim', () => {
    const v = deriveDayView(day1(), 0);
    expect(v.next).toEqual(day1().next);
    expect(v.medrail).toEqual(day1().medrail);
    expect(v.medsLine).toBe(day1().meds!.line);
  });

  it('logging the 1:00 dose promotes the 6:00 dose (prototype task-7 loop)', () => {
    const v = deriveDayView(day1(), 1);
    const done = v.medrail!.groups.find((g) => g.done)!;
    expect(done.label).toBe('EARLIER TODAY');
    expect(done.rows.some(([, name, status]) => name === 'Ibuprofen 800' && status === 'taken just now ✓')).toBe(true);
    const now = v.medrail!.groups.find((g) => g.now)!;
    expect(now.rows[0][0]).toBe('6:00');
    expect(v.next.label).toBe('Ibuprofen 800');
    expect(v.next.sub).toBe('6:00 · later today');
    expect(v.medsLine).toMatch(/^3 of 7 doses taken · next: ibuprofen 800 at 6:00/);
  });

  it('logging 2 doses promotes the 9:00 dose but is not yet terminal', () => {
    const v = deriveDayView(day1(), 2);
    const now = v.medrail!.groups.find((g) => g.now)!;
    expect(now.rows[0][0]).toBe('9:00');
    expect(v.next.label).toBe('Cyclobenzaprine 10 + stool softener');
    expect(v.next.tone).toBe('clay');
    expect(v.medsLine).toMatch(/^4 of 7 doses taken/);
  });

  it('logging past the schedule flips Next to the pine terminal state', () => {
    const v = deriveDayView(day1(), 3);        // 1:00, 6:00, 9:00 all logged
    expect(v.next).toMatchObject({ label: 'Medicines done', sub: 'nothing more until morning', tone: 'pine' });
    expect(v.medsLine).toBe('All scheduled doses taken today');
  });

  it('days without scheduled doses pass through (day 10 PRN-only, day 20 no meds)', () => {
    expect(deriveDayView(getDay(avcUfe, 10), 0).medsLine).toBe(getDay(avcUfe, 10).meds!.line);
    expect(deriveDayView(getDay(avcUfe, 20), 0).medrail).toBeUndefined();
  });
});

describe('fillTemplate', () => {
  it('fills known tokens and leaves markup alone', () => {
    expect(fillTemplate('Hi {firstName} — <b>{procedureDate}</b>', { firstName: 'Maya', procedureDate: 'February 12' }))
      .toBe('Hi Maya — <b>February 12</b>');
  });
});

describe('procedureDateFacts', () => {
  const today = new Date(2027, 1, 8); // Feb 8 2027, local
  it('formats the long date and countdown', () => {
    expect(procedureDateFacts('2027-02-12', today)).toEqual({ longDate: 'February 12', countdown: 'IN 4 DAYS' });
  });
  it.each([
    ['2027-02-09', 'TOMORROW'],
    ['2027-02-08', 'TODAY'],
    ['2027-02-01', null]
  ])('countdown for %s is %s', (iso, countdown) => {
    expect(procedureDateFacts(iso, today).countdown).toBe(countdown);
  });
});

describe('check-in helpers', () => {
  const a = (symptoms: Record<string, number | null>): DayAnswers => ({ symptoms });

  it('rangeStatus: above / usual / below, or null with no range or no answer', () => {
    expect(rangeStatus(2, [1, 2])).toBe('usual');
    expect(rangeStatus(1, [1, 2])).toBe('usual');
    expect(rangeStatus(3, [1, 2])).toBe('above');
    expect(rangeStatus(0, [1, 2])).toBe('below');
    expect(rangeStatus(2, undefined)).toBeNull();
    expect(rangeStatus(null, [1, 2])).toBeNull();
    expect(rangeStatus(undefined, [1, 2])).toBeNull();
  });
  it('choice symptoms: first answer adds 0, a call answer adds 3, any other answer adds 1', () => {
    const cat = { cramping: { label: 'Cramping' }, site: { label: 'Puncture site', options: [{ label: 'Looks fine' }, { label: 'A bruise' }, { label: 'Swelling or a lump', call: true, note: 'x' }] } };
    expect(symptomLoad(a({ site: 0 }), cat)).toBe(0);
    expect(symptomLoad(a({ site: 1 }), cat)).toBe(1);
    expect(symptomLoad(a({ site: 2, cramping: 2 }), cat)).toBe(5);
  });
  it('callFlags lists answers her clinic asks her to call about', () => {
    const cat = { site: { label: 'Puncture site', options: [{ label: 'Looks fine' }, { label: 'Swelling or a lump', call: true, note: 'Call.' }] } };
    const day = { checkin: { symptoms: [{ id: 'site' }] } };
    expect(callFlags(day as never, cat, a({ site: 1 }))).toEqual([{ id: 'site', option: 'Swelling or a lump', note: 'Call.' }]);
    expect(callFlags(day as never, cat, a({ site: 0 }))).toEqual([]);
  });
  it('symptomLoad adds levels; skipped counts as nothing', () => {
    const cat = { cramping: { label: 'Cramping' }, fever: { label: 'Fever or chills' }, nausea: { label: 'Nausea' }, tiredness: { label: 'Tiredness' } };
    expect(symptomLoad(a({ cramping: 3, fever: 1, nausea: null, tiredness: 3 }), cat)).toBe(7);
    expect(symptomLoad(a({}), cat)).toBe(0);
  });
  it('symptomLoad is the sum of the chart blocks, so the scale matches them', () => {
    const cat = {
      cramping: { label: 'Cramping' },
      site: { label: 'Puncture site', options: [{ label: 'Looks fine' }, { label: 'Swelling or a lump', call: true, note: 'x' }] }
    };
    const ans = a({ cramping: 2, site: 1, stray: 3 }); // an id outside the catalogue draws no block
    const blocks = symptomUnits(ans, cat).reduce((n, b) => n + b.units, 0);
    expect(symptomLoad(ans, cat)).toBe(blocks);
    expect(symptomLoad(ans, cat)).toBe(5);
  });
  it('symptomUnits stacks in catalogue order and leaves out zero answers', () => {
    const cat = {
      cramping: { label: 'Cramping' },
      fever: { label: 'Fever or chills' },
      site: { label: 'Puncture site', options: [{ label: 'Looks fine' }, { label: 'A bruise' }, { label: 'Swelling or a lump', call: true, note: 'x' }] }
    } as never;
    expect(symptomUnits(a({ site: 1, cramping: 2, fever: 0 }), cat)).toEqual([
      { id: 'cramping', units: 2, call: false },
      { id: 'site', units: 1, call: false }
    ]);
    expect(symptomUnits(a({ site: 2 }), cat)).toEqual([{ id: 'site', units: 3, call: true }]);
  });
  it('isCheckedIn: once any symptom is answered or skipped', () => {
    expect(isCheckedIn(undefined)).toBe(false);
    expect(isCheckedIn(a({}))).toBe(false);
    expect(isCheckedIn(a({ cramping: null }))).toBe(true);
    expect(isCheckedIn(a({ cramping: 0 }))).toBe(true);
  });
  it('chartDays: the last 5 calendar days up to today, never before day 1 (S2)', () => {
    expect(chartDays(1)).toEqual([1]);
    expect(chartDays(2)).toEqual([1, 2]);
    expect(chartDays(5)).toEqual([1, 2, 3, 4, 5]);
    expect(chartDays(9)).toEqual([5, 6, 7, 8, 9]);
  });
  it('aboveRange lists answered symptoms above the day range, in day order', () => {
    const day = { checkin: { symptoms: [
      { id: 'cramping', usual: [1, 2] as [number, number], interpreter: 'Cramping more' },
      { id: 'fever', usual: [0, 1] as [number, number] },
      { id: 'nausea' }
    ] } };
    const out = aboveRange(day as never, a({ cramping: 3, fever: 1, nausea: 3 }));
    expect(out).toEqual([{ id: 'cramping', level: 3, interpreter: 'Cramping more' }]);
  });
  it('aboveRange: Severe above [1,2] is flagged', () => {
    const day = { checkin: { symptoms: [{ id: 'cramping', usual: [1, 2] as [number, number] }] } };
    expect(aboveRange(day as never, a({ cramping: 3 }))).toEqual([{ id: 'cramping', level: 3 }]);
  });
  it('aboveRange never flags below the range: Mild or None below [2,3]', () => {
    const day = { checkin: { symptoms: [
      { id: 'cramping', usual: [2, 3] as [number, number] },
      { id: 'tiredness', usual: [2, 3] as [number, number] }
    ] } };
    expect(aboveRange(day as never, a({ cramping: 0, tiredness: 1 }))).toEqual([]);
  });
  it('aboveRange: inside the range, no range, or skipped is not flagged', () => {
    const day = { checkin: { symptoms: [
      { id: 'cramping', usual: [1, 2] as [number, number] },
      { id: 'nausea' },
      { id: 'fever', usual: [0, 1] as [number, number] }
    ] } };
    expect(aboveRange(day as never, a({ cramping: 2, nausea: 3, fever: null }))).toEqual([]);
  });
});

describe('symptomsByDayFrom', () => {
  it("maps each day with a check-in to its symptom ids, in order; days without one are left out", () => {
    const content = { days: {
      1: { checkin: { symptoms: [{ id: 'cramping' }, { id: 'site' }] } },
      2: {}
    } };
    expect(symptomsByDayFrom(content as never)).toEqual({ 1: ['cramping', 'site'] });
  });
  it('covers every AVC/UFE day', () => {
    const m = symptomsByDayFrom(avcUfe);
    expect(Object.keys(m).map(Number)).toEqual([1, 3, 5, 10, 20]);
    expect(m[1]).toEqual(['cramping', 'fever', 'nausea', 'tiredness', 'site']);
  });
});
