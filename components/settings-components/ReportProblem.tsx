import { FontAwesome5 } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../AppHeader';
import BottomNavigation from '../BottomNavigation';

interface ReportProblemProps {
  onBack: () => void;
}

export default function ReportProblem({ onBack }: ReportProblemProps) {
  const [selectedCategory, setSelectedCategory] = useState('');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');

  const categories = [
    { id: 'account', label: 'Account Issues', icon: 'user' },
    { id: 'payment', label: 'Payment Problems', icon: 'credit-card' },
    { id: 'app', label: 'App Performance', icon: 'mobile-alt' },
    { id: 'orders', label: 'Order Issues', icon: 'shopping-cart' },
    { id: 'other', label: 'Other', icon: 'ellipsis-h' },
  ];

  const handleSubmit = () => {
    if (!selectedCategory) {
      Alert.alert('Error', 'Please select a problem category');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Error', 'Please describe your problem');
      return;
    }
    if (!email.trim()) {
      Alert.alert('Error', 'Please provide your email address');
      return;
    }

    Alert.alert(
      'Report Submitted',
      'Thank you for your feedback. We will review your report and get back to you within 24-48 hours.',
      [{ text: 'OK', onPress: onBack }]
    );
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Report a Problem" 
        onBackPress={onBack}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>What type of problem are you experiencing?</Text>
          
          <View style={styles.categoriesContainer}>
            {categories.map((category) => (
              <TouchableOpacity
                key={category.id}
                style={[
                  styles.categoryItem,
                  selectedCategory === category.id && styles.selectedCategory
                ]}
                onPress={() => setSelectedCategory(category.id)}
              >
                <FontAwesome5 
                  name={category.icon} 
                  size={20} 
                  color={selectedCategory === category.id ? '#4CAF50' : '#666'} 
                />
                <Text style={[
                  styles.categoryText,
                  selectedCategory === category.id && styles.selectedCategoryText
                ]}>
                  {category.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Describe your problem</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Please provide details about the issue you're experiencing..."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact Email</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Your email address"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.submitSection}>
          <TouchableOpacity style={styles.submitButton} onPress={handleSubmit}>
            <FontAwesome5 name="paper-plane" size={16} color="#fff" />
            <Text style={styles.submitButtonText}>Submit Report</Text>
          </TouchableOpacity>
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
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  categoriesContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  selectedCategory: {
    borderColor: '#4CAF50',
    backgroundColor: '#E8F5E8',
  },
  categoryText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 12,
  },
  selectedCategoryText: {
    color: '#4CAF50',
    fontWeight: '600',
  },
  textArea: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    minHeight: 120,
  },
  textInput: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  submitSection: {
    marginTop: 16,
  },
  submitButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
