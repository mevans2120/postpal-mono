import type { DayContent, ProcedureContent } from '@postpal/content';
import { Pressable, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { HeroBlock } from './HeroBlock';
import { AnswersCard } from './AnswersCard';
import { HistoryChart } from './HistoryChart';
import { renderCopy } from '../primitives/renderCopy';
import { typography } from '../primitives/typography';
import { useSettle, settleEntering } from '../primitives/useSettle';
import { callFlags, chartDays, deriveDayView, isCheckedIn, outsideRange } from '../derive';
import { SEVERITY } from '../severity';
import { useDaybook } from '../store';
import type { DayAnswers } from '../store';

export interface TodayPageProps {
  day: DayContent;
  /** Supplies the symptom catalogue (D4) and the clinic contact for call lines (D8). */
  content: ProcedureContent;
}

const NO_ANSWERS: DayAnswers = { symptoms: {} };

/**
 * The page phase (prototype render lines 984–1060; design:
 * checkin-symptoms-only.html screen 3): the hero, today's answers, the call
 * and range lines, then the four question-led chapters. Chapters 2 and 3
 * shrink as the recovery does — BACK/NOT YET lines drop when null, and the
 * medicines chapter disappears entirely once meds is null (day 20).
 *
 * Today's answers are the answers card until she has answered two of the
 * chart's five days, then the history chart (D6); a day with nothing answered
 * today shows neither (D5). Call
 * lines (D8) come first, then one line per answer outside the day's usual range.
 */
export function TodayPage({ day, content }: TodayPageProps) {
  const dayNum = useDaybook((s) => s.day);
  const phase = useDaybook((s) => s.phase);
  const logged = useDaybook((s) => s.logged[s.day] ?? 0);
  const answers = useDaybook((s) => s.answers);
  const openSheet = useDaybook((s) => s.openSheet);
  const settle = useSettle(dayNum, phase);
  const reduceMotion = useReducedMotion();

  const medsLine = deriveDayView(day, logged).medsLine;
  const catalogue = content.symptoms ?? {};
  const todays = answers[dayNum] ?? NO_ANSWERS;
  const hasAnswers = isCheckedIn(todays);
  // D6: two or more answered days among the chart's own columns, and today answered.
  const showChart = hasAnswers && chartDays(dayNum).filter((d) => isCheckedIn(answers[d])).length >= 2;
  const calls = callFlags(day, catalogue, todays);
  const outside = outsideRange(day, todays);

  return (
    <>
      <HeroBlock day={day} className="mt-[30px]" />

      {/* today's answers, then the call and range lines */}
      <Animated.View entering={settleEntering(settle, reduceMotion, 60)}>
        {showChart ? (
          <View className="mt-[18px]">
            <HistoryChart content={content} />
          </View>
        ) : hasAnswers ? (
          <AnswersCard day={day} content={content} />
        ) : null}

        {calls.map((c) => (
          <View key={c.id} accessible className="mt-3 rounded-xl bg-clay-soft px-3 py-2.5">
            <Text className="font-sans-bold text-[12.5px] leading-[18px] text-clay-deep">
              {`${c.option} at the ${(catalogue[c.id]?.label ?? c.id).toLowerCase()}.`}
            </Text>
            <Text className="mt-1 font-sans text-[12.5px] leading-[18px] text-clay-deep">{c.note}</Text>
            <Text className="mt-1 font-sans-bold text-[12.5px] leading-[18px] text-clay-deep">
              {`Call ${content.meta.contactName} today.`}
            </Text>
          </View>
        ))}

        {outside.map((item) => {
          const label = (catalogue[item.id]?.label ?? item.id).toLowerCase();
          const sentence = `${SEVERITY[item.level]?.label ?? ''} ${label} is outside the usual range for day ${dayNum}.`;
          const body = (
            <Text className="font-sans text-[12.5px] leading-[18px] text-clay-deep">
              <Text className="font-sans-bold">{sentence}</Text>
              {item.interpreter ? ' What your clinic says →' : null}
            </Text>
          );
          return item.interpreter ? (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${sentence} What your clinic says`}
              onPress={() => openSheet('interpreter', { key: item.interpreter, origin: 'feel' })}
              className="mt-3 rounded-xl bg-clay-soft px-3 py-2.5"
            >
              {body}
            </Pressable>
          ) : (
            <View key={item.id} className="mt-3 rounded-xl bg-clay-soft px-3 py-2.5">
              {body}
            </View>
          );
        })}
      </Animated.View>

      {/* chapter 1: the reading */}
      <Animated.View entering={settleEntering(settle, reduceMotion, 120)}>
        <View className="mt-6 border-t border-line pt-3.5">
          <Text className={typography.chapterHeading}>What's typical today</Text>
          {day.feel.map((entry, i) => (
            <View key={i} className="mt-4">
              <Text className={typography.body}>{renderCopy(entry.body, { b: 'font-serif-semibold' })}</Text>
              {entry.note ? (
                <Text className="font-serif-italic text-[12.5px] text-clay-deep mt-[9px] pl-[11px] border-l-2 border-clay">
                  {entry.note}
                </Text>
              ) : null}
            </View>
          ))}
          {/* "Keep reading" is a prototype edge — pressed state only, no
              behavior (.noop). Ported as static, non-pressable text — see
              the task report for why the affordance is dropped. */}
          <Text className="font-sans-bold text-[12px] text-mut mt-3">
            Keep reading: <Text className="text-clay-deep">{day.turn} →</Text>
          </Text>
        </View>
      </Animated.View>

      {/* chapter 2: can / can't yet */}
      <Animated.View entering={settleEntering(settle, reduceMotion, 180)}>
        <View className="mt-6 border-t border-line pt-3.5">
          <Text className={typography.chapterHeading}>What you can do — and not yet</Text>
          {day.back ? (
            <View className="flex-row items-baseline gap-2 mt-2.5">
              <Text className={`${typography.factK} w-[74px] shrink-0`}>BACK</Text>
              <Text className="font-serif-semibold text-[14px] text-pine">{day.back}</Text>
            </View>
          ) : null}
          {day.notYet ? (
            <View className="flex-row items-baseline gap-2 mt-2.5">
              <Text className={`${typography.factK} w-[74px] shrink-0`}>NOT YET</Text>
              <Text className={typography.factV}>
                {renderCopy(day.notYet, { b: 'font-sans-bold text-[11.5px] text-clay-deep' })}
              </Text>
            </View>
          ) : null}
        </View>
      </Animated.View>

      {/* chapter 3: meds (absent on day 20) */}
      {day.meds ? (
        <Animated.View entering={settleEntering(settle, reduceMotion, 240)}>
          <View className="mt-6 border-t border-line pt-3.5">
            <Text className={typography.chapterHeading}>Your medicines today</Text>
            <View className="flex-row items-baseline gap-2 mt-2.5">
              <Text className={`${typography.factK} w-[74px] shrink-0`}>{day.meds.k}</Text>
              <Text className={typography.factV}>{medsLine}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open today's medicine rail"
                onPress={() => openSheet(day.meds!.sheet)}
                hitSlop={8}
                className="ml-auto"
              >
                <Text className="font-sans-bold text-[12px] text-clay-deep">open →</Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      ) : null}

      {/* chapter 4: ahead */}
      <Animated.View entering={settleEntering(settle, reduceMotion, 300)}>
        <View className="mt-6 border-t border-line pt-3.5">
          <Text className={typography.chapterHeading}>What's ahead</Text>
          {day.ahead.map((item, i) => (
            <View key={i} className="flex-row items-baseline gap-2 mt-2.5">
              <Text className={`${typography.factK} w-[74px] shrink-0`}>{item.k}</Text>
              <Text className={typography.factV}>{item.v}</Text>
              {item.details ? (
                <Text className="ml-auto font-sans-bold text-[12px] text-clay-deep">details →</Text>
              ) : null}
            </View>
          ))}
        </View>
      </Animated.View>

      <Animated.View entering={settleEntering(settle, reduceMotion, 300)}>
        <Text className="text-center text-mut text-[15px] tracking-[3px] mt-[14px] mb-1.5">⌄</Text>
      </Animated.View>
    </>
  );
}
