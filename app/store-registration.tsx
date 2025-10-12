import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Alert, Animated, Dimensions, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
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
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false);
  const [showLocationPickerModal, setShowLocationPickerModal] = useState(false);
  const [mapUrl, setMapUrl] = useState<string>('');
  const [selectedLocation, setSelectedLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [dot1Anim] = useState(new Animated.Value(0.4));
  const [dot2Anim] = useState(new Animated.Value(0.7));
  const [dot3Anim] = useState(new Animated.Value(1));
  useEffect(() => {
    if (showLocationPickerModal) {
      createInteractiveMap();
    }
  }, [showLocationPickerModal]);

  const createInteractiveMap = async () => {
    // Get current location as default center
    let coords = { latitude: 14.0894, longitude: 121.1150 }; // Default to Santo Tomas
    
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const location = await Location.getCurrentPositionAsync({});
        coords = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude
        };
        setCurrentLocation(coords);
      }
    } catch (error) {
      console.log('Location permission denied or error:', error);
    }

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.7.1/dist/leaflet.css"/>
  <style>
    body { margin: 0; padding: 0; font-family: Arial, sans-serif; }
    #map { height: 100vh; width: 100vw; }
    .selected-marker {
      background: #4CAF50;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 4px solid white;
      box-shadow: 0 3px 6px rgba(0,0,0,0.3);
      animation: pulse 1.5s infinite;
    }
    @keyframes pulse {
      0% { transform: scale(1); }
      50% { transform: scale(1.1); }
      100% { transform: scale(1); }
    }
    .instruction-banner {
      position: absolute;
      top: 10px;
      left: 10px;
      right: 10px;
      background: rgba(76, 175, 80, 0.95);
      color: white;
      padding: 12px;
      border-radius: 8px;
      text-align: center;
      z-index: 1000;
      font-weight: bold;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    }
  </style>
</head>
<body>
  <div class="instruction-banner">📍 Tap anywhere on the map to select your store location</div>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.7.1/dist/leaflet.js"></script>
  <script>
    console.log('Initializing location picker map...');
    
    var map = L.map('map').setView([${coords.latitude}, ${coords.longitude}], 15);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: 'OpenStreetMap'
    }).addTo(map);

    var selectedMarker = null;

    // Add current location marker if available
    ${currentLocation ? `
    var currentLocationIcon = L.divIcon({
      html: '<div style="background:#2196F3;width:20px;height:20px;border-radius:50%;border:3px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);"></div>',
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
    L.marker([${currentLocation.latitude}, ${currentLocation.longitude}], {icon: currentLocationIcon})
      .addTo(map)
      .bindPopup('Your current location');
    ` : ''}

    // Handle map clicks
    map.on('click', function(e) {
      var lat = e.latlng.lat;
      var lng = e.latlng.lng;
      
      console.log('Location selected:', lat, lng);
      
      // Remove previous marker
      if (selectedMarker) {
        map.removeLayer(selectedMarker);
      }
      
      // Add new marker
      var icon = L.divIcon({
        html: '<div class="selected-marker"></div>',
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      });
      
      selectedMarker = L.marker([lat, lng], {icon: icon}).addTo(map);
      selectedMarker.bindPopup('Selected Location<br>' + lat.toFixed(6) + ', ' + lng.toFixed(6)).openPopup();
      
      // Send location to React Native
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'LOCATION_SELECTED',
          latitude: lat,
          longitude: lng
        }));
      }
    });

    console.log('Location picker map ready');
  </script>
</body>
</html>`;

    const dataUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
    setMapUrl(dataUrl);
  };

  useEffect(() => {
    if (soilType) {
      setIsLoadingRecommendations(true);
      setRecommendedPlants([]);
      
      // Start loading animation
      let animationRunning = true;
      
      const animateDots = () => {
        if (!animationRunning) return;
        
        const animations = [
          Animated.sequence([
            Animated.timing(dot1Anim, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.timing(dot1Anim, { toValue: 0.4, duration: 400, useNativeDriver: true })
          ]),
          Animated.sequence([
            Animated.timing(dot2Anim, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.timing(dot2Anim, { toValue: 0.7, duration: 400, useNativeDriver: true })
          ]),
          Animated.sequence([
            Animated.timing(dot3Anim, { toValue: 0.4, duration: 400, useNativeDriver: true }),
            Animated.timing(dot3Anim, { toValue: 1, duration: 400, useNativeDriver: true })
          ])
        ];
        
        Animated.stagger(200, animations).start(() => {
          if (animationRunning) {
            animateDots();
          }
        });
      };
      
      animateDots();
      
      // Simulate API call with 1.5 second delay
      const timer = setTimeout(() => {
        animationRunning = false;
        setRecommendedPlants(SOIL_RECOMMENDATIONS[soilType] || []);
        setIsLoadingRecommendations(false);
      }, 1500);

      return () => {
        animationRunning = false;
        clearTimeout(timer);
      };
    } else {
      setRecommendedPlants([]);
      setIsLoadingRecommendations(false);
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
    if (selectedLocation) {
      const locationString = `${selectedLocation.latitude.toFixed(6)}, ${selectedLocation.longitude.toFixed(6)}`;
      setStoreLocation(locationString);
      setLatitude(selectedLocation.latitude.toString());
      setLongitude(selectedLocation.longitude.toString());
      setShowLocationInput(false);
    } else {
      Alert.alert('Error', 'Please select a location on the map');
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
    
    if (!storeLocation || !selectedLocation) {
      Alert.alert('Error', 'Please select your store location on the map');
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
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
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
          {soilType && (isLoadingRecommendations || recommendedPlants.length > 0) && (
            <View style={styles.recommendationCard}>
              <Text style={styles.recommendationTitle}>
                {isLoadingRecommendations ? 'Loading recommendations...' : `Recommended for ${soilType}:`}
              </Text>
              {isLoadingRecommendations ? (
                <View style={styles.loadingContainer}>
                  <View style={styles.loadingDots}>
                    <Animated.View style={[styles.loadingDot, { opacity: dot1Anim }]} />
                    <Animated.View style={[styles.loadingDot, { opacity: dot2Anim }]} />
                    <Animated.View style={[styles.loadingDot, { opacity: dot3Anim }]} />
                  </View>
                  <Text style={styles.loadingText}>Analyzing soil compatibility...</Text>
                </View>
              ) : (
                recommendedPlants.map((plant) => (
                  <View key={plant} style={styles.plantItem}>
                    <FontAwesome5 name="seedling" size={14} color="#219653" />
                    <Text style={styles.plantText}>{plant}</Text>
                  </View>
                ))
              )}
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
                  Tap on the map to select your store's exact location. You can zoom and pan to find the precise spot.
                </Text>
              </View>

              <TouchableOpacity 
                style={styles.locationPickerButton}
                onPress={() => setShowLocationPickerModal(true)}
              >
                <FontAwesome5 name="map-marked-alt" size={20} color="#4CAF50" />
                <Text style={styles.locationPickerButtonText}>
                  {selectedLocation ? 'Change Location' : 'Pick Location on Map'}
                </Text>
                <FontAwesome5 name="chevron-right" size={16} color="#666" />
              </TouchableOpacity>
              
              {selectedLocation && (
                <View style={styles.previewCard}>
                  <Text style={styles.previewLabel}>Selected Location</Text>
                  <Text style={styles.previewText}>
                    {selectedLocation.latitude.toFixed(6)}, {selectedLocation.longitude.toFixed(6)}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Location Picker Modal */}
      <Modal
        visible={showLocationPickerModal}
        animationType="slide"
        transparent={false}
        statusBarTranslucent={true}
      >
        <View style={styles.locationPickerModal}>
          <View style={styles.locationPickerHeader}>
            <TouchableOpacity 
              onPress={() => setShowLocationPickerModal(false)}
              style={styles.locationPickerBackButton}
            >
              <FontAwesome5 name="arrow-left" size={20} color="#4CAF50" />
            </TouchableOpacity>
            <Text style={styles.locationPickerTitle}>Select Store Location</Text>
            <TouchableOpacity 
              onPress={() => {
                if (selectedLocation) {
                  setLatitude(selectedLocation.latitude.toString());
                  setLongitude(selectedLocation.longitude.toString());
                  setShowLocationPickerModal(false);
                }
              }}
              style={[
                styles.locationPickerDoneButton,
                !selectedLocation && styles.locationPickerDoneButtonDisabled
              ]}
              disabled={!selectedLocation}
            >
              <Text style={[
                styles.locationPickerDoneText,
                !selectedLocation && styles.locationPickerDoneTextDisabled
              ]}>Done</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.locationPickerInstructions}>
            <FontAwesome5 name="hand-pointer" size={16} color="#4CAF50" />
            <Text style={styles.locationPickerInstructionText}>
              Tap anywhere on the map to select your store location
            </Text>
          </View>

          {mapUrl ? (
            <WebView
              source={{ uri: mapUrl }}
              style={styles.locationPickerWebView}
              onMessage={(event) => {
                try {
                  const data = JSON.parse(event.nativeEvent.data);
                  if (data.type === 'LOCATION_SELECTED') {
                    setSelectedLocation({
                      latitude: data.latitude,
                      longitude: data.longitude
                    });
                  }
                } catch (error) {
                  console.error('Error parsing message:', error);
                }
              }}
              javaScriptEnabled={true}
              domStorageEnabled={true}
            />
          ) : (
            <View style={styles.locationPickerLoading}>
              <FontAwesome5 name="spinner" size={30} color="#4CAF50" />
              <Text style={styles.locationPickerLoadingText}>Loading map...</Text>
            </View>
          )}

          {selectedLocation && (
            <View style={styles.locationPickerSelectedInfo}>
              <FontAwesome5 name="map-pin" size={16} color="#4CAF50" />
              <Text style={styles.locationPickerSelectedText}>
                Selected: {selectedLocation.latitude.toFixed(6)}, {selectedLocation.longitude.toFixed(6)}
              </Text>
            </View>
          )}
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
  locationPickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4CAF50',
    marginVertical: 10,
  },
  locationPickerButtonText: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: '600',
    flex: 1,
    marginLeft: 12,
  },
  locationPickerModal: {
    flex: 1,
    backgroundColor: '#fff',
  },
  locationPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  locationPickerBackButton: {
    padding: 5,
  },
  locationPickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2E3A59',
    flex: 1,
    textAlign: 'center',
  },
  locationPickerDoneButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: '#4CAF50',
    borderRadius: 8,
  },
  locationPickerDoneButtonDisabled: {
    backgroundColor: '#ccc',
  },
  locationPickerDoneText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  locationPickerDoneTextDisabled: {
    color: '#ccc',
  },
  locationPickerInstructions: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#f0f8f0',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  locationPickerInstructionText: {
    marginLeft: 10,
    fontSize: 14,
    color: '#4CAF50',
    flex: 1,
  },
  locationPickerWebView: {
    flex: 1,
  },
  locationPickerLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  locationPickerLoadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  locationPickerSelectedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#e8f5e9',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  locationPickerSelectedText: {
    marginLeft: 10,
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '500',
  },
  recommendationCard: {
    backgroundColor: '#f8f9ff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#219653',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  recommendationTitle: {
    fontWeight: 'bold',
    color: '#219653',
    marginBottom: 12,
    fontSize: 16,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  loadingDots: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  loadingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#219653',
    marginHorizontal: 4,
  },
  loadingText: {
    color: '#666',
    fontSize: 14,
    fontStyle: 'italic',
  },
  plantItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    paddingVertical: 2,
  },
  plantText: {
    color: '#333',
    fontSize: 15,
    marginLeft: 8,
    flex: 1,
  },
});