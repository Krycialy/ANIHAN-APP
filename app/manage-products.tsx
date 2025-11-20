import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Animated, BackHandler, Image, Modal, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { decryptText } from '../lib/encryptionUtils';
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

interface ProductDetail {
  id: string;
  name: string;
  price: string;
  quantity: string;
  category: string;
  description: string;
  discount: string;
  image_url: string;
  store?: {
    store_name: string;
  };
}

export default function ManageProductsScreen() {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);
  const [userLocation, setUserLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [stores, setStores] = useState<any[]>([]);
  const [orderCounts, setOrderCounts] = useState({
    toPay: 0,
    toReceive: 0,
    toReview: 0,
    returnRefund: 0,
    cancelledDeclined: 0
  });
  const [showProductDetail, setShowProductDetail] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductDetail | null>(null);
  const [productReviews, setProductReviews] = useState<any[]>([]);
  const [showQuantityModal, setShowQuantityModal] = useState<false | 'addToCart' | 'buyNow'>(false);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [showCartSuccessModal, setShowCartSuccessModal] = useState(false);
  const [cartSuccessMessage, setCartSuccessMessage] = useState('');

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

  const [cartSuccessFadeAnim] = useState(new Animated.Value(0));
  const [imageViewer, setImageViewer] = useState<{ visible: boolean; uri: string }>({ visible: false, uri: '' });
  const [selectedStoreInfo, setSelectedStoreInfo] = useState<{ id: string; name: string } | null>(null);

  const navigation = useNavigation();

  // Helper function to get price unit based on category
  const getPriceUnit = (category?: string) => {
    if (!category) return '';
    if (category === 'Vegetable' || category === 'Fruits') {
      return '/kilo';
    } else if (category === 'Sapling' || category === 'Farming tools') {
      return '/piece';
    } else if (category === 'Seeds') {
      return '/pack';
    } else if (category === 'Fertilizer') {
      return '/sack';
    }
    return '';
  };

  const showCartSuccessAnimation = () => {
    cartSuccessFadeAnim.setValue(0);
    Animated.timing(cartSuccessFadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
    setTimeout(() => {
      Animated.timing(cartSuccessFadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => setShowCartSuccessModal(false));
    }, 2000);
  };

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadUserData();
    loadUserOrders();
    getCurrentLocation();
    fetchStores();
    loadProducts();
  }, [navigation]);

  // Reload products when location or stores change
  useEffect(() => {
    loadProducts();
  }, [userLocation, stores]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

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
          toPay: orders.filter(order => order.status === 'pending').length,
          toReceive: orders.filter(order => order.status === 'shipped').length,
          toReview: toReviewCount,
          returnRefund: returnRequests ? returnRequests.length : 0,
          cancelledDeclined: orders.filter(order => order.status === 'cancelled' || order.status === 'declined').length
        };

        setOrderCounts(counts);
      }
    } catch (error) {
    }
  };

  const fetchProductDetail = async (productId: string) => {
    try {
      const { data, error } = await supabase
        .from('my_products')
        .select(`
          *,
          store:"store-owner"!store_id(store_name)
        `)
        .eq('id', productId)
        .single();
      
      if (error) {
        showAlert('Error', 'Failed to load product details');
        return;
      }
      
      // Decrypt the product description if it exists
      if (data && data.description) {
        try {
          data.description = await decryptText(data.description);
        } catch (decryptError) {
          // Keep the original description if decryption fails
        }
      }
      
      setSelectedProduct(data);
      if (data?.store?.store_name || data?.store_id) {
        setSelectedStoreInfo({ id: String(data.store_id || ''), name: String(data.store?.store_name || '') });
      } else {
        setSelectedStoreInfo(null);
      }
      
      // Get all order items for this specific product
      const { data: orderItems, error: orderItemsError } = await supabase
        .from('order_items')
        .select('order_id, my_products!inner(id, name)')
        .eq('product_id', productId);

      if (orderItemsError || !orderItems || orderItems.length === 0) {
        setProductReviews([]);
        setShowProductDetail(true);
        return;
      }

      // Get unique order IDs
      const orderIds = [...new Set(orderItems.map((item: any) => item.order_id))];

      // Get reviews for these orders
      const { data: reviewsData, error: reviewsError } = await supabase
        .from('reviews')
        .select(`
          *,
          users!reviews_user_id_fkey (
            full_name,
            email
          ),
          orders!reviews_order_id_fkey (
            id,
            created_at
          )
        `)
        .in('order_id', orderIds)
        .order('created_at', { ascending: false });
      
      if (reviewsError) {
        setProductReviews([]);
      } else {
        // Add product information to reviews
        const reviewsWithProducts = (reviewsData || []).map((review: any) => {
          const relatedOrderItems = orderItems.filter((item: any) => item.order_id === review.order_id);
          return {
            ...review,
            order_items: relatedOrderItems
          };
        });
        setProductReviews(reviewsWithProducts);
      }
      
      setShowProductDetail(true);
    } catch (error) {
      showAlert('Error', 'Failed to load product details');
    }
  };

  const handleStartSelling = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in to start selling');
        return;
      }
      const currentUser = JSON.parse(currentUserString);
      const { data: storeData, error } = await supabase
        .from('store-owner')
        .select('*')
        .eq('user_id', currentUser.id)
        .maybeSingle();
      if (error) {
        showAlert('Error', 'Failed to check store information. Please try again.');
        return;
      }
      if (!storeData) {
        // No store registration yet
        router.push('/store-registration');
        return;
      }
      // Store exists, check status
      if (storeData.status === 'pending') {
        showAlert('Store Pending Approval', 'Your store registration is pending approval. You cannot access seller functions until approved.');
        return;
      }
      if (storeData.status === 'declined') {
        showAlert('Store Registration Declined', 'Your store registration has been declined. Please contact support for more information.');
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
      showAlert('Error', 'An unexpected error occurred. Please try again.');
    }
  };

  // Calculate distance between two coordinates
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Earth's radius in kilometers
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

  // Get user's current location
  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      
      setUserLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude
      });
    } catch (error) {
    }
  };

  // Fetch stores data
  const fetchStores = async () => {
    try {
      const { data: storeOwnersData, error } = await supabase
        .from('store-owner')
        .select('*')
        .not('latitude', 'is', null)
        .not('longitude', 'is', null)
        .eq('status', 'accepted');

      if (error) {
        setStores([]);
      } else {
        setStores(storeOwnersData || []);
      }
    } catch (error) {
      setStores([]);
    }
  };

  const loadProducts = async () => {
    try {
      // First, get nearby stores within 10km if user location is available
      let nearbyStoreIds: string[] = [];
      
      if (userLocation && stores.length > 0) {
        nearbyStoreIds = stores
          .filter(store => {
            if (!store.latitude || !store.longitude) return false;
            const distance = calculateDistance(
              userLocation.latitude,
              userLocation.longitude,
              parseFloat(store.latitude),
              parseFloat(store.longitude)
            );
            return distance <= 10; // Within 10km
          })
          .map(store => store.id);
      }

      // If no nearby stores or no location, get all products
      let query = supabase
        .from('my_products')
        .select('id, name, price, image_url, description, category, store_id')
        .limit(20);

      // If we have nearby stores, filter by them
      if (nearbyStoreIds.length > 0) {
        query = query.in('store_id', nearbyStoreIds);
      }

      const { data: products, error } = await query;

      if (error) {
        return;
      }

      if (products && products.length > 0) {
        // Filter out products that belong to the current user's stores
        const filteredProducts = products.filter(product => {
          const store = stores.find(s => s.id === product.store_id);
          return store && store.user_id !== userData?.id;
        });

        // Get product ratings
        const productsWithRatings = await Promise.all(
          filteredProducts.map(async (product) => {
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
              
              // Get all order items for this product
              const { data: orderItems, error: orderItemsError } = await supabase
                .from('order_items')
                .select('order_id')
                .eq('product_id', product.id);

              if (orderItemsError || !orderItems || orderItems.length === 0) {
                return {
                  id: product.id,
                  name: product.name,
                  price: product.price,
                  image: product.image_url,
                  description: product.description,
                  category: product.category,
                  rating: undefined,
                  reviewCount: 0,
                  isFavorite: false,
                  store_name: storeName,
                  store_id: product.store_id
                };
              }

              // Get unique order IDs
              const orderIds = [...new Set(orderItems.map((item: any) => item.order_id))];

              // Get reviews for these orders
              const { data: reviewsData, error: reviewsError } = await supabase
                .from('reviews')
                .select('rating')
                .in('order_id', orderIds);

              let averageRating = undefined;
              let reviewCount = 0;

              if (!reviewsError && reviewsData && reviewsData.length > 0) {
                const ratings = reviewsData
                  .filter((review: any) => review.rating)
                  .map((review: any) => review.rating);
                
                if (ratings.length > 0) {
                  averageRating = ratings.reduce((sum: number, rating: number) => sum + rating, 0) / ratings.length;
                  reviewCount = ratings.length;
                }
              }

              return {
                id: product.id,
                name: product.name,
                price: product.price,
                image: product.image_url,
                description: product.description,
                category: product.category,
                rating: averageRating,
                reviewCount: reviewCount,
                isFavorite: false,
                store_name: storeName,
                store_id: product.store_id
              };
            } catch (err) {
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
                image: product.image_url,
                description: product.description,
                category: product.category,
                rating: undefined,
                reviewCount: 0,
                isFavorite: false,
                store_name: storeName,
                store_id: product.store_id
              };
            }
          })
        );

        // For proximity-based recommendations, use ALL products (don't filter by ratings first)
        // Only use rating filtering as fallback when no location is available
        
        console.log('Debug - All products before rating filter:', productsWithRatings.length);
        productsWithRatings.forEach(p => console.log(`Product "${p.name}" has rating: ${p.rating}`));
        
        // Sort by distance for nearby products, fallback to rating if no location-based filtering was applied
        if (nearbyStoreIds.length > 0 && userLocation) {
          console.log('Debug - Using proximity-based recommendations (NO rating filter)');
          // Use ALL products from nearby stores, regardless of ratings - distance is priority!
          const allNearbyProducts = productsWithRatings; // Use all products, don't filter by ratings
          
          const sortedByDistance = [...allNearbyProducts].sort((a, b) => {
            const storeA = stores.find(s => s.id === a.store_id);
            const storeB = stores.find(s => s.id === b.store_id);
            
            if (!storeA?.latitude || !storeA?.longitude) return 1;
            if (!storeB?.latitude || !storeB?.longitude) return -1;
            
            const distanceA = calculateDistance(
              userLocation.latitude,
              userLocation.longitude,
              parseFloat(storeA.latitude),
              parseFloat(storeA.longitude)
            );
            const distanceB = calculateDistance(
              userLocation.latitude,
              userLocation.longitude,
              parseFloat(storeB.latitude),
              parseFloat(storeB.longitude)
            );
            
            console.log(`Debug - Distance comparison: ${a.name} (${distanceA.toFixed(2)}km) vs ${b.name} (${distanceB.toFixed(2)}km)`);
            
            // PURE distance-based sorting - closest products first, ratings are secondary
            return distanceA - distanceB;
          });
          console.log('Debug - Recommended products after distance sorting:', sortedByDistance.map(p => `${p.name} (distance from nearest store)`));
          setRecommendedProducts(sortedByDistance.slice(0, 6));
        } else {
          console.log('Debug - Using rating-based fallback recommendations');
          // No location or no nearby stores - fallback to highest rated products
          const productsWithActualRatings = productsWithRatings.filter(p => p.rating !== undefined && p.rating > 0);
          const productsToShow = productsWithActualRatings.length > 0 ? productsWithActualRatings : productsWithRatings;
          const sortedByRating = [...productsToShow].sort((a, b) => (b.rating || 0) - (a.rating || 0));
          setRecommendedProducts(sortedByRating.slice(0, 6));
        }
        
        // You May Also Like: Use random products from anywhere (NOT location-limited)
        const { data: allForSimilar } = await supabase
          .from('my_products')
          .select('id, name, price, image_url, description, category, store_id')
          .limit(60);

        if (allForSimilar && allForSimilar.length > 0) {
          const filteredForSimilar = allForSimilar.filter(p => {
            // Exclude own products by matching store-owner.user_id
            const store = stores.find(s => s.id === p.store_id);
            return store && store.user_id !== userData?.id;
          });
          const mappedSimilar = await Promise.all(
            filteredForSimilar.map(async (p) => {
              // Get store name for similar products
              let storeName = '';
              if (p.store_id) {
                const { data: storeData } = await supabase
                  .from('store-owner')
                  .select('store_name')
                  .eq('id', p.store_id)
                  .single();
                storeName = storeData?.store_name || '';
              }
              
              return {
                id: p.id,
                name: p.name,
                price: typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0,
                image_url: p.image_url,
                description: p.description,
                category: p.category,
                rating: undefined,
                reviewCount: 0,
                store_name: storeName,
              };
            })
          );
          // Shuffle for random "You May Also Like" products
          const shuffledAllProducts = mappedSimilar.sort(() => 0.5 - Math.random());
          setSimilarProducts(shuffledAllProducts.slice(0, 6));
        } else {
          // Fallback to shuffled nearby products
          const shuffledAllProducts = [...productsWithRatings].sort(() => 0.5 - Math.random());
          setSimilarProducts(shuffledAllProducts.slice(0, 6));
        }
      }
    } catch (error) {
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
      }
    }
  };

  const handleProductPress = (productId: string) => {
    fetchProductDetail(productId);
  };

  const addToCart = async (productId: string) => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        showAlert('Error', 'Please login to add items to cart');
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
        showAlert('Error', 'Product not found');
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
        showAlert('Error', 'Failed to check cart');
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
          showAlert('Error', 'Failed to update cart');
          return;
        }

        showAlert('Success', `${product.name} quantity updated in cart!`);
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
          showAlert('Error', 'Failed to add product to cart');
          return;
        }

        showAlert('Success', `${product.name} added to cart!`);
      }
    } catch (error) {
      showAlert('Error', 'Failed to add product to cart');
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
        onPress={() => handleProductPress(product.id)}
      >
        <FontAwesome5 name="cart-plus" size={12} color="#4CAF50" />
        <Text style={styles.addToCartText}>Add to Cart</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadUserData(),
        loadUserOrders(),
        fetchStores(),
        loadProducts()
      ]);
    } catch (error) {
    } finally {
      setRefreshing(false);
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

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#4CAF50']}
            tintColor="#4CAF50"
          />
        }
      >
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My Orders</Text>
            <TouchableOpacity onPress={() => {
              showAlert(
                'Order History',
                `View your complete order history and purchase records here.`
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
            <TouchableOpacity style={styles.orderItem} onPress={() => router.push('/cancelled-declined-orders')}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="times-circle" size={20} color="#fff" />
                {orderCounts.cancelledDeclined > 0 && (
                  <View style={styles.orderBadge}>
                    <Text style={styles.orderBadgeText}>{orderCounts.cancelledDeclined}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.orderText}>Cancelled</Text>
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

      {/* Product Detail Modal */}
      <Modal 
        visible={showProductDetail} 
        animationType="slide" 
        transparent={false}
        onRequestClose={() => setShowProductDetail(false)}
      >
        {selectedProduct && (
          <View style={{ flex: 1, backgroundColor: '#f8f9fa' }}>
            <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
            <AppHeader 
              title="Product Details" 
              showBackButton={true}
              onBackPress={() => setShowProductDetail(false)}
            />
            <View style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
                <View style={{ backgroundColor: '#fff', alignItems: 'center', paddingBottom: 8 }}>
                  {selectedProduct.image_url ? (
                    <Image
                      source={{ uri: selectedProduct.image_url }}
                      style={{ width: 400, height: 300, backgroundColor: '#fff' }}
                      resizeMode="contain"
                    />
                  ) : (
                    <View style={{ width: 400, height: 300, backgroundColor: '#f5f5f5', justifyContent: 'center', alignItems: 'center' }}>
                      <FontAwesome5 name="image" size={50} color="#ccc" />
                      <Text style={{ marginTop: 8, color: '#ccc', fontSize: 14 }}>No Image</Text>
                    </View>
                  )}
                </View>
                <View style={styles.detailsCardShopee}>
                  <View style={styles.detailsRowShopee}>
                    <Text
                      numberOfLines={2}
                      style={{ fontSize: 20, fontWeight: 'bold', color: '#222', flex: 1, marginRight: 8 }}
                    >
                      {selectedProduct.name}
                    </Text>
                    {selectedProduct.discount && selectedProduct.discount !== '0' ? (
                      <View style={{ marginTop: 2 }}>
                        <Text
                          style={{ color: '#999', fontSize: 16, marginLeft: 4, textDecorationLine: 'line-through' }}
                        >
                          ₱{selectedProduct.price}{getPriceUnit(selectedProduct.category)}
                        </Text>
                        <Text
                          style={{ color: '#FF5722', fontWeight: 'bold', fontSize: 22, marginLeft: 4, marginTop: 2 }}
                        >
                          ₱{(parseFloat(selectedProduct.price) * (1 - parseFloat(selectedProduct.discount) / 100)).toFixed(2)}{getPriceUnit(selectedProduct.category)}
                        </Text>
                      </View>
                    ) : (
                      <Text
                        style={{ color: '#FF5722', fontWeight: 'bold', fontSize: 22, marginLeft: 4, marginTop: 2 }}
                      >
                        ₱{selectedProduct.price}{getPriceUnit(selectedProduct.category)}
                      </Text>
                    )}
                  </View>

                  {selectedProduct.discount && selectedProduct.discount !== '0' && (
                    <View style={{ backgroundColor: '#FFEBEE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginTop: 8 }}>
                      <Text style={{ color: '#f44336', fontWeight: 'bold', fontSize: 14 }}>Discount: {selectedProduct.discount}%</Text>
                    </View>
                  )}

                  {selectedStoreInfo && (
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}
                      onPress={() => router.push({ pathname: '/store-products', params: { storeId: selectedStoreInfo.id, storeName: selectedStoreInfo.name } })}
                    >
                      <FontAwesome5 name="store" size={16} color="#4CAF50" />
                      <Text style={{ marginLeft: 8, color: '#2e7d32', fontWeight: '700' }}>Store: {selectedStoreInfo.name || 'View Store'}</Text>
                    </TouchableOpacity>
                  )}
                </View>
                {/* Info rows to mirror store-products */}
                <View style={{ backgroundColor: '#fff', paddingHorizontal: 18, paddingTop: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                    <FontAwesome5 name="box" size={16} color="#666" />
                    <Text style={{ fontSize: 15, color: '#666', marginLeft: 10 }}>Stock: {selectedProduct.quantity}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                    <FontAwesome5 name="tag" size={16} color="#666" />
                    <Text style={{ fontSize: 15, color: '#666', marginLeft: 10 }}>Category: {selectedProduct.category}</Text>
                  </View>
                </View>
                <View
                  style={{
                    backgroundColor: '#fff',
                    marginTop: 10,
                    paddingHorizontal: 18,
                    paddingVertical: 10,
                    borderTopWidth: 1,
                    borderColor: '#f0f0f0',
                  }}
                >
                  <Text style={{ fontWeight: 'bold', fontSize: 15, color: '#222', marginBottom: 6 }}>
                    Product Description
                  </Text>
                  <Text style={{ fontSize: 15, color: '#444' }}>{selectedProduct.description || 'No description available'}</Text>
                </View>

                {/* Reviews Section */}
                <View style={styles.reviewsSection}>
                  <View style={styles.reviewsHeader}>
                    <Text style={styles.reviewsTitle}>Customer Reviews</Text>
                    <Text style={styles.reviewsCount}>
                      ({productReviews.length} {productReviews.length === 1 ? 'review' : 'reviews'})
                    </Text>
                  </View>
                  
                  {productReviews.length > 0 ? (
                    <View style={styles.reviewsList}>
                      {productReviews.map((review, index) => (
                        <View key={review.id || index} style={styles.reviewItem}>
                          <View style={styles.reviewHeader}>
                            <View style={styles.reviewUserInfo}>
                              <View style={styles.reviewAvatar}>
                                <FontAwesome5 name="user" size={16} color="#fff" />
                              </View>
                              <View>
                                <Text style={styles.reviewUserName}>
                                  {review.users?.full_name || 'Anonymous User'}
                                </Text>
                                <View style={styles.reviewRating}>
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <FontAwesome5
                                      key={star}
                                      name="star"
                                      size={12}
                                      color={star <= review.rating ? "#FFD700" : "#E0E0E0"}
                                      solid
                                      style={{ marginRight: 2 }}
                                    />
                                  ))}
                                </View>
                              </View>
                            </View>
                            <Text style={styles.reviewDate}>
                              {new Date(review.created_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </Text>
                          </View>
                          {review.comment && (
                            <Text style={styles.reviewComment}>{review.comment}</Text>
                          )}
                          {review.img_url && (
                            <TouchableOpacity 
                              style={styles.reviewImageContainer}
                              onPress={() => setImageViewer({ visible: true, uri: `data:image/jpeg;base64,${review.img_url}` })}
                            >
                              <Image 
                                source={{ uri: `data:image/jpeg;base64,${review.img_url}` }} 
                                style={styles.reviewImage}
                                resizeMode="cover"
                              />
                            </TouchableOpacity>
                          )}
                        </View>
                      ))}
                    </View>
                  ) : (
                    <View style={styles.noReviewsContainer}>
                      <FontAwesome5 name="star-half-alt" size={40} color="#E0E0E0" />
                      <Text style={styles.noReviewsText}>No reviews yet</Text>
                      <Text style={styles.noReviewsSubtext}>Be the first to review this product!</Text>
                    </View>
                  )}
                </View>
              {/* Full-screen Image Viewer */}
              <Modal visible={imageViewer.visible} transparent animationType="fade" onRequestClose={() => setImageViewer({ visible: false, uri: '' })}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' }} activeOpacity={1} onPress={() => setImageViewer({ visible: false, uri: '' })}>
                  {!!imageViewer.uri && (
                    <Image source={{ uri: imageViewer.uri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                  )}
                </TouchableOpacity>
              </Modal>
              </ScrollView>

              {/* Action Bar */}
              <View style={styles.detailsActionBar}>
                <TouchableOpacity
                  style={styles.addCartButton}
                  activeOpacity={0.8}
                  onPress={() => {
                    setSelectedQuantity(1);
                    setShowQuantityModal('addToCart');
                  }}
                >
                  <FontAwesome5 name="shopping-cart" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16, letterSpacing: 1 }}>Add to Cart</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.buyNowButton}
                  activeOpacity={0.8}
                  onPress={() => {
                    setShowProductDetail(false);
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16, letterSpacing: 1 }}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </Modal>

      {/* Quantity Selection Modal - Updated to match store-products design */}
      <Modal
        visible={!!showQuantityModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowQuantityModal(false)}
      >
        <TouchableOpacity 
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' }}
          activeOpacity={1}
          onPress={() => setShowQuantityModal(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 24, width: 300, alignItems: 'center' }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 12 }}>Enter Quantity</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <TouchableOpacity
                style={{ backgroundColor: '#eee', borderRadius: 8, padding: 8, marginRight: 8, width: 36, alignItems: 'center' }}
                onPress={() => {
                  const newQty = Math.max(1, selectedQuantity - 1);
                  setSelectedQuantity(newQty);
                }}
              >
                <Text style={{ fontSize: 22, color: '#4CAF50', fontWeight: 'bold' }}>-</Text>
              </TouchableOpacity>
              <TextInput
                style={{ borderWidth: 1, borderColor: '#8BC17C', borderRadius: 8, width: 60, textAlign: 'center', fontSize: 18, color: '#222' }}
                keyboardType="numeric"
                value={selectedQuantity.toString()}
                onChangeText={text => {
                  const cleaned = text.replace(/[^0-9]/g, '').replace(/^0+/, '');
                  setSelectedQuantity(cleaned === '' ? 1 : parseInt(cleaned) || 1);
                }}
                maxLength={5}
              />
              <TouchableOpacity
                style={{ backgroundColor: '#eee', borderRadius: 8, padding: 8, marginLeft: 8, width: 36, alignItems: 'center' }}
                onPress={() => {
                  const newQty = selectedQuantity + 1;
                  setSelectedQuantity(newQty);
                }}
              >
                <Text style={{ fontSize: 22, color: '#4CAF50', fontWeight: 'bold' }}>+</Text>
              </TouchableOpacity>
            </View>
            {selectedProduct && (
              (() => {
                const basePrice = parseFloat(selectedProduct.price);
                const discount = selectedProduct.discount && parseFloat(selectedProduct.discount) > 0 
                  ? parseFloat(selectedProduct.discount) 
                  : 0;
                const finalPrice = discount > 0 ? basePrice * (1 - discount / 100) : basePrice;
                const subtotal = (finalPrice * selectedQuantity).toFixed(2);
                return (
                  <View style={{ width: '100%', marginBottom: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#666', fontSize: 14 }}>Subtotal</Text>
                    <Text style={{ color: '#222', fontSize: 16, fontWeight: '700' }}>₱{subtotal}</Text>
                  </View>
                );
              })()
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%' }}>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#eee', borderRadius: 8, padding: 10, marginRight: 8, alignItems: 'center' }}
                onPress={() => {
                  setShowQuantityModal(false);
                  setSelectedQuantity(1);
                }}
              >
                <Text style={{ color: '#888', fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#4CAF50', borderRadius: 8, padding: 10, marginLeft: 8, alignItems: 'center' }}
                onPress={async () => {
                  if (!userData?.id) {
                    setShowQuantityModal(false);
                    setCartSuccessMessage('Please login to add items to cart');
                    setShowCartSuccessModal(true);
                    showCartSuccessAnimation();
                    return;
                  }
                  
                  try {
                    const currentUserString = await AsyncStorage.getItem('currentUser');
                    if (!currentUserString) {
                      setShowQuantityModal(false);
                      setCartSuccessMessage('User session not found');
                      setShowCartSuccessModal(true);
                      showCartSuccessAnimation();
                      return;
                    }
                    const currentUser = JSON.parse(currentUserString);
                    
                    if (!selectedProduct) return;
                    
                    // Check if item already exists in cart
                    const { data: existingItem, error: checkError } = await supabase
                      .from('add_to_cart')
                      .select('id, quantity')
                      .eq('product_id', selectedProduct.id)
                      .eq('user_id', currentUser.id)
                      .single();

                    if (checkError && checkError.code !== 'PGRST116') {
                      setShowQuantityModal(false);
                      setCartSuccessMessage('Failed to check cart');
                      setShowCartSuccessModal(true);
                      showCartSuccessAnimation();
                      return;
                    }

                    if (existingItem) {
                      // Update quantity by adding the selected quantity
                      const { error: updateError } = await supabase
                        .from('add_to_cart')
                        .update({ quantity: existingItem.quantity + selectedQuantity })
                        .eq('id', existingItem.id);

                      if (updateError) {
                        setShowQuantityModal(false);
                        setCartSuccessMessage('Failed to update cart');
                        setShowCartSuccessModal(true);
                        showCartSuccessAnimation();
                        return;
                      }
                      setShowQuantityModal(false);
                      setSelectedQuantity(1);
                      setCartSuccessMessage(`${selectedProduct.name} quantity updated in cart!`);
                      setShowCartSuccessModal(true);
                      showCartSuccessAnimation();
                    } else {
                      // Add new item with selected quantity
                      const { error: insertError } = await supabase
                        .from('add_to_cart')
                        .insert([{
                          product_id: selectedProduct.id,
                          name: selectedProduct.name,
                          price: parseFloat(selectedProduct.price),
                          quantity: selectedQuantity,
                          category: selectedProduct.category,
                          description: selectedProduct.description || '',
                          discount: selectedProduct.discount ? parseFloat(selectedProduct.discount) : null,
                          image_url: selectedProduct.image_url,
                          user_email: currentUser.email || null,
                          user_id: currentUser.id
                        }]);

                      if (insertError) {
                        setShowQuantityModal(false);
                        setCartSuccessMessage('Failed to add to cart');
                        setShowCartSuccessModal(true);
                        showCartSuccessAnimation();
                        return;
                      }
                      setShowQuantityModal(false);
                      setSelectedQuantity(1);
                      setCartSuccessMessage(`${selectedProduct.name} has been added to your cart!`);
                      setShowCartSuccessModal(true);
                      showCartSuccessAnimation();
                    }
                  } catch (error) {
                    setShowQuantityModal(false);
                    setCartSuccessMessage('An unexpected error occurred');
                    setShowCartSuccessModal(true);
                    showCartSuccessAnimation();
                  }
                }}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Confirm</Text>
              </TouchableOpacity>
            </View>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Cart Success Modal */}
      <Modal
        visible={showCartSuccessModal}
        transparent={true}
        animationType="none"
        statusBarTranslucent={true}
        onRequestClose={() => setShowCartSuccessModal(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => {
            setShowCartSuccessModal(false);
            cartSuccessFadeAnim.setValue(0);
          }}
        >
          <Animated.View 
            style={[styles.cartSuccessModal, { opacity: cartSuccessFadeAnim }]}
            onStartShouldSetResponder={() => true}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <View style={styles.successIconContainer}>
              <FontAwesome5 
                name={cartSuccessMessage.includes('Failed') || cartSuccessMessage.includes('Error') || cartSuccessMessage.includes('Please') ? "exclamation-circle" : "check-circle"} 
                size={48} 
                color={cartSuccessMessage.includes('Failed') || cartSuccessMessage.includes('Error') || cartSuccessMessage.includes('Please') ? "#FF9800" : "#4CAF50"} 
              />
            </View>
            <Text style={styles.successTitle}>
              {cartSuccessMessage.includes('Failed') || cartSuccessMessage.includes('Error') || cartSuccessMessage.includes('Please') ? 'Notice' : 'Success!'}
            </Text>
            <Text style={styles.cartSuccessMessage}>{cartSuccessMessage}</Text>
          </Animated.View>
        </TouchableOpacity>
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
  // Product Detail Modal Styles
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  detailsHeaderText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
    marginRight: 32,
  },
  detailsBackButton: {
    padding: 8,
    marginRight: 8,
  },
  detailsCardShopee: {
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
  },
  detailsRowShopee: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  reviewsSection: {
    marginTop: 20,
    paddingTop: 20,
    paddingHorizontal: 18,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  reviewsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  reviewsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginRight: 8,
  },
  reviewsCount: {
    fontSize: 14,
    color: '#666',
  },
  reviewsList: {
    gap: 16,
  },
  reviewItem: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  reviewUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  reviewAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  reviewUserName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  reviewRating: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewDate: {
    fontSize: 12,
    color: '#999',
  },
  reviewComment: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  reviewImageContainer: {
    marginTop: 8,
  },
  reviewImage: {
    width: 120,
    height: 90,
    borderRadius: 8,
  },
  noReviewsContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  noReviewsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#999',
    marginTop: 12,
  },
  noReviewsSubtext: {
    fontSize: 14,
    color: '#ccc',
    marginTop: 4,
  },
  detailsActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 65,
    backgroundColor: '#fff',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderColor: '#eee',
    paddingHorizontal: 10,
    paddingVertical: 0,
    justifyContent: 'space-between',
    gap: 10,
  },
  addCartButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    marginRight: 6,
    flexDirection: 'row',
  },
  buyNowButton: {
    flex: 1,
    backgroundColor: '#FF5722',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    marginLeft: 6,
    flexDirection: 'row',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityModalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: 320,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  quantityModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  productSummary: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  productSummaryName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  productSummaryPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  quantitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  quantityButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  quantityInput: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    minWidth: 60,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    marginHorizontal: 16,
  },
  subtotalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginBottom: 16,
  },
  subtotalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  subtotalAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  quantityModalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  proceedButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
  },
  proceedButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  cartSuccessModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: 320,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  successIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  cartSuccessMessage: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  // Alert Modal Styles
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
});

