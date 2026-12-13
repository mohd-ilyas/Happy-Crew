import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import LanguageAudioHeader from '../../../components/common/LanguageAudioHeader';
import { useLang } from '../../../context/LangContext';
import { useAudioScreen } from '../../../context/AudioContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';

const TermsScreen: React.FC = () => {
  const navigation = useNavigation();
  const { t } = useLang();
  const s = useThemedStyles(baseStyles);
  useAudioScreen(t('termsInstructions'));

  return (
    <SafeAreaView style={s.safe}>
      <LanguageAudioHeader />
      <View style={s.header}>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={s.backText}>← {t('back')}</Text>
        </Pressable>
        <Text style={s.title}>{t('termsTitle')}</Text>
        <View style={{ width: 48 }} />
      </View>
      <ScrollView style={s.scrollView} contentContainerStyle={s.body}>
        <Text style={s.comingSoon}>📄</Text>
        <Text style={s.heading}>{t('termsHeading')}</Text>
        <Text style={s.sub}>
          {t('termsMessage')}
        </Text>
        <Text style={s.placeholder}>
          — Happy Crew, EvoRES Technology LLP —
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollView: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  backText: { fontSize: 13, color: '#000000', width: 48 },
  title: { fontSize: 14, fontWeight: '700', color: '#000000' },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  comingSoon: { fontSize: 64, marginBottom: 20, textAlign: 'center' },
  heading: { fontSize: 20, fontWeight: '800', color: '#000000', marginBottom: 12, textAlign: 'center' },
  sub: { fontSize: 13, color: '#555555', textAlign: 'center', lineHeight: 22 },
  placeholder: { fontSize: 11, color: '#AAAAAA', marginTop: 32, textAlign: 'center' },
});

export default TermsScreen;
