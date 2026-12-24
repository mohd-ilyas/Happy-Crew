import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';

import { AppHeader } from '../../../components/common/AppHeader';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { useThemedStyles } from '../../../theme/useThemedStyles';

type Route = RouteProp<AuthStackParamList, 'FeaturePlaceholder'>;

const FeaturePlaceholderScreen: React.FC = () => {
  const route = useRoute<Route>();
  const { palette } = useTheme();
  const s = useThemedStyles(baseStyles);
  const title = route.params?.title || 'Notice';

  return (
    <SafeAreaView style={s.safe}>
      <AppHeader title={title} />
      <ScrollView style={s.scrollView} contentContainerStyle={s.body}>
        <View style={[s.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[s.heading, { color: palette.text }]}>{title}</Text>
          <Text style={[s.message, { color: palette.text }]}>
            This page is currently under active development.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollView: { flex: 1 },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 2,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  heading: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
});

export default FeaturePlaceholderScreen;
