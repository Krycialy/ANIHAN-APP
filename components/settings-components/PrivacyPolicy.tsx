import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import AppHeader from '../AppHeader';
import BottomNavigation from '../BottomNavigation';

interface PrivacyPolicyProps {
  onBack: () => void;
}

export default function PrivacyPolicy({ onBack }: PrivacyPolicyProps) {
  return (
    <View style={styles.container}>
      <AppHeader 
        title="Privacy Policy" 
        onBackPress={onBack}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.lastUpdated}>Last updated: December 2024</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Introduction</Text>
          <Text style={styles.paragraph}>
            AniHan ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our mobile application.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Information We Collect</Text>
          
          <Text style={styles.subTitle}>Personal Information</Text>
          <Text style={styles.paragraph}>
            We may collect personally identifiable information, such as:
          </Text>
          <Text style={styles.listItem}>• Full name</Text>
          <Text style={styles.listItem}>• Email address</Text>
          <Text style={styles.listItem}>• Phone number</Text>
          <Text style={styles.listItem}>• Address information</Text>
          <Text style={styles.listItem}>• Store information (for sellers)</Text>

          <Text style={styles.subTitle}>Usage Data</Text>
          <Text style={styles.paragraph}>
            We may also collect information about how you access and use the application, including:
          </Text>
          <Text style={styles.listItem}>• Device information</Text>
          <Text style={styles.listItem}>• Log files</Text>
          <Text style={styles.listItem}>• Usage patterns</Text>
          <Text style={styles.listItem}>• Location data (with permission)</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How We Use Your Information</Text>
          <Text style={styles.paragraph}>
            We use the information we collect for various purposes:
          </Text>
          <Text style={styles.listItem}>• To provide and maintain our service</Text>
          <Text style={styles.listItem}>• To process transactions</Text>
          <Text style={styles.listItem}>• To send you updates and notifications</Text>
          <Text style={styles.listItem}>• To improve our application</Text>
          <Text style={styles.listItem}>• To detect and prevent fraud</Text>
          <Text style={styles.listItem}>• To comply with legal obligations</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Information Sharing and Disclosure</Text>
          <Text style={styles.paragraph}>
            We do not sell, trade, or otherwise transfer your personal information to outside parties except in the following circumstances:
          </Text>
          <Text style={styles.listItem}>• With your consent</Text>
          <Text style={styles.listItem}>• To trusted service providers who assist us in operating our application</Text>
          <Text style={styles.listItem}>• When required by law</Text>
          <Text style={styles.listItem}>• To protect our rights and safety</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data Security</Text>
          <Text style={styles.paragraph}>
            We implement appropriate security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. However, no method of transmission over the internet is 100% secure.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data Retention</Text>
          <Text style={styles.paragraph}>
            We retain your personal information only for as long as necessary to fulfill the purposes outlined in this Privacy Policy, unless a longer retention period is required by law.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Rights</Text>
          <Text style={styles.paragraph}>
            You have certain rights regarding your personal information:
          </Text>
          <Text style={styles.listItem}>• Access: You can request access to your personal information</Text>
          <Text style={styles.listItem}>• Correction: You can request correction of inaccurate information</Text>
          <Text style={styles.listItem}>• Deletion: You can request deletion of your personal information</Text>
          <Text style={styles.listItem}>• Portability: You can request a copy of your data in a structured format</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cookies and Tracking</Text>
          <Text style={styles.paragraph}>
            Our application may use cookies and similar tracking technologies to enhance your experience. You can control cookie settings through your device preferences.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Third-Party Services</Text>
          <Text style={styles.paragraph}>
            Our application may contain links to third-party websites or services. We are not responsible for the privacy practices of these third parties.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Children's Privacy</Text>
          <Text style={styles.paragraph}>
            Our service is not intended for children under 13 years of age. We do not knowingly collect personal information from children under 13.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Changes to This Privacy Policy</Text>
          <Text style={styles.paragraph}>
            We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy in the application.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact Us</Text>
          <Text style={styles.paragraph}>
            If you have any questions about this Privacy Policy, please contact us:
          </Text>
          <Text style={styles.contactInfo}>
            Email: privacy@anihan.com{'\n'}
            Phone: +63 123 456 7890{'\n'}
            Address: 123 Agricultural Ave, Manila, Philippines
          </Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <BottomNavigation activeTab="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  lastUpdated: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  subTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 8,
  },
  paragraph: {
    fontSize: 14,
    color: '#666',
    lineHeight: 22,
    marginBottom: 8,
  },
  listItem: {
    fontSize: 14,
    color: '#666',
    lineHeight: 22,
    marginBottom: 4,
    paddingLeft: 8,
  },
  contactInfo: {
    fontSize: 14,
    color: '#333',
    lineHeight: 22,
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
});
