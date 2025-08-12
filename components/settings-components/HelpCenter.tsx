import { FontAwesome5 } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../AppHeader';
import BottomNavigation from '../BottomNavigation';

interface HelpCenterProps {
  onBack: () => void;
}

export default function HelpCenter({ onBack }: HelpCenterProps) {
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
      subtitle: 'support@anihan.com',
      action: () => {},
    },
    {
      icon: 'phone',
      title: 'Phone Support',
      subtitle: '+63 123 456 7890',
      action: () => {},
    },
    {
      icon: 'comments',
      title: 'Live Chat',
      subtitle: 'Available 24/7',
      action: () => {},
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
});
