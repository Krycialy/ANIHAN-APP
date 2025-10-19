import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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

interface Product {
  id: string;
  name: string;
  price: number;
  image_url?: string;
  rating?: number;
  category?: string;
  description?: string;
  reviewCount?: number;
  store_name?: string;
}

export default function ManageProductsScreen() {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);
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
    loadProducts();
  }, [navigation]);

  // Refresh order counts when the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadUserOrders();
    }, [])
  );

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
        // Get delivered orders that haven't been reviewed yet
        const deliveredOrders = orders.filter(order => order.status === 'delivered');
        const deliveredOrderIds = deliveredOrders.map(order => order.id);
        
        let toReviewCount = deliveredOrders.length;
        
        if (deliveredOrderIds.length > 0) {
          // Check which orders already have reviews
          const { data: existingReviews, error: reviewsError } = await supabase
            .from('reviews')
            .select('order_id')
            .eq('user_id', currentUser.id)
            .in('order_id', deliveredOrderIds);

          if (!reviewsError && existingReviews) {
            const reviewedOrderIds = new Set(existingReviews.map(review => review.order_id));
            toReviewCount = deliveredOrders.filter(order => !reviewedOrderIds.has(order.id)).length;
          }
        }

        // Count orders by status
        const counts = {
          toPay: orders.filter(order => order.status === 'pending' && order.payment_method === 'cod').length,
          toReceive: orders.filter(order => order.status === 'shipped').length,
          toReview: toReviewCount,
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

  const loadProducts = async () => {
    try {
      // First, let's try a simpler approach by getting products and then fetching their ratings separately
      const { data: products, error } = await supabase
        .from('my_products')
        .select('id, name, price, image_url, description, category, store_id')
        .limit(20);

      if (error) {
        console.error('Error loading products:', error);
        return;
      }

      if (products && products.length > 0) {
        // Get ratings for each product by checking order_items -> orders -> reviews
        const productsWithRatings = await Promise.all(
          products.map(async (product) => {
            try {
              // Get store name
              let storeName = '';
              if (product.store_id) {
                const { data: storeData } = await supabase
                  .from('store-owner')
                  .select('store_name')
                  .eq('id', product.store_id)
                  .single();
                storeName = storeData?.store_name || '';
              }
              
              // Get reviews for this product through order_items
              const { data: reviewData, error: reviewError } = await supabase
                .from('order_items')
                .select(`
                  orders!inner(
                    reviews(rating)
                  )
                `)
                .eq('product_id', product.id);

              let allRatings: number[] = [];
              
              if (!reviewError && reviewData) {
                reviewData.forEach((orderItem: any) => {
                  if (orderItem.orders && orderItem.orders.reviews) {
                    orderItem.orders.reviews.forEach((review: any) => {
                      if (review.rating) {
                        allRatings.push(review.rating);
                      }
                    });
                  }
                });
              }

              // Calculate average rating
              const averageRating = allRatings.length > 0 
                ? allRatings.reduce((sum, rating) => sum + rating, 0) / allRatings.length
                : undefined; // No rating if no reviews

              return {
                id: product.id,
                name: product.name,
                price: product.price,
                image_url: product.image_url,
                description: product.description,
                category: product.category,
                rating: averageRating,
                reviewCount: allRatings.length,
                store_name: storeName
              };
            } catch (err) {
              console.error('Error getting reviews for product:', product.id, err);
              // Try to get store name even if reviews fail
              let storeName = '';
              if (product.store_id) {
                const { data: storeData } = await supabase
                  .from('store-owner')
                  .select('store_name')
                  .eq('id', product.store_id)
                  .single();
                storeName = storeData?.store_name || '';
              }
              return {
                id: product.id,
                name: product.name,
                price: product.price,
                image_url: product.image_url,
                description: product.description,
                category: product.category,
                rating: undefined,
                reviewCount: 0,
                store_name: storeName
              };
            }
          })
        );

        // Sort by rating (highest first) for recommendations
        const sortedByRating = [...productsWithRatings].sort((a, b) => (b.rating || 0) - (a.rating || 0));
        
        // Get top-rated products for recommendations
        setRecommendedProducts(sortedByRating.slice(0, 3));
        
        // Get a mix of remaining products for "You May Also Like"
        const remaining = sortedByRating.slice(3);
        const shuffledRemaining = remaining.sort(() => 0.5 - Math.random());
        setSimilarProducts(shuffledRemaining.slice(0, 3));
      }
    } catch (error) {
      console.error('Error loading products:', error);
      // Fallback to basic products without ratings
      try {
        const { data: basicProducts, error: basicError } = await supabase
          .from('my_products')
          .select('id, name, price, image_url, description, category')
          .limit(6);

        if (!basicError && basicProducts) {
          const shuffled = [...basicProducts].sort(() => 0.5 - Math.random());
          setRecommendedProducts(shuffled.slice(0, 3).map(p => ({ ...p, rating: undefined, reviewCount: 0 })));
          setSimilarProducts(shuffled.slice(3, 6).map(p => ({ ...p, rating: undefined, reviewCount: 0 })));
        }
      } catch (fallbackError) {
        console.error('Fallback error:', fallbackError);
      }
    }
  };

  const handleProductPress = (productId: string) => {
    // For now, show product details in an alert
    Alert.alert('Product Details', `Product ID: ${productId}\nThis will open product details screen.`);
  };

  const addToCart = async (productId: string) => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        Alert.alert('Error', 'Please login to add items to cart');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get product details first
      const { data: product, error: productError } = await supabase
        .from('my_products')
        .select('name, price, category, description, discount, image_url')
        .eq('id', productId)
        .single();

      if (productError) {
        console.error('Error fetching product:', productError);
        Alert.alert('Error', 'Product not found');
        return;
      }

      // Check if item already exists in cart
      const { data: existingItem, error: checkError } = await supabase
        .from('add_to_cart')
        .select('id, quantity')
        .eq('product_id', productId)
        .eq('user_id', currentUser.id)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        console.error('Error checking cart:', checkError);
        Alert.alert('Error', 'Failed to check cart');
        return;
      }

      if (existingItem) {
        // Update quantity if item already exists
        const { error: updateError } = await supabase
          .from('add_to_cart')
          .update({ 
            quantity: existingItem.quantity + 1
          })
          .eq('id', existingItem.id);

        if (updateError) {
          console.error('Error updating cart:', updateError);
          Alert.alert('Error', 'Failed to update cart');
          return;
        }

        Alert.alert('Success', `${product.name} quantity updated in cart!`);
      } else {
        // Add new item to cart
        const { error: insertError } = await supabase
          .from('add_to_cart')
          .insert({
            product_id: productId,
            name: product.name,
            price: product.price,
            category: product.category || null,
            description: product.description || null,
            discount: product.discount || null,
            image_url: product.image_url || null,
            user_email: currentUser.email || null,
            user_id: currentUser.id,
            quantity: 1
          });

        if (insertError) {
          console.error('Error adding to cart:', insertError);
          Alert.alert('Error', 'Failed to add product to cart');
          return;
        }

        Alert.alert('Success', `${product.name} added to cart!`);
      }
    } catch (error) {
      console.error('Error adding to cart:', error);
      Alert.alert('Error', 'Failed to add product to cart');
    }
  };

  const renderProductItem = (product: Product) => (
    <TouchableOpacity 
      key={product.id} 
      style={styles.productItem}
      onPress={() => handleProductPress(product.id)}
    >
      <View style={styles.productImageContainer}>
        {product.image_url ? (
          <Image 
            source={{ uri: product.image_url }} 
            style={styles.productImage}
            resizeMode="cover"
          />
        ) : (
          <FontAwesome5 name="seedling" size={24} color="#8BC34A" />
        )}
      </View>
      <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
      {product.store_name && (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
          <FontAwesome5 name="store" size={9} color="#4CAF50" style={{ marginRight: 3 }} />
          <Text style={{ fontSize: 10, color: '#4CAF50', fontWeight: '500' }} numberOfLines={1}>{product.store_name}</Text>
        </View>
      )}
      <Text style={styles.productPrice}>
        ₱{product.price ? Number(product.price).toFixed(2) : '0.00'}
      </Text>
      {product.rating && product.rating > 0 ? (
        <View style={styles.productRating}>
          {[1, 2, 3, 4, 5].map((star) => (
            <FontAwesome5 
              key={star}
              name="star" 
              size={10} 
              color={star <= Math.round(product.rating || 0) ? "#FFD700" : "#E0E0E0"} 
              solid 
            />
          ))}
          <Text style={styles.ratingText}>
            {product.rating ? Number(product.rating).toFixed(1) : '0.0'}
            {product.reviewCount ? ` (${product.reviewCount})` : ''}
          </Text>
        </View>
      ) : (
        <Text style={styles.noRatingText}>No reviews yet</Text>
      )}
      <TouchableOpacity 
        style={styles.addToCartButton}
        onPress={() => addToCart(product.id)}
      >
        <FontAwesome5 name="cart-plus" size={12} color="#4CAF50" />
        <Text style={styles.addToCartText}>Add to Cart</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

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
            <TouchableOpacity onPress={() => {
              Alert.alert(
                'Order History',
                `View your complete order history and purchase records here.`,
                [{ text: 'OK' }]
              );
            }}>
              <Text style={styles.seeAllText}>View History ›</Text>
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
          <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/daily-coins')}>
            <FontAwesome5 name="coins" size={16} color="#4CAF50" />
            <Text style={styles.actionText}>Daily Coins</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/vouchers')}>
            <FontAwesome5 name="ticket-alt" size={16} color="#4CAF50" />
            <Text style={styles.actionText}>Vouchers</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButtonFull} onPress={handleStartSelling}>
            <FontAwesome5 name="store" size={16} color="#4CAF50" />
            <Text style={styles.actionText}>Start Selling</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>You May Also Like</Text>
            <TouchableOpacity onPress={() => router.push('/category')}>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.productsScroll} contentContainerStyle={styles.productsScrollContent}>
            {similarProducts.length > 0 ? (
              similarProducts.map(renderProductItem)
            ) : (
              <View style={styles.noProductsContainer}>
                <FontAwesome5 name="seedling" size={32} color="#ccc" />
                <Text style={styles.noProductsText}>No products available</Text>
              </View>
            )}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recommended Products</Text>
            <TouchableOpacity onPress={() => router.push('/category')}>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.productsScroll} contentContainerStyle={styles.productsScrollContent}>
            {recommendedProducts.length > 0 ? (
              recommendedProducts.map(renderProductItem)
            ) : (
              <View style={styles.noProductsContainer}>
                <FontAwesome5 name="store" size={32} color="#ccc" />
                <Text style={styles.noProductsText}>No recommendations yet</Text>
              </View>
            )}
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
  actionButtonFull: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
    overflow: 'hidden',
  },
  productImage: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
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
  noRatingText: {
    fontSize: 10,
    color: '#999',
    marginBottom: 4,
    fontStyle: 'italic',
  },
  productImagePlaceholder: {
    fontSize: 12,
    color: '#666',
    fontWeight: 'bold',
  },
  addToCartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0f9f0',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  addToCartText: {
    fontSize: 10,
    color: '#4CAF50',
    fontWeight: '600',
    marginLeft: 4,
  },
  noProductsContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    minWidth: 200,
  },
  noProductsText: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
});
