import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '../../../components/common/AppHeader';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';

const COMPANY_WEBSITE = 'https://www.evorestechnology.com';

const WHAT_WE_OFFER = [
  {
    title: 'Ride Services:',
    description: 'Bike taxis, auto taxis, and city cab services.',
  },
  {
    title: 'Travel Services:',
    description: 'Local and intercity transportation.',
  },
  {
    title: 'Delivery Services:',
    description: 'Bike parcel and food delivery services.',
  },
  {
    title: 'Multiple Opportunities:',
    description: 'A platform where independent service providers can offer different services.',
  },
  {
    title: 'Convenience:',
    description: 'A single platform to discover and access multiple services.',
  },
] as const;

const AboutScreen: React.FC = () => {
  const { t } = useLang();
  const { palette } = useTheme();
  const s = useThemedStyles(baseStyles);

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: palette.background }]}>
      <AppHeader title={t('menuAbout')} showAudio={false} />

      <ScrollView
        style={s.scrollView}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[s.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[s.sectionHeading, { color: palette.text }]}>About Happy Crew</Text>
          <Text style={[s.bodyText, { color: palette.text }]}>
            Happy Crew is a multi-service gig marketplace platform developed by EvoRES Technology
            LLP, headquartered in Vijayawada, Andhra Pradesh, India.
          </Text>
          <Text style={[s.bodyText, { color: palette.text }]}>
            Happy Crew aims to bring together independent gig workers offering different services
            under one platform. These services include bike taxi, auto taxi, cab services, parcel
            delivery, food delivery, and other on-demand transportation and delivery services.
          </Text>
          <Text style={[s.bodyText, { color: palette.text }]}>
            We refer to the service providers on our platform as &quot;CREW&quot;, the people who
            make these services possible.
          </Text>
          <Text style={[s.bodyText, s.lastParagraph, { color: palette.text }]}>
            Our platform connects customers looking for convenient services with CREW members who are
            willing to provide them, creating opportunities for independent workers while making
            everyday services more accessible to customers.
          </Text>
        </View>

        <View style={[s.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[s.sectionHeading, { color: palette.text }]}>Our Mission</Text>
          <Text style={[s.bodyText, s.lastParagraph, { color: palette.text }]}>
            To create a unified marketplace that brings different gig workers and service providers
            together, simplifies access to everyday services, and creates flexible earning
            opportunities.
          </Text>
        </View>

        <View style={[s.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[s.sectionHeading, { color: palette.text }]}>What We Offer</Text>
          {WHAT_WE_OFFER.map((item, idx) => (
            <View
              key={item.title}
              style={[
                s.bulletRow,
                idx === WHAT_WE_OFFER.length - 1 && s.lastParagraph,
              ]}
            >
              <Text style={[s.bulletDot, { color: palette.text }]}>•</Text>
              <Text style={[s.bulletText, { color: palette.text }]}>
                <Text style={s.boldText}>{item.title} </Text>
                {item.description}
              </Text>
            </View>
          ))}
        </View>

        <View style={[s.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[s.sectionHeading, { color: palette.text }]}>Our CREW</Text>
          <Text style={[s.bodyText, s.lastParagraph, { color: palette.text }]}>
            We believe that every service provider is an important part of the ecosystem.
            That&apos;s why we call our service providers CREW. Happy Crew aims to empower them with
            a platform where they can register, choose eligible services, manage their activities,
            and access earning opportunities.
          </Text>
        </View>

        <View style={[s.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[s.sectionHeading, { color: palette.text }]}>
            Developed &amp; Maintained By
          </Text>
          <Text style={[s.bodyText, { color: palette.text }]}>
            Happy Crew is developed, operated, and maintained by EvoRES Technology LLP, an Indian
            Product Based Technology company from Vijayawada, Andhra Pradesh.
          </Text>
          <View style={s.websiteRow}>
            <Text style={[s.boldText, { color: palette.text }]}>Website: </Text>
            <Pressable
              onPress={() => void Linking.openURL(COMPANY_WEBSITE)}
              accessibilityRole="link"
              accessibilityLabel={`Visit ${COMPANY_WEBSITE}`}
            >
              <Text style={[s.websiteLink, { color: palette.text }]}>{COMPANY_WEBSITE}</Text>
            </Pressable>
          </View>
        </View>

        <View
          style={[
            s.taglineBox,
            { borderColor: palette.border, backgroundColor: palette.inverseBackground },
          ]}
        >
          <Text style={[s.taglinePrimary, { color: palette.inverseText }]}>
            One Platform. Multiple Services. One CREW.
          </Text>
          <Text style={[s.taglineSecondary, { color: palette.inverseText }]}>
            Behind Every Happiness.
          </Text>
        </View>

        <Text style={[s.footer, { color: palette.mutedText }]}>
          {'\u00A9'} {t('companyFooterLlp')}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
  },
  card: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 16,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
  },
  bodyText: {
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 10,
  },
  lastParagraph: {
    marginBottom: 0,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  bulletDot: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '800',
  },
  bulletText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
  },
  boldText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  websiteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  websiteLink: {
    fontSize: 13.5,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  taglineBox: {
    borderWidth: 2,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 4,
  },
  taglinePrimary: {
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  taglineSecondary: {
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.4,
  },
  footer: {
    marginTop: 4,
    textAlign: 'center',
    fontSize: 11,
  },
});

export default AboutScreen;
