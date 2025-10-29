import { FontAwesome5 } from '@expo/vector-icons';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../AppHeader';
import BottomNavigation from '../BottomNavigation';

interface ReportProblemProps {
  onBack: () => void;
}

export default function ReportProblem({ onBack }: ReportProblemProps) {
  
  const handleEmailPress = () => {
    const email = 'anihanv2@gmail.com';
    const subject = 'Problem Report - Anihan App';
    const body = 'Hello Customer Service,\n\nI would like to report the following issue:\n\n[Please describe your problem here, and provide screenshots or proof of concern]\n\nThank you!';
    
    const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    
    Linking.openURL(mailtoUrl).catch(err => {
      console.error('Error opening email client:', err);
      // Fallback - copy email to clipboard or show alert
      Linking.openURL(`https://mail.google.com/mail/?view=cm&to=${email}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    });
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Contact Customer Service" 
        onBackPress={onBack}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.welcomeSection}>
          <FontAwesome5 name="envelope" size={48} color="#4CAF50" style={styles.welcomeIcon} />
          <Text style={styles.welcomeTitle}>Need Help?</Text>
          <Text style={styles.welcomeText}>
            We're here to help! Follow these simple steps to get in touch with our customer support team.
          </Text>
        </View>

        <View style={styles.stepsContainer}>
          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Identify Your Issue</Text>
              <Text style={styles.stepDescription}>
                Think about what specific problem you're experiencing with the app.
              </Text>
            </View>
          </View>

          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Gather Information</Text>
              <Text style={styles.stepDescription}>
                Note down what you were doing when the problem occurred and any error messages.
              </Text>
            </View>
          </View>

          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Contact Our Customer Service</Text>
              <Text style={styles.stepDescription}>
                Click the button below to send an email to our customer service with your problem details.
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.contactSection}>
          <TouchableOpacity style={styles.emailButton} onPress={handleEmailPress}>
            <FontAwesome5 name="envelope" size={20} color="#fff" />
            <Text style={styles.emailButtonText}>Contact Customer Service</Text>
            <FontAwesome5 name="external-link-alt" size={14} color="#fff" />
          </TouchableOpacity>
          
          <View style={styles.emailInfo}>
            <FontAwesome5 name="info-circle" size={16} color="#666" />
            <Text style={styles.emailInfoText}>
              This will open your email app with a pre-filled message to: anihanv2@gmail.com
            </Text>
          </View>
        </View>

        <View style={styles.tipsSection}>
          <Text style={styles.tipsTitle}>💡 Tips for Better Support</Text>
          <View style={styles.tipsList}>
            <Text style={styles.tipItem}>• Be specific about the problem</Text>
            <Text style={styles.tipItem}>• Include screenshots if possible</Text>
            <Text style={styles.tipItem}>• Mention your device type and app version</Text>
            <Text style={styles.tipItem}>• Describe the steps that led to the issue</Text>
          </View>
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
  welcomeSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  welcomeIcon: {
    marginBottom: 16,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  welcomeText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  stepsContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
  },
  stepItem: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  stepNumberText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  stepDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  contactSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
  },
  emailButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    marginBottom: 16,
  },
  emailButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  emailInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    gap: 8,
  },
  emailInfoText: {
    flex: 1,
    fontSize: 12,
    color: '#666',
    lineHeight: 16,
  },
  tipsSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  tipsList: {
    gap: 8,
  },
  tipItem: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
});
