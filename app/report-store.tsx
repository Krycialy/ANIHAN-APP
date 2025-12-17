import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { readAsStringAsync } from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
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
  const [proofImage, setProofImage] = useState<string | null>(null);
  const [proofImageBase64, setProofImageBase64] = useState<string | null>(null);

  // Alert modal states
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertAction, setAlertAction] = useState<(() => void) | null>(null);

  // Alert helper functions
  const showAlert = (title: string, message: string, action?: () => void) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertAction(() => action || null);
    setShowAlertModal(true);
  };

  const hideAlert = () => {
    setShowAlertModal(false);
    setAlertAction(null);
  };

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

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        showAlert('Permission Required', 'Please grant permission to access your photo library.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.5, // Reduced quality to keep base64 size manageable
      });

      if (!result.canceled && result.assets[0]) {
        const imageUri = result.assets[0].uri;
        setProofImage(imageUri);
        
        // Convert to base64
        try {
          const base64 = await readAsStringAsync(imageUri, {
            encoding: 'base64',
          });
          
          // Get file extension for proper mime type
          const fileExt = imageUri.split('.').pop()?.toLowerCase() || 'jpg';
          const mimeType = fileExt === 'png' ? 'image/png' : 'image/jpeg';
          
          // Store with data URI prefix for proper display
          const base64WithPrefix = `data:${mimeType};base64,${base64}`;
          setProofImageBase64(base64WithPrefix);
        } catch (error) {
          console.error('Error converting to base64:', error);
          showAlert('Error', 'Failed to process image. Please try again.');
          setProofImage(null);
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      showAlert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const handleSubmitReport = async () => {
    if (!reportText.trim()) {
      showAlert('Error', 'Please describe the issue you want to report.');
      return;
    }

    if (!violationDate) {
      showAlert('Error', 'Please select the date of violation.');
      return;
    }

    if (!proofImage) {
      showAlert('Error', 'Please upload proof image of the violation.');
      return;
    }

    try {
      setLoading(true);

      // Get current user ID from AsyncStorage
      const currentUserString = await AsyncStorage.getItem('currentUser');
      let reporterUserId = null;
      
      if (currentUserString) {
        const currentUser = JSON.parse(currentUserString);
        reporterUserId = currentUser.id;
      }

      // First, verify that the store exists in the store-owner table
      
      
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
        
        
        // Try without quotes
        const query2 = await supabase
          .from('store-owner')
          .select('id')
          .eq('id', storeId)
          .single();
          
        storeExists = query2.data;
        storeCheckError = query2.error;
      }

      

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
        } else {
          const sampleQuery2 = await supabase
            .from('store-owner')
            .select('id, store_name')
            .limit(5);
        }
        
        showAlert('Error', 'Store not found in database. Please try again.');
        return;
      }

      // Format date to YYYY-MM-DD string for database
      const formattedDate = violationDate.toISOString().split('T')[0];

      // Prepare insert data to match updated table structure
      const insertData = {
        store_id: storeId?.toString(), // Ensure it's a string
        store_name: storeName,
        report_description: reportText,
        date: formattedDate,
        reported_at: new Date().toISOString(),
        status: 'pending',
        reporter_user_id: reporterUserId, // Add reporter's user ID
        proof_image: proofImageBase64 // Store base64 image directly
      };

      
      

      const { data: insertResult, error } = await supabase
        .from('store_reports')
        .insert(insertData)
        .select();

      
      

      if (error) {
        console.error('Error submitting report:', error);
        console.error('Error details:', JSON.stringify(error, null, 2));
        showAlert('Error', `Failed to submit report: ${error.message || 'Unknown error'}. Please try again.`);
        return;
      }

      showAlert(
        'Report Submitted',
        'Your report has been submitted successfully. We will review it and take appropriate action.',
        () => router.back()
      );

    } catch (error) {
      console.error('Error submitting report:', error);
      showAlert('Error', 'An unexpected error occurred. Please try again.');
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

        <View style={styles.formSection}>
          <Text style={styles.label}>Proof Image *</Text>
          <Text style={styles.helpText}>
            Please upload an image as proof of the violation or issue.
          </Text>
          
          {proofImage ? (
            <View style={styles.imagePreviewContainer}>
              <Image 
                source={{ uri: proofImage }} 
                style={styles.imagePreview}
                resizeMode="cover"
              />
              <TouchableOpacity 
                style={styles.changeImageButton}
                onPress={pickImage}
              >
                <Text style={styles.changeImageButtonText}>Change Image</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.uploadButton}
              onPress={pickImage}
            >
              <Text style={styles.uploadButtonText}>📷 Upload Proof Image</Text>
            </TouchableOpacity>
          )}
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

      {/* Custom Alert Modal */}
      <Modal
        visible={showAlertModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!alertAction) {
            hideAlert();
          }
        }}
      >
        <TouchableOpacity 
          style={styles.alertOverlay}
          activeOpacity={1}
          onPress={hideAlert}
        >
          <TouchableOpacity 
            style={styles.alertBox}
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={styles.alertTitle}>{alertTitle}</Text>
            <Text style={styles.alertMessage}>{alertMessage}</Text>
            
            {alertAction ? (
              <View style={styles.alertButtonContainer}>
                <TouchableOpacity 
                  onPress={hideAlert} 
                  style={[styles.alertButton, styles.cancelButton]}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => {
                    hideAlert();
                    if (alertAction) {
                      alertAction();
                    }
                  }} 
                  style={[styles.alertButton, styles.confirmButton]}
                >
                  <Text style={styles.confirmButtonText}>Confirm</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
                <Text style={styles.confirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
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
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertBox: {
    width: '80%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    elevation: 5,
  },
  alertTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  alertMessage: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  alertButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
    gap: 10,
  },
  alertButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    minWidth: 80,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
  },
  confirmButton: {
    backgroundColor: '#4CAF50',
  },
  cancelButtonText: {
    color: '#666',
    fontWeight: 'bold',
    fontSize: 14,
  },
  confirmButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  singleAlertButton: {
    marginTop: 20,
    alignSelf: 'flex-end',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
  },
  uploadButton: {
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 100,
  },
  uploadButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
  },
  imagePreviewContainer: {
    alignItems: 'center',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  changeImageButton: {
    marginTop: 12,
    backgroundColor: '#4CAF50',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  changeImageButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});






