import { Pressable, Text } from 'react-native';

export type ButtonVariant = 'primary' | 'pine' | 'ghost';
const box: Record<ButtonVariant, string> = {
  primary: 'bg-clay-fill py-[15px]',
  pine: 'bg-pine py-[15px]',
  ghost: 'border-[1.5px] border-line py-[13px]'
};
const text: Record<ButtonVariant, string> = { primary: 'text-white', pine: 'text-white', ghost: 'text-mut' };

export interface ButtonProps { variant: ButtonVariant; label: string; onPress: () => void }

/** Full-width pill button (design .btn). White text only on clay-fill / pine (contrast rule). */
export function Button({ variant, label, onPress }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`w-full items-center justify-center rounded-full px-2.5 ${box[variant]}`}
    >
      <Text className={`font-sans-bold text-[14px] ${text[variant]}`}>{label}</Text>
    </Pressable>
  );
}
