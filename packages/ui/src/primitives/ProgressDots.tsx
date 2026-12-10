import { View } from 'react-native';

export interface ProgressDotsProps { count: number; current: number }

/** Design .dots: a clay pill for the current step, line-colored dots otherwise. */
export function ProgressDots({ count, current }: ProgressDotsProps) {
  return (
    <View accessible accessibilityLabel={`Step ${current + 1} of ${count}`} className="flex-row justify-center gap-[7px] mb-1.5">
      {Array.from({ length: count }, (_, i) =>
        i === current
          ? <View key={i} testID="dot-on" className="h-[7px] w-[22px] rounded-[4px] bg-clay" />
          : <View key={i} testID="dot" className="h-[7px] w-[7px] rounded-full bg-line" />
      )}
    </View>
  );
}
