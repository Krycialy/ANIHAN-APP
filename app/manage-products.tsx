import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

interface UserData {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  hasStore?: boolean;
}

interface UserOrder {
  id: string;
  created_at: string;
  status: string;
  total: number;
  payment_method: string;
}

export default function ManageProductsScreen() {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [orderCounts, setOrderCounts] = useState({
    toPay: 0,
    toReceive: 0,
    toReview: 0,
    returnRefund: 0
  });

  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadUserData();
    loadUserOrders();
  }, [navigation]);

  const loadUserData = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (currentUserString) {
        const currentUser = JSON.parse(currentUserString);
        setUserData(currentUser);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadUserOrders = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get user's orders
      const { data: orders, error } = await supabase
        .from('orders')
        .select('id, status, total, payment_method, created_at')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading user orders:', error);
        return;
      }

      // Get return requests count
      const { data: returnRequests, error: returnError } = await supabase
        .from('return_requests')
        .select('id, status')
        .eq('user_id', currentUser.id);

      if (orders) {
        // Count orders by status
        const counts = {
          toPay: orders.filter(order => order.status === 'pending' && order.payment_method === 'cod').length,
          toReceive: orders.filter(order => order.status === 'shipped').length,
          toReview: orders.filter(order => order.status === 'delivered').length,
          returnRefund: returnRequests ? returnRequests.length : 0
        };

        setOrderCounts(counts);
      }
    } catch (error) {
      console.error('Error loading user orders:', error);
    }
  };

  const handleStartSelling = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        Alert.alert('Error', 'You must be logged in to start selling');
        return;
      }
      const currentUser = JSON.parse(currentUserString);
      const { data: storeData, error } = await supabase
        .from('store-owner')
        .select('*')
        .eq('user_id', currentUser.id)
        .maybeSingle();
      if (error) {
        console.error('Error checking store data:', error);
        Alert.alert('Error', 'Failed to check store information. Please try again.');
        return;
      }
      if (!storeData) {
        // No store registration yet
        router.push('/store-registration');
        return;
      }
      // Store exists, check status
      if (storeData.status === 'pending') {
        Alert.alert('Store Pending Approval', 'Your store registration is pending approval. You cannot access seller functions until approved.');
        return;
      }
      if (storeData.status === 'declined') {
        Alert.alert('Store Registration Declined', 'Your store registration has been declined. Please contact support for more information.');
        return;
      }
      if (storeData.status === 'accepted') {
        // Store is approved
        const updatedUser = {
          ...currentUser,
          hasStore: true,
          storeStatus: 'accepted',
        };
        await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));
        navigation.navigate('my-store' as never);
        return;
      }
      // Fallback: route to registration
      router.push('/store-registration');
    } catch (error) {
      console.error('Error in handleStartSelling:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      <AppHeader 
        title="Manage Products" 
        showBackButton={false}
      />
      
      <View style={styles.header}>
        <View style={styles.profileSection}>
          <View style={styles.profileImage}>
            <Text style={styles.profileInitial}>
              {userData?.fullName ? userData.fullName.charAt(0).toUpperCase() : 'U'}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {userData?.fullName || 'Loading...'}
            </Text>
            <View style={styles.statusContainer}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>
                {userData ? 'Online' : 'Loading...'}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.headerIcons}>
          <TouchableOpacity style={styles.iconButton} onPress={() => router.push('/user-journal')}>
            <FontAwesome5 name="book-open" size={22} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconButton} onPress={() => router.push('/profile')}>
            <FontAwesome5 name="cog" size={22} color="#333" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My Orders</Text>
            <TouchableOpacity>
              <Text style={styles.seeAllText}>See all ›</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.ordersContainer}>
            <TouchableOpacity style={styles.orderItem} onPress={() => router.push('/orders-to-pay')}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="credit-card" size={20} color="#fff" />
                {orderCounts.toPay > 0 && (
                  <View style={styles.orderBadge}>
                    <Text style={styles.orderBadgeText}>{orderCounts.toPay}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.orderText}>To Pay</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.orderItem} onPress={() => router.push('/orders-to-receive')}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="truck" size={20} color="#fff" />
                {orderCounts.toReceive > 0 && (
                  <View style={styles.orderBadge}>
                    <Text style={styles.orderBadgeText}>{orderCounts.toReceive}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.orderText}>To Receive</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.orderItem}
              onPress={() => router.push('/orders-to-review')}
            >
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="star" size={20} color="#fff" />
                {orderCounts.toReview > 0 && (
                  <View style={styles.orderBadge}>
                    <Text style={styles.orderBadgeText}>{orderCounts.toReview}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.orderText}>To Review</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.orderItem} onPress={() => router.push('/return-refund')}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="undo" size={20} color="#fff" />
                {orderCounts.returnRefund > 0 && (
                  <View style={styles.orderBadge}>
                    <Text style={styles.orderBadgeText}>{orderCounts.returnRefund}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.orderText}>Return/Refund</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.actionsGrid}>
          <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/favorite')}>
            <FontAwesome5 name="heart" size={16} color="#4CAF50" />
            <Text style={styles.actionText}>My Favorite</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/buy-again')}>
            <FontAwesome5 name="redo" size={16} color="#4CAF50" />
            <Text style={styles.actionText}>Buy Again</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <FontAwesome5 name="star" size={16} color="#4CAF50" />
            <Text style={styles.actionText}>My Review</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/daily-coins')}>
            <FontAwesome5 name="coins" size={16} color="#4CAF50" />
            <Text style={styles.actionText}>Daily Coins</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/vouchers')}>
            <FontAwesome5 name="ticket-alt" size={16} color="#4CAF50" />
            <Text style={styles.actionText}>Vouchers</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={handleStartSelling}>
            <FontAwesome5 name="store" size={16} color="#4CAF50" />
            <Text style={styles.actionText}>Start Selling</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>You May Also Like</Text>
            <TouchableOpacity>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.productsScroll} contentContainerStyle={styles.productsScrollContent}>
            <View style={styles.productItem}>
              <View style={styles.productImageContainer}>
                <FontAwesome5 name="seedling" size={24} color="#8BC34A" />
              </View>
              <Text style={styles.productName}>Sitao</Text>
              <Text style={styles.productPrice}>₱99.99</Text>
              <View style={styles.productRating}>
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#E0E0E0" solid />
                <Text style={styles.ratingText}>4.1</Text>
              </View>
            </View>
            
            <View style={styles.productItem}>
              <View style={styles.productImageContainer}>
                <FontAwesome5 name="lemon" size={24} color="#FFD700" />
              </View>
              <Text style={styles.productName}>Kalabasa</Text>
              <Text style={styles.productPrice}>₱89.99</Text>
              <View style={styles.productRating}>
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <Text style={styles.ratingText}>4.8</Text>
              </View>
            </View>
            
            <View style={styles.productItem}>
              <View style={styles.productImageContainer}>
                <FontAwesome5 name="apple-alt" size={24} color="#FF6B6B" />
              </View>
              <Text style={styles.productName}>Ampalaya</Text>
              <Text style={styles.productPrice}>₱129.99</Text>
              <View style={styles.productRating}>
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#E0E0E0" solid />
                <Text style={styles.ratingText}>4.2</Text>
              </View>
            </View>
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recommended Products</Text>
            <TouchableOpacity>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.productsScroll} contentContainerStyle={styles.productsScrollContent}>
            <View style={styles.productItem}>
              <View style={styles.productImageContainer}>
                <FontAwesome5 name="carrot" size={24} color="#FF8C00" />
              </View>
              <Text style={styles.productName}>Carrot</Text>
              <Text style={styles.productPrice}>₱79.99</Text>
              <View style={styles.productRating}>
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <Text style={styles.ratingText}>4.9</Text>
              </View>
            </View>
            
            <View style={styles.productItem}>
              <View style={styles.productImageContainer}>
                <FontAwesome5 name="leaf" size={24} color="#228B22" />
              </View>
              <Text style={styles.productName}>Kangkong</Text>
              <Text style={styles.productPrice}>₱59.99</Text>
              <View style={styles.productRating}>
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#E0E0E0" solid />
                <Text style={styles.ratingText}>4.3</Text>
              </View>
            </View>
            
            <View style={styles.productItem}>
              <View style={styles.productImageContainer}>
                <FontAwesome5 name="pepper-hot" size={24} color="#DC143C" />
              </View>
              <Text style={styles.productName}>Sili</Text>
              <Text style={styles.productPrice}>₱149.99</Text>
              <View style={styles.productRating}>
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#FFD700" solid />
                <FontAwesome5 name="star" size={10} color="#E0E0E0" solid />
                <Text style={styles.ratingText}>4.0</Text>
              </View>
            </View>
          </ScrollView>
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
  manageProductsHeader: {
    backgroundColor: '#4CAF50',
    paddingTop: 8,
    paddingBottom: 6,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  manageProductsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
  },
  headerPlaceholder: {
    width: 40,
    height: 40,
  },
  header: {
    backgroundColor: '#fff',
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  profileImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#8B4513',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  profileInitial: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600',
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
  },
  iconButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  content: {
    flex: 1,
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 20,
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
    marginBottom: 0,
  },
  seeAllText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
  },
  ordersContainer: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingVertical: 20,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  orderItem: {
    alignItems: 'center',
    flex: 1,
  },
  orderIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    position: 'relative',
  },
  orderBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FF5722',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fff',
  },
  orderBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
  },
  orderText: {
    fontSize: 12,
    color: '#fff',
    textAlign: 'center',
    fontWeight: '500',
  },
  actionsGrid: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionButton: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 25,
    marginBottom: 12,
    backgroundColor: '#fff',
  },
  actionText: {
    fontSize: 13,
    color: '#4CAF50',
    marginLeft: 8,
    fontWeight: '500',
  },
  productsScroll: {
    marginTop: 10,
    marginBottom: 10,
  },
  productsScrollContent: {
    gap: 12,
    paddingHorizontal: 2,
  },
  productsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  productItem: {
    flex: 1,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  productImageContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  productName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: 4,
  },
  productRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingText: {
    fontSize: 10,
    color: '#666',
    marginLeft: 4,
    fontWeight: '500',
  },
});
