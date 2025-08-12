import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';

function NewJournal() {
  const [formData, setFormData] = useState({
    farmerName: '',
    contactNumber: '',
    location: '',
    typeOfCrop: '',
    targetValue: '',
    harvestTiming: ''
  });

  const navigation = useNavigation();

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = () => {
    // Validate required fields
    if (!formData.farmerName || !formData.location || !formData.typeOfCrop) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    // Save journal entry logic here
    Alert.alert(
      'Success', 
      'Journal entry saved successfully!', 
      [
        {
          text: 'OK',
          onPress: () => navigation.goBack()
        }
      ]
    );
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
          
          {/* Farmer/Operator Name */}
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

          {/* Date to try */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Date to try</Text>
            <View style={styles.inputWithIcon}>
              <TextInput
                style={[styles.input, styles.inputWithIconText]}
                placeholder="Select date"
                placeholderTextColor="#999"
              />
              <TouchableOpacity style={styles.inputIcon}>
                <FontAwesome5 name="calendar-alt" size={16} color="#4CAF50" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Type of Crop */}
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
            <View style={styles.inputWithIcon}>
              <TextInput
                style={[styles.input, styles.inputWithIconText]}
                value={formData.harvestTiming}
                onChangeText={(value) => handleInputChange('harvestTiming', value)}
                placeholder="Select harvest timing"
                placeholderTextColor="#999"
              />
              <TouchableOpacity style={styles.inputIcon}>
                <FontAwesome5 name="clock" size={16} color="#4CAF50" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Submit Button */}
          <View style={styles.formSubmitContainer}>
            <TouchableOpacity style={styles.submitButton} onPress={handleSubmit}>
              <Text style={styles.submitButtonText}>ENTER JOURNAL</Text>
            </TouchableOpacity>
          </View>

        </View>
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
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});

export default NewJournal;
