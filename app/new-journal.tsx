import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { checkStoreStatus } from '../lib/storeUtils';
import { supabase } from '../lib/supabase';

function NewJournal() {
  const [formData, setFormData] = useState({
    farmerName: '',
    contactNumber: '',
    location: '',
    dateToTry: '',
    typeOfCrop: '',
    targetValue: '',
    harvestTiming: ''
  });
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [storeOwnerId, setStoreOwnerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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

  const navigation = useNavigation();

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  // Get store owner ID on component mount
  useEffect(() => {
    const getStoreOwnerId = async () => {
      try {
        const storeStatus = await checkStoreStatus();
        if (storeStatus.hasStore && storeStatus.storeData) {
          setStoreOwnerId(storeStatus.storeData.id);
        } else {
          showAlert('Error', 'Store owner not found. Please complete store registration first.');
        }
      } catch (error) {
        console.error('Error getting store owner data:', error);
        showAlert('Error', 'Failed to load store owner data.');
      }
    };
    
    getStoreOwnerId();
  }, []);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission needed', 'Please grant permission to access your photo library');
      return false;
    }
    return true;
  };

  // Helper function to convert image to base64
  const convertImageToBase64 = async (imageUri: string): Promise<string> => {
    try {
      
      
      // Handle different URI formats
      let fileUri = imageUri;
      
      // If URI doesn't start with file://, add it (but not for content:// URIs)
      if (!fileUri.startsWith('file://') && !fileUri.startsWith('content://')) {
        fileUri = `file://${fileUri}`;
      }
      
      // Read the image file as base64
      const base64 = await FileSystem.readAsStringAsync(fileUri, {
        encoding: 'base64',
      });
      
      // Return as data URI with proper MIME type
      const dataUri = `data:image/jpeg;base64,${base64}`;
      
      return dataUri;
    } catch (error) {
      console.error('Error converting image to base64:', error);
      throw error;
    }
  };

  const pickImage = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    // Default to image library
    openImageLibrary();
  };

  const openCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission needed', 'Please grant permission to access your camera');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      
      // Just add the URI directly - we'll convert when saving
      setSelectedImages(prev => [...prev, result.assets[0].uri]);
    }
  };

  const openImageLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      
      // Just add the URI directly - we'll convert when saving
      setSelectedImages(prev => [...prev, result.assets[0].uri]);
    }
  };

  const removeImage = (index: number) => {
    // Simply remove from the selected images array since we're using base64
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    // Validate required fields
    if (!formData.farmerName || !formData.location || !formData.typeOfCrop) {
      showAlert('Error', 'Please fill in all required fields (Farmer Name, Location, Type of Crop)');
      return;
    }

    if (!storeOwnerId) {
      showAlert('Error', 'Store owner not found. Please try again.');
      return;
    }

    try {
      setLoading(true);

      // Convert images to base64 only when saving
      let base64Images: string[] = [];
      if (selectedImages.length > 0) {
        
        for (const imageUri of selectedImages) {
          try {
            const base64Uri = await convertImageToBase64(imageUri);
            base64Images.push(base64Uri);
          } catch (error) {
            console.error('Error converting image:', imageUri, error);
            // Continue with other images even if one fails
          }
        }
        
      }

      // Generate unique UUID for journal entry
      const journalId = Crypto.randomUUID();

      // Prepare journal entry data for database insertion
      const journalData = {
        id: journalId, // Unique primary key
        name: formData.farmerName.trim(),
        number: formData.contactNumber.trim(),
        location: formData.location.trim(),
        date: formData.dateToTry.trim() || null,
        crop: formData.typeOfCrop.trim(),
        value: formData.targetValue.trim() || null,
        harvest: formData.harvestTiming.trim() || null,
        image: base64Images.length > 0 ? JSON.stringify(base64Images) : null,
        store_owner_id: storeOwnerId, // Foreign key to store-owner table
        created_at: new Date().toISOString()
      };

      

      // Insert journal entry into database
      const { data, error } = await supabase
        .from('journal_entry')
        .insert([journalData])
        .select();

      if (error) {
        console.error('Error creating journal entry:', error);
        showAlert('Error', 'Failed to create journal entry. Please try again.');
        setLoading(false);
        return;
      }

      
      setLoading(false);

      showAlert(
        'Success', 
        'Journal entry saved successfully!', 
        () => navigation.goBack()
      );

    } catch (error) {
      console.error('Error creating journal entry:', error);
      setLoading(false);
      showAlert('Error', 'An unexpected error occurred. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Journal Entry" 
        showBackButton={true}
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.form}>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Farmer/Operator Name</Text>
            <TextInput
              style={styles.input}
              value={formData.farmerName}
              onChangeText={(value) => handleInputChange('farmerName', value)}
              placeholder="Enter farmer name"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Contact Number</Text>
            <TextInput
              style={styles.input}
              value={formData.contactNumber}
              onChangeText={(value) => handleInputChange('contactNumber', value)}
              placeholder="Enter contact number"
              placeholderTextColor="#999"
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Location</Text>
            <View style={styles.inputWithIcon}>
              <TextInput
                style={[styles.input, styles.inputWithIconText]}
                value={formData.location}
                onChangeText={(value) => handleInputChange('location', value)}
                placeholder="Enter location"
                placeholderTextColor="#999"
              />
              <TouchableOpacity style={styles.inputIcon}>
                <FontAwesome5 name="map-marker-alt" size={16} color="#4CAF50" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Date to try</Text>
            <View style={styles.inputWithIcon}>
              <TextInput
                style={[styles.input, styles.inputWithIconText]}
                value={formData.dateToTry}
                onChangeText={(value) => handleInputChange('dateToTry', value)}
                placeholder="Enter Date"
                placeholderTextColor="#999"
              />
              <TouchableOpacity style={styles.inputIcon}>
                <FontAwesome5 name="calendar-alt" size={16} color="#4CAF50" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Type of Crop</Text>
            <TextInput
              style={styles.input}
              value={formData.typeOfCrop}
              onChangeText={(value) => handleInputChange('typeOfCrop', value)}
              placeholder="Enter crop type"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Target Value</Text>
            <TextInput
              style={styles.input}
              value={formData.targetValue}
              onChangeText={(value) => handleInputChange('targetValue', value)}
              placeholder="Enter target value"
              placeholderTextColor="#999"
              keyboardType="numeric"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Harvest Timing</Text>
            <View style={styles.inputWithIcon}>
              <TextInput
                style={[styles.input, styles.inputWithIconText]}
                value={formData.harvestTiming}
                onChangeText={(value) => handleInputChange('harvestTiming', value)}
                placeholder="Enter harvest timing"
                placeholderTextColor="#999"
              />
              <TouchableOpacity style={styles.inputIcon}>
                <FontAwesome5 name="clock" size={16} color="#4CAF50" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Image Upload Section */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Photos</Text>
            <TouchableOpacity style={styles.imageUploadButton} onPress={pickImage}>
              <FontAwesome5 name="camera" size={20} color="#4CAF50" />
              <Text style={styles.imageUploadText}>Add Photos</Text>
            </TouchableOpacity>
            
            {selectedImages.length > 0 && (
              <View style={styles.imageContainer}>
                {selectedImages.map((imageUri, index) => (
                  <View key={index} style={styles.imageWrapper}>
                    <Image source={{ uri: imageUri }} style={styles.uploadedImage} />
                    <TouchableOpacity 
                      style={styles.removeImageButton}
                      onPress={() => removeImage(index)}
                    >
                      <FontAwesome5 name="times" size={12} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.formSubmitContainer}>
            <TouchableOpacity 
              style={[styles.submitButton, loading && styles.submitButtonDisabled]} 
              onPress={handleSubmit}
              disabled={loading}
            >
              <Text style={styles.submitButtonText}>
                {loading ? 'SAVING...' : 'ENTER JOURNAL'}
              </Text>
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>

      <BottomNavigation />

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
    paddingHorizontal: 20,
  },
  form: {
    paddingTop: 20,
    paddingBottom: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
  },
  inputWithIcon: {
    position: 'relative',
  },
  inputWithIconText: {
    paddingRight: 50,
  },
  inputIcon: {
    position: 'absolute',
    right: 16,
    top: 12,
    padding: 4,
  },
  formSubmitContainer: {
    marginTop: 20,
    marginBottom: 100,
  },
  submitContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  submitButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#cccccc',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  imageUploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8f9fa',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
    borderRadius: 8,
    paddingVertical: 15,
    paddingHorizontal: 20,
    marginTop: 8,
  },
  imageUploadText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  imageContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    gap: 10,
  },
  imageWrapper: {
    position: 'relative',
    width: 80,
    height: 80,
  },
  uploadedImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  removeImageButton: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#ff4444',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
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
});

export default NewJournal;

