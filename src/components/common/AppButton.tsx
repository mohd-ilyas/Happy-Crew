import React from 'react';

import {
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import colors from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

const AppButton: React.FC<AppButtonProps> = ({
  title,
  onPress,
  loading = false,
  disabled = false,
}) => {
  const { palette } = useTheme();
  const themedStyles = useThemedStyles(styles);
  return (
    <Pressable
      style={({ pressed }) => [
        themedStyles.button,
        pressed && themedStyles.pressed,
        (disabled || loading) && themedStyles.disabled,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator color={palette.inverseText} />
      ) : (
        <Text style={themedStyles.buttonText}>
          {title}
        </Text>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    width: '100%',
    height: 52,
    backgroundColor: colors.black,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  buttonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },

  pressed: {
    opacity: 0.8,
  },

  disabled: {
    opacity: 0.5,
  },
});

export default AppButton;