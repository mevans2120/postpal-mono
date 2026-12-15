import { useEffect, useRef } from 'react';
import type { DayContent, ProcedureContent } from '@postpal/content';
import { AccessibilityInfo, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { ProgressDots } from '../primitives/ProgressDots';
import { cn, typography } from '../primitives/typography';
import { settleEntering } from '../primitives/useSettle';
import { SEVERITY } from '../severity';
import { useDaybook } from '../store';

export interface CheckInProps {
  day: DayContent;
  /** Supplies the symptom catalogue (content.symptoms) for the labels (D4). */
  content: ProcedureContent;
}

interface Answer {
  label: string;
  /** The muted right-hand text; choice symptoms have none (D8). */
  description?: string;
}

const SCALE: readonly Answer[] = SEVERITY;

/**
 * The check-in (design: checkin-symptoms-only.html screens 1–2): one symptom
 * per screen, None–Severe or the symptom's own answers (D8), or skip. There is
 * no feeling question and no faces (D0), and no hero: that lives on today's
 * page. The range check is not shown here either (it would anchor her answer);
 * today's page carries it.
 *
 * It owns its ScrollView (keyed by step, so each screen starts at the top) and
 * pins the progress dots at the foot, like Onboarding. The content container
 * grows to the viewport so the answers can share the remaining height.
 */
export function CheckIn({ day, content }: CheckInProps) {
  const step = useDaybook((s) => s.checkinStep);
  const dayAnswers = useDaybook((s) => s.answers[s.day]);
  const rateSymptom = useDaybook((s) => s.rateSymptom);
  const reduceMotion = useReducedMotion();

  const ids = day.checkin?.symptoms.map((s) => s.id) ?? [];
  const catalogue = content.symptoms ?? {};
  const id = ids[step];
  const symptom = id === undefined ? undefined : catalogue[id];
  const question = symptom ? `${symptom.label} today?` : '';

  // Announce the new question on each step change, but not on first mount
  // (focus already lands on the content). Comparing against the last-seen step
  // rather than a "mounted" flag keeps StrictMode's double-invoked mount quiet.
  const prevStep = useRef(step);
  useEffect(() => {
    if (prevStep.current === step) return;
    prevStep.current = step;
    if (question) AccessibilityInfo.announceForAccessibility(question);
    // Only a step change should announce; the question is derived from it.
  }, [step]);

  if (id === undefined || !symptom) return null;

  const answers: readonly Answer[] = symptom.options ?? SCALE;
  const chosen = dayAnswers?.symptoms[id];
  const pill = step > 0 ? carryForward(ids[step - 1], catalogue, dayAnswers?.symptoms) : null;

  return (
    <View className="flex-1">
      <ScrollView
        key={step}
        className="flex-1"
        contentContainerClassName="grow px-6 pt-[26px] pb-4"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={settleEntering(true, reduceMotion)} className="flex-1">
          <Text className={typography.eyebrow}>
            {`${day.eyebrow} · ${step + 1} OF ${ids.length}`}
          </Text>
          {pill ? (
            <View
              accessible
              accessibilityLabel={`Last answer: ${pill.label}, ${pill.answer}`}
              className="self-start rounded-full bg-pine-soft px-[11px] py-[5px] mt-3.5"
            >
              <Text className="font-sans-bold text-[11.5px] text-pine">{`✓ ${pill.label}: ${pill.answer}`}</Text>
            </View>
          ) : null}
          <Text accessibilityRole="header" className="font-serif text-[26px] leading-[34px] text-ink mt-3">
            {question}
          </Text>
          <Text className="font-sans text-[13px] leading-[20px] text-mut mt-1.5">Pick the closest, or skip.</Text>
          <View className="flex-1 max-h-[470px] gap-2.5 mt-5">
            {answers.map((a, i) => {
              const selected = chosen === i;
              return (
                <Pressable
                  key={a.label}
                  accessibilityRole="button"
                  accessibilityLabel={a.description ? `${a.label}, ${a.description}` : a.label}
                  accessibilityState={{ selected }}
                  onPress={() => rateSymptom(i)}
                  className={cn(
                    'flex-1 min-h-[56px] max-h-[110px] flex-row items-center justify-between gap-3 rounded-2xl bg-card px-4 py-[13px]',
                    selected ? 'border-2 border-pine' : 'border border-line'
                  )}
                >
                  <Text className="font-serif text-[18px] leading-[24px] text-ink">{a.label}</Text>
                  {a.description ? (
                    <Text className="max-w-[170px] text-right font-sans text-[11.5px] leading-[16px] text-mut">
                      {a.description}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip"
            onPress={() => rateSymptom(null)}
            className="self-center min-h-[44px] justify-center px-4 py-2 mt-3.5"
          >
            <Text className="font-sans-bold text-[12.5px] text-mut">Skip</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
      <View className="px-6 pb-4">
        <ProgressDots count={ids.length} current={step} />
      </View>
    </View>
  );
}

/** The pill for the previous answer, shown as e.g. "✓ Cramping: moderate" / "✓ Cramping: skipped". */
function carryForward(
  prevId: string | undefined,
  catalogue: NonNullable<ProcedureContent['symptoms']>,
  symptoms: Record<string, number | null> | undefined
): { label: string; answer: string } | null {
  if (prevId === undefined || !symptoms || !(prevId in symptoms)) return null;
  const prev = catalogue[prevId];
  if (!prev) return null;
  const v = symptoms[prevId];
  const answer = v == null ? 'skipped' : (prev.options ?? SCALE)[v]?.label.toLowerCase();
  return answer ? { label: prev.label, answer } : null;
}
