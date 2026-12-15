import type { DayContent, ProcedureContent, Symptom } from '@postpal/content';
import { Pressable, Text, View } from 'react-native';
import { aboveRange, rangeStatus } from '../derive';
import { cn } from '../primitives/typography';
import { SEVERITY } from '../severity';
import { useDaybook } from '../store';
import { NoteField } from './NoteField';

export interface AnswersCardProps {
  day: DayContent;
  /** Supplies the symptom catalogue (labels, choice options) (D4). */
  content: ProcedureContent;
}

interface AnswerText { text: string; strong: boolean }

/**
 * One answer as the card reads it: `moderate · usual for day 1`,
 * `severe · outside the usual`, `none`, `skipped`, or a choice symptom's own
 * answer (`swelling or a lump · call your clinic`). The range text appears only
 * when the day has a `usual` (D2); `above` comes from aboveRange (R2), and an
 * answer below the range reads just its level.
 */
function answerText(
  v: number | null, symptom: Symptom | undefined, usual: readonly [number, number] | undefined,
  above: boolean, day: number
): AnswerText {
  if (v == null) return { text: 'skipped', strong: false };
  const option = symptom?.options?.[v];
  if (option) {
    const label = option.label.toLowerCase();
    return option.call ? { text: `${label} · call your clinic`, strong: true } : { text: label, strong: false };
  }
  const level = SEVERITY[v]?.label.toLowerCase() ?? '';
  if (above) return { text: `${level} · outside the usual`, strong: true };
  if (v > 0 && rangeStatus(v, usual) === 'usual') return { text: `${level} · usual for day ${day}`, strong: false };
  return { text: level, strong: false };
}

/**
 * Today's answers before there is a history to chart (D6; design:
 * checkin-symptoms-only.html screen 3): one row per symptom in the day's
 * check-in order, `change →` back into the check-in, then today's note (D1).
 * There is no "Feeling" row (D0).
 */
export function AnswersCard({ day, content }: AnswersCardProps) {
  const dayNum = useDaybook((s) => s.day);
  const ans = useDaybook((s) => s.answers[s.day]);
  const reopenCheckin = useDaybook((s) => s.reopenCheckin);

  const catalogue = content.symptoms ?? {};
  const rows = (day.checkin?.symptoms ?? []).filter((s) => ans && s.id in ans.symptoms);
  const above = new Set(ans ? aboveRange(day, ans).map((item) => item.id) : []);

  return (
    <View className="mt-[18px] rounded-[14px] border border-line bg-card px-3.5 pt-1">
      {rows.map((s) => {
        const symptom = catalogue[s.id];
        const { text, strong } = answerText(ans?.symptoms[s.id] ?? null, symptom, s.usual, above.has(s.id), dayNum);
        const label = symptom?.label ?? s.id;
        return (
          <View
            key={s.id}
            accessible
            accessibilityLabel={`${label}, ${text}`}
            className="flex-row items-baseline justify-between gap-3 border-b border-line py-[9px]">
            <Text className="font-sans text-[13px] text-mut">{label}</Text>
            <Text className={cn('shrink text-right font-serif-italic text-[13px]', strong ? 'text-clay-deep' : 'text-pine')}>
              {text}
            </Text>
          </View>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change today's answers"
        onPress={reopenCheckin}
        hitSlop={8}
        className="min-h-11 justify-center self-end"
      >
        <Text className="font-sans-bold text-[11px] text-clay-deep">change →</Text>
      </Pressable>
      <View className="pb-1.5">
        <NoteField />
      </View>
    </View>
  );
}
