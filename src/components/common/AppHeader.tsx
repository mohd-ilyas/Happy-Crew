import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { AudioButton, BackButton } from '../icons/HeaderIcons';
import { useTheme } from '../../context/ThemeContext';

interface AppHeaderProps {
  title: string;
  onBack?: () => void;
  showBack?: boolean;
  showAudio?: boolean;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  onBack,
  showBack = true,
  showAudio = true,
}) => {
  const navigation = useNavigation();
  const { mode, palette } = useTheme();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  return (
    <View
      style={[
        styles.header,
        mode === 'dark' && { borderBottomWidth: 1, borderBottomColor: palette.border },
      ]}
    >
      <View style={styles.left}>
        {showBack ? <BackButton onPress={handleBack} accessibilityLabel="Back" /> : null}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {showAudio ? <AudioButton /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#000000',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 10,
  },
  title: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
});

export default AppHeader;
