import { Pressable, Text } from 'react-native';

import { ui } from './theme';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
}) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[primary ? ui.button : ui.secondaryButton, disabled && ui.disabled]}
    >
      <Text style={primary ? ui.buttonText : ui.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}
