import React from 'react';
import { View, Text, StyleSheet, Pressable, PressableProps } from 'react-native';

/* Color map — brand is now pitch black to match the high-contrast B&W theme */
const colorMap: Record<string, { bg: string; text: string }> = {
  brand: { bg: '#111111', text: '#FFFFFF' },
  red:   { bg: '#EF4444', text: '#FFFFFF' },
  gray:  { bg: '#9CA3AF', text: '#FFFFFF' },
};

interface BadgeWithDotProps extends PressableProps {
  type?: 'pill-color';
  color?: keyof typeof colorMap;
  disabled?: boolean;
  children: React.ReactNode;
}

export const BadgeWithDot: React.FC<BadgeWithDotProps> = ({
  type = 'pill-color',
  color = 'brand',
  disabled = false,
  children,
  onPress,
  ...rest
}) => {
  const { bg, text } = colorMap[color] ?? colorMap.brand;

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={[
        styles.pill,
        { backgroundColor: bg },
        disabled && styles.disabled,
      ]}
      {...rest}
    >
      {/* Small dot indicator on the left */}
      <View style={[styles.dot, { backgroundColor: text }]} />
      <Text style={[styles.label, { color: text }]}>{children}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.85,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.35,
  },
});
