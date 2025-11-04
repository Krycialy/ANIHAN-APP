import { supabase } from '@/lib/supabase';
import { FontAwesome, FontAwesome5, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import AppHeader from '../components/AppHeader';

export default function ProfileEditFarmersScreen() {
  const municipalities = [
    'Balayan', 'Calaca City', 'Calatagan', 'Lemery', 'Lian', 'Nasugbu', 'Taal', 'Tuy',
    'Bauan', 'Lobo', 'Mabini', 'San Luis', 'San Pascual', 'Tingloy', 'Tanauan City',
    'Agoncillo', 'Alitagtag', 'Balete', 'Cuenca', 'Laurel', 'Malvar', 'Mataas na Kahoy',
    'San Nicolas', 'Sta. Teresita', 'Sto. Tomas City', 'Talisay', 'Ibaan', 'Padre Garcia',
    'Rosario', 'San Jose', 'San Juan', 'Tysan', 'Batangas City', 'Lipa City'
  ];

  const navigation = useNavigation();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [showMunicipalityModal, setShowMunicipalityModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    fullName: '',
    phoneNumber: '',
    municipality: '',
  });

  // Map picker states
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [mapUrl, setMapUrl] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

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
    loadCurrentUser();
  }, [navigation]);

  useEffect(() => {
    if (showMapPicker) {
      createInteractiveMap();
    }
  }, [showMapPicker]);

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
      console.log('Location error:', error);
    }

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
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
  <div class="instruction-banner">📍 Tap anywhere on the map to select your location</div>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map', {
      center: [${coords.latitude}, ${coords.longitude}],
      zoom: 15,
      zoomControl: true
    });
    
    // Use OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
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

  const loadCurrentUser = async () => {
    try {
      const userData = await AsyncStorage.getItem('currentUser');
      if (userData) {
        const user = JSON.parse(userData);
       
        // Fetch fresh data from database
        // Query by user ID (preferred), or phone number, or email
        let query = supabase
          .from('users')
          .select('full_name, phone_number, municipality, email, latitude, longitude');
        
        if (user.id) {
          query = query.eq('id', user.id);
        } else if (user.phoneNumber) {
          query = query.eq('phone_number', user.phoneNumber);
        } else if (user.email) {
          query = query.eq('email', user.email);
        }
        
        const { data, error } = await query.maybeSingle();
        
        if (error) {
          console.error('Error fetching user data:', error);
        }

        // Use database data if available, otherwise fall back to AsyncStorage
        const userWithData = {
          ...user,
          fullName: data?.full_name || user.fullName || '',
          phoneNumber: data?.phone_number || user.phoneNumber || '',
          municipality: data?.municipality || user.municipality || '',
          email: data?.email || user.email || '',
        };
        
        // Set latitude and longitude if they exist in the database
        if (data?.latitude && data?.longitude) {
          setLatitude(data.latitude);
          setLongitude(data.longitude);
        }
        
        setCurrentUser(userWithData);
        setEditFormData({
          fullName: userWithData.fullName,
          phoneNumber: userWithData.phoneNumber,
          municipality: userWithData.municipality,
        });
      }
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const handleSavePersonalDetails = async () => {
    Keyboard.dismiss();
    
    try {
      if (!editFormData.fullName.trim()) {
        showAlert('Error', 'Full name is required');
        return;
      }

      if (!editFormData.phoneNumber.trim()) {
        showAlert('Error', 'Phone number is required');
        return;
      }

      if (!editFormData.municipality.trim()) {
        showAlert('Error', 'Municipality is required');
        return;
      }

      
      
      

      // Update in Supabase database
      // Query by user ID (preferred), or phone number, or email
      let updateQuery = supabase
        .from('users')
        .update({
          full_name: editFormData.fullName,
          phone_number: editFormData.phoneNumber,
          municipality: editFormData.municipality,
          latitude: latitude,
          longitude: longitude,
        });
      
      if (currentUser.id) {
        updateQuery = updateQuery.eq('id', currentUser.id);
      } else if (currentUser.phoneNumber) {
        updateQuery = updateQuery.eq('phone_number', currentUser.phoneNumber);
      } else if (currentUser.email) {
        updateQuery = updateQuery.eq('email', currentUser.email);
      }
      
      const { data, error } = await updateQuery.select();

      if (error) {
        console.error('Supabase error updating farmer:', error);
        showAlert('Error', `Failed to update personal details: ${error.message}`);
        return;
      }

      

      // Update local storage
      const updatedUser = {
        ...currentUser,
        fullName: editFormData.fullName,
        phoneNumber: editFormData.phoneNumber,
        municipality: editFormData.municipality,
        latitude: latitude,
        longitude: longitude,
      };
      await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));
      setCurrentUser(updatedUser);

      

      showAlert('Success', 'Personal details updated successfully!', () => router.back());
    } catch (error) {
      console.error('Error saving personal details:', error);
      showAlert('Error', 'An unexpected error occurred');
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Edit Personal Details" 
        showBackButton={true}
        onBackPress={() => router.back()}
      />

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          <Text style={styles.sectionSubtitle}>Update your personal details below</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Full Name *</Text>
            <TextInput
              style={styles.textInput}
              value={editFormData.fullName}
              onChangeText={(text) => setEditFormData({ ...editFormData, fullName: text })}
              placeholder="Enter your full name"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Phone Number *</Text>
            <TextInput
              style={styles.textInput}
              value={editFormData.phoneNumber}
              onChangeText={(text) => setEditFormData({ ...editFormData, phoneNumber: text })}
              placeholder="Enter your phone number"
              placeholderTextColor="#999"
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Municipality *</Text>
            <TouchableOpacity 
              style={styles.municipalityPicker}
              onPress={() => setShowMunicipalityModal(true)}
            >
              <Text style={[styles.municipalityPickerText, !editFormData.municipality && styles.placeholderText]}>
                {editFormData.municipality || "Select Municipality"}
              </Text>
              <FontAwesome name="chevron-down" size={16} color="#4CAF50" />
            </TouchableOpacity>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Location for Shipping</Text>
            <TouchableOpacity
              style={styles.mapButton}
              onPress={() => setShowMapPicker(true)}
            >
              <FontAwesome5 name="map-marker-alt" size={16} color="#4CAF50" />
              <Text style={styles.mapButtonText}>
                {latitude && longitude ? 'Location Pinned ✓' : 'Pin Your Location'}
              </Text>
            </TouchableOpacity>
            {latitude && longitude && (
              <Text style={styles.coordinatesText}>
                Lat: {latitude.toFixed(6)}, Lng: {longitude.toFixed(6)}
              </Text>
            )}
          </View>

          <Text style={styles.requiredNote}>* Required fields</Text>
        </View>

        <View style={styles.buttonSection}>
          <TouchableOpacity 
            style={styles.cancelButton} 
            onPress={() => router.back()}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.saveButton} 
            onPress={handleSavePersonalDetails}
          >
            <Ionicons name="checkmark" size={20} color="#fff" />
            <Text style={styles.saveButtonText}>Save Changes</Text>
          </TouchableOpacity>
        </View>
        
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Municipality Selection Modal */}
      <Modal
        visible={showMunicipalityModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.municipalityModal}>
            <View style={styles.municipalityHeader}>
              <Text style={styles.municipalityHeaderText}>Select Municipality</Text>
            </View>
            <ScrollView style={{ backgroundColor: '#fff' }}>
              {municipalities.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.municipalityItem}
                  onPress={() => {
                    setEditFormData({ ...editFormData, municipality: m });
                    setShowMunicipalityModal(false);
                  }}
                >
                  <Text style={styles.municipalityItemText}>{m}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={[styles.municipalityItem, { borderBottomWidth: 0, backgroundColor: '#f8f9fa' }]}
              onPress={() => setShowMunicipalityModal(false)}
            >
              <Text style={[styles.municipalityItemText, { textAlign: 'center', color: '#666' }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Map Picker Modal */}
      <Modal
        visible={showMapPicker}
        animationType="slide"
        transparent={false}
        statusBarTranslucent={true}
      >
        <View style={styles.locationPickerModal}>
          <View style={styles.locationPickerHeader}>
            <TouchableOpacity 
              onPress={() => setShowMapPicker(false)}
              style={styles.locationPickerBackButton}
            >
              <FontAwesome5 name="arrow-left" size={20} color="#4CAF50" />
            </TouchableOpacity>
            <Text style={styles.locationPickerTitle}>Pin Your Location</Text>
            <TouchableOpacity 
              onPress={() => {
                if (selectedLocation) {
                  setLatitude(selectedLocation.latitude);
                  setLongitude(selectedLocation.longitude);
                  setShowMapPicker(false);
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
            <FontAwesome5 name="hand-o-right" size={16} color="#4CAF50" />
            <Text style={styles.locationPickerInstructionText}>
              Tap anywhere on the map to select your location for shipping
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
                  style={[styles.alertButton, styles.alertCancelButton]}
                >
                  <Text style={styles.alertCancelButtonText}>Cancel</Text>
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
  },
  formSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 20,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#333',
  },
  requiredNote: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 8,
  },
  buttonSection: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    marginTop: 24,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  municipalityPicker: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  municipalityPickerText: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  placeholderText: {
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  municipalityModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '90%',
    maxHeight: '60%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  municipalityHeader: {
    padding: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  municipalityHeaderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2E3A59',
    textAlign: 'center',
  },
  municipalityItem: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  municipalityItemText: {
    fontSize: 16,
    color: '#111',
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
  alertCancelButton: {
    backgroundColor: '#f5f5f5',
  },
  confirmButton: {
    backgroundColor: '#4CAF50',
  },
  alertCancelButtonText: {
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
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  mapButtonText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  coordinatesText: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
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
    paddingTop: 50,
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
    color: '#999',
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
});

