import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import LanguageAudioHeader from '../../../components/common/LanguageAudioHeader';
import { useLang } from '../../../context/LangContext';
import { useAudioScreen } from '../../../context/AudioContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';

const ForgotPasswordScreen: React.FC = () => {
  const navigation = useNavigation();
  const { t } = useLang();
  const s = useThemedStyles(baseStyles);
  useAudioScreen(t('forgotInstructions'));

  return (
    <SafeAreaView style={s.safe}>
      <LanguageAudioHeader />
      <ScrollView style={s.scrollView} contentContainerStyle={s.container}>
        <Pressable style={s.backBtn} onPress={() => navigation.goBack()}>
          <Text style={s.backText}>← {t('back')}</Text>
        </Pressable>
        <View style={s.memeBox}>
          <Text style={s.memeTitle}>{t('forgotTitle')}</Text>
          <Text style={s.memeSub}>{t('forgotMessage')}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollView: { flex: 1 },
  container: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16 },
  backBtn: { marginBottom: 32 },
  backText: { fontSize: 13, color: '#000000' },
  memeBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 60,
  },
  memeEmoji: { fontSize: 72, marginBottom: 20 },
  memeTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#000000',
    textAlign: 'center',
    marginBottom: 14,
  },
  memeSub: {
    fontSize: 14,
    color: '#555555',
    textAlign: 'center',
    lineHeight: 22,
  },
  placeholder: {
    fontSize: 10,
    color: '#AAAAAA',
    textAlign: 'center',
    paddingBottom: 20,
  },
});

export default ForgotPasswordScreen;
