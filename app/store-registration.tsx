import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Alert, Dimensions, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const SOIL_TYPES = [
  'Ultisols',
  'Alfisols',
  'Inceptisols',
  'Vertisols',
  'Entisols',
  'Oxisols',
];

const SOIL_RECOMMENDATIONS: Record<string, string[]> = {
  Ultisols: ['Cassava', 'Pineapple', 'Sweet Potato', 'Banana'],
  Alfisols: ['Corn', 'Soybean', 'Wheat', 'Cotton'],
  Inceptisols: ['Rice', 'Vegetables', 'Sugarcane'],
  Vertisols: ['Rice', 'Cotton', 'Wheat', 'Corn'],
  Entisols: ['Watermelon', 'Melon', 'Peanut'],
  Oxisols: ['Cassava', 'Soybean', 'Pineapple', 'Sugarcane'],
};

export default function StoreRegistrationScreen() {
  const navigation = useNavigation();
    useLayoutEffect(() => {
      navigation.setOptions?.({ headerShown: false });
    }, [navigation]);
  const [storeName, setStoreName] = useState('');
  const [operationTime, setOperationTime] = useState('');
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedTime, setSelectedTime] = useState(new Date());
  const [storeLocation, setStoreLocation] = useState('');
  const [showMapModal, setShowMapModal] = useState(false);
  const [showLocationInput, setShowLocationInput] = useState(false);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [cropsType, setCropsType] = useState('');
  const [landSize, setLandSize] = useState('');
  const [soilType, setSoilType] = useState('');
  const [showSoilDropdown, setShowSoilDropdown] = useState(false);
  const [recommendedPlants, setRecommendedPlants] = useState<string[]>([]);
  useEffect(() => {
    if (soilType) {
      setRecommendedPlants(SOIL_RECOMMENDATIONS[soilType] || []);
    } else {
      setRecommendedPlants([]);
    }
  }, [soilType]);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  const handleTimeChange = (event: any, selectedDate?: Date) => {
    setShowTimePicker(false);
    if (selectedDate) {
      setSelectedTime(selectedDate);
      const timeString = selectedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setOperationTime(timeString);
    }
  };

  const handleMapPress = (event: any) => {

  };

  const handleLocationSubmit = () => {
    if (latitude && longitude) {
      const locationString = `${parseFloat(latitude).toFixed(6)}, ${parseFloat(longitude).toFixed(6)}`;
      setStoreLocation(locationString);
      setShowLocationInput(false);
    } else {
      Alert.alert('Error', 'Please enter both latitude and longitude');
    }
  };

  const handleStoreRegistration = async () => {
    if (!storeName.trim()) {
      Alert.alert('Error', 'Please enter store name');
      return;
    }
    
    if (!operationTime) {
      Alert.alert('Error', 'Please select operation time');
      return;
    }
    
    if (!storeLocation || !latitude || !longitude) {
      Alert.alert('Error', 'Please enter store location coordinates');
      return;
    }

    if (!landSize) {
      Alert.alert('Error', 'Please enter land size');
      return;
    }
    if (!soilType) {
      Alert.alert('Error', 'Please select type of soil');
      return;
    }
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        Alert.alert('Error', 'You must be logged in to register a store');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id, full_name, email')
        .eq('id', currentUser.id)
        .single();

      if (userError || !userData) {
        Alert.alert('Error', 'User session expired. Please login again.');
        await AsyncStorage.removeItem('currentUser');
        return;
      }

      // Check if user already has a store registration
      const { data: existingStore, error: checkError } = await supabase
        .from('store-owner')
        .select('*')
        .eq('user_id', userData.id)
        .single();

      if (existingStore) {
        Alert.alert('Error', 'You already have a store registration. Please check your profile for status updates.');
        return;
      }

      const storeData = {
        user_id: userData.id, 
        store_name: storeName.trim(),
        operation_time: operationTime,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        crops_type: cropsType.trim(),
        land_size: parseFloat(landSize),
        soil_type: soilType,
        recommendation: recommendedPlants.join(', '),
        status: 'pending',
      };

      console.log('Inserting store data:', storeData);

      const { data, error } = await supabase
        .from('store-owner')
        .insert([storeData])
        .select();

      if (error) {
        console.error('Database error:', error);
        Alert.alert('Error', `Failed to register store: ${error.message}`);
        return;
      }

      console.log('Store registration successful:', data);

      const updatedUser = {
        ...currentUser,
        hasStore: true,
        storeStatus: 'pending',
        storeId: data[0]?.id
      };
      await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));

      Alert.alert(
        'Registration Submitted!', 
        'Your store registration has been submitted and is pending approval. You will be notified once your store is approved.\n\nNote: You cannot access seller functions until your store is approved.',
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('profile' as never)
          }
        ]
      );

    } catch (error) {
      console.error('Registration error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      enabled={Platform.OS === 'ios'}
    >
      <StatusBar backgroundColor="#fff" barStyle="dark-content" />
      
      {/* Back Button Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <FontAwesome5 name="chevron-left" size={20} color="#2E3A59" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Store Registration</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      >
        <View style={styles.logoContainer}>
          <Image source={require('../assets/images/anihanlogo.png')} style={styles.logo} />
          <Text style={styles.title}>Store Register</Text>
        </View>
        
        <View style={styles.inputContainer}>
          <TextInput 
            style={styles.input} 
            placeholder="Store Name" 
            placeholderTextColor="#000" 
            value={storeName}
            onChangeText={setStoreName}
          />
          <TouchableOpacity 
            style={styles.inputWrapper}
            onPress={() => setShowTimePicker(true)}
          >
            <TextInput 
              style={styles.inputWithIconText} 
              placeholder="Operation Time" 
              placeholderTextColor="#000" 
              value={operationTime}
              editable={false}
              pointerEvents="none"
            />
            <FontAwesome5 name="clock" size={16} color="#999" style={styles.inputIcon} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.inputWrapper}
            onPress={() => setShowLocationInput(true)}
          >
            <TextInput 
              style={styles.inputWithIconText} 
              placeholder="Store Location" 
              placeholderTextColor="#000" 
              value={storeLocation}
              editable={false}
              pointerEvents="none"
            />
            <FontAwesome5 name="map-marker-alt" size={16} color="#999" style={styles.inputIcon} />
          </TouchableOpacity>

          <TextInput 
            style={styles.input} 
            placeholder="Land Size (sqm)" 
            placeholderTextColor="#000" 
            value={landSize}
            onChangeText={setLandSize}
            keyboardType="numeric"
          />
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={() => setShowSoilDropdown(!showSoilDropdown)}
          >
            <TextInput
              style={styles.inputWithIconText}
              placeholder="Type of Soil"
              placeholderTextColor="#000"
              value={soilType}
              editable={false}
              pointerEvents="none"
            />
            <FontAwesome5 name="chevron-down" size={16} color="#999" style={styles.inputIcon} />
          </TouchableOpacity>
          {showSoilDropdown && (
            <View style={{ backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#e0e0e0', marginBottom: 16 }}>
              {SOIL_TYPES.map((type) => (
                <TouchableOpacity
                  key={type}
                  style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#eee' }}
                  onPress={() => {
                    setSoilType(type);
                    setShowSoilDropdown(false);
                  }}
                >
                  <Text style={{ color: '#222', fontSize: 16 }}>{type}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          {soilType && recommendedPlants.length > 0 && (
            <View style={{ backgroundColor: '#f8f9ff', borderRadius: 8, padding: 16, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: '#219653' }}>
              <Text style={{ fontWeight: 'bold', color: '#219653', marginBottom: 8 }}>Recommended for {soilType}:</Text>
              {recommendedPlants.map((plant) => (
                <Text key={plant} style={{ color: '#333', fontSize: 15, marginBottom: 2 }}>• {plant}</Text>
              ))}
            </View>
          )}
          <TextInput 
            style={styles.input} 
            placeholder="Crops Type" 
            placeholderTextColor="#000" 
            value={cropsType}
            onChangeText={setCropsType}
          />
        </View>
        
        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.continueButton} onPress={handleStoreRegistration}>
            <Text style={styles.continueText}>CONTINUE</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {showTimePicker && (
        <DateTimePicker
          value={selectedTime}
          mode="time"
          is24Hour={false}
          display="default"
          onChange={handleTimeChange}
        />
      )}

      <Modal
        visible={showLocationInput}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.locationModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <TouchableOpacity 
                  onPress={() => setShowLocationInput(false)}
                  style={styles.modalCloseButton}
                >
                  <FontAwesome5 name="arrow-left" size={18} color="#666" />
                </TouchableOpacity>
                <Text style={styles.modalTitle}>Store Location</Text>
              </View>
              <TouchableOpacity 
                onPress={handleLocationSubmit}
                style={styles.modalSaveButton}
              >
                <Text style={styles.modalSaveText}>Done</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.coordinateInputs}>
              <View style={styles.instructionCard}>
                <FontAwesome5 name="info-circle" size={16} color="#4CAF50" style={styles.infoIcon} />
                <Text style={styles.instructionText}>
                  Enter your store's exact coordinates. You can find these by searching for your location on Google Maps and copying the coordinates.
                </Text>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Latitude</Text>
                <View style={styles.coordinateInputWrapper}>
                  <FontAwesome5 name="map-marker-alt" size={16} color="#666" style={styles.coordinateIcon} />
                  <TextInput
                    style={styles.coordinateInput}
                    placeholder="13.756331"
                    placeholderTextColor="#000"
                    value={latitude}
                    onChangeText={setLatitude}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Longitude</Text>
                <View style={styles.coordinateInputWrapper}>
                  <FontAwesome5 name="map-marker-alt" size={16} color="#666" style={styles.coordinateIcon} />
                  <TextInput
                    style={styles.coordinateInput}
                    placeholder="121.058336"
                    placeholderTextColor="#000"
                    value={longitude}
                    onChangeText={setLongitude}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              
              <View style={styles.previewCard}>
                <Text style={styles.previewLabel}>Preview Location</Text>
                <Text style={styles.previewText}>
                  {latitude && longitude 
                    ? `${parseFloat(latitude || '0').toFixed(6)}, ${parseFloat(longitude || '0').toFixed(6)}`
                    : 'Enter coordinates to see preview'
                  }
                </Text>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: screenWidth * 0.05,
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    paddingBottom: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  backButton: {
    padding: 8,
    marginRight: 10,
  },
  headerTitle: {
    fontSize: Math.min(18, screenWidth * 0.045),
    fontWeight: '600',
    color: '#2E3A59',
    flex: 1,
  },
  headerSpacer: {
    width: 38, // Same width as back button to center title
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: Math.max(40, screenHeight * 0.1),
    backgroundColor: '#fff',
  },
  logoContainer: {
    alignItems: 'center',
    paddingVertical: screenHeight * 0.03,
    paddingHorizontal: screenWidth * 0.08,
  },
  logo: {
    width: Math.min(150, screenWidth * 0.4),
    height: Math.min(100, screenWidth * 0.27),
    resizeMode: 'contain',
    marginBottom: 10,
  },
  title: {
    fontSize: Math.min(28, screenWidth * 0.07),
    fontWeight: 'bold',
    color: '#222',
    textAlign: 'center',
    marginTop: 10,
  },
  inputContainer: {
    paddingHorizontal: screenWidth * 0.05,
    flex: 1,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    paddingVertical: screenHeight * 0.02,
    paddingHorizontal: screenWidth * 0.05,
    fontSize: Math.min(16, screenWidth * 0.04),
    marginBottom: screenHeight * 0.02,
    color: '#222',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  inputWithIconText: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 20,
    fontSize: 16,
    color: '#222',
  },
  inputIcon: {
    marginRight: 20,
  },
  buttonContainer: {
    paddingHorizontal: 30,
    paddingTop: 20,
  },
  continueButton: {
    backgroundColor: '#219653',
    borderRadius: 12,
    paddingVertical: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  continueText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  locationModal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    minHeight: '80%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  modalSaveButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  modalSaveText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  coordinateInputs: {
    padding: 24,
    flex: 1,
  },
  instructionCard: {
    backgroundColor: '#f8f9ff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  infoIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  instructionText: {
    fontSize: 14,
    color: '#555',
    lineHeight: 20,
    flex: 1,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  coordinateInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e8e8e8',
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  coordinateIcon: {
    marginRight: 12,
  },
  coordinateInput: {
    flex: 1,
    paddingVertical: 16,
    fontSize: 16,
    color: '#333',
    fontFamily: 'monospace',
  },
  previewCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  previewLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 6,
  },
  previewText: {
    fontSize: 16,
    color: '#333',
    fontFamily: 'monospace',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  helperText: {
    fontSize: 12,
    color: '#666',
    marginTop: 15,
    textAlign: 'center',
    lineHeight: 18,
  },
  mapContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  mapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  mapCloseButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#222',
  },
  mapDoneButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: '#4CAF50',
    borderRadius: 6,
  },
  mapDoneText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  map: {
    flex: 1,
  },
  coordinateDisplay: {
    backgroundColor: '#fff',
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  coordinateText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});