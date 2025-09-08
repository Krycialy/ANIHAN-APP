import { FontAwesome5 } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import AppHeader from '../AppHeader';
import BottomNavigation from '../BottomNavigation';

interface AboutUsProps {
  onBack: () => void;
}

export default function AboutUs({ onBack }: AboutUsProps) {
  const teamMembers = [
    {
      name: 'Office of the Provincial Agriculturist',
      role: 'Client',
      icon: 'user-tie',
    },
    {
      name: 'Ken Ryan G. Loyola',
      role: 'Developer',
      icon: 'laptop-code',
    },
    {
      name: 'Stephanie E. Landicho',
      role: 'Documenter',
      icon: 'users-cog',
    },
  ];

  const features = [
    {
      icon: 'store',
      title: 'Easy Store Setup',
      description: 'Set up your agricultural store in minutes with our simple registration process.',
    },
    {
      icon: 'mobile-alt',
      title: 'Mobile-First Design',
      description: 'Manage your business on-the-go with our intuitive mobile application.',
    },
    {
      icon: 'chart-line',
      title: 'Analytics & Insights',
      description: 'Track your sales performance and gain valuable business insights.',
    },
    {
      icon: 'handshake',
      title: 'Community Support',
      description: 'Connect with other farmers and agricultural entrepreneurs in your area.',
    },
  ];

  return (
    <View style={styles.container}>
      <AppHeader 
        title="About Us" 
        onBackPress={onBack}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.heroSection}>
          <View style={styles.logoContainer}>
            <FontAwesome5 name="seedling" size={48} color="#4CAF50" />
          </View>
          <Text style={styles.appName}>AniHan</Text>
          <Text style={styles.tagline}>Empowering Agricultural Communities</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Our Mission</Text>
          <Text style={styles.description}>
            AniHan is dedicated to connecting farmers and agricultural producers directly with consumers, 
            creating a sustainable marketplace that benefits both producers and buyers. We believe in 
            supporting local agriculture and making fresh, quality products accessible to everyone.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>What We Offer</Text>
          <View style={styles.featuresContainer}>
            {features.map((feature, index) => (
              <View key={index} style={styles.featureItem}>
                <View style={styles.featureIcon}>
                  <FontAwesome5 name={feature.icon} size={20} color="#4CAF50" />
                </View>
                <View style={styles.featureContent}>
                  <Text style={styles.featureTitle}>{feature.title}</Text>
                  <Text style={styles.featureDescription}>{feature.description}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Our Team</Text>
          <View style={styles.teamContainer}>
            {teamMembers.map((member, index) => (
              <View key={index} style={styles.teamMember}>
                <View style={styles.memberIcon}>
                  <FontAwesome5 name={member.icon} size={24} color="#4CAF50" />
                </View>
                <View style={styles.memberInfo}>
                  <Text style={styles.memberName}>{member.name}</Text>
                  <Text style={styles.memberRole}>{member.role}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Our Values</Text>
          <View style={styles.valuesContainer}>
            <View style={styles.valueItem}>
              <FontAwesome5 name="heart" size={16} color="#E91E63" />
              <Text style={styles.valueText}>Community First</Text>
            </View>
            <View style={styles.valueItem}>
              <FontAwesome5 name="leaf" size={16} color="#4CAF50" />
              <Text style={styles.valueText}>Sustainability</Text>
            </View>
            <View style={styles.valueItem}>
              <FontAwesome5 name="handshake" size={16} color="#2196F3" />
              <Text style={styles.valueText}>Trust & Transparency</Text>
            </View>
            <View style={styles.valueItem}>
              <FontAwesome5 name="rocket" size={16} color="#FF9800" />
              <Text style={styles.valueText}>Innovation</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.versionText}>Version 1.0.0</Text>
          <Text style={styles.copyrightText}>© 2024 AniHan. All rights reserved.</Text>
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
  heroSection: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 32,
    marginBottom: 24,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E8F5E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  appName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  tagline: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  description: {
    fontSize: 14,
    color: '#666',
    lineHeight: 22,
  },
  featuresContainer: {
    gap: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F5E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  featureDescription: {
    fontSize: 12,
    color: '#666',
    lineHeight: 18,
  },
  teamContainer: {
    gap: 16,
  },
  teamMember: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  memberIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E8F5E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 2,
  },
  memberRole: {
    fontSize: 12,
    color: '#666',
  },
  valuesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  valueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    gap: 6,
  },
  valueText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  versionText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    marginBottom: 4,
  },
  copyrightText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
});
