import { FontAwesome5 } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { BOTPRESS_CONFIG, generateChatbotHTML } from '../../lib/botpressConfig';
import AppHeader from '../AppHeader';
import BottomNavigation from '../BottomNavigation';

interface HelpCenterProps {
  onBack: () => void;
}

export default function HelpCenter({ onBack }: HelpCenterProps) {
  const [showChatbot, setShowChatbot] = useState(false);
  const [chatbotTitle, setChatbotTitle] = useState('AI Support Assistant');
  
  // Generate chatbot HTML using the shareable webchat URL
  const chatbotHTML = generateChatbotHTML(BOTPRESS_CONFIG.WEBCHAT_URL);

  // Function to open chatbot with specific context
  const openChatbot = (title: string = 'AI Support Assistant') => {
    setChatbotTitle(title);
    setShowChatbot(true);
  };

  // Function to open email client
  const openEmailSupport = () => {
    const email = 'anihanv2@gmail.com';
    const subject = 'Support Request - Anihan App';
    const body = 'Hello Anihan Support Team,\n\nI need help with:\n\n[Please describe your issue here]\n\nThank you!';
    
    const mailtoURL = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    
    Linking.openURL(mailtoURL).catch((err) => {
      console.error('Error opening email client:', err);
      // Fallback: try to open Gmail web interface
      const gmailURL = `https://mail.google.com/mail/?view=cm&fs=1&to=${email}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      Linking.openURL(gmailURL).catch((webErr) => {
        console.error('Error opening Gmail web:', webErr);
      });
    });
  };

  const faqData = [
    {
      id: 1,
      question: 'How do I create an account?',
      answer: 'To create an account, tap on "Sign Up" on the login screen and fill in your personal information including your full name, email, and phone number.',
    },
    {
      id: 2,
      question: 'How do I start selling products?',
      answer: 'To start selling, go to your profile and tap "Start Selling". You\'ll need to register your store information including store name, location, and operation hours.',
    },
    {
      id: 3,
      question: 'How do I manage my products?',
      answer: 'You can manage your products by going to "My Store" section where you can add, edit, or remove products from your inventory.',
    },
    {
      id: 4,
      question: 'How do payments work?',
      answer: 'Payments are processed securely through our platform. Customers can pay using various methods and you\'ll receive payments directly to your registered account.',
    },
    {
      id: 5,
      question: 'How do I track my orders?',
      answer: 'You can track all your orders in the "Customer\'s Orders" section of your seller profile, where you can see payment status, delivery progress, and completed orders.',
    },
    {
      id: 6,
      question: 'What if I forget my password?',
      answer: 'If you forget your password, tap "Forgot Password?" on the login screen and follow the instructions to reset it.',
    },
  ];

  const contactOptions = [
    {
      icon: 'envelope',
      title: 'Email Support',
      subtitle: 'anihanv2@gmail.com',
      action: openEmailSupport,
    },
    {
      icon: 'comments',
      title: 'Live Chat',
      subtitle: 'Available 24/7',
      action: () => openChatbot('Live Chat Support'), // Different title for live chat
    },
  ];

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Help Center" 
        onBackPress={onBack}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
          
          <View style={styles.faqContainer}>
            {faqData.map((faq) => (
              <View key={faq.id} style={styles.faqItem}>
                <Text style={styles.question}>{faq.question}</Text>
                <Text style={styles.answer}>{faq.answer}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact Us</Text>
          
          <View style={styles.contactContainer}>
            {contactOptions.map((option, index) => (
              <TouchableOpacity key={index} style={styles.contactItem} onPress={option.action}>
                <View style={styles.contactIcon}>
                  <FontAwesome5 name={option.icon} size={20} color="#4CAF50" />
                </View>
                <View style={styles.contactInfo}>
                  <Text style={styles.contactTitle}>{option.title}</Text>
                  <Text style={styles.contactSubtitle}>{option.subtitle}</Text>
                </View>
                <FontAwesome5 name="chevron-right" size={16} color="#ccc" />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Tips</Text>
          
          <View style={styles.tipsContainer}>
            <View style={styles.tipItem}>
              <FontAwesome5 name="lightbulb" size={16} color="#FFA500" />
              <Text style={styles.tipText}>Keep your product information updated for better visibility</Text>
            </View>
            <View style={styles.tipItem}>
              <FontAwesome5 name="lightbulb" size={16} color="#FFA500" />
              <Text style={styles.tipText}>Respond to customer inquiries promptly to build trust</Text>
            </View>
            <View style={styles.tipItem}>
              <FontAwesome5 name="lightbulb" size={16} color="#FFA500" />
              <Text style={styles.tipText}>Use high-quality photos to showcase your products</Text>
            </View>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Chatbot Modal */}
      <Modal
        visible={showChatbot}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.chatbotContainer}>
          <View style={styles.chatbotHeader}>
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={() => setShowChatbot(false)}
            >
              <FontAwesome5 name="times" size={20} color="#333" />
            </TouchableOpacity>
            <Text style={styles.chatbotTitle}>{chatbotTitle}</Text>
            <View style={styles.placeholder} />
          </View>
          
          <WebView
            source={{ html: chatbotHTML }}
            style={styles.webview}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            scalesPageToFit={true}
          />
        </View>
      </Modal>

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
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  faqContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
  },
  faqItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  question: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  answer: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  contactContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  contactIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F5E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contactInfo: {
    flex: 1,
  },
  contactTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 2,
  },
  contactSubtitle: {
    fontSize: 12,
    color: '#666',
  },
  tipsContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  tipText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 12,
    flex: 1,
    lineHeight: 20,
  },
  chatbotContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  chatbotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatbotTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  placeholder: {
    width: 40,
  },
  webview: {
    flex: 1,
  },
});
