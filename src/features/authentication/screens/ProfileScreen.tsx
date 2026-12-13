import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';

import { AuthStackParamList } from '../../../navigation/types';
import { useTheme } from '../../../context/ThemeContext';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Profile'>;

const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { palette } = useTheme();

  const menu = ['Wallet', 'History', 'Services', 'Vehicles', 'Customer Support', 'Help', 'Announcements', 'Settings', 'Terms & Conditions', 'About'];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <Pressable style={styles.profileCard} onPress={() => navigation.navigate('Account')} accessibilityRole="button">
          <View style={styles.profileIcon}>
            <Svg width={44} height={44} viewBox="0 0 24 24" fill="none">
              <Path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 21v-2a7.5 7.5 0 0 1 15 0v2" stroke="#000" strokeWidth={1.5} />
            </Svg>
          </View>
          <View>
            <Text style={styles.profileName}>Pranay Swaroop</Text>
            <Text style={styles.profileMeta}>4.5 <Text>★</Text>  By 495  <Text>👤</Text></Text>
          </View>
        </Pressable>
        {menu.map((item) => (
          <Pressable
            key={item}
            style={styles.menuItem}
            onPress={item === 'Settings' ? () => navigation.navigate('Account') : undefined}
            accessibilityRole="button"
          >
            <Text style={styles.menuText}>{item}</Text>
          </Pressable>
        ))}
        <Pressable style={styles.menuItem} onPress={() => navigation.navigate('Login')} accessibilityRole="button">
          <Text style={styles.menuText}>Logout</Text>
        </Pressable>
      </ScrollView>
      <Text style={styles.footer}>© All Rights Reserved with EvoRES Technology LLP</Text>
      <View style={styles.bottomNav}>
        <Pressable style={styles.navButton} onPress={() => navigation.navigate('Home')} accessibilityRole="button">
          <Text style={styles.navText}>⌂</Text>
        </Pressable>
        <Pressable style={styles.navButton} accessibilityRole="button"><Text style={styles.navText}>◷</Text></Pressable>
        <Pressable style={[styles.navButton, styles.navActive]} accessibilityRole="button"><Text style={[styles.navText, styles.navTextActive]}>♙</Text></Pressable>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollView: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 32, paddingBottom: 12 },
  profileCard: { height: 132, borderWidth: 2, borderColor: '#000', flexDirection: 'row', alignItems: 'center', padding: 16, marginBottom: 16 },
  profileIcon: { width: 96, height: 96, borderWidth: 2, borderColor: '#000', alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  profileName: { fontSize: 22, fontWeight: '800', color: '#000' },
  profileMeta: { marginTop: 8, fontSize: 13, fontWeight: '700' },
  menuItem: { height: 56, borderWidth: 2, borderColor: '#000', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  menuText: { fontSize: 16, fontWeight: '800', color: '#000' },
  footer: { textAlign: 'center', fontSize: 10, color: '#777', paddingVertical: 8 },
  bottomNav: { height: 74, borderTopWidth: 2, borderTopColor: '#000', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  navButton: { width: '31%', height: 58, borderWidth: 2, borderColor: '#000', alignItems: 'center', justifyContent: 'center' },
  navActive: { backgroundColor: '#000' },
  navText: { fontSize: 24, color: '#000' },
  navTextActive: { color: '#FFF' },
});

export default ProfileScreen;
