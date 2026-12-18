import { useState } from 'react';
import type { DayContent, ProcedureContent, Symptom } from '@postpal/content';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { colors } from '../../tokens';
import { aboveRange, axisDays, chartDays, isCheckedIn, MIN_CHART_UNITS, symptomLoad, symptomUnits } from '../derive';
import { cn } from '../primitives/typography';
import { SEVERITY } from '../severity';
import { useDaybook } from '../store';
import type { DayAnswers } from '../store';
import { NoteField, NoteRow } from './NoteField';

/* ── Geometry (checkin-chart-stacked-final.html: 30px bars on a baseline at y=130) ── */

/** Height the busiest day shown fills. */
export const PLOT_HEIGHT = 122;
/** y of the baseline inside each column's Svg; the plot runs from BASELINE - PLOT_HEIGHT down to it.
 *  The baseline rule's `top-[130px]` class must match (Tailwind needs the literal). */
export const BASELINE = 130;
const BAR_WIDTH = 30;
const BLOCK_GAP = 2; // surface gap between stacked blocks
const STUB_HEIGHT = 3; // a day with nothing reported, so it can still be tapped
const RING_RADIUS = 2.5; // a day with no check-in (S2)
const RING_STROKE = 1.2;
const CALL_STROKE = 1.5; // ink outline on a call answer
/** Half the call stroke: the outline rect is inset by this so its stroke stays inside the Svg. */
const CALL_INSET = CALL_STROKE / 2;

const FRONT_OPACITY = 1;
const SOFT_OPACITY = 0.32; // days other than the one in front
const FADED_OPACITY = 0.14; // everything but a followed symptom

/** A symptom's colour is its catalogue position (D7); never cycled (the content test caps catalogues at 7). */
const SYMPTOM_FILLS = [
  colors['sym-1'], colors['sym-2'], colors['sym-3'], colors['sym-4'],
  colors['sym-5'], colors['sym-6'], colors['sym-7']
] as const;
/** Same palette as classNames for the details chips; full literals so Tailwind can see them. */
const SYMPTOM_CHIPS = [
  'bg-sym-1', 'bg-sym-2', 'bg-sym-3', 'bg-sym-4', 'bg-sym-5', 'bg-sym-6', 'bg-sym-7'
] as const;

/** Pixels per unit: the busiest day shown fills the plot, with a floor of MIN_CHART_UNITS (D7). */
export const chartUnit = (largestLoad: number): number =>
  PLOT_HEIGHT / Math.max(MIN_CHART_UNITS, largestLoad);

export interface PlacedBlock { id: string; call: boolean; y: number; height: number }

/** Lay out one day's blocks bottom first, each `units × unit` tall less the gap above it. */
export function stackBlocks(blocks: ReturnType<typeof symptomUnits>, unit: number): PlacedBlock[] {
  let bottom = BASELINE - 1;
  return blocks.map(({ id, units, call }) => {
    const height = units * unit - BLOCK_GAP;
    const y = bottom - height;
    bottom = y - BLOCK_GAP;
    return { id, call, y, height };
  });
}

/* ── Copy helpers ── */

const dayName = (day: number, today: number): string => (day === today ? 'Today' : `Day ${day}`);

/** The answer alone, lowercased: the severity, the choice symptom's own option, or skipped. */
function answerLabel(v: number | null, symptom: Symptom | undefined): string {
  if (v == null) return 'skipped';
  return ((symptom?.options ?? SEVERITY)[v]?.label ?? '').toLowerCase();
}

/** What a row adds to its answer (R1, R3): a call answer, or an answer above the day's usual range. */
type RowFlag =
  | { kind: 'call'; note: string }
  | { kind: 'above'; interpreter?: string };

const FLAG_TEXT = { call: 'call your clinic', above: 'more than usual' } as const;

/**
 * Each answered symptom's flag on one day. A call answer comes from the
 * catalogue (any day); above-range needs the day's `usual` (R2), so a day
 * without content flags nothing above range.
 */
function dayFlags(
  ans: DayAnswers, catalogue: Record<string, Symptom>, day: DayContent | undefined
): Record<string, RowFlag> {
  const flags: Record<string, RowFlag> = {};
  for (const item of aboveRange(day ?? {}, ans)) flags[item.id] = { kind: 'above', interpreter: item.interpreter };
  for (const [id, v] of Object.entries(ans.symptoms)) {
    const option = v == null ? undefined : catalogue[id]?.options?.[v];
    // The schema guarantees a call option has a note.
    if (option?.call) flags[id] = { kind: 'call', note: option.note ?? '' };
  }
  return flags;
}

/** "Your symptoms: day 1 moderate cramping, severe nausea (more than usual), note: sore shoulder; day 2 no check-in; today nothing reported".
 *  A flag sits in parentheses right after its answer, so it can't be heard as the next symptom. */
function spokenSummary(
  days: number[], today: number, answers: Record<number, DayAnswers>, content: ProcedureContent
): string {
  const catalogue = content.symptoms ?? {};
  const parts = days.map((d) => {
    const name = dayName(d, today).toLowerCase();
    const ans = answers[d];
    if (!isCheckedIn(ans)) return `${name} no check-in`;
    const flags = dayFlags(ans, catalogue, content.days[d]);
    const reported = symptomUnits(ans, catalogue).map(({ id }) => {
      const symptom = catalogue[id];
      const label = symptom.label.toLowerCase();
      const answer = answerLabel(ans.symptoms[id], symptom);
      const flag = flags[id];
      const said = symptom.options ? `${label} ${answer}` : `${answer} ${label}`;
      return flag ? `${said} (${FLAG_TEXT[flag.kind]})` : said;
    });
    const note = ans.note ? `, note: ${ans.note}` : '';
    return `${name} ${reported.length ? reported.join(', ') : 'nothing reported'}${note}`;
  });
  return `Your symptoms: ${parts.join('; ')}`;
}

/** The day's answered ids in its check-in order, then anything else in insertion order. */
function rowIds(ans: DayAnswers, asked: string[]): string[] {
  const inOrder = asked.filter((id) => id in ans.symptoms);
  return [...inOrder, ...Object.keys(ans.symptoms).filter((id) => !inOrder.includes(id))];
}

export interface HistoryChartProps {
  /** Supplies the symptom catalogue (labels, colours, choice options) and each day's check-in (order, usual ranges, interpreters). */
  content: ProcedureContent;
}

/**
 * The history chart (D6, D7; design: checkin-chart-stacked-final.html, empty
 * slots from checkin-later-days.html S2): the last five calendar days as
 * stacked bars, one block per reported symptom in its catalogue colour. The
 * day in front (today, or the tapped day) is in full colour; tapping a row
 * below follows that symptom across the days. A day without a check-in is an
 * empty slot: a hollow ring that says so when tapped, never "missed".
 *
 * The rows carry the flags (R1, R3): a call answer reads `… · call your
 * clinic` with the clinic's note under it, and an answer above the day's
 * usual range reads `… · more than usual`, with a link to what the clinic
 * says when the symptom has an interpreter. No contact name appears here.
 */
export function HistoryChart({ content }: HistoryChartProps) {
  const today = useDaybook((s) => s.day);
  const answers = useDaybook((s) => s.answers);
  const reopenCheckin = useDaybook((s) => s.reopenCheckin);
  const openSheet = useDaybook((s) => s.openSheet);
  // Remember which today the tap belonged to, so switching days brings today forward again.
  const [tapped, setTapped] = useState({ today, day: today });
  const [followed, setFollowed] = useState<string | null>(null);

  const catalogue = content.symptoms ?? {};
  const order = Object.keys(catalogue);
  const days = chartDays(today); // past days and today: scale, summary, the day in front
  const axis = axisDays(today); // the x axis, which may include days still to come (A1)
  const front = tapped.today === today && days.includes(tapped.day) ? tapped.day : today;
  const unit = chartUnit(Math.max(0, ...days.map((d) => {
    const ans = answers[d];
    return isCheckedIn(ans) ? symptomLoad(ans, catalogue) : 0;
  })));
  const opacity = (day: number, id: string | null): number =>
    followed ? (id === followed ? FRONT_OPACITY : FADED_OPACITY) : day === front ? FRONT_OPACITY : SOFT_OPACITY;

  const frontAns = answers[front];
  const asked = content.days[front]?.checkin?.symptoms.map((s) => s.id) ?? [];
  const rows = isCheckedIn(frontAns) ? rowIds(frontAns, asked) : [];
  const flags = isCheckedIn(frontAns) ? dayFlags(frontAns, catalogue, content.days[front]) : {};
  const checkedInDays = days.filter((d) => isCheckedIn(answers[d])).length;

  return (
    <View className="rounded-[16px] border border-line bg-card px-3.5 pt-3.5 pb-2.5">
      {/* The spoken summary sits on the title rather than the card: a labelled
          accessible card would hide the day buttons inside it from VoiceOver. */}
      <Text
        accessibilityLabel={spokenSummary(days, today, answers, content)}
        className="font-serif-italic text-[15px] text-mut"
      >
        Your symptoms so far
      </Text>

      <View className="mt-1 flex-row">
        {/* The baseline, at BASELINE px from the top of the columns: keep top-[130px] in step with BASELINE. */}
        <View className="absolute left-2.5 right-2.5 top-[130px] h-px bg-line" />
        {axis.map((d) => {
          if (d > today) {
            // A day still to come (A2): its label only. No ring (that means no check-in),
            // no button, and VoiceOver skips it.
            return (
              <View
                key={d}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                className="min-w-11 flex-1 items-center pb-1"
              >
                {/* Stands in for the Svg (BASELINE + 1 tall) so the labels line up: keep h-[131px] in step with BASELINE. */}
                <View className="h-[131px]" />
                <Text className="mt-2.5 font-sans-bold text-[9.5px] tracking-[0.3px] text-mut-soft">{`DAY ${d}`}</Text>
              </View>
            );
          }
          const ans = answers[d];
          const isFront = d === front;
          const empty = !isCheckedIn(ans);
          const blocks = empty ? [] : stackBlocks(symptomUnits(ans, catalogue), unit);
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={`${dayName(d, today)}: ${empty ? 'no check-in' : 'show answers'}`}
              accessibilityState={{ selected: isFront }}
              onPress={() => {
                setTapped({ today, day: d });
                setFollowed(null);
              }}
              className="min-w-11 flex-1 items-center pb-1"
            >
              {/* Block y/height, fills, opacities and the call outline are computed
                  per answer, so they're SVG props; className can't express them. */}
              <Svg width={BAR_WIDTH} height={BASELINE + 1}>
                {blocks.map((b) => {
                  const inset = b.call ? CALL_INSET : 0;
                  return (
                    <Rect
                      key={b.id}
                      testID={`block-${d}-${b.id}`}
                      x={inset}
                      y={b.y + inset}
                      width={BAR_WIDTH - 2 * inset}
                      height={b.height - 2 * inset}
                      rx={2}
                      fill={SYMPTOM_FILLS[order.indexOf(b.id)] ?? colors.mut}
                      opacity={opacity(d, b.id)}
                      {...(b.call ? { stroke: colors.ink, strokeWidth: CALL_STROKE } : {})}
                    />
                  );
                })}
                {!empty && blocks.length === 0 ? (
                  <Rect
                    testID={`stub-${d}`}
                    x={0}
                    y={BASELINE - 1 - STUB_HEIGHT}
                    width={BAR_WIDTH}
                    height={STUB_HEIGHT}
                    rx={1}
                    fill={colors['mut-soft']}
                    opacity={opacity(d, null)}
                  />
                ) : null}
                {empty ? (
                  <Circle
                    testID={`ring-${d}`}
                    cx={BAR_WIDTH / 2}
                    cy={BASELINE - 5}
                    r={RING_RADIUS}
                    fill="none"
                    stroke={colors['line-strong']}
                    strokeWidth={RING_STROKE}
                  />
                ) : null}
              </Svg>
              <Text
                className={cn(
                  'mt-2.5 font-sans-bold text-[9.5px] tracking-[0.3px]',
                  isFront ? 'text-pine' : empty ? 'text-mut-soft' : 'text-mut'
                )}
              >
                {`DAY ${d}`}
              </Text>
              {d === today ? <Text className="font-sans-bold text-[9px] text-pine">today</Text> : null}
            </Pressable>
          );
        })}
      </View>

      <View className="mt-2.5 border-t border-line pt-2">
        <Text className="font-sans-bold text-[10px] tracking-[1px] text-pine">
          {front === today ? 'TODAY' : `DAY ${front}`}
        </Text>
        {rows.length === 0 ? (
          <Text className="py-[5px] font-sans text-[12.5px] text-mut">No check-in this day.</Text>
        ) : (
          <>
            {rows.map((id, i) => {
              const symptom = catalogue[id];
              const v = frontAns?.symptoms[id] ?? null;
              const flag = flags[id];
              // None, the first choice answer (e.g. Looks fine) and Skipped are muted.
              const quiet = v == null || v === 0;
              const on = followed === id;
              const label = symptom?.label ?? id;
              const chip = SYMPTOM_CHIPS[order.indexOf(id)] ?? 'bg-line';
              const answer = answerLabel(v, symptom);
              const weight = on ? 'font-sans-bold' : quiet && !flag ? 'font-sans' : 'font-sans-semibold';
              const link = flag?.kind === 'above' ? flag.interpreter : undefined;
              return (
                // The under-row lines sit beside the row's Pressable, not inside it,
                // so the link stays its own VoiceOver stop and tap target.
                <View key={id} className={cn(i < rows.length - 1 && 'border-b border-line')}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityHint="Follows it across the days"
                    accessibilityValue={{ text: flag ? `${answer}, ${FLAG_TEXT[flag.kind]}` : answer }}
                    accessibilityState={{ selected: on }}
                    onPress={() => setFollowed((f) => (f === id ? null : id))}
                    // With a link below, the row's content sits low so it reads with the link;
                    // both keep their own 44pt height and never overlap.
                    className={cn(
                      'min-h-11 flex-row justify-between pt-[7px]',
                      link ? 'items-end pb-1' : 'items-center pb-[7px]'
                    )}
                  >
                    <View className="flex-row items-center">
                      <View className={cn('mr-1.5 h-[9px] w-[9px] rounded-[2px]', chip)} />
                      <Text className={cn('text-[12.5px] text-ink', on ? 'font-sans-bold' : 'font-sans')}>{label}</Text>
                    </View>
                    <Text
                      className={cn(
                        'text-[12.5px]',
                        flag?.kind === 'call'
                          ? 'font-sans-bold text-clay-deep'
                          : cn(flag ? 'text-clay-deep' : quiet ? 'text-mut' : 'text-ink', weight)
                      )}
                    >
                      {flag ? `${answer} · ${FLAG_TEXT[flag.kind]}` : answer}
                    </Text>
                  </Pressable>
                  {/* Under-row lines, indented to the label (9px chip + 6px gap). */}
                  {flag?.kind === 'call' && flag.note ? (
                    <Text className="-mt-1 pb-[7px] pl-[15px] font-sans text-[11.5px] leading-[16px] text-clay-deep">
                      {flag.note}
                    </Text>
                  ) : null}
                  {link ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`What your clinic says about ${label.toLowerCase()}`}
                      onPress={() => openSheet('interpreter', { key: link })}
                      // A real 44pt target of its own, below the row: no slop reaching into it.
                      className="min-h-11 justify-center self-start pl-[15px]"
                    >
                      <Text className="font-sans-bold text-[11.5px] leading-[16px] text-clay-deep">what your clinic says →</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
            {front === today ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change today's answers"
                onPress={reopenCheckin}
                className="mt-1.5 min-h-11 justify-center self-end"
              >
                <Text className="font-sans-bold text-[11px] text-clay-deep">change today's answers →</Text>
              </Pressable>
            ) : null}
            {/* Today's note is editable (D1); an earlier day's is a plain row. */}
            {front === today ? <NoteField /> : frontAns?.note ? <NoteRow text={frontAns.note} /> : null}
            {checkedInDays >= 2 ? (
              <Text className="mt-1.5 font-sans text-[10.5px] text-mut">Tap a symptom to follow it across the days.</Text>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}
