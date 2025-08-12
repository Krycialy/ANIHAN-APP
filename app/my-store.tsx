import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { supabase } from '../lib/supabase';

interface Product {
  id: string;
  name: string;
  price: string;
  icon: string;
  iconColor: string;
  quantity: string;
  rating: string;
}

interface StoreData {
  id: string;
  store_name: string;
  operation_time: string;
  latitude: number;
  longitude: number;
  size_of_fields: number;
  crops_type: string;
  created_at: string;
}

const sampleProducts: Product[] = [
  {
    id: '1',
    name: 'Dragon Fruit',
    price: '₱99.99',
    icon: 'apple-alt',
    iconColor: '#FF69B4',
    quantity: '1.5 tons',
    rating: '4.5'
  },
  {
    id: '2',
    name: 'Mango (Carabao)',
    price: '₱69.99',
    icon: 'lemon',
    iconColor: '#FFA500',
    quantity: '2.1 tons',
    rating: '4.8'
  },
  {
    id: '3',
    name: 'Mango (Piko)',
    price: '₱59.99',
    icon: 'lemon',
    iconColor: '#FFD700',
    quantity: '1.8 tons',
    rating: '4.3'
  },
  {
    id: '4',
    name: 'Custard Apple',
    price: '₱79.99',
    icon: 'seedling',
    iconColor: '#90EE90',
    quantity: '1.2 tons',
    rating: '4.6'
  }
];

export default function MyStoreScreen() {
  const navigation = useNavigation();
  const [storeData, setStoreData] = useState<StoreData | null>(null);
  const [activeTab, setActiveTab] = useState('My Store');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadStoreData();
  }, [navigation]);

  const loadStoreData = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        Alert.alert('Error', 'You must be logged in to view your store');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      const { data, error } = await supabase
        .from('store-owner')
        .select('*')
        .eq('user_id', currentUser.id)
        .single();

      if (error) {
        console.error('Error loading store data:', error);
        Alert.alert('Error', 'Failed to load store information');
        return;
      }

      setStoreData(data);
    } catch (error) {
      console.error('Error in loadStoreData:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const renderProduct = ({ item }: { item: Product }) => (
    <TouchableOpacity style={styles.productCard}>
      <View style={styles.productImageContainer}>
        <FontAwesome5 name={item.icon} size={40} color={item.iconColor} />
      </View>
      <View style={styles.productInfo}>
        <Text style={styles.productName}>{item.name}</Text>
        <Text style={styles.productPrice}>{item.price}</Text>
        <View style={styles.productDetails}>
          <View style={styles.quantityContainer}>
            <FontAwesome5 name="weight-hanging" size={12} color="#666" />
            <Text style={styles.quantityText}>{item.quantity}</Text>
          </View>
          <View style={styles.ratingContainer}>
            <FontAwesome5 name="star" size={12} color="#FFD700" />
            <Text style={styles.ratingText}>{item.rating}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (isLoading) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <Text>Loading store information...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader 
        title="My Store" 
        showBackButton={true}
        onBackPress={() => navigation.goBack()}
      />

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'My Store' && styles.activeTab]}
          onPress={() => setActiveTab('My Store')}
        >
          <Text style={[styles.tabText, activeTab === 'My Store' && styles.activeTabText]}>
            My Store
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'Manage Product' && styles.activeTab]}
          onPress={() => setActiveTab('Manage Product')}
        >
          <Text style={[styles.tabText, activeTab === 'Manage Product' && styles.activeTabText]}>
            Manage Product
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'My Store' ? (
        <ScrollView style={styles.content}>
          {/* Store Info Card */}
          <View style={styles.storeInfoCard}>
            <View style={styles.storeHeader}>
              <View style={styles.storeIcon}>
                <FontAwesome5 name="store" size={24} color="#4CAF50" />
              </View>
              <View style={styles.storeDetails}>
                <Text style={styles.storeName}>{storeData?.store_name || 'My Store'}</Text>
                <Text style={styles.storeLocation}>
                  {storeData?.latitude.toFixed(6)}, {storeData?.longitude.toFixed(6)}
                </Text>
                <Text style={styles.operationTime}>
                  Operating Hours: {storeData?.operation_time}
                </Text>
              </View>
            </View>
            
            <View style={styles.storeStats}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{storeData?.size_of_fields} ha</Text>
                <Text style={styles.statLabel}>Field Size</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{storeData?.crops_type}</Text>
                <Text style={styles.statLabel}>Crops Type</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>4.7</Text>
                <Text style={styles.statLabel}>Rating</Text>
              </View>
            </View>
          </View>

          {/* Quick Actions */}
          <View style={styles.quickActions}>
            <TouchableOpacity style={styles.quickActionButton}>
              <FontAwesome5 name="chart-line" size={20} color="#4CAF50" />
              <Text style={styles.quickActionText}>Analytics</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickActionButton}>
              <FontAwesome5 name="clipboard-list" size={20} color="#4CAF50" />
              <Text style={styles.quickActionText}>Orders</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickActionButton}>
              <FontAwesome5 name="cog" size={20} color="#4CAF50" />
              <Text style={styles.quickActionText}>Settings</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        <View style={styles.content}>
          {/* Add Product Button */}
          <TouchableOpacity style={styles.addProductButton}>
            <FontAwesome5 name="plus" size={18} color="#fff" />
            <Text style={styles.addProductText}>ADD NEW PRODUCT</Text>
          </TouchableOpacity>

          {/* Products Grid */}
          <FlatList
            data={sampleProducts}
            renderItem={renderProduct}
            keyExtractor={(item) => item.id}
            numColumns={2}
            contentContainerStyle={styles.productsContainer}
            columnWrapperStyle={styles.productRow}
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabContainer: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    paddingHorizontal: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#4CAF50',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  activeTabText: {
    color: '#4CAF50',
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  storeInfoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  storeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  storeIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E8F5E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  storeDetails: {
    flex: 1,
  },
  storeName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  storeLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  operationTime: {
    fontSize: 14,
    color: '#666',
  },
  storeStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
  },
  quickActions: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionButton: {
    alignItems: 'center',
    padding: 16,
  },
  quickActionText: {
    fontSize: 12,
    color: '#4CAF50',
    marginTop: 8,
    fontWeight: '500',
  },
  addProductButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 8,
    marginBottom: 20,
  },
  addProductText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  productsContainer: {
    paddingBottom: 20,
  },
  productRow: {
    justifyContent: 'space-between',
  },
  productCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 16,
    width: '48%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productImageContainer: {
    width: '100%',
    height: 120,
    backgroundColor: '#f8f9fa',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  productInfo: {
    padding: 12,
  },
  productName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: 8,
  },
  productDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
});
