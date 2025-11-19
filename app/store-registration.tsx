import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { readAsStringAsync } from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Animated, Dimensions, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { supabase } from '../lib/supabase';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const SOIL_TYPES = [
  'Ultisols (Matandang lupa)',
  'Alfisols (Matabang lupa)',
  'Inceptisols (batang lupa)',
  'Vertisols (Lupang luwad)',
  'Entisols (bagong lupa)',
  'Oxisols (Pulang tropikal na lupa)',
];

const SOIL_RECOMMENDATIONS: Record<string, string[]> = {
  'Ultisols (Matandang lupa)': ['Cassava', 'Pineapple', 'Sweet Potato', 'Banana'],
  'Alfisols (Matabang lupa)': ['Corn', 'Soybean', 'Wheat', 'Cotton'],
  'Inceptisols (batang lupa)': ['Rice', 'Vegetables', 'Sugarcane'],
  'Vertisols (Lupang luwad)': ['Rice', 'Cotton', 'Wheat', 'Corn'],
  'Entisols (bagong lupa)': ['Watermelon', 'Melon', 'Peanut'],
  'Oxisols (Pulang tropikal na lupa)': ['Cassava', 'Soybean', 'Pineapple', 'Sugarcane'],
};

export default function StoreRegistrationScreen() {
  const navigation = useNavigation();
    useLayoutEffect(() => {
      navigation.setOptions?.({ headerShown: false });
    }, [navigation]);
  const [storeName, setStoreName] = useState('');
  const [operationTime, setOperationTime] = useState('');
  const [operationEndTime, setOperationEndTime] = useState('');
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [selectedTime, setSelectedTime] = useState(new Date());
  const [selectedEndTime, setSelectedEndTime] = useState(new Date());
  const [storeLocation, setStoreLocation] = useState('');
  const [showMapModal, setShowMapModal] = useState(false);
  const [showLocationInput, setShowLocationInput] = useState(false);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [cropsType, setCropsType] = useState('');
  const [landSize, setLandSize] = useState('');
  const [landSizeUnit, setLandSizeUnit] = useState('square meter');
  const [showLandSizeUnitDropdown, setShowLandSizeUnitDropdown] = useState(false);
  const [soilType, setSoilType] = useState('');
  const [showSoilDropdown, setShowSoilDropdown] = useState(false);
  const [recommendedPlants, setRecommendedPlants] = useState<string[]>([]);
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false);
  const [showLocationPickerModal, setShowLocationPickerModal] = useState(false);
  const [mapUrl, setMapUrl] = useState<string>('');
  const [selectedLocation, setSelectedLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [barangayCertificateUri, setBarangayCertificateUri] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [certificateType, setCertificateType] = useState('');
  const [showCertificateTypeDropdown, setShowCertificateTypeDropdown] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertAction, setAlertAction] = useState<(() => void) | null>(null);
  const [dot1Anim] = useState(new Animated.Value(0.4));
  const [dot2Anim] = useState(new Animated.Value(0.7));
  const [dot3Anim] = useState(new Animated.Value(1));
  useEffect(() => {
    if (showLocationPickerModal) {
      createInteractiveMap();
    }
  }, [showLocationPickerModal]);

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

  const handleEndTimeChange = (event: any, selectedDate?: Date) => {
    setShowEndTimePicker(false);
    if (selectedDate) {
      setSelectedEndTime(selectedDate);
      const timeString = selectedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setOperationEndTime(timeString);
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
      showAlert('Error', 'Please select a location on the map');
    }
  };

  const pickBarangayCertificate = async () => {
    try {
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        showAlert('Permission Denied', 'Sorry, we need camera roll permissions to upload your barangay certificate.');
        return;
      }

      setUploadingImage(true);

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        
        // Convert to base64 if not already provided
        let base64String = asset.base64;
        
        if (!base64String && asset.uri) {
          // Fallback: read file and convert to base64
          const base64 = await readAsStringAsync(asset.uri, {
            encoding: 'base64',
          });
          base64String = base64;
        }
        
        if (base64String) {
          // Store the base64 string with proper data URI format
          const imageDataUri = `data:image/jpeg;base64,${base64String}`;
          setBarangayCertificateUri(imageDataUri);
        } else {
          showAlert('Error', 'Failed to process image. Please try again.');
        }
      }
      
      setUploadingImage(false);
    } catch (error) {
      console.error('Error picking image:', error);
      showAlert('Error', 'Failed to pick image. Please try again.');
      setUploadingImage(false);
    }
  };

  const handleStoreRegistration = async () => {
    if (!storeName.trim()) {
      showAlert('Error', 'Please enter store name');
      return;
    }
    
    if (!operationTime) {
      showAlert('Error', 'Please select operation start time');
      return;
    }
    
    if (!operationEndTime) {
      showAlert('Error', 'Please select operation end time');
      return;
    }
    
    if (!storeLocation || !selectedLocation) {
      showAlert('Error', 'Please select your store location on the map');
      return;
    }

    if (!landSize) {
      showAlert('Error', 'Please enter land size');
      return;
    }
    if (!soilType) {
      showAlert('Error', 'Please select type of soil');
      return;
    }
    
    if (!certificateType) {
      showAlert('Error', 'Please select type of ID');
      return;
    }
    
    if (!barangayCertificateUri) {
      showAlert('Error', 'Please upload your certificate');
      return;
    }
    
    if (!acceptedTerms) {
      showAlert('Error', 'Please accept the Seller Terms and Conditions to continue');
      return;
    }
    
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in to register a store');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id, full_name, email')
        .eq('id', currentUser.id)
        .single();

      if (userError || !userData) {
        showAlert('Error', 'User session expired. Please login again.', async () => {
          await AsyncStorage.removeItem('currentUser');
        });
        return;
      }

      // Check if user already has a store registration
      const { data: existingStore, error: checkError } = await supabase
        .from('store-owner')
        .select('*')
        .eq('user_id', userData.id)
        .single();

      if (existingStore) {
        showAlert('Error', 'You already have a store registration. Please check your profile for status updates.');
        return;
      }

      // barangayCertificateUri already contains the base64 data URI from image picker
      if (!barangayCertificateUri) {
        showAlert('Error', 'Failed to process barangay certificate. Please try again.');
        return;
      }

      const storeData = {
        user_id: userData.id, 
        store_name: storeName.trim(),
        operation_time: `${operationTime} - ${operationEndTime}`,
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        crops_type: cropsType.trim(),
        land_size: parseFloat(landSize),
        land_size_unit: landSizeUnit,
        soil_type: soilType,
        recommendation: recommendedPlants.join(', '),
        certificate_type: certificateType,
        barangay_certificate_url: barangayCertificateUri,
        status: 'pending',
      };

      

      const { data, error } = await supabase
        .from('store-owner')
        .insert([storeData])
        .select();

      if (error) {
        console.error('Database error:', error);
        showAlert('Error', `Failed to register store: ${error.message}`);
        return;
      }

      

      const updatedUser = {
        ...currentUser,
        hasStore: true,
        storeStatus: 'pending',
        storeId: data[0]?.id
      };
      await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));

      showAlert(
        'Registration Submitted!', 
        'Your store registration has been submitted and is pending approval. You will be notified once your store is approved.\n\nNote: You cannot access seller functions until your store is approved.',
        () => navigation.navigate('profile' as never)
      );

    } catch (error) {
      console.error('Registration error:', error);
      showAlert('Error', 'An unexpected error occurred. Please try again.');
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
              placeholder="Operation Start Time" 
              placeholderTextColor="#000" 
              value={operationTime}
              editable={false}
              pointerEvents="none"
            />
            <FontAwesome5 name="clock" size={16} color="#999" style={styles.inputIcon} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.inputWrapper}
            onPress={() => setShowEndTimePicker(true)}
          >
            <TextInput 
              style={styles.inputWithIconText} 
              placeholder="Operation End Time" 
              placeholderTextColor="#000" 
              value={operationEndTime}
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

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput 
              style={[styles.input, { flex: 1.2 }]} 
              placeholder="Land Size" 
              placeholderTextColor="#000" 
              value={landSize}
              onChangeText={setLandSize}
              keyboardType="numeric"
            />
            <TouchableOpacity
              style={[styles.inputWrapper, { flex: 1, minWidth: 140 }]}
              onPress={() => setShowLandSizeUnitDropdown(!showLandSizeUnitDropdown)}
            >
              <TextInput
                style={[styles.inputWithIconText, { fontSize: 14 }]}
                placeholder="Unit"
                placeholderTextColor="#000"
                value={landSizeUnit === 'square meter' ? 'Square Meter' : landSizeUnit === 'hectare' ? 'Hectare' : 'Meter'}
                editable={false}
                pointerEvents="none"
              />
              <FontAwesome5 name="chevron-down" size={14} color="#999" style={styles.inputIcon} />
            </TouchableOpacity>
          </View>
          {showLandSizeUnitDropdown && (
            <View style={{ backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#e0e0e0', marginBottom: 16 }}>
              {[
                { value: 'hectare', label: 'Hectare' },
                { value: 'square meter', label: 'Square Meter' },
                { value: 'meter', label: 'Meter' }
              ].map((unit) => (
                <TouchableOpacity
                  key={unit.value}
                  style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#eee', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                  onPress={() => {
                    setLandSizeUnit(unit.value);
                    setShowLandSizeUnitDropdown(false);
                  }}
                >
                  <Text style={{ color: '#222', fontSize: 16 }}>{unit.label}</Text>
                  {landSizeUnit === unit.value && (
                    <FontAwesome5 name="check" size={14} color="#4CAF50" />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}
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

          {/* Type of ID Dropdown */}
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={() => setShowCertificateTypeDropdown(!showCertificateTypeDropdown)}
          >
            <TextInput
              style={styles.inputWithIconText}
              placeholder="Type of ID *"
              placeholderTextColor="#000"
              value={certificateType}
              editable={false}
              pointerEvents="none"
            />
            <FontAwesome5 name="chevron-down" size={16} color="#999" style={styles.inputIcon} />
          </TouchableOpacity>
          {showCertificateTypeDropdown && (
            <View style={{ backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#e0e0e0', marginBottom: 16 }}>
              {[
                'Indigency',
                'RSBSA (Registry System For Basic Agriculture)',
                'BIR (Bureau of Internal Revenue)',
                'Barangay Certificate'
              ].map((type) => (
                <TouchableOpacity
                  key={type}
                  style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#eee', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                  onPress={() => {
                    setCertificateType(type);
                    setShowCertificateTypeDropdown(false);
                  }}
                >
                  <Text style={{ color: '#222', fontSize: 16 }}>{type}</Text>
                  {certificateType === type && (
                    <FontAwesome5 name="check" size={14} color="#4CAF50" />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Certificate Upload */}
          <View style={styles.uploadSection}>
            <Text style={styles.uploadLabel}>Upload Certificate *</Text>
            <TouchableOpacity
              style={styles.uploadButton}
              onPress={pickBarangayCertificate}
              disabled={uploadingImage}
            >
              <FontAwesome5 name="file-upload" size={20} color="#4CAF50" />
              <Text style={styles.uploadButtonText}>
                {barangayCertificateUri ? 'Change Certificate' : 'Upload Certificate'}
              </Text>
            </TouchableOpacity>
            
            {barangayCertificateUri && (
              <View style={styles.imagePreviewContainer}>
                <Image 
                  source={{ uri: barangayCertificateUri }} 
                  style={styles.imagePreview}
                />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={() => setBarangayCertificateUri(null)}
                >
                  <FontAwesome5 name="times-circle" size={24} color="#f44336" />
                </TouchableOpacity>
              </View>
            )}
            
            {uploadingImage && (
              <View style={styles.uploadingContainer}>
                <Text style={styles.uploadingText}>Processing certificate...</Text>
              </View>
            )}
          </View>
        </View>
        
        {/* Terms and Conditions Checkbox */}
        <View style={styles.termsContainer}>
          <TouchableOpacity
            onPress={() => setAcceptedTerms(!acceptedTerms)}
            style={styles.checkbox}
          >
            <FontAwesome5
              name={acceptedTerms ? 'check-square' : 'square'}
              size={20}
              color={acceptedTerms ? '#2E7D32' : '#999'}
            />
          </TouchableOpacity>
          <Text style={styles.termsText}>
            I agree to the{' '}
            <Text
              style={styles.termsLink}
              onPress={() => setShowTermsModal(true)}
            >
              Seller Terms and Conditions
            </Text>
          </Text>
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

      {showEndTimePicker && (
        <DateTimePicker
          value={selectedEndTime}
          mode="time"
          is24Hour={false}
          display="default"
          onChange={handleEndTimeChange}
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

      {/* Terms and Conditions Modal */}
      <Modal
        visible={showTermsModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
        onRequestClose={() => setShowTermsModal(false)}
      >
        <View style={styles.termsModalOverlay}>
          <TouchableOpacity 
            style={styles.modalBackdrop}
            activeOpacity={1} 
            onPress={() => setShowTermsModal(false)}
          />
          <View style={styles.termsModal}>
            <View style={styles.termsModalHeader}>
              <Text style={styles.termsModalTitle}>Seller Terms and Conditions</Text>
              <TouchableOpacity 
                onPress={() => setShowTermsModal(false)}
                style={styles.closeButton}
              >
                <FontAwesome5 name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView 
              style={styles.termsModalContent} 
              showsVerticalScrollIndicator={true}
              contentContainerStyle={{ paddingBottom: 20 }}
              nestedScrollEnabled={true}
            >
              <Text style={styles.termsModalText}>
                <Text style={styles.boldText}>Welcome to Anihan v2.0!</Text>{'\n\n'}
                
                These Seller Account Terms and Conditions ("Terms") govern the registration, use, and obligations of sellers ("you", "your", or "Seller") on our e-commerce platform operated by ANIHAN TEAM ("we", "us", "our").{'\n\n'}
                
                By registering as a Seller on the app, you agree to comply with these Terms, along with our General Terms and Conditions, Privacy Policy, and any other policies referenced herein.{'\n\n'}
                
                <Text style={styles.boldText}>1. Seller Eligibility</Text>{'\n'}
                To register as a Seller, you must:{'\n'}
                • Be at least 18 years old and legally capable of entering into binding agreements.{'\n'}
                • Provide accurate and complete business farmer information during registration.{'\n'}
                • Comply with all applicable laws and regulations governing business operations, including product safety, taxation, and e-commerce regulations.{'\n\n'}
                
                We reserve the right to verify your information and to approve or reject any seller application at our discretion.{'\n\n'}
                
                <Text style={styles.boldText}>2. Seller Account and Responsibilities</Text>{'\n'}
                • You must maintain the confidentiality of your account credentials and are responsible for all activities conducted under your account.{'\n'}
                • You must ensure all product listings, prices, and descriptions are accurate and up-to-date.{'\n'}
                • Misleading information, counterfeit items, or prohibited goods are strictly not allowed.{'\n'}
                • You are solely responsible for the fulfillment of orders, packaging, and timely delivery of products.{'\n'}
                • We reserve the right to suspend or terminate accounts that violate these Terms or harm customer trust.{'\n\n'}
                
                <Text style={styles.boldText}>3. Product Listings and Content</Text>{'\n'}
                • Sellers may list only products that comply with our Product Listing Guidelines.{'\n'}
                • You must not post content that is false, misleading, defamatory, or infringes on third-party intellectual property rights.{'\n'}
                • Each product listing must include accurate titles, descriptions, prices, stock quantity, and high-quality images.{'\n'}
                • Prohibited products (e.g., illegal, hazardous, or counterfeit goods) will be removed immediately without notice.{'\n\n'}
                
                <Text style={styles.boldText}>5. Order Fulfillment and Shipping</Text>{'\n'}
                • Sellers must process and ship orders within the timeframe stated in their store policy.{'\n'}
                • Tracking information must be provided, and items must be packaged securely to prevent damage.{'\n'}
                • Consistent late shipments, cancellations, or delivery failures may result in account penalties or suspension.{'\n'}
                • If you use our Fulfillment by Anihan v2.0 service, separate terms will apply.{'\n\n'}
                
                <Text style={styles.boldText}>6. Returns, Refunds, and Disputes</Text>{'\n'}
                • Sellers must comply with our Return and Refund Policy, which allows customers to request returns within a specified period.{'\n'}
                • If a product is defective, damaged, or not as described, the Seller must accept the return and issue a refund.{'\n'}
                • The platform may mediate disputes between buyers and sellers. Our decision in such disputes will be final and binding.{'\n\n'}
                
                <Text style={styles.boldText}>7. Prohibited Seller Activities</Text>{'\n'}
                You agree not to:{'\n'}
                • Sell counterfeit, expired, or prohibited items.{'\n'}
                • Manipulate reviews, ratings, or transactions.{'\n'}
                • Engage in fraudulent, deceptive, or abusive conduct.{'\n'}
                • Divert customers away from the platform to conduct off-platform sales.{'\n'}
                • Violate any applicable laws or platform policies.{'\n\n'}
                
                Violations may result in suspension, termination, or legal action.{'\n\n'}
                
                <Text style={styles.boldText}>8. Intellectual Property Rights</Text>{'\n'}
                • You represent and warrant that you own or have the necessary rights to all product images, trademarks, and materials you upload.{'\n'}
                • By listing products, you grant Anihan v2.0 a non-exclusive, royalty-free, worldwide license to use your content for marketing, display, and promotion on the platform.{'\n\n'}
                
                <Text style={styles.boldText}>9. Account Suspension and Termination</Text>{'\n'}
                We may suspend or permanently terminate your Seller account if:{'\n'}
                • You violate these Terms or our other platform policies.{'\n'}
                • You engage in fraudulent or harmful behavior.{'\n'}
                • Required documents or information are falsified or missing.{'\n\n'}
                
                Upon termination, your listings will be removed and any pending transactions will be handled according to our policies.{'\n\n'}
                
                <Text style={styles.boldText}>11. Limitation of Liability</Text>{'\n'}
                We are not liable for any:{'\n'}
                • Lost sales, profits, or indirect damages arising from your use of the platform.{'\n'}
                • Delivery issues, product defects, or customer disputes caused by the Seller.{'\n\n'}
                
                <Text style={styles.boldText}>12. Data Protection and Privacy</Text>{'\n'}
                • Sellers must comply with applicable data protection laws.{'\n'}
                • Customer information obtained through the platform must only be used for fulfilling orders and must not be shared, sold, or used for external marketing purposes.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Custom Alert Modal */}
      <Modal
        visible={showAlertModal}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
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
              <TouchableOpacity 
                onPress={hideAlert} 
                style={styles.singleAlertButton}
              >
                <Text style={styles.confirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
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
  uploadSection: {
    marginTop: 16,
    marginBottom: 16,
  },
  uploadLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 20,
    gap: 10,
  },
  uploadButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
  },
  imagePreviewContainer: {
    marginTop: 16,
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
    padding: 4,
  },
  uploadingContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#E8F5E9',
    borderRadius: 8,
    alignItems: 'center',
  },
  uploadingText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '500',
  },
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: screenWidth * 0.05,
    paddingVertical: 16,
    marginTop: 8,
  },
  checkbox: {
    marginRight: 12,
  },
  termsText: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  termsLink: {
    color: '#2E7D32',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  termsModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  termsModal: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    width: screenWidth * 0.95,
    height: screenHeight * 0.85,
    maxWidth: 500,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
  },
  termsModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: screenWidth * 0.05,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  termsModalTitle: {
    fontSize: Math.min(18, screenWidth * 0.045),
    fontWeight: '700',
    color: '#2E3A59',
  },
  closeButton: {
    padding: 4,
  },
  termsModalContent: {
    flex: 1,
    padding: screenWidth * 0.05,
  },
  termsModalText: {
    fontSize: Math.min(16, screenWidth * 0.04),
    color: '#555',
    lineHeight: Math.min(24, screenWidth * 0.06),
    marginBottom: 8,
  },
  boldText: {
    fontWeight: '600',
    color: '#2E3A59',
  },
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  alertBox: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  alertTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2E3A59',
    marginBottom: 12,
    textAlign: 'center',
  },
  alertMessage: {
    fontSize: 16,
    color: '#555',
    lineHeight: 24,
    textAlign: 'center',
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