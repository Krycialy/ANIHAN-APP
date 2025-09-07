import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

function EditJournal() {
  const navigation = useNavigation();
  const route = useRoute();
  const { entryId } = route.params as { entryId: string };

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
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  useEffect(() => {
    fetchJournalEntry();
  }, [entryId]);

  const fetchJournalEntry = async () => {
    try {
      setInitialLoading(true);
      
      const { data, error } = await supabase
        .from('journal_entry')
        .select('*')
        .eq('id', entryId)
        .single();

      if (error) {
        console.error('Error fetching journal entry:', error);
        Alert.alert('Error', 'Failed to load journal entry for editing.');
        navigation.goBack();
        return;
      }

      // Populate form data
      setFormData({
        farmerName: data.name || '',
        contactNumber: data.number || '',
        location: data.location || '',
        dateToTry: data.date || '',
        typeOfCrop: data.crop || '',
        targetValue: data.value || '',
        harvestTiming: data.harvest || ''
      });

      // Parse and set images
      if (data.image) {
        try {
          const parsedImages = JSON.parse(data.image);
          setSelectedImages(Array.isArray(parsedImages) ? parsedImages : []);
        } catch {
          setSelectedImages([]);
        }
      }
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'An unexpected error occurred.');
      navigation.goBack();
    } finally {
      setInitialLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Helper function to convert image to base64
  const convertImageToBase64 = async (imageUri: string): Promise<string> => {
    try {
      console.log('Converting image to base64, original URI:', imageUri);
      
      // Read the image file as base64
      const base64 = await FileSystem.readAsStringAsync(imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      // Return as data URI with proper MIME type
      const dataUri = `data:image/jpeg;base64,${base64}`;
      console.log('Image converted to base64, size:', dataUri.length, 'First 100 chars:', dataUri.substring(0, 100));
      return dataUri;
    } catch (error) {
      console.error('Error converting image to base64:', error);
      throw error;
    }
  };

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please grant permission to access your photo library');
      return false;
    }
    return true;
  };

  const pickImage = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    Alert.alert(
      'Select Image',
      'Choose an option',
      [
        { text: 'Camera', onPress: openCamera },
        { text: 'Photo Library', onPress: openImageLibrary },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const openCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please grant permission to access your camera');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      console.log('Camera result URI:', result.assets[0].uri);
      try {
        const base64Uri = await convertImageToBase64(result.assets[0].uri);
        console.log('Setting base64 image from camera:', base64Uri.substring(0, 50) + '...');
        setSelectedImages(prev => [...prev, base64Uri]);
      } catch (error) {
        console.error('Camera image conversion error:', error);
        Alert.alert('Error', 'Failed to convert image. Please try again.');
      }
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
      console.log('Library result URI:', result.assets[0].uri);
      try {
        const base64Uri = await convertImageToBase64(result.assets[0].uri);
        console.log('Setting base64 image from library:', base64Uri.substring(0, 50) + '...');
        setSelectedImages(prev => [...prev, base64Uri]);
      } catch (error) {
        console.error('Library image conversion error:', error);
        Alert.alert('Error', 'Failed to convert image. Please try again.');
      }
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    // Validate required fields
    if (!formData.farmerName || !formData.location || !formData.typeOfCrop) {
      Alert.alert('Error', 'Please fill in all required fields (Farmer Name, Location, Type of Crop)');
      return;
    }

    try {
      setLoading(true);

      // Prepare updated journal entry data
      const journalData = {
        name: formData.farmerName.trim(),
        number: formData.contactNumber.trim(),
        location: formData.location.trim(),
        date: formData.dateToTry.trim() || null,
        crop: formData.typeOfCrop.trim(),
        value: formData.targetValue.trim() || null,
        harvest: formData.harvestTiming.trim() || null,
        image: selectedImages.length > 0 ? JSON.stringify(selectedImages) : null,
      };

      console.log('Updating journal entry with images:', selectedImages.map(img => img.substring(0, 50) + '...'));

      // Update journal entry in database
      const { data, error } = await supabase
        .from('journal_entry')
        .update(journalData)
        .eq('id', entryId)
        .select();

      if (error) {
        console.error('Error updating journal entry:', error);
        Alert.alert('Error', 'Failed to update journal entry. Please try again.');
        setLoading(false);
        return;
      }

      console.log('Journal entry updated successfully:', data);
      setLoading(false);

      Alert.alert(
        'Success', 
        'Journal entry updated successfully!', 
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack()
          }
        ]
      );

    } catch (error) {
      console.error('Error updating journal entry:', error);
      setLoading(false);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    }
  };

  if (initialLoading) {
    return (
      <View style={styles.container}>
        <AppHeader 
          title="Edit Journal Entry" 
          showBackButton={true}
          onBackPress={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
        <BottomNavigation />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Edit Journal Entry" 
        showBackButton={true}
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.form}>
          {/* Farmer Name */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Farmer Name *</Text>
            <TextInput
              style={styles.input}
              value={formData.farmerName}
              onChangeText={(value) => handleInputChange('farmerName', value)}
              placeholder="Enter farmer name"
              placeholderTextColor="#999"
            />
          </View>

          {/* Contact Number */}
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

          {/* Location */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Location *</Text>
            <TextInput
              style={styles.input}
              value={formData.location}
              onChangeText={(value) => handleInputChange('location', value)}
              placeholder="Enter location"
              placeholderTextColor="#999"
            />
          </View>

          {/* Date */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Date</Text>
            <TextInput
              style={styles.input}
              value={formData.dateToTry}
              onChangeText={(value) => handleInputChange('dateToTry', value)}
              placeholder="Enter date (e.g., 10/10/2025)"
              placeholderTextColor="#999"
            />
          </View>

          {/* Type of Crop */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Type of Crop *</Text>
            <TextInput
              style={styles.input}
              value={formData.typeOfCrop}
              onChangeText={(value) => handleInputChange('typeOfCrop', value)}
              placeholder="Enter crop type"
              placeholderTextColor="#999"
            />
          </View>

          {/* Target Value */}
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

          {/* Harvest Timing */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Harvest Timing</Text>
            <TextInput
              style={styles.input}
              value={formData.harvestTiming}
              onChangeText={(value) => handleInputChange('harvestTiming', value)}
              placeholder="Enter harvest timing"
              placeholderTextColor="#999"
            />
          </View>

          {/* Images */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Images</Text>
            
            {/* Selected Images */}
            {selectedImages.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesContainer}>
                {selectedImages.map((imageUri, index) => (
                  <View key={index} style={styles.imageWrapper}>
                    <Image source={{ uri: imageUri }} style={styles.selectedImage} />
                    <TouchableOpacity 
                      style={styles.removeImageButton}
                      onPress={() => removeImage(index)}
                    >
                      <FontAwesome5 name="times" size={12} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}

            {/* Add Image Button */}
            <TouchableOpacity style={styles.addImageButton} onPress={pickImage}>
              <FontAwesome5 name="camera" size={20} color="#4CAF50" />
              <Text style={styles.addImageText}>Add Image</Text>
            </TouchableOpacity>
          </View>

          {/* Submit Button */}
          <TouchableOpacity 
            style={[styles.submitButton, loading && styles.submitButtonDisabled]} 
            onPress={handleSubmit}
            disabled={loading}
          >
            <Text style={styles.submitButtonText}>
              {loading ? 'Updating...' : 'Update Journal Entry'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      <BottomNavigation />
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  form: {
    paddingTop: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  imagesContainer: {
    marginBottom: 12,
  },
  imageWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  selectedImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#f44336',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addImageButton: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
  },
  addImageText: {
    fontSize: 16,
    color: '#4CAF50',
    marginLeft: 8,
    fontWeight: '500',
  },
  submitButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  bottomSpacing: {
    height: 100,
  },
});

export default EditJournal;
