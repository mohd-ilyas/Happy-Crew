import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';

import { useLang } from '../../../context/LangContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { SignUpShell } from '../components/SignUpShell';
import { BankValues, FormField, signUpStyles } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'BankDetails'>;

const BankDetailsScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const styles = useThemedStyles(signUpStyles);
  const { bank, setBank, renderDocumentPicker } = useSignUp();

  const updateBank = (field: keyof BankValues, value: string) => {
    setBank((current) => ({ ...current, [field]: value }));
  };

  const canContinueFromBankDetails = Object.values(bank).every((value) => value.trim().length > 0);

  return (
    <SignUpShell step={3}>
      <View style={styles.form}>
        <Text style={styles.fieldLabel}>{t('profilePhotoLiveImage').toUpperCase()}</Text>
        {renderDocumentPicker('profilePhoto', 'profilePhotoLiveImage', false)}
        <FormField
          label={`${t('upiId')} (${t('forPayout')})`}
          value={bank.upiId}
          onChangeText={(value) => updateBank('upiId', value)}
          placeholder={t('upiId')}
          autoCapitalize="none"
        />
        <Text style={styles.fieldLabel}>{t('bankAccountDetails').toUpperCase()}</Text>
        <FormField
          label={t('bankName')}
          value={bank.bankName}
          onChangeText={(value) => updateBank('bankName', value)}
          placeholder={t('bankName')}
        />
        <FormField
          label={t('bankAccountHolderName')}
          value={bank.bankAccountHolderName}
          onChangeText={(value) => updateBank('bankAccountHolderName', value)}
          placeholder={t('bankAccountHolderName')}
          autoCapitalize="words"
        />
        <FormField
          label={t('accountNumber')}
          value={bank.accountNumber}
          onChangeText={(value) => updateBank('accountNumber', value.replace(/\D/g, ''))}
          placeholder={t('accountNumber')}
          keyboardType="number-pad"
        />
        <FormField
          label={t('ifscCode')}
          value={bank.ifscCode}
          onChangeText={(value) => updateBank('ifscCode', value.toUpperCase())}
          placeholder={t('ifscCode')}
          autoCapitalize="characters"
        />
        <FormField
          label={t('branchName')}
          value={bank.branchName}
          onChangeText={(value) => updateBank('branchName', value)}
          placeholder={t('branchName')}
        />
        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            !canContinueFromBankDetails && styles.continueButtonDisabled,
            pressed && styles.pressed,
          ]}
          onPress={() => navigation.navigate('ServiceSelection')}
          accessibilityRole="button"
          disabled={!canContinueFromBankDetails}
          accessibilityState={{ disabled: !canContinueFromBankDetails }}
        >
          <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
        </Pressable>
      </View>
    </SignUpShell>
  );
};

export default BankDetailsScreen;