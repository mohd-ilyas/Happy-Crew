import React from 'react';
import { StyleProp, StyleSheet, Pressable, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAudio } from '../../context/AudioContext';
import { useLang } from '../../context/LangContext';
import { useTheme } from '../../context/ThemeContext';

interface PasswordVisibilityButtonProps {
  visible: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

export const PasswordVisibilityButton: React.FC<PasswordVisibilityButtonProps> = ({
  visible,
  onPress,
  style,
}) => {
  const { palette } = useTheme();
  const { t } = useLang();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(visible ? 'hide' : 'show')}
      accessibilityState={{ selected: visible }}
      style={({ pressed }) => [s.passwordButton, style, pressed && s.pressed]}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
          stroke={palette.text}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
          stroke={palette.text}
          strokeWidth={1.8}
        />
        {visible ? (
          <Path d="m4 4 16 16" stroke={palette.text} strokeWidth={1.8} strokeLinecap="round" />
        ) : null}
      </Svg>
    </Pressable>
  );
};

// ── Back Arrow (circle) ───────────────────────────────────────────────────────
interface BackButtonProps {
  onPress: () => void;
  accessibilityLabel?: string;
}

export const BackButton: React.FC<BackButtonProps> = ({
  onPress,
  accessibilityLabel = 'Go back',
}) => {
  const { palette } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [s.circleBtn, { backgroundColor: palette.surface }, pressed && s.pressed]}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M19 12H5m0 0 7-7m-7 7 7 7"
          stroke={palette.text}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
};

// ── Audio / Speaker (rounded square) ─────────────────────────────────────────
interface AudioButtonProps {
  onPress?: () => void;
  accessibilityLabel?: string;
}

export const AudioButton: React.FC<AudioButtonProps> = ({
  onPress,
  accessibilityLabel,
}) => {
  const { enabled, toggle } = useAudio();
  const { t } = useLang();
  const { palette } = useTheme();
  return (
    <Pressable
      onPress={() => {
        onPress?.();
        toggle();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: enabled }}
      accessibilityLabel={accessibilityLabel ?? t(enabled ? 'audioEnabled' : 'audioDisabled')}
      style={({ pressed }) => [
        s.squareBtn,
        { backgroundColor: palette.surface },
        pressed && s.pressed,
      ]}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"
          fill={palette.text}
        />
        {!enabled ? <Path d="M4 3l17 18" stroke={palette.text} strokeWidth={2} /> : null}
      </Svg>
    </Pressable>
  );
};

export const ThemeButton: React.FC = () => {
    const { mode, palette, toggleTheme } = useTheme();
    const { t } = useLang();
    const switchesToDark = mode === 'light';

    return (
      <Pressable
        onPress={toggleTheme}
        accessibilityRole="button"
        accessibilityLabel={t(switchesToDark ? 'switchToDarkTheme' : 'switchToLightTheme')}
        style={({ pressed }) => [
          s.squareBtn,
          { backgroundColor: palette.surface, borderColor: palette.border },
          pressed && s.pressed,
        ]}
      >
        <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
          {switchesToDark ? (
            <Path
              d="M20.2 15.3A8.4 8.4 0 0 1 8.7 3.8 8.5 8.5 0 1 0 20.2 15.3Z"
              fill={palette.text}
            />
          ) : (
            <>
              <Path
                d="M12 3v2m0 14v2M3 12h2m14 0h2M5.64 5.64l1.42 1.42m9.88 9.88 1.42 1.42m0-12.72-1.42 1.42m-9.88 9.88-1.42 1.42M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"
                stroke={palette.text}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}
        </Svg>
      </Pressable>
    );
};

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  pressed: { opacity: 0.65 },
  passwordButton: {
    width: 38,
    height: 35,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Circle back button
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Rounded-square audio button
  squareBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
