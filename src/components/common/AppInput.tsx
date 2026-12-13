import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
  Pressable,
} from 'react-native';

interface AppInputProps extends TextInputProps {
  label: string;
  error?: string;
  prefix?: React.ReactNode;
  actionLabel?: string;
  actionNode?: React.ReactNode;
  actionDisabled?: boolean;
  onActionPress?: () => void;
  verified?: boolean;
}

const AppInput: React.FC<AppInputProps> = ({
  label,
  error,
  prefix,
  actionLabel,
  actionNode,
  actionDisabled,
  onActionPress,
  verified,
  ...inputProps
}) => {
  return (
    <View style={styles.container}>
      {/* Field label — small, bold, uppercase-style */}
      <Text style={styles.label}>{label}</Text>

      <View style={styles.inputRow}>

        {/* Optional prefix slot (e.g. flag + dial code) */}
        {prefix && (
          <View style={styles.prefix}>{prefix}</View>
        )}

        {/* Input wrapper — shows green border when verified, red when error */}
        <View style={[
          styles.inputWrap,
          error    ? styles.errorBorder    : null,
          verified ? styles.verifiedBorder : null,
        ]}>
          <TextInput
            style={styles.input}
            placeholderTextColor="#999999"
            autoCorrect={false}
            {...inputProps}
          />
          {/* Green tick badge shown when field is verified */}
          {verified && (
            <View style={styles.verifiedTick}>
              <Text style={styles.verifiedTickText}>✓</Text>
            </View>
          )}
        </View>

        {/* Action slot — either a custom node (BadgeWithDot) or a plain text button */}
        {actionNode ?? (actionLabel && (
          <Pressable
            style={styles.action}
            onPress={actionDisabled ? undefined : onActionPress}
          >
            <Text style={[styles.actionText, actionDisabled && styles.actionDisabled]}>
              {actionLabel}
            </Text>
          </Pressable>
        ))}

      </View>

      {/* Inline error message */}
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  /* Outer wrapper — consistent bottom spacing between fields */
  container: {
    width: '100%',
    marginBottom: 12,
  },

  /* Small bold label above the input */
  label: {
    fontSize: 11,
    color: '#111111',
    marginBottom: 5,
    fontWeight: '600',
    letterSpacing: 0.3,
  },

  /* Row that holds prefix + input + action side by side */
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  /* Prefix box (flag + dial code) */
  prefix: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#333333',
    borderRadius: 6,
    backgroundColor: '#F5F5F5',
    gap: 4,
  },

  /* The main text input */
  input: {
    flex: 1,
    height: 42,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 13,
    color: '#111111',
    backgroundColor: '#FFFFFF',
  },

  /* Border box around the input + verified tick */
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderWidth: 1,
    borderColor: '#333333',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },

  /* Green border when field is verified */
  verifiedBorder: {
    borderColor: '#000000',
    borderWidth: 1.5,
  },

  /* Green tick badge on the right edge of a verified input */
  verifiedTick: {
    width: 28,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3eded',
  },
  verifiedTickText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Fallback plain-text action button */
  action: {
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  actionText: {
    fontSize: 10,
    color: '#111111',
    fontWeight: '600',
  },
  actionDisabled: {
    opacity: 0.35,
  },

  /* Red border + message for validation errors */
  errorBorder: {
    borderColor: '#DC2626',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 10,
    marginTop: 4,
  },
});

export default AppInput;
