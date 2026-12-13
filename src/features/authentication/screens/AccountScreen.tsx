import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';

import { AuthStackParamList } from '../../../navigation/types';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Account'>;

type AccountProfile = {
  fullName: string;
  mobileNumber: string;
  email: string;
  username: string;
  dateOfBirth: string;
  referralCode: string;
};

type AccountFieldProps = {
  label: string;
  value: string;
  editable?: boolean;
  placeholder?: string;
  onChangeText?: (value: string) => void;
};

const AccountField: React.FC<AccountFieldProps> = ({
  label,
  value,
  editable = false,
  placeholder = 'Not provided',
  onChangeText,
}) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label.toUpperCase()}</Text>
    <TextInput
      style={[styles.input, editable && styles.editableInput]}
      value={value}
      editable={editable}
      onChangeText={onChangeText}
      placeholder={editable ? placeholder : 'Not provided'}
      placeholderTextColor="#777"
    />
  </View>
);

const AccountDateField: React.FC<{
  label: string;
  value: string;
  editable: boolean;
  onChangeText: (value: string) => void;
}> = ({ label, value, editable, onChangeText }) => {
  const [showCalendar, setShowCalendar] = useState(false);
  const parsedDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const baseDate = parsedDate
    ? new Date(Number(parsedDate[3]), Number(parsedDate[2]) - 1, Number(parsedDate[1]))
    : new Date();
  const [calendarMonth, setCalendarMonth] = useState(baseDate.getMonth());
  const [calendarYear, setCalendarYear] = useState(baseDate.getFullYear());
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const firstWeekday = new Date(calendarYear, calendarMonth, 1).getDay();
  const days: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  while (days.length % 7 !== 0) days.push(null);

  const changeMonth = (increment: number) => {
    const nextMonth = new Date(calendarYear, calendarMonth + increment, 1);
    setCalendarMonth(nextMonth.getMonth());
    setCalendarYear(nextMonth.getFullYear());
  };

  return (
    <View style={[styles.field, styles.dateField]}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <View style={styles.dateInputRow}>
        <TextInput
          style={[styles.input, styles.dateInput, editable && styles.editableInput]}
          value={value}
          editable={editable}
          onChangeText={(text) => {
            const digits = text.replace(/\D/g, '').slice(0, 8);
            const formatted = digits.length > 4
              ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
              : digits.length > 2
                ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                : digits;
            onChangeText(formatted);
          }}
          placeholder={editable ? 'dd/mm/yyyy' : 'Not provided'}
          placeholderTextColor="#777"
          keyboardType="number-pad"
          maxLength={10}
          accessibilityLabel={label}
        />
        <Pressable
          style={[styles.calendarButton, !editable && styles.disabledCalendarButton]}
          disabled={!editable}
          onPress={() => {
            const date = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
            if (date) {
              setCalendarMonth(Number(date[2]) - 1);
              setCalendarYear(Number(date[3]));
            }
            setShowCalendar(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${label} calendar`}
          accessibilityState={{ disabled: !editable }}
        >
          <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
            <Path d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z" stroke="#000" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Pressable>
      </View>
      <Modal visible={showCalendar} transparent animationType="fade" onRequestClose={() => setShowCalendar(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowCalendar(false)} />
          <View style={styles.calendarCard}>
            <View style={styles.calendarHeader}>
              <Pressable onPress={() => changeMonth(-1)} accessibilityRole="button" accessibilityLabel="Previous month">
                <Text style={styles.monthArrow}>‹</Text>
              </Pressable>
              <Text style={styles.calendarTitle}>
                {new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(calendarYear, calendarMonth, 1))} {calendarYear}
              </Text>
              <Pressable onPress={() => changeMonth(1)} accessibilityRole="button" accessibilityLabel="Next month">
                <Text style={styles.monthArrow}>›</Text>
              </Pressable>
            </View>
            <View style={styles.calendarGrid}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                <Text key={`weekday-${index}`} style={styles.calendarWeekday}>{day}</Text>
              ))}
              {days.map((day, index) => (
                day === null ? (
                  <View key={`empty-${index}`} style={styles.calendarDay} />
                ) : (
                  <Pressable
                    key={`day-${day}`}
                    style={styles.calendarDay}
                    onPress={() => {
                      onChangeText(`${String(day).padStart(2, '0')}/${String(calendarMonth + 1).padStart(2, '0')}/${calendarYear}`);
                      setShowCalendar(false);
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={styles.calendarDayText}>{day}</Text>
                  </Pressable>
                )
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const AccountScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const [profile, setProfile] = useState<AccountProfile>({
    fullName: '',
    mobileNumber: '',
    email: '',
    username: '',
    dateOfBirth: '',
    referralCode: '',
  });
  const [isEditing, setIsEditing] = useState(false);
  const [showSaveNotice, setShowSaveNotice] = useState(false);

  const updateProfile = (field: keyof AccountProfile, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const handleEditSavePress = () => {
    if (isEditing) {
      setIsEditing(false);
      setShowSaveNotice(true);
      return;
    }

    setShowSaveNotice(false);
    setIsEditing(true);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()} accessibilityRole="button"><Text style={styles.backText}>←</Text></Pressable>
        <Pressable
          style={styles.saveButton}
          onPress={handleEditSavePress}
          accessibilityRole="button"
          accessibilityLabel={isEditing ? 'Save profile changes' : 'Edit profile'}
        >
          <Text style={styles.saveText}>{isEditing ? 'SAVE' : 'EDIT'}</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <View style={styles.profileIcon}><Svg width={38} height={38} viewBox="0 0 24 24" fill="none"><Path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 21v-2a7.5 7.5 0 0 1 15 0v2" stroke="#000" strokeWidth={1.5} /></Svg></View>
          <View style={styles.profileDetails}>
            <Text style={styles.profileName}>{profile.fullName || 'Profile details'}</Text>
            <Text style={styles.profileMeta}>Account information</Text>
          </View>
          <View style={styles.riderIdInfo} accessibilityLabel="Rider ID: Not available">
            <Text style={styles.riderIdLabel}>RIDER ID</Text>
            <Text style={styles.riderIdValue}>Not available</Text>
          </View>
        </View>

        {showSaveNotice ? (
          <Text style={styles.saveNotice}>
            No backend is connected. Changes are only kept while this page remains open.
          </Text>
        ) : null}

        <AccountField
          label="Full name as per Aadhaar"
          value={profile.fullName}
          editable={isEditing}
          placeholder="Enter full name"
          onChangeText={(value) => updateProfile('fullName', value)}
        />
        <AccountField
          label="Mobile number"
          value={profile.mobileNumber}
          editable={isEditing}
          placeholder="Enter mobile number"
          onChangeText={(value) => updateProfile('mobileNumber', value)}
        />
        <AccountField
          label="Email ID"
          value={profile.email}
          editable={isEditing}
          placeholder="Enter email address"
          onChangeText={(value) => updateProfile('email', value)}
        />
        <AccountField
          label="Username"
          value={profile.username}
          editable={isEditing}
          placeholder="Enter username"
          onChangeText={(value) => updateProfile('username', value)}
        />
        <Text style={styles.section}>Change Password</Text>
        <AccountField label="Gender" value="Not provided" />
        <View style={styles.row}>
          <AccountDateField
            label="Date of birth"
            value={profile.dateOfBirth}
            editable={isEditing}
            onChangeText={(value) => updateProfile('dateOfBirth', value)}
          />
          <View style={styles.fieldSmall}>
            <Text style={styles.label}>AGE</Text>
            <TextInput style={styles.input} value="Not available" editable={false} />
          </View>
        </View>
        <AccountField
          label="Referral code"
          value={profile.referralCode}
          editable={isEditing}
          placeholder="Enter referral code"
          onChangeText={(value) => updateProfile('referralCode', value)}
        />

        <Text style={styles.section}>KYC Documents</Text>
        <AccountField label="Aadhaar card number" value="Not provided" />
        <AccountField label="Aadhaar card front" value="Not uploaded" />
        <AccountField label="Aadhaar card back" value="Not uploaded" />
        <AccountField label="PAN card number" value="Not provided" />
        <AccountField label="PAN card front" value="Not uploaded" />
        <AccountField label="PAN card back" value="Not uploaded" />
        <AccountField label="Driving licence number" value="Not provided" />
        <AccountField label="Driving licence front" value="Not uploaded" />
        <AccountField label="Driving licence back" value="Not uploaded" />
        <AccountField label="Fitness certificate number" value="Not provided" />
        <AccountField label="Fitness certificate front" value="Not uploaded" />
        <AccountField label="Fitness certificate back" value="Not uploaded" />
        <AccountField label="Police NOC front" value="Not uploaded" />
        <AccountField label="Police NOC back" value="Not uploaded" />

        <Pressable style={styles.deleteButton} accessibilityRole="button"><Text style={styles.deleteText}>DELETE ACCOUNT</Text></Pressable>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFF' },
  scrollView: { flex: 1 },
  topBar: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  back: { width: 34, height: 34, borderWidth: 2, borderColor: '#000', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 20, color: '#000' },
  content: { flexGrow: 1, paddingHorizontal: 8, paddingBottom: 20 },
  profileCard: { minHeight: 92, borderWidth: 2, borderColor: '#000', flexDirection: 'row', alignItems: 'center', padding: 10, marginBottom: 10 },
  profileIcon: { width: 62, height: 62, borderWidth: 2, borderColor: '#000', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  profileDetails: { flex: 1, minWidth: 0 },
  profileName: { fontSize: 18, fontWeight: '800' },
  profileMeta: { marginTop: 6, fontSize: 11, fontWeight: '700' },
  riderIdInfo: { alignItems: 'flex-end', marginLeft: 8 },
  riderIdLabel: { fontSize: 8, fontWeight: '900' },
  riderIdValue: { maxWidth: 84, marginTop: 4, fontSize: 9, fontWeight: '700', textAlign: 'right' },
  saveButton: { marginLeft: 'auto', backgroundColor: '#000', paddingHorizontal: 10, height: 30, justifyContent: 'center' },
  saveText: { color: '#FFF', fontSize: 9, fontWeight: '800' },
  saveNotice: { color: '#8A4B08', fontSize: 11, marginBottom: 10 },
  field: { marginBottom: 9 },
  dateField: { flex: 2 },
  row: { flexDirection: 'row', gap: 8 },
  fieldSmall: { flex: 1, marginBottom: 9 },
  label: { fontSize: 8, fontWeight: '900', color: '#000', marginBottom: 3 },
  input: { height: 34, borderWidth: 2, borderColor: '#000', paddingHorizontal: 8, fontSize: 11, color: '#000' },
  editableInput: { backgroundColor: '#FFF' },
  dateInputRow: { flexDirection: 'row', borderWidth: 2, borderColor: '#000', height: 34 },
  dateInput: { flex: 1, height: 30, borderWidth: 0 },
  calendarButton: { width: 36, height: 30, borderLeftWidth: 1, borderLeftColor: '#000', alignItems: 'center', justifyContent: 'center' },
  disabledCalendarButton: { opacity: 0.4 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.35)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  calendarCard: { width: '100%', maxWidth: 340, backgroundColor: '#FFF', borderWidth: 2, borderColor: '#000', padding: 12 },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  monthArrow: { fontSize: 26, color: '#000', paddingHorizontal: 8 },
  calendarTitle: { fontSize: 14, fontWeight: '700', color: '#000' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarWeekday: { width: '14.285%', textAlign: 'center', fontSize: 11, fontWeight: '700', paddingVertical: 8 },
  calendarDay: { width: '14.285%', height: 38, alignItems: 'center', justifyContent: 'center' },
  calendarDayText: { color: '#000', fontSize: 12 },
  section: { backgroundColor: '#F2F2F2', height: 28, textAlign: 'center', textAlignVertical: 'center', fontSize: 9, fontWeight: '900', marginBottom: 9 },
  deleteButton: { height: 38, borderWidth: 2, borderColor: '#000', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  deleteText: { fontSize: 11, fontWeight: '900' },
});

export default AccountScreen;
