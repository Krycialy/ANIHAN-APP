import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, KeyboardAvoidingView, Linking, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

const municipalityCoordinates: { [key: string]: { latitude: number; longitude: number } } = {
  'santo-tomas': { latitude: 14.1078, longitude: 121.1411 },
  'batangas-city': { latitude: 13.7565, longitude: 121.0583 },
  'malvar': { latitude: 14.0447, longitude: 121.1564 },
  'tuy': { latitude: 14.0192, longitude: 120.7267 },
  'balayan': { latitude: 13.9369, longitude: 120.7267 },
  'calatagan': { latitude: 13.8333, longitude: 120.6333 },
  'lemery': { latitude: 13.9167, longitude: 120.8833 },
  'lian': { latitude: 14.0333, longitude: 120.65 },
  'nasugbu': { latitude: 14.0667, longitude: 120.6333 },
  'taal': { latitude: 14.0, longitude: 120.9167 },
  'bauan': { latitude: 13.7833, longitude: 121.0 },
  'lobo': { latitude: 13.65, longitude: 121.25 },
  'mabini': { latitude: 13.7167, longitude: 120.9 },
  'sanluis': { latitude: 13.8167, longitude: 120.95 },
  'sanpascual': { latitude: 13.8, longitude: 121.0333 },
  'tingloy': { latitude: 13.6167, longitude: 120.8833 },
  'tanauan-city': { latitude: 14.0858, longitude: 121.1489 },
  'agoncillo': { latitude: 13.9833, longitude: 120.9333 },
  'alitagtag': { latitude: 13.8667, longitude: 121.0167 },
  'balete': { latitude: 13.9, longitude: 121.1167 },
  'cuenca': { latitude: 13.9167, longitude: 121.05 },
  'laurel': { latitude: 14.05, longitude: 121.0 },
  'mataasnakahoy': { latitude: 13.9667, longitude: 121.1 },
  'sannicolas': { latitude: 13.9167, longitude: 121.0667 },
  'staterisita': { latitude: 13.8833, longitude: 121.2 },
  'talisay': { latitude: 14.1, longitude: 121.0167 },
  'ibaan': { latitude: 13.8167, longitude: 121.1333 },
  'padregarcia': { latitude: 13.8667, longitude: 121.2167 },
  'rosario': { latitude: 13.8500, longitude: 121.2000 },
  'sanjose': { latitude: 13.8833, longitude: 121.0833 },
  'sanjuan': { latitude: 13.8167, longitude: 121.0 },
  'taysan': { latitude: 13.7667, longitude: 121.2333 },
  'lipa-city': { latitude: 13.9411, longitude: 121.1650 },
  'calaca': { latitude: 13.9167, longitude: 120.8167 },
};

export default function MapScreen() {
  const { municipality } = useLocalSearchParams<{ municipality: string }>();
  const [mapUrl, setMapUrl] = useState<string>('');
  const [userLocation, setUserLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [locationStatus, setLocationStatus] = useState<string>('📍 Getting location...');
  const [storeOwners, setStoreOwners] = useState<any[]>([]);
  const [loadingStores, setLoadingStores] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showSearchResults, setShowSearchResults] = useState<boolean>(false);
  const [filteredStores, setFilteredStores] = useState<any[]>([]);
  const [locationSubscription, setLocationSubscription] = useState<Location.LocationSubscription | null>(null);
  const webViewRef = React.useRef<WebView>(null);
  const { width, height } = Dimensions.get('window');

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

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distance = R * c; 
    return distance;
  };

  const fetchStoreOwners = async () => {
    try {
      setLoadingStores(true);
      
      // Only fetch stores that have been accepted/approved and have valid coordinates
      const { data: storeOwnersData, error } = await supabase
        .from('store-owner')
        .select('*')
        .not('latitude', 'is', null)
        .not('longitude', 'is', null)
        .in('status', ['accepted', 'approved']);

      if (error) {
        console.error('Error fetching store owners:', error);
        setStoreOwners([]);
      } else {
        setStoreOwners(storeOwnersData || []);
      }
    } catch (error) {
      console.error('Error fetching store owners:', error);
      setStoreOwners([]);
    } finally {
      setLoadingStores(false);
    }
  };

  const searchStores = (query: string) => {
    if (!query.trim()) {
      setFilteredStores([]);
      setShowSearchResults(false);
      return;
    }

    const filtered = storeOwners.filter(store => 
      store.store_name?.toLowerCase().includes(query.toLowerCase()) ||
      store.municipality?.toLowerCase().includes(query.toLowerCase()) ||
      store.crops_type?.toLowerCase().includes(query.toLowerCase())
    );

    setFilteredStores(filtered);
    setShowSearchResults(true);
  };

  const handleStoreSearch = (store: any) => {
    setShowSearchResults(false);
    setSearchQuery('');
    
    // Focus on the store location on the map
    if (webViewRef.current && store.latitude && store.longitude) {
      const jsCode = `
        if (window.focusOnStore) {
          window.focusOnStore(${store.latitude}, ${store.longitude}, '${store.store_name}');
        }
      `;
      webViewRef.current.injectJavaScript(jsCode);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setShowSearchResults(false);
    setFilteredStores([]);
  };

  useEffect(() => {
    getCurrentLocation();
    fetchStoreOwners();
  }, []);

  useEffect(() => {
    if (userLocation && webViewRef.current) {
      const accuracy = 50; 
      const jsCode = `
        if (window.updateUserLocation) {
          window.updateUserLocation(${userLocation.latitude}, ${userLocation.longitude}, ${accuracy});
        }
      `;
      webViewRef.current.postMessage(jsCode);
    }
  }, [userLocation]);

  const getCurrentLocation = async () => {
    try {
      setLocationStatus('📍 Requesting permissions...');
      
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationStatus('📍 Permission denied');
        showAlert(
          'Location Permission Required',
          'Please enable location permissions to use this feature.'
        );
        return;
      }

      setLocationStatus('📍 Getting location...');
      
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        timeInterval: 3000,
        distanceInterval: 5,
      });
      
      const userCoords = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude
      };
      
      setUserLocation(userCoords);
      
      let distanceInfo = '';
      if (municipality && municipalityCoordinates[municipality]) {
        const municipalityCoords = municipalityCoordinates[municipality];
        const distance = calculateDistance(
          userCoords.latitude, 
          userCoords.longitude, 
          municipalityCoords.latitude, 
          municipalityCoords.longitude
        );
        
        if (distance < 1) {
          distanceInfo = ` • ${Math.round(distance * 1000)}m away`;
        } else {
          distanceInfo = ` • ${distance.toFixed(1)}km away`;
        }
      }
      
      setLocationStatus(`📍 Location found${distanceInfo}`);

      // Start continuous location tracking
      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 5000,
          distanceInterval: 5,
        },
        (newLocation) => {
          const newCoords = {
            latitude: newLocation.coords.latitude,
            longitude: newLocation.coords.longitude
          };
          setUserLocation(newCoords);
        
          let distanceInfo = '';
          if (municipality && municipalityCoordinates[municipality]) {
            const municipalityCoords = municipalityCoordinates[municipality];
            const distance = calculateDistance(
              newCoords.latitude, 
              newCoords.longitude, 
              municipalityCoords.latitude, 
              municipalityCoords.longitude
            );
            
            if (distance < 1) {
              distanceInfo = ` • ${Math.round(distance * 1000)}m away`;
            } else {
              distanceInfo = ` • ${distance.toFixed(1)}km away`;
            }
          }
          
          setLocationStatus(`📍 Tracking${distanceInfo}`);
        }
      );
      
      setLocationSubscription(subscription);
      
    } catch (error) {
      console.error('Location error:', error);
      setLocationStatus('📍 Location unavailable');
      showAlert(
        'Location Error',
        'Unable to get your current location. Please check your GPS settings.'
      );
    }
  };

  // Cleanup location subscription on unmount
  useEffect(() => {
    return () => {
      if (locationSubscription) {
        locationSubscription.remove();
      }
    };
  }, [locationSubscription]);

  useEffect(() => {
    
    
    const coords = municipality && municipalityCoordinates[municipality] 
      ? municipalityCoordinates[municipality] 
      : { latitude: 14.0, longitude: 121.0 };
    
    // Get stores data
    const stores = storeOwners
      .filter(owner => owner.latitude && owner.longitude)
      .map(owner => ({
        id: owner.id,
        name: String(owner.store_name || 'Store').replace(/['"]/g, ''),
        time: String(owner.operation_time || 'Not specified').replace(/['"]/g, ''),
        crops: String(owner.crops_type || 'Not specified').replace(/['"]/g, ''),
        lat: parseFloat(owner.latitude),
        lng: parseFloat(owner.longitude),
        muni: String(owner.municipality || 'Unknown').replace(/['"]/g, '')
      }));
    
    
    
    // Create a simple working map
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.7.1/dist/leaflet.css"/>
  <style>
    body { margin: 0; padding: 0; }
    #map { height: 100vh; width: 100vw; }
    .popup { text-align: center; font-family: Arial; }
    .popup h3 { color: #4CAF50; margin: 5px 0; }
    .popup p { margin: 3px 0; font-size: 12px; color: #666; }
    .btn { 
      background: #f44336; 
      color: white; 
      border: none; 
      padding: 10px 20px; 
      border-radius: 6px; 
      cursor: pointer; 
      font-size: 14px;
      font-weight: bold;
      margin-top: 8px;
      display: inline-block;
      text-decoration: none;
      -webkit-appearance: none;
      -webkit-tap-highlight-color: transparent;
      user-select: none;
      outline: none;
    }
    .btn:hover { background: #d32f2f; }
    .btn:active { background: #b71c1c; transform: scale(0.98); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.7.1/dist/leaflet.js"></script>
  <script>
    
    
    var map = L.map('map').setView([${coords.latitude}, ${coords.longitude}], 12);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: 'OpenStreetMap'
    }).addTo(map);
    
    
    
    var icon = L.divIcon({
      html: '<div style="background:#4CAF50;width:20px;height:20px;border-radius:50%;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);"></div>',
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
    
    var userIcon = L.divIcon({
      html: '<div style="background:#2196F3;width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });
    
    var stores = ${JSON.stringify(stores)};
    var storeMarkers = [];
    
    // Function to focus on a specific store
    window.focusOnStore = function(lat, lng, storeName) {
      map.setView([lat, lng], 16);
      
      // Find and open the popup for this store
      storeMarkers.forEach(function(marker) {
        if (marker.getLatLng().lat === lat && marker.getLatLng().lng === lng) {
          marker.openPopup();
        }
      });
    };
    
    // Function to update user location
    window.updateUserLocation = function(lat, lng, accuracy) {
      if (window.userMarker) {
        window.userMarker.setLatLng([lat, lng]);
      } else {
        window.userMarker = L.marker([lat, lng], {icon: userIcon}).addTo(map);
      }
    };
    
    stores.forEach(function(store, index) {
      var marker = L.marker([store.lat, store.lng], {icon: icon}).addTo(map);
      storeMarkers.push(marker);
      
      var popupContent = document.createElement('div');
      popupContent.className = 'popup';
      popupContent.innerHTML = 
        '<h3>' + store.name + '</h3>' +
        '<p><b>Time:</b> ' + store.time + '</p>';
      
      var viewProductsBtn = document.createElement('button');
      viewProductsBtn.className = 'btn';
      viewProductsBtn.style.background = '#4CAF50';
      viewProductsBtn.textContent = 'View Products';
      viewProductsBtn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'VIEW_PRODUCTS',
            storeId: store.id,
            storeName: store.name
          }));
        }
      });
      
      var reportBtn = document.createElement('button');
      reportBtn.className = 'btn';
      reportBtn.style.marginTop = '5px';
      reportBtn.textContent = 'Report Store';
      reportBtn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        
        
        if (window.ReactNativeWebView) {
          
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'REPORT_STORE',
            storeId: store.id,
            storeName: store.name
          }));
        } else {
          
        }
      });
      
      popupContent.appendChild(viewProductsBtn);
      popupContent.appendChild(reportBtn);
      marker.bindPopup(popupContent, {
        maxWidth: 300,
        closeButton: true
      });
    });
    
    
  </script>
</body>
</html>`;
    
    const dataUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
    setMapUrl(dataUrl);
    
  }, [municipality, storeOwners, loadingStores]);

  const getMunicipalityDisplayName = (municipalityKey: string) => {
    const displayNames: { [key: string]: string } = {
      'santo-tomas': 'Santo Tomas City',
      'batangas-city': 'Batangas City',
      'malvar': 'Malvar',
      'tuy': 'Tuy',
      'balayan': 'Balayan',
      'calatagan': 'Calatagan',
      'lemery': 'Lemery',
      'lian': 'Lian',
      'nasugbu': 'Nasugbu',
      'taal': 'Taal',
      'bauan': 'Bauan',
      'lobo': 'Lobo',
      'mabini': 'Mabini',
      'sanluis': 'San Luis',
      'sanpascual': 'San Pascual',
      'tingloy': 'Tingloy',
      'tanauan-city': 'Tanauan City',
      'agoncillo': 'Agoncillo',
      'alitagtag': 'Alitagtag',
      'balete': 'Balete',
      'cuenca': 'Cuenca',
      'laurel': 'Laurel',
      'mataasnakahoy': 'Mataas na Kahoy',
      'sannicolas': 'San Nicolas',
      'staterisita': 'Sta. Teresita',
      'talisay': 'Talisay',
      'ibaan': 'Ibaan',
      'padregarcia': 'Padre Garcia',
      'rosario': 'Rosario',
      'sanjose': 'San Jose',
      'sanjuan': 'San Juan',
      'taysan': 'Taysan',
      'lipa-city': 'Lipa City',
      'calaca': 'Calaca City',
    };
    return displayNames[municipalityKey] || municipalityKey;
  };

  const openInExternalMaps = () => {
    if (municipality && municipalityCoordinates[municipality]) {
      const coords = municipalityCoordinates[municipality];
      const municipalityName = getMunicipalityDisplayName(municipality);
      const url = `https://www.google.com/maps/search/?api=1&query=${coords.latitude},${coords.longitude}&query_place_id=${encodeURIComponent(municipalityName)}`;
      Linking.openURL(url);
    }
  };

  return (
    <View style={styles.mainContainer}>
      <KeyboardAvoidingView 
        style={styles.keyboardAvoidingView} 
        behavior="padding"
        keyboardVerticalOffset={0}
      >
      <AppHeader 
        title="Map" 
        showBackButton={true}
        onBackPress={() => router.back()}
        backgroundColor="#4CAF50"
        textColor="#fff"
      />

      {/* Search Container */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <FontAwesome5 name="search" size={16} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search stores..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              searchStores(text);
            }}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={clearSearch} style={styles.clearButton}>
              <FontAwesome5 name="times" size={14} color="#999" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Search Results */}
      {showSearchResults && (
        <View style={styles.searchResultsContainer}>
          <ScrollView style={styles.searchResults} showsVerticalScrollIndicator={false}>
            {filteredStores.length > 0 ? (
              filteredStores.map((store) => (
                <TouchableOpacity
                  key={store.id}
                  style={styles.searchResultItem}
                  onPress={() => handleStoreSearch(store)}
                >
                  <View style={styles.searchResultContent}>
                    <Text style={styles.searchResultName}>{store.store_name}</Text>
                    <Text style={styles.searchResultDetails}>
                      {store.municipality} • {store.crops_type}
                    </Text>
                    {store.operation_time && (
                      <Text style={styles.searchResultTime}>
                        Open: {store.operation_time}
                      </Text>
                    )}
                  </View>
                  <FontAwesome5 name="map-marker-alt" size={16} color="#4CAF50" />
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.noResultsContainer}>
                <Text style={styles.noResultsText}>No stores found matching "{searchQuery}"</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      <View style={styles.statusContainer}>
        <Text style={[styles.statusText, locationStatus.includes('Error') || locationStatus.includes('denied') ? styles.statusError : styles.statusActive]}>
          {locationStatus}
        </Text>
      </View>

      {municipality && !municipalityCoordinates[municipality] && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>
            Location coordinates not found for {getMunicipalityDisplayName(municipality)}
          </Text>
        </View>
      )}

      {mapUrl ? (
        <WebView
          ref={webViewRef}
          source={{ uri: mapUrl }}
          style={styles.map}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          geolocationEnabled={true}
          startInLoadingState={true}
          renderLoading={() => (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#4CAF50" />
              <Text style={styles.loadingText}>Loading Map...</Text>
            </View>
          )}
          onLoadStart={() => {
            
          }}
          onLoadEnd={() => {
            
            if (userLocation) {
              setTimeout(() => {
                const accuracy = 50;
                const jsCode = `
                  if (window.updateUserLocation) {
                    window.updateUserLocation(${userLocation.latitude}, ${userLocation.longitude}, ${accuracy});
                  }
                `;
                webViewRef.current?.injectJavaScript(jsCode);
              }, 1000);
            }
          }}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            console.error('WebView error:', nativeEvent);
          }}
          onHttpError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            console.error('WebView HTTP error:', nativeEvent);
          }}
          onMessage={(event) => {
            const message = event.nativeEvent.data;
            
            
            try {
              const data = JSON.parse(message);
              
              if (data.type === 'VIEW_PRODUCTS') {
                // Navigate to store products page
                router.push({
                  pathname: '/store-products',
                  params: {
                    storeId: data.storeId.toString(),
                    storeName: data.storeName
                  }
                });
                return;
              }
              
              if (data.type === 'REPORT_STORE') {
                
                // Navigate to report page with store information
                router.push({
                  pathname: '/report-store',
                  params: {
                    storeId: data.storeId.toString(),
                    storeName: data.storeName
                  }
                });
                return;
              }
            } catch (error) {
              // Handle non-JSON messages
              
            }
            
            if (message.startsWith('if (window.updateUserLocation)')) {
              webViewRef.current?.injectJavaScript(message);
            }
          }}
          originWhitelist={['*']}
          allowsInlineMediaPlayback={true}
          mixedContentMode="compatibility"
        />
      ) : (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>
            {loadingStores ? 'Loading stores...' : 'Loading map...'}
          </Text>
        </View>
      )}

      {municipality && municipalityCoordinates[municipality] && (
        <TouchableOpacity style={styles.externalMapButton} onPress={openInExternalMaps}>
          <FontAwesome5 name="external-link-alt" size={16} color="#fff" />
          <Text style={styles.externalMapText}>Open in Google Maps</Text>
        </TouchableOpacity>
      )}

      </KeyboardAvoidingView>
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
  mainContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  searchContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 25,
    paddingHorizontal: 15,
    height: 40,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  clearButton: {
    padding: 5,
    marginLeft: 5,
  },
  searchResultsContainer: {
    position: 'absolute',
    top: 120,
    left: 16,
    right: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 1000,
    maxHeight: 300,
  },
  searchResults: {
    maxHeight: 300,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchResultContent: {
    flex: 1,
  },
  searchResultName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  searchResultDetails: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  searchResultTime: {
    fontSize: 12,
    color: '#999',
  },
  noResultsContainer: {
    padding: 20,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  statusContainer: {
    position: 'absolute',
    top: 160,
    right: 20,
    zIndex: 1000,
    backgroundColor: 'white',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '500',
  },
  statusActive: {
    color: '#4CAF50',
  },
  statusError: {
    color: '#f44336',
  },
  map: {
    flex: 1,
  },
  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 15,
    margin: 20,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  errorText: {
    color: '#d32f2f',
    fontSize: 14,
    textAlign: 'center',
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
  externalMapButton: {
    position: 'absolute',
    bottom: 120,
    right: 20,
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  externalMapText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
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



