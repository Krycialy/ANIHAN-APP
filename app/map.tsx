import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Dimensions, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';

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

const storesByMunicipality: { [key: string]: Array<{
  id: string;
  name: string;
  type: string;
  latitude: number;
  longitude: number;
  address: string;
  products: string[];
}> } = {
  'santo-tomas': [
    {
      id: 'st1',
      name: 'Santos Native Store',
      type: 'Native Products',
      latitude: 14.1088,
      longitude: 121.1421,
      address: 'Main Street, Santo Tomas City',
      products: ['Kapeng Barako', 'Native Rice', 'Buko Pie', 'Longganisa']
    },
    {
      id: 'st2',
      name: 'Tomas Chicken House',
      type: 'Poultry',
      latitude: 14.1068,
      longitude: 121.1401,
      address: 'Market Area, Santo Tomas City',
      products: ['Free Range Chicken', 'Fresh Eggs', 'Chicken Feeds']
    },
    {
      id: 'st3',
      name: 'Night Food Hub',
      type: 'Food Stall',
      latitude: 14.1078,
      longitude: 121.1435,
      address: 'Plaza Area, Santo Tomas City',
      products: ['Street Food', 'BBQ', 'Local Delicacies']
    }
  ],
  'batangas-city': [
    {
      id: 'bc1',
      name: 'Batangas Native Market',
      type: 'Native Products',
      latitude: 13.7575,
      longitude: 121.0593,
      address: 'City Center, Batangas City',
      products: ['Kapeng Barako', 'Lomi', 'Goto', 'Native Handicrafts']
    },
    {
      id: 'bc2',
      name: 'City Chicken Farm',
      type: 'Poultry',
      latitude: 13.7555,
      longitude: 121.0573,
      address: 'Industrial Area, Batangas City',
      products: ['Broiler Chicken', 'Native Chicken', 'Eggs']
    }
  ],
  'lipa-city': [
    {
      id: 'lc1',
      name: 'Lipa Kapeng Barako Store',
      type: 'Coffee Shop',
      latitude: 13.9421,
      longitude: 121.1660,
      address: 'Heritage District, Lipa City',
      products: ['Kapeng Barako', 'Coffee Beans', 'Local Pastries']
    },
    {
      id: 'lc2',
      name: 'Lipa Native Products',
      type: 'Native Products',
      latitude: 13.9401,
      longitude: 121.1640,
      address: 'Public Market, Lipa City',
      products: ['Native Rice', 'Vegetables', 'Fruits', 'Handicrafts']
    }
  ],
  'malvar': [
    {
      id: 'mv1',
      name: 'Malvar Farm Store',
      type: 'Farm Products',
      latitude: 14.0457,
      longitude: 121.1574,
      address: 'Town Center, Malvar',
      products: ['Fresh Vegetables', 'Rice', 'Farm Equipment']
    }
  ],
  'tuy': [
    {
      id: 'ty1',
      name: 'Tuy Coastal Market',
      type: 'Seafood',
      latitude: 14.0202,
      longitude: 120.7277,
      address: 'Coastal Road, Tuy',
      products: ['Fresh Fish', 'Seafood', 'Salt']
    }
  ],
  'nasugbu': [
    {
      id: 'ns1',
      name: 'Nasugbu Beach Store',
      type: 'Beach Products',
      latitude: 14.0677,
      longitude: 120.6343,
      address: 'Beach Front, Nasugbu',
      products: ['Beach Supplies', 'Souvenirs', 'Snacks']
    }
  ],
  'balayan': [
    {
      id: 'bl1',
      name: 'Balayan Fresh Market',
      type: 'Native Products',
      latitude: 13.9379,
      longitude: 120.7277,
      address: 'Town Plaza, Balayan',
      products: ['Fresh Fish', 'Vegetables', 'Local Delicacies', 'Handicrafts']
    },
    {
      id: 'bl2',
      name: 'Coastal Seafood Hub',
      type: 'Seafood',
      latitude: 13.9359,
      longitude: 120.7257,
      address: 'Coastal Road, Balayan',
      products: ['Fresh Fish', 'Shrimp', 'Crab', 'Squid']
    }
  ],
  'calaca': [
    {
      id: 'cl1',
      name: 'Calaca Industrial Market',
      type: 'Industrial Supplies',
      latitude: 13.9177,
      longitude: 120.8177,
      address: 'Industrial Zone, Calaca',
      products: ['Tools', 'Hardware', 'Construction Materials']
    },
    {
      id: 'cl2',
      name: 'City Fresh Produce',
      type: 'Farm Products',
      latitude: 13.9157,
      longitude: 120.8157,
      address: 'City Center, Calaca',
      products: ['Vegetables', 'Rice', 'Fruits', 'Farm Equipment']
    }
  ],
  'calatagan': [
    {
      id: 'ct1',
      name: 'Calatagan Beach Resort Store',
      type: 'Beach Products',
      latitude: 13.8343,
      longitude: 120.6343,
      address: 'Beach Resort Area, Calatagan',
      products: ['Beach Gear', 'Swimwear', 'Snacks', 'Drinks']
    },
    {
      id: 'ct2',
      name: 'Lighthouse Native Store',
      type: 'Native Products',
      latitude: 13.8323,
      longitude: 120.6323,
      address: 'Lighthouse Road, Calatagan',
      products: ['Local Crafts', 'Dried Fish', 'Coconut Products']
    }
  ],
  'lemery': [
    {
      id: 'lm1',
      name: 'Lemery Agri Center',
      type: 'Farm Products',
      latitude: 13.9177,
      longitude: 120.8843,
      address: 'Agricultural Center, Lemery',
      products: ['Seeds', 'Fertilizers', 'Farm Tools', 'Organic Vegetables']
    },
    {
      id: 'lm2',
      name: 'Town Market Lemery',
      type: 'Native Products',
      latitude: 13.9157,
      longitude: 120.8823,
      address: 'Town Center, Lemery',
      products: ['Local Produce', 'Native Rice', 'Handicrafts']
    }
  ],
  'lian': [
    {
      id: 'ln1',
      name: 'Lian Coastal Market',
      type: 'Seafood',
      latitude: 14.0343,
      longitude: 120.651,
      address: 'Coastal Area, Lian',
      products: ['Fresh Fish', 'Seafood', 'Salt', 'Dried Fish']
    }
  ],
  'taal': [
    {
      id: 'tl1',
      name: 'Taal Heritage Store',
      type: 'Heritage Products',
      latitude: 14.001,
      longitude: 120.9177,
      address: 'Heritage District, Taal',
      products: ['Antiques', 'Traditional Crafts', 'Barong Tagalog', 'Souvenirs']
    },
    {
      id: 'tl2',
      name: 'Lake Taal Fish Market',
      type: 'Seafood',
      latitude: 13.999,
      longitude: 120.9157,
      address: 'Lake Shore, Taal',
      products: ['Tawilis', 'Fresh Water Fish', 'Lake Products']
    }
  ],
  'bauan': [
    {
      id: 'bn1',
      name: 'Bauan Port Market',
      type: 'Seafood',
      latitude: 13.7843,
      longitude: 121.001,
      address: 'Port Area, Bauan',
      products: ['Fresh Fish', 'Seafood', 'Marine Products']
    },
    {
      id: 'bn2',
      name: 'Coastal Native Store',
      type: 'Native Products',
      latitude: 13.7823,
      longitude: 120.999,
      address: 'Coastal Road, Bauan',
      products: ['Local Delicacies', 'Handicrafts', 'Dried Fish']
    }
  ],
  'lobo': [
    {
      id: 'lb1',
      name: 'Lobo Beach Store',
      type: 'Beach Products',
      latitude: 13.651,
      longitude: 121.251,
      address: 'Beach Front, Lobo',
      products: ['Beach Supplies', 'Resort Items', 'Local Snacks']
    }
  ],
  'mabini': [
    {
      id: 'mb1',
      name: 'Mabini Dive Center Store',
      type: 'Marine Sports',
      latitude: 13.7177,
      longitude: 120.901,
      address: 'Diving Area, Mabini',
      products: ['Diving Gear', 'Marine Equipment', 'Beach Supplies']
    },
    {
      id: 'mb2',
      name: 'Anilao Native Market',
      type: 'Native Products',
      latitude: 13.7157,
      longitude: 120.899,
      address: 'Anilao, Mabini',
      products: ['Local Produce', 'Seafood', 'Handicrafts']
    }
  ],
  'agoncillo': [
    {
      id: 'ag1',
      name: 'Agoncillo Farm Store',
      type: 'Farm Products',
      latitude: 13.9843,
      longitude: 120.9343,
      address: 'Agricultural Area, Agoncillo',
      products: ['Rice', 'Vegetables', 'Farm Tools', 'Seeds']
    }
  ],
  'tanauan-city': [
    {
      id: 'tn1',
      name: 'Tanauan City Market',
      type: 'Native Products',
      latitude: 14.0868,
      longitude: 121.1499,
      address: 'City Center, Tanauan',
      products: ['Local Produce', 'Native Rice', 'Handicrafts', 'Street Food']
    },
    {
      id: 'tn2',
      name: 'Industrial Supply Hub',
      type: 'Industrial Supplies',
      latitude: 14.0848,
      longitude: 121.1479,
      address: 'Industrial Zone, Tanauan',
      products: ['Manufacturing Supplies', 'Tools', 'Equipment']
    }
  ]
};

export default function MapScreen() {
  const { municipality } = useLocalSearchParams<{ municipality: string }>();
  const [mapUrl, setMapUrl] = useState<string>('');
  const [userLocation, setUserLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [locationStatus, setLocationStatus] = useState<string>('📍 Getting location...');
  const webViewRef = React.useRef<WebView>(null);
  const { width, height } = Dimensions.get('window');

  // Hide navigation header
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

  useEffect(() => {
    getCurrentLocation();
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
        return;
      }

      setLocationStatus('📍 Getting location...');
      
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 5000,
        distanceInterval: 10,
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

      Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 10000,
          distanceInterval: 10,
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
      
    } catch (error) {
      console.error('Location error:', error);
      setLocationStatus('📍 Location unavailable');
    }
  };

  useEffect(() => {
    if (municipality && municipalityCoordinates[municipality]) {
      const coords = municipalityCoordinates[municipality];
      const municipalityName = getMunicipalityDisplayName(municipality);
      const stores = storesByMunicipality[municipality] || [];
      
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <link rel="stylesheet" href="https://unpkg.com/leaflet@1.7.1/dist/leaflet.css" />
          <script src="https://unpkg.com/leaflet@1.7.1/dist/leaflet.js"></script>
          <style>
            body { 
              margin: 0; 
              padding: 0; 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
            }
            #map { 
              height: 100vh; 
              width: 100vw; 
            }
            .leaflet-popup-content-wrapper {
              border-radius: 8px;
            }
            .leaflet-popup-content {
              margin: 12px 16px;
              font-size: 14px;
            }
            .municipality-popup, .store-popup {
              text-align: center;
            }
            .municipality-popup h3, .store-popup h3 {
              margin: 0 0 8px 0;
              color: #4CAF50;
              font-size: 16px;
            }
            .store-popup h3 {
              color: #FF5722;
            }
            .municipality-popup p, .store-popup p {
              margin: 4px 0;
              color: #666;
              font-size: 12px;
            }
            .coordinates {
              font-family: monospace;
              background: #f5f5f5;
              padding: 4px 8px;
              border-radius: 4px;
              display: inline-block;
            }
            .store-type {
              background: #FF5722;
              color: white;
              padding: 2px 8px;
              border-radius: 12px;
              font-size: 10px;
              display: inline-block;
              margin: 4px 0;
            }
            .products {
              margin-top: 8px;
              text-align: left;
            }
            .products strong {
              color: #333;
            }
            .products ul {
              margin: 4px 0;
              padding-left: 16px;
            }
            .products li {
              margin: 2px 0;
              font-size: 11px;
            }
          </style>
        </head>
        <body>
          <div id="map"></div>
          <script>
            // Initialize the map
            var map = L.map('map', {
              zoomControl: true,
              attributionControl: true
            }).setView([${coords.latitude}, ${coords.longitude}], 14);
            
            // Add OpenStreetMap tiles
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
              attribution: '© OpenStreetMap contributors',
              maxZoom: 19
            }).addTo(map);
            
            // Municipality marker icon
            var municipalityIcon = L.divIcon({
              className: 'custom-div-icon',
              html: '<div style="background-color: #4CAF50; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 12px;">🏛️</div>',
              iconSize: [24, 24],
              iconAnchor: [12, 12]
            });
            
            // User location marker (will be added from React Native)
            var userLocationMarker = null;
            var userLocationCircle = null;
            
            // User location icon
            var userIcon = L.divIcon({
              className: 'user-location-icon',
              html: '<div style="background-color: #2196F3; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 0 2px #2196F3; animation: pulse 2s infinite;"></div><style>@keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(33, 150, 243, 0.7); } 70% { box-shadow: 0 0 0 10px rgba(33, 150, 243, 0); } 100% { box-shadow: 0 0 0 0 rgba(33, 150, 243, 0); } }</style>',
              iconSize: [16, 16],
              iconAnchor: [8, 8]
            });
            
            // Function to update user location from React Native
            window.updateUserLocation = function(lat, lng, accuracy) {
              console.log('Updating user location:', lat, lng, accuracy);
              
              // Remove previous markers
              if (userLocationMarker) {
                map.removeLayer(userLocationMarker);
              }
              if (userLocationCircle) {
                map.removeLayer(userLocationCircle);
              }
              
              // Add user location marker
              userLocationMarker = L.marker([lat, lng], {icon: userIcon}).addTo(map);
              userLocationMarker.bindPopup(\`
                <div style="text-align: center;">
                  <h4 style="margin: 0 0 8px 0; color: #2196F3;">📍 Your Location</h4>
                  <p style="margin: 4px 0; font-size: 12px;">Accuracy: ±\${Math.round(accuracy)}m</p>
                  <p style="margin: 4px 0; font-size: 11px; font-family: monospace;">\${lat.toFixed(6)}, \${lng.toFixed(6)}</p>
                </div>
              \`);
              
              // Add accuracy circle
              userLocationCircle = L.circle([lat, lng], {
                color: '#2196F3',
                fillColor: '#2196F3',
                fillOpacity: 0.1,
                radius: Math.max(accuracy, 50)
              }).addTo(map);
            };
            
            // Store marker icons by type
            var storeIcons = {
              'Native Products': L.divIcon({
                className: 'store-icon',
                html: '<div style="background-color: #FF5722; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px;">🏪</div>',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
              }),
              'Poultry': L.divIcon({
                className: 'store-icon',
                html: '<div style="background-color: #FFC107; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px;">🐔</div>',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
              }),
              'Food Stall': L.divIcon({
                className: 'store-icon',
                html: '<div style="background-color: #9C27B0; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px;">🍽️</div>',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
              }),
              'Coffee Shop': L.divIcon({
                className: 'store-icon',
                html: '<div style="background-color: #795548; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px;">☕</div>',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
              }),
              'Farm Products': L.divIcon({
                className: 'store-icon',
                html: '<div style="background-color: #8BC34A; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px;">🌾</div>',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
              }),
              'Seafood': L.divIcon({
                className: 'store-icon',
                html: '<div style="background-color: #2196F3; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px;">🐟</div>',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
              }),
              'Beach Products': L.divIcon({
                className: 'store-icon',
                html: '<div style="background-color: #00BCD4; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px;">🏖️</div>',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
              })
            };
            
            // Add municipality marker
            var municipalityMarker = L.marker([${coords.latitude}, ${coords.longitude}], {icon: municipalityIcon}).addTo(map);
            
            // Municipality popup content
            var municipalityPopupContent = \`
              <div class="municipality-popup">
                <h3>${municipalityName}</h3>
                <p>Municipality/City Center</p>
                <p>Coordinates: <span class="coordinates">${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}</span></p>
                <p><strong>${stores.length} stores found</strong></p>
              </div>
            \`;
            
            municipalityMarker.bindPopup(municipalityPopupContent, {
              maxWidth: 300,
              className: 'custom-popup'
            });
            
            // Add store markers
            ${stores.map(store => `
            var store${store.id} = L.marker([${store.latitude}, ${store.longitude}], {
              icon: storeIcons['${store.type}'] || storeIcons['Native Products']
            }).addTo(map);
            
            var store${store.id}PopupContent = \`
              <div class="store-popup">
                <h3>${store.name}</h3>
                <div class="store-type">${store.type}</div>
                <p><strong>Address:</strong> ${store.address}</p>
                <div class="products">
                  <strong>Available Products:</strong>
                  <ul>
                    ${store.products.map(product => `<li>${product}</li>`).join('')}
                  </ul>
                </div>
                <p><small>Coordinates: ${store.latitude.toFixed(4)}, ${store.longitude.toFixed(4)}</small></p>
              </div>
            \`;
            
            store${store.id}.bindPopup(store${store.id}PopupContent, {
              maxWidth: 300,
              className: 'custom-popup'
            });
            `).join('')}
            
            // Add a circle to highlight the municipality area
            var municipalityCircle = L.circle([${coords.latitude}, ${coords.longitude}], {
              color: '#4CAF50',
              fillColor: '#4CAF50',
              fillOpacity: 0.05,
              radius: 2000
            }).addTo(map);
            
            // Auto-fit map to show all markers
            var group = new L.featureGroup([municipalityMarker${stores.length > 0 ? ', ' + stores.map(store => `store${store.id}`).join(', ') : ''}]);
            map.fitBounds(group.getBounds().pad(0.1));
            
            // Show municipality popup initially
            setTimeout(() => {
              municipalityMarker.openPopup();
            }, 1000);
          </script>
        </body>
        </html>
      `;
      
      setMapUrl(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);
    } else {
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <link rel="stylesheet" href="https://unpkg.com/leaflet@1.7.1/dist/leaflet.css" />
          <script src="https://unpkg.com/leaflet@1.7.1/dist/leaflet.js"></script>
          <style>
            body { 
              margin: 0; 
              padding: 0; 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
            }
            #map { 
              height: 100vh; 
              width: 100vw; 
            }
            .leaflet-popup-content-wrapper {
              border-radius: 8px;
            }
          </style>
        </head>
        <body>
          <div id="map"></div>
          <script>
            var map = L.map('map').setView([14.0, 121.0], 10);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
              attribution: '© OpenStreetMap contributors',
              maxZoom: 19
            }).addTo(map);
            
            // Add a welcome message
            var welcomePopup = L.popup()
              .setLatLng([14.0, 121.0])
              .setContent('<div style="text-align: center;"><h3 style="color: #4CAF50; margin: 0 0 8px 0;">Batangas Province</h3><p style="margin: 0; color: #666;">Select a municipality to view its location</p></div>')
              .openOn(map);
              
            // Function to update user location from React Native
            window.updateUserLocation = function(lat, lng, accuracy) {
              console.log('Updating user location:', lat, lng, accuracy);
            };
          </script>
        </body>
        </html>
      `;
      
      setMapUrl(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);
    }
  }, [municipality, userLocation]);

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
    <View style={styles.container}>
      {/* Header */}
      <AppHeader 
        title="Map" 
        showBackButton={true}
        onBackPress={() => router.back()}
        backgroundColor="#4CAF50"
        textColor="#fff"
      />

      {/* Location Status Indicator */}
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
          onMessage={(event) => {
           
            const message = event.nativeEvent.data;
            if (message.startsWith('if (window.updateUserLocation)')) {
        
              webViewRef.current?.injectJavaScript(message);
            }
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
        />
      ) : (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading map...</Text>
        </View>
      )}

      {municipality && municipalityCoordinates[municipality] && (
        <TouchableOpacity style={styles.externalMapButton} onPress={openInExternalMaps}>
          <FontAwesome5 name="external-link-alt" size={16} color="#fff" />
          <Text style={styles.externalMapText}>Open in Google Maps</Text>
        </TouchableOpacity>
      )}

      <BottomNavigation activeTab="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  statusContainer: {
    position: 'absolute',
    top: 50,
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
});
