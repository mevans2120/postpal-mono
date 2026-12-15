import type { DayContent } from '@postpal/content';
import { Pressable, Text, View } from 'react-native';
import { renderCopy } from '../primitives/renderCopy';
import { FaceGlyph } from '../primitives/FaceGlyph';
import { FACE_LABELS, FACE_MOUTHS } from '../primitives/faces';
import { typography } from '../primitives/typography';
import { useDaybook } from '../store';

export interface CheckInProps {
  day: DayContent;
}

/**
 * The check-in phase (prototype render lines 893–919). Calm budget: eyebrow,
 * the FULL hero (no hairline, no toggle), and the one ask — five faces. Nothing
 * else competes.
 *
 * Interim stub (Task 5): the store no longer has a face (D0), so a face tap
 * just steps past the current check-in step via rateSymptom(null). Task 6
 * replaces this view with one symptom per screen.
 */
export function CheckIn({ day }: CheckInProps) {
  const rateSymptom = useDaybook((s) => s.rateSymptom);

  return (
    <>
      <View className="mt-[44px]">
        <Text className={typography.eyebrow}>{day.eyebrow}</Text>
        <Text className={`${typography.hero} mt-3`}>
          {renderCopy(day.heroFull, { em: 'font-serif-italic text-clay' })}
        </Text>
      </View>
      <View className="mt-9">
        <Text className={typography.facelab}>HOW DOES TODAY FEEL?</Text>
        <View className="flex-row gap-2.5 mt-3.5">
          {FACE_MOUTHS.map((_, i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={FACE_LABELS[i]}
              onPress={() => rateSymptom(null)}
              className="flex-1 aspect-[1/1.18] bg-card border border-line rounded-[18px] items-center justify-center shadow-[0_2px_8px_rgba(43,33,24,.05)]"
            >
              <FaceGlyph index={i} selected={false} size="80%" />
            </Pressable>
          ))}
        </View>
        <View className="flex-row justify-between mt-2.5">
          <Text className="font-serif-italic text-[11.5px] text-mut">a good day</Text>
          <Text className="font-serif-italic text-[11.5px] text-mut">a hard day</Text>
        </View>
      </View>
    </>
  );
}
