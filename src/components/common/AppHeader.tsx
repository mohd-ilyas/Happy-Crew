import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import colors from '../../theme/colors';

interface AppHeaderProps {
  onAudioPress?: () => void;
  onBackPress?: () => void;
}

const AppHeader: React.FC<AppHeaderProps> = ({ onAudioPress, onBackPress }) => (
  <View style={s.bar}>
    {onBackPress ? (
      <Pressable style={s.backBtn} onPress={onBackPress} accessibilityLabel="Go back">
        <Text style={s.backArrow}>←</Text>
      </Pressable>
    ) : (
      <View style={s.spacer} />
    )}

   
    <Pressable style={s.audioBtn} onPress={onAudioPress} accessibilityLabel="Audio assistance">
      <Text style={s.audioIcon}>🔊</Text>
    </Pressable>
  </View>
);

const s = StyleSheet.create({
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderGray,
    marginBottom: 12,
  },
  spacer: { width: 36 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mintGreenHover,
    borderWidth: 1.5,
    borderColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: { fontSize: 18, color: colors.leafGreen, fontWeight: '700' },
  title: { fontSize: 18, fontWeight: '800', color: colors.leafGreen, letterSpacing: 1 },
  audioBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioIcon: { fontSize: 16, color: colors.black },
});

export default AppHeader;
