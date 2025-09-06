import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

export default function ReportStore() {
  const router = useRouter();
  const navigation = useNavigation();
  const { storeId, storeName } = useLocalSearchParams<{ storeId: string; storeName: string }>();
  
  const [reportText, setReportText] = useState('');
  const [violationDate, setViolationDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  const onDateChange = (event: any, selectedDate?: Date) => {
    const currentDate = selectedDate || violationDate;
    setShowDatePicker(Platform.OS === 'ios');
    setViolationDate(currentDate);
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const handleSubmitReport = async () => {
    if (!reportText.trim()) {
      Alert.alert('Error', 'Please describe the issue you want to report.');
      return;
    }

    if (!violationDate) {
      Alert.alert('Error', 'Please select the date of violation.');
      return;
    }

    try {
      setLoading(true);

      console.log('=== DEBUG INFO ===');
      console.log('Store ID received:', storeId);
      console.log('Store ID type:', typeof storeId);
      console.log('Store Name received:', storeName);

      // Get current user ID from AsyncStorage if available
      const currentUserId = await AsyncStorage.getItem('userId');

      // First, verify that the store exists in the store-owner table
      console.log('Checking if store exists in store-owner table...');
      
      // Try different table name formats to match the schema
      let storeExists = null;
      let storeCheckError = null;
      
      // Try with quotes first
      const query1 = await supabase
        .from('"store-owner"')
        .select('id')
        .eq('id', storeId)
        .single();
      
      if (!query1.error) {
        storeExists = query1.data;
      } else {
        console.log('Query with quotes failed:', query1.error);
        
        // Try without quotes
        const query2 = await supabase
          .from('store-owner')
          .select('id')
          .eq('id', storeId)
          .single();
          
        storeExists = query2.data;
        storeCheckError = query2.error;
      }

      console.log('Store check result:', { storeExists, storeCheckError });

      if (storeCheckError || !storeExists) {
        console.error('Store not found:', storeCheckError);
        
        // Let's also try to see what stores actually exist - try both table name formats
        let allStores = null;
        
        const sampleQuery1 = await supabase
          .from('"store-owner"')
          .select('id, store_name')
          .limit(5);
          
        if (!sampleQuery1.error) {
          allStores = sampleQuery1.data;
          console.log('Sample stores in database (with quotes):', allStores);
        } else {
          console.log('Sample query with quotes failed:', sampleQuery1.error);
          
          const sampleQuery2 = await supabase
            .from('store-owner')
            .select('id, store_name')
            .limit(5);
            
          console.log('Sample stores in database (no quotes):', sampleQuery2.data);
          console.log('Sample query error (no quotes):', sampleQuery2.error);
        }
        
        Alert.alert('Error', 'Store not found in database. Please try again.');
        return;
      }

      console.log('Store verified, proceeding with report submission...');

      // Format date to YYYY-MM-DD string for database
      const formattedDate = violationDate.toISOString().split('T')[0];

      // Prepare insert data to match updated table structure
      const insertData = {
        store_id: storeId?.toString(), // Ensure it's a string
        store_name: storeName,
        report_description: reportText,
        date: formattedDate,
        reported_at: new Date().toISOString(),
        status: 'pending'
      };

      console.log('Final insert data:', insertData);
      console.log('About to insert into store_reports table...');

      const { data: insertResult, error } = await supabase
        .from('store_reports')
        .insert(insertData)
        .select();

      console.log('Insert result:', insertResult);
      console.log('Insert error:', error);

      if (error) {
        console.error('Error submitting report:', error);
        console.error('Error details:', JSON.stringify(error, null, 2));
        Alert.alert('Error', `Failed to submit report: ${error.message || 'Unknown error'}. Please try again.`);
        return;
      }

      Alert.alert(
        'Report Submitted',
        'Your report has been submitted successfully. We will review it and take appropriate action.',
        [
          {
            text: 'OK',
            onPress: () => router.back()
          }
        ]
      );

    } catch (error) {
      console.error('Error submitting report:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Report Store" 
        showBackButton={true}
        onBackPress={() => router.back()}
        backgroundColor="#4CAF50"
        textColor="#fff"
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.storeInfo}>
          <Text style={styles.storeName}>{storeName || 'Unknown Store'}</Text>
          <Text style={styles.storeId}>Store ID: {storeId}</Text>
        </View>

        <View style={styles.formSection}>
          <Text style={styles.label}>Date of Violation *</Text>
          <TouchableOpacity 
            style={styles.dateInput}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={styles.dateText}>
              {violationDate ? formatDate(violationDate) : 'Select Date'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.formSection}>
          <Text style={styles.label}>Report Description *</Text>
          <Text style={styles.helpText}>
            Please describe the issue you want to report about this store. Include as much detail as possible.
          </Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={reportText}
            onChangeText={setReportText}
            placeholder="Describe the issue (e.g., false information, inappropriate content, quality concerns, etc.)"
            placeholderTextColor="#999"
            multiline={true}
            numberOfLines={6}
            textAlignVertical="top"
          />
        </View>

        <TouchableOpacity 
          style={[styles.submitButton, loading && styles.submitButtonDisabled]} 
          onPress={handleSubmitReport}
          disabled={loading}
        >
          <Text style={styles.submitButtonText}>
            {loading ? 'Submitting...' : 'Submit Report'}
          </Text>
        </TouchableOpacity>

        {showDatePicker && (
          <DateTimePicker
            value={violationDate}
            mode="date"
            display="default"
            onChange={onDateChange}
          />
        )}

        <View style={styles.disclaimer}>
          <Text style={styles.disclaimerText}>
            * All fields are required. Your report will be reviewed by our team and appropriate action will be taken if necessary.
          </Text>
        </View>
      </ScrollView>

      <BottomNavigation activeTab="home" />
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
    padding: 20,
  },
  storeInfo: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  storeInfoTitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  storeName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  storeId: {
    fontSize: 12,
    color: '#999',
  },
  formSection: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  helpText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    lineHeight: 20,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
  },
  textArea: {
    height: 120,
    paddingTop: 12,
  },
  submitButton: {
    backgroundColor: '#f44336',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  disclaimer: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#fff3cd',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffeaa7',
  },
  disclaimerText: {
    fontSize: 12,
    color: '#856404',
    lineHeight: 16,
  },
  dateInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#f9f9f9',
    minHeight: 48,
    justifyContent: 'center',
  },
  dateText: {
    fontSize: 16,
    color: '#333',
  },
});
