import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

interface UserData {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
}

interface StoreData {
  id: string;
  store_name: string;
  operation_time: string;
  latitude: number;
  longitude: number;
  size_of_fields: number;
  crops_type: string;
}

export default function SellersProfileScreen() {
  const navigation = useNavigation();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [storeData, setStoreData] = useState<StoreData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadUserData();
  }, [navigation]);

  const loadUserData = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        Alert.alert('Error', 'You must be logged in to view profile');
        return;
      }

      const currentUser = JSON.parse(currentUserString);
      setUserData(currentUser);

      const { data: storeInfo, error } = await supabase
        .from('store-owner')
        .select('*')
        .eq('user_id', currentUser.id)
        .single();

      if (!error && storeInfo) {
        setStoreData(storeInfo);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      <AppHeader 
        title="Sellers Products" 
        showBackButton={false}
      />
      
      <View style={styles.header}>
        <View style={styles.profileSection}>
          <View style={styles.profileImageContainer}>
            <View style={styles.profileImage}>
              <Text style={styles.profileInitial}>
                {userData?.fullName ? userData.fullName.charAt(0).toUpperCase() : 'J'}
              </Text>
            </View>
            <View style={styles.onlineIndicator} />
          </View>
          
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{userData?.fullName || 'Joren Mateo'}</Text>
            <View style={styles.profileStatus}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>Online</Text>
            </View>
          </View>
        </View>
        
        <View style={styles.headerIcons}>
          <TouchableOpacity style={styles.iconButton} onPress={() => router.push('/sellers-journal')}>
            <FontAwesome5 name="book-open" size={20} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconButton} onPress={() => router.push('/sellers-profile')}>
            <FontAwesome5 name="cog" size={20} color="#333" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.actionButton}>
            <FontAwesome5 name="star" size={16} color="#4CAF50" />
            <Text style={styles.actionButtonText}>My Review</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.actionButton}>
            <FontAwesome5 name="box" size={16} color="#4CAF50" />
            <Text style={styles.actionButtonText}>View Products</Text>
          </TouchableOpacity>
        </View>

        {/* Info Cards */}
        <View style={styles.infoCards}>
          <TouchableOpacity style={styles.infoCard} onPress={() => router.push('/analytics')}>
            <FontAwesome5 name="chart-bar" size={16} color="#fff" />
            <Text style={styles.infoCardText}>View Analytics</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.infoCard} onPress={() => router.push('/my-store')}>
            <FontAwesome5 name="store" size={16} color="#fff" />
            <Text style={styles.infoCardText}>My Store</Text>
          </TouchableOpacity>
        </View>

        {/* Customer's Orders Section */}
        <View style={styles.ordersSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Customer's Orders</Text>
            <TouchableOpacity>
              <Text style={styles.seeAllText}>See all ›</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.orderStats}>
            <View style={styles.orderStat}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="shopping-cart" size={16} color="#666" />
              </View>
              <Text style={styles.orderStatNumber}>12</Text>
              <Text style={styles.orderStatLabel}>Payment</Text>
            </View>
            
            <View style={styles.orderStat}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="truck" size={16} color="#666" />
              </View>
              <Text style={styles.orderStatNumber}>5</Text>
              <Text style={styles.orderStatLabel}>To Deliver</Text>
            </View>
            
            <View style={styles.orderStat}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="clipboard-check" size={16} color="#666" />
              </View>
              <Text style={styles.orderStatNumber}>3</Text>
              <Text style={styles.orderStatLabel}>Delivered</Text>
            </View>
            
            <View style={styles.orderStat}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="star" size={16} color="#666" />
              </View>
              <Text style={styles.orderStatNumber}>8</Text>
              <Text style={styles.orderStatLabel}>To be Reviewed</Text>
            </View>
          </View>
        </View>

        {/* Top Selling Section */}
        <View style={styles.topSellingSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Top Selling</Text>
            <TouchableOpacity>
              <Text style={styles.seeAllText}>See all ›</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.topSellingGrid}>
            <View style={styles.topSellingItem}>
              <View style={styles.topSellingImageContainer}>
                <FontAwesome5 name="seedling" size={24} color="#8BC34A" />
              </View>
              <Text style={styles.topSellingName}>Sitao</Text>
            </View>
            
            <View style={styles.topSellingItem}>
              <View style={styles.topSellingImageContainer}>
                <FontAwesome5 name="lemon" size={24} color="#FFD700" />
              </View>
              <Text style={styles.topSellingName}>Kalabasa</Text>
            </View>
            
            <View style={styles.topSellingItem}>
              <View style={styles.topSellingImageContainer}>
                <FontAwesome5 name="apple-alt" size={24} color="#FF6B6B" />
              </View>
              <Text style={styles.topSellingName}>Ampalaya</Text>
            </View>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <BottomNavigation activeTab="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  profileImageContainer: {
    position: 'relative',
    marginRight: 12,
  },
  profileImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInitial: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#00E676',
    borderWidth: 2,
    borderColor: '#fff',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 2,
  },
  profileStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00E676',
    marginRight: 4,
  },
  statusText: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '500',
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 18,
  },
  content: {
    flex: 1,
  },
  actionButtons: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#E8F5E8',
    borderRadius: 8,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4CAF50',
  },
  infoCards: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  infoCard: {
    flex: 1,
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  infoCardText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },
  ordersSection: {
    backgroundColor: '#fff',
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  seeAllText: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '500',
  },
  orderStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  orderStat: {
    alignItems: 'center',
    gap: 6,
  },
  orderIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderStatNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  orderStatLabel: {
    fontSize: 10,
    color: '#666',
    textAlign: 'center',
  },
  topSellingSection: {
    backgroundColor: '#fff',
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  topSellingGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  topSellingItem: {
    alignItems: 'center',
    gap: 6,
  },
  topSellingImageContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topSellingName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#333',
  },
});
