import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, Text } from 'react-native';

import { colors, ui } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  icon?: IconName;
}) {
  const primary = variant === 'primary';
  const textStyle =
    variant === 'primary'
      ? ui.buttonText
      : variant === 'danger'
        ? ui.dangerButtonText
        : ui.secondaryButtonText;
  const iconColor =
    variant === 'primary'
      ? colors.primaryText
      : variant === 'danger'
        ? colors.emergency
        : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        primary ? ui.button : ui.secondaryButton,
        disabled && ui.disabled,
        pressed && { opacity: 0.8 },
      ]}
    >
      {icon && <Ionicons name={icon} size={22} color={iconColor} accessibilityElementsHidden />}
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  );
}
