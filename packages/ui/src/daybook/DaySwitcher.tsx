import { useContext, useState } from 'react';
import type { ReactNode } from 'react';
import type { ProcedureContent } from '@postpal/content';
import { listDays } from '@postpal/content';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useDaybook } from '../store';

export interface DaySwitcherProps {
  content: ProcedureContent;
  /** Show the "Setup" pill that re-enters onboarding (needs a patient + onboarding copy). */
  canOnboard: boolean;
}

/**
 * The dev-only prototype switcher, hidden so demos look like the real app.
 * An invisible 44×44 target in the top-right corner opens it on a long-press
 * (a plain tap does nothing); long-pressing again, tapping outside, or picking
 * a pill closes it. Not available during onboarding.
 *
 * The pills are deliberately NOT product-styled: the hardcoded grays mean
 * they never read as part of the product.
 *
 * Positioning uses the safe-area inset as an inline `top`: absolutely
 * positioned children ignore the parent SafeAreaView's padding, so a class
 * offset alone lands under the device status bar. The inset varies per device,
 * so it can't be a static class.
 */
export function DaySwitcher({ content, canOnboard }: DaySwitcherProps) {
  const currentDay = useDaybook((s) => s.day);
  const phase = useDaybook((s) => s.phase);
  const switchDay = useDaybook((s) => s.switchDay);
  const startOnboarding = useDaybook((s) => s.startOnboarding);
  // Context, not useSafeAreaInsets(): that hook throws without a provider (e.g.
  // tests); with none, 0 is the right inset.
  const top = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const [open, setOpen] = useState(false);

  if (phase === 'onboard') return null;

  const pick = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <>
      {open && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close prototype controls"
          onPress={() => setOpen(false)}
          className="absolute inset-0 z-[99]"
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Prototype controls"
        accessibilityHint="Long-press to show the prototype day switcher"
        onLongPress={() => setOpen((o) => !o)}
        delayLongPress={600}
        className="absolute right-0 z-[100] h-11 w-11"
        style={{ top }}
      />
      {open && (
        <View
          className="absolute right-2.5 z-[101] flex-row gap-1 rounded-[12px] bg-[#f6f6f6] border border-[#ddd] p-1.5"
          style={{ top: top + 44 }}
        >
          {canOnboard && (
            <DevPill label="Setup" active={false} onPress={pick(startOnboarding)}>
              Setup
            </DevPill>
          )}
          {listDays(content).map((n) => (
            <DevPill key={n} label={`Day ${n}`} active={n === currentDay} onPress={pick(() => switchDay(n))}>
              {n}
            </DevPill>
          ))}
        </View>
      )}
    </>
  );
}

interface DevPillProps {
  label: string;
  active: boolean;
  onPress: () => void;
  children: ReactNode;
}

/** One dev pill. The grays are deliberate: dev chrome must not read as product. */
function DevPill({ label, active, onPress, children }: DevPillProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`rounded-[10px] border py-[4px] px-[9px] ${
        active ? 'bg-[#888] border-[#888]' : 'bg-[#eee] border-[#ccc]'
      }`}
    >
      <Text className={`font-sans-semibold text-[12px] ${active ? 'text-white' : 'text-[#888]'}`}>
        {children}
      </Text>
    </Pressable>
  );
}
