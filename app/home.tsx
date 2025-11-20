import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, BackHandler, Image, KeyboardAvoidingView, Modal, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { decryptText } from '../lib/encryptionUtils';
import { supabase } from '../lib/supabase';

interface Location {
  id: string;
  name: string;
  image: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface Product {
  id: string;
  name: string;
  image: string;
  isFavorite: boolean;
  category?: string;
  price?: string | number;
  quantity?: string;
  description?: string;
  discount?: string;
  image_url?: string;
  rating?: number;
  reviewCount?: number;
  store_name?: string;
  store_id?: string;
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
  store_id?: string;
  store?: {
    id: string;
    store_name: string;
  };
}

export default function HomeScreen() {
  const getLocationImage = (imageName: string) => {
    const images: { [key: string]: any } = {
      'balayan': require('../assets/images/municipalities/balayan.png'),
      'calaca': require('../assets/images/municipalities/calaca.png'),
      'calatagan': require('../assets/images/municipalities/calatagan.jpg'),
      'lemery': require('../assets/images/municipalities/lemery.png'),
      'lian': require('../assets/images/municipalities/lian.png'),
      'nasugbu': require('../assets/images/municipalities/nasugbu.png'),
      'taal': require('../assets/images/municipalities/taal.jpg'),
      'tuy': require('../assets/images/municipalities/tuy.png'),
      'bauan': require('../assets/images/municipalities/bauan.png'),
      'lobo': require('../assets/images/municipalities/lobo.png'),
      'mabini': require('../assets/images/municipalities/mabini.png'),
      'sanluis': require('../assets/images/municipalities/sanluis.png'),
      'sanpascual': require('../assets/images/municipalities/sanpascual.png'),
      'tingloy': require('../assets/images/municipalities/tingloy.png'),
      'tanauan-city': require('../assets/images/municipalities/tanauan.png'),
      'agoncillo': require('../assets/images/municipalities/agoncillo.png'),
      'alitagtag': require('../assets/images/municipalities/alitagtag.png'),
      'balete': require('../assets/images/municipalities/balete.png'),
      'cuenca': require('../assets/images/municipalities/cuenca.png'),
      'laurel': require('../assets/images/municipalities/laurel.png'),
      'malvar': require('../assets/images/municipalities/malvar.png'),
      'mataasnakahoy': require('../assets/images/municipalities/mataasnakahoy.jpg'),
      'sannicolas': require('../assets/images/municipalities/sannicolas.png'),
      'staterisita': require('../assets/images/municipalities/staterisita.png'),
      'santo-tomas': require('../assets/images/municipalities/stotomas.png'),
      'talisay': require('../assets/images/municipalities/talisay.png'),
      'ibaan': require('../assets/images/municipalities/ibaan.png'),
      'padregarcia': require('../assets/images/municipalities/padregarcia.png'),
      'rosario': require('../assets/images/municipalities/rosario.png'),
      'sanjose': require('../assets/images/municipalities/sanjose.png'),
      'sanjuan': require('../assets/images/municipalities/sanjuan.png'),
      'taysan': require('../assets/images/municipalities/taysan.jpg'),
      'batangas-city': require('../assets/images/municipalities/officeseal.jpg'),
      'lipa-city': require('../assets/images/municipalities/lipa.png'),
    };
    return images[imageName] || require('../assets/images/municipalities/agoncillo.png');
  };

  const [locations] = useState<Location[]>([
    { id: '16', name: 'Agoncillo', image: 'agoncillo' },
    { id: '17', name: 'Alitagtag', image: 'alitagtag' },
    { id: '1', name: 'Balayan', image: 'balayan' },
    { id: '18', name: 'Balete', image: 'balete' },
    { id: '33', name: 'Batangas City', image: 'batangas-city' },
    { id: '9', name: 'Bauan', image: 'bauan' },
    { id: '2', name: 'Calaca City', image: 'calaca' },
    { id: '3', name: 'Calatagan', image: 'calatagan' },
    { id: '19', name: 'Cuenca', image: 'cuenca' },
    { id: '27', name: 'Ibaan', image: 'ibaan' },
    { id: '4', name: 'Lemery', image: 'lemery' },
    { id: '5', name: 'Lian', image: 'lian' },
    { id: '34', name: 'Lipa City', image: 'lipa-city' },
    { id: '10', name: 'Lobo', image: 'lobo' },
    { id: '20', name: 'Laurel', image: 'laurel' },
    { id: '11', name: 'Mabini', image: 'mabini' },
    { id: '21', name: 'Malvar', image: 'malvar' },
    { id: '22', name: 'Mataas na Kahoy', image: 'mataasnakahoy' },
    { id: '6', name: 'Nasugbu', image: 'nasugbu' },
    { id: '28', name: 'Padre Garcia', image: 'padregarcia' },
    { id: '29', name: 'Rosario', image: 'rosario' },
    { id: '30', name: 'San Jose', image: 'sanjose' },
    { id: '31', name: 'San Juan', image: 'sanjuan' },
    { id: '12', name: 'San Luis', image: 'sanluis' },
    { id: '23', name: 'San Nicolas', image: 'sannicolas' },
    { id: '13', name: 'San Pascual', image: 'sanpascual' },
    { id: '24', name: 'Sta. Teresita', image: 'staterisita' },
    { id: '25', name: 'Sto. Tomas City', image: 'santo-tomas' },
    { id: '7', name: 'Taal', image: 'taal' },
    { id: '15', name: 'Tanauan City', image: 'tanauan-city' },
    { id: '26', name: 'Talisay', image: 'talisay' },
    { id: '32', name: 'Taysan', image: 'taysan' },
    { id: '14', name: 'Tingloy', image: 'tingloy' },
    { id: '8', name: 'Tuy', image: 'tuy' },
  ]);

  const categories: { id: string; name: string; icon: string; iconColor: string }[] = [
    { id: '0', name: 'All', icon: 'th-large', iconColor: '#4CAF50' },
    { id: '1', name: 'Vegetable', icon: 'carrot', iconColor: '#FF9800' },
    { id: '2', name: 'Sapling', icon: 'seedling', iconColor: '#4CAF50' },
    { id: '3', name: 'Seeds', icon: 'lemon', iconColor: '#FFD600' },
    { id: '4', name: 'Fertilizer', icon: 'flask', iconColor: '#8BC34A' },
    { id: '5', name: 'Farming', icon: 'tools', iconColor: '#607D8B' },
    { id: '6', name: 'Fruits', icon: 'apple-alt', iconColor: '#E91E63' },
    { id: '7', name: 'Rice', icon: 'leaf', iconColor: '#D4AF37' },
  ];

  const getProductsByCategory = (category: string) => {
    if (category === 'All') {
      return products;
    }
    
    // Use case-insensitive search for farming to catch variations like "Farming Tools", "farming tools", etc.
    if (category.toLowerCase().includes('farming')) {
      const filtered = products.filter(product => 
        product.category?.toLowerCase().includes('farming') && 
        product.category?.toLowerCase().includes('tools')
      );
      return filtered;
    }
    
    const filtered = products.filter(product => product.category === category);
    
    return filtered;
  };

  const fetchProductDetail = async (productId: string) => {
    try {
      const { data, error } = await supabase
        .from('my_products')
        .select(`
          *,
          store:"store-owner"!store_id(id, store_name)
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
      if (data?.store?.id || data?.store_id) {
        setSelectedStoreInfo({ id: String(data.store?.id || data.store_id), name: String(data.store?.store_name || '') });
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

  const [products, setProducts] = useState<Product[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [searchText, setSearchText] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [stores, setStores] = useState<any[]>([]);
  const [showStoreResults, setShowStoreResults] = useState<boolean>(false);
  const [filteredStores, setFilteredStores] = useState<any[]>([]);
  const [userLocation, setUserLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showProductDetail, setShowProductDetail] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductDetail | null>(null);
  const [showQuantityModal, setShowQuantityModal] = useState<false | 'addToCart' | 'buyNow'>(false);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [isCheckingAuth, setIsCheckingAuth] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);
  const [productReviews, setProductReviews] = useState<any[]>([]);
  const [imageViewer, setImageViewer] = useState<{ visible: boolean; uri: string }>({ visible: false, uri: '' });
  const [selectedStoreInfo, setSelectedStoreInfo] = useState<{ id: string; name: string } | null>(null);
  const [showCartSuccessModal, setShowCartSuccessModal] = useState(false);
  const [cartSuccessMessage, setCartSuccessMessage] = useState('');
  const [cartSuccessFadeAnim] = useState(new Animated.Value(0));
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertAction, setAlertAction] = useState<(() => void) | null>(null);
  const [refreshing, setRefreshing] = useState(false);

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

  // Animation for cart success modal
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

  // Check for persistent authentication on app startup
  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        const currentUserString = await AsyncStorage.getItem('currentUser');
        
        if (!currentUserString) {
          // No user data found, redirect to login
          setIsLoggedIn(false);
          router.replace('/login');
          return;
        }

        const currentUser = JSON.parse(currentUserString);

        // Verify user still exists in database using ID (more reliable than email)
        const { data, error } = await supabase
          .from('users')
          .select('id, email, full_name')
          .eq('id', currentUser.id)
          .single();

        if (error || !data) {
          // User no longer exists, clear storage and redirect to login
          await AsyncStorage.removeItem('currentUser');
          setIsLoggedIn(false);
          router.replace('/login');
          return;
        }

        // User is authenticated, set up the session
        
        setUserId(data.id);
        setIsLoggedIn(true);

      } catch (error) {
        // On error, redirect to login
        setIsLoggedIn(false);
        router.replace('/login');
      }
    };

    checkAuthStatus();
  }, []);

  // Prevent going back to login screen
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      // Prevent back navigation on home screen (don't go back to login)
      return true;
    });

    return () => backHandler.remove();
  }, []);

  useEffect(() => {
    const fetchUserId = async () => {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) return;
      const currentUser = JSON.parse(currentUserString);
      const { data, error } = await supabase
        .from('users')
        .select('id')
        .eq('email', currentUser.email)
        .single();
      if (!error && data && data.id) {
        setUserId(data.id);
      }
    };
    fetchUserId();
  }, []);

  useEffect(() => {
    const fetchProductsAndFavorites = async () => {
      try {
        if (!userId) {
          setProducts([]);
          setAllProducts([]);
          return;
        }
        let favoriteIds: string[] = [];
        const { data: favData, error: favError } = await supabase
          .from('my_favorite')
          .select('product_id')
          .eq('user_id', userId);
        if (!favError && favData) {
          favoriteIds = favData.map((f: any) => f.product_id);
        }

        const { data, error } = await supabase
          .from('my_products')
          .select('id, name, image_url, user_id, category, quantity');
        if (error) {
          setProducts([]);
          setAllProducts([]);
        } else {
          const filtered = (data || [])
            .filter((item: any) => item.user_id && item.user_id !== userId)
            .map((item: any) => ({
              id: item.id,
              name: item.name,
              image: item.image_url,
              isFavorite: favoriteIds.includes(item.id),
              category: item.category,
              quantity: item.quantity,
            }));
          
          // Debug: Log unique categories
          const uniqueCategories = [...new Set(filtered.map((p: any) => p.category))];
          
          
          setProducts(filtered);
          setAllProducts(filtered);
        }
      } catch (e) {
        setProducts([]);
        setAllProducts([]);
      }
    };
    fetchProductsAndFavorites();
    fetchStores();
    getCurrentLocation();
  }, [userId]);

  const fetchStores = async () => {
    try {
      const { data: storeOwnersData, error } = await supabase
        .from('store-owner')
        .select('*')
        .not('latitude', 'is', null)
        .not('longitude', 'is', null)
        .in('status', ['accepted', 'approved']);

      if (error) {
        setStores([]);
      } else {
        setStores(storeOwnersData || []);
      }
    } catch (error) {
      setStores([]);
    }
  };

  const searchStores = (query: string) => {
    if (!query.trim()) {
      setFilteredStores([]);
      setShowStoreResults(false);
      return;
    }

    const filtered = stores.filter(store => 
      store.store_name?.toLowerCase().includes(query.toLowerCase()) ||
      store.municipality?.toLowerCase().includes(query.toLowerCase()) ||
      store.crops_type?.toLowerCase().includes(query.toLowerCase())
    );

    setFilteredStores(filtered);
    setShowStoreResults(true);
  };

  const handleStoreSearch = (store: any) => {
    setShowStoreResults(false);
    setSearchText('');
    
    // Navigate to store-products.tsx
    router.push({
      pathname: '/store-products',
      params: {
        storeId: store.id,
        storeName: store.store_name,
      },
    });
  };

  const clearSearch = () => {
    setSearchText('');
    setShowStoreResults(false);
    setFilteredStores([]);
  };

  useEffect(() => {
    if (!searchText) {
      setProducts(allProducts);
      setShowStoreResults(false);
      setFilteredStores([]);
    } else {
      // Search both products and stores simultaneously
      // Products search
      const filteredProducts = allProducts.filter((product) =>
        product.name.toLowerCase().includes(searchText.toLowerCase())
      );
      setProducts(filteredProducts);
      
      // Store search
      searchStores(searchText);
    }
  }, [searchText, allProducts, stores]);

  const loadRecommendations = async () => {
    try {
      // First, get nearby stores within 10km if user location is available
      let nearbyStoreIds: string[] = [];
      
      if (userLocation && stores.length > 0) {
        console.log('Debug - User location:', userLocation);
        console.log('Debug - Total stores:', stores.length);
        
        nearbyStoreIds = stores
          .filter(store => {
            if (!store.latitude || !store.longitude) return false;
            const distance = calculateDistance(
              userLocation.latitude,
              userLocation.longitude,
              parseFloat(store.latitude),
              parseFloat(store.longitude)
            );
            const isNearby = distance <= 10;
            console.log(`Debug - Store ${store.store_name} (${store.id}) at distance ${distance.toFixed(2)}km, nearby: ${isNearby}`);
            return isNearby; // Within 10km
          })
          .map(store => store.id);
          
        console.log('Debug - Nearby stores found:', nearbyStoreIds.length);
      } else {
        console.log('Debug - No user location or no stores available');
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

      const { data: allProducts, error } = await query;

      if (error) {
        return;
      }

      if (allProducts && allProducts.length > 0) {
        console.log('Debug - Total products fetched:', allProducts.length);
        console.log('Debug - Current user ID:', userId);
        console.log('Debug - Nearby store IDs:', nearbyStoreIds);
        
        // Filter out products that belong to the current user
        const filteredProducts = allProducts.filter(product => {
          // Get the store owner's user_id for this product
          const store = stores.find(s => s.id === product.store_id);
          const isOwnStore = store && store.user_id === userId;
          console.log(`Debug - Product "${product.name}" from store ${product.store_id}, owned by user ${store?.user_id}, is own store: ${isOwnStore}`);
          return store && store.user_id !== userId;
        });
        
        console.log('Debug - Products after filtering out own stores:', filteredProducts.length);
        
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
                  price: typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0,
                  image_url: product.image_url,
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

              // Get unique order IDs for this product
              const orderIds = [...new Set(orderItems.map((item: any) => item.order_id))];

              // Fetch reviews for these orders
              const { data: reviews, error: reviewError } = await supabase
                .from('reviews')
                .select('rating')
                .in('order_id', orderIds);

              if (reviewError || !reviews || reviews.length === 0) {
                return {
                  id: product.id,
                  name: product.name,
                  price: typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0,
                  image_url: product.image_url,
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
              
              const averageRating = reviews.length > 0 
                ? reviews.reduce((acc, review) => acc + review.rating, 0) / reviews.length 
                : undefined;

              return {
                id: product.id,
                name: product.name,
                price: typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0,
                image_url: product.image_url,
                image: product.image_url,
                description: product.description,
                category: product.category,
                rating: averageRating,
                reviewCount: reviews.length,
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
                price: typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0,
                image_url: product.image_url,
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
        
        // You May Also Like: use random products from the entire catalog (NOT location-limited)
        const { data: allForSimilar } = await supabase
          .from('my_products')
          .select('id, name, price, image_url, description, category, store_id')
          .limit(60);

        if (allForSimilar && allForSimilar.length > 0) {
          const filteredForSimilar = allForSimilar.filter(p => {
            const store = stores.find(s => s.id === p.store_id);
            return store && store.user_id !== userId; // exclude own products
          });
          const mappedSimilar = filteredForSimilar.map(p => ({
            id: p.id,
            name: p.name,
            price: typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0,
            image_url: p.image_url,
            image: p.image_url,
            description: p.description,
            category: p.category,
            rating: undefined,
            reviewCount: 0,
            isFavorite: false,
            store_name: '',
            store_id: p.store_id,
          }));
          const shuffledAllProducts = mappedSimilar.sort(() => 0.5 - Math.random());
          setSimilarProducts(shuffledAllProducts.slice(0, 6));
        } else {
          // Fallback: shuffle already loaded products
          const shuffledAllProducts = [...productsWithRatings].sort(() => 0.5 - Math.random());
          setSimilarProducts(shuffledAllProducts.slice(0, 6));
        }
      }
    } catch (error) {
    }
  };

  useEffect(() => {
    if (isLoggedIn && userId) {
      loadRecommendations();
    }
  }, [isLoggedIn, userId, userLocation, stores]);

  const handleRecommendationProductPress = (productId: string) => {
    // Navigate to product details or show product info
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
        showAlert('Error', 'Failed to add to cart');
        return;
      }

      if (existingItem) {
        // Update quantity
        const { error: updateError } = await supabase
          .from('add_to_cart')
          .update({ quantity: existingItem.quantity + 1 })
          .eq('id', existingItem.id);

        if (updateError) {
          setCartSuccessMessage('Failed to update cart');
          setShowCartSuccessModal(true);
          showCartSuccessAnimation();
          return;
        }
        setCartSuccessMessage(`${product.name} quantity updated in cart!`);
        setShowCartSuccessModal(true);
        showCartSuccessAnimation();
      } else {
        // Add new item
        const { error: insertError } = await supabase
          .from('add_to_cart')
          .insert([{
            product_id: productId,
            name: product.name,
            price: typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0,
            quantity: 1,
            category: product.category || '',
            description: product.description || '',
            discount: product.discount ? parseFloat(product.discount.toString()) : null,
            image_url: product.image_url || '',
            user_email: currentUser.email || null,
            user_id: currentUser.id
          }]);

        if (insertError) {
          setCartSuccessMessage('Failed to add to cart');
          setShowCartSuccessModal(true);
          showCartSuccessAnimation();
          return;
        }
        setCartSuccessMessage(`${product.name} added to cart!`);
        setShowCartSuccessModal(true);
        showCartSuccessAnimation();
      }
    } catch (error) {
      showAlert('Error', 'An unexpected error occurred');
    }
  };

  const renderProductItem = (product: Product) => (
    <View style={styles.recommendationProductItem}>
      <TouchableOpacity 
        onPress={() => handleRecommendationProductPress(product.id)}
        style={{ width: '100%', alignItems: 'center' }}
      >
        <View style={styles.recommendationProductImageContainer}>
          {product.image_url || product.image ? (
            <Image 
              source={{ uri: product.image_url || product.image }} 
              style={styles.recommendationProductImage}
              resizeMode="cover"
            />
          ) : (
            <FontAwesome5 name="seedling" size={24} color="#8BC34A" />
          )}
        </View>
        <Text style={styles.recommendationProductName} numberOfLines={2}>{product.name}</Text>
        {product.store_name && product.store_id && (
          <TouchableOpacity 
            style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}
            onPress={() => {
              router.push({
                pathname: '/store-products',
                params: {
                  storeId: product.store_id,
                  storeName: product.store_name
                }
              });
            }}
          >
            <FontAwesome5 name="store" size={9} color="#4CAF50" style={{ marginRight: 3 }} />
            <Text style={{ fontSize: 10, color: '#4CAF50', fontWeight: '500', textDecorationLine: 'underline' }} numberOfLines={1}>{product.store_name}</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.recommendationProductPrice}>
          ₱{product.price ? Number(product.price).toFixed(2) : '0.00'}{getPriceUnit(product.category)}
        </Text>
        {product.rating && product.rating > 0 ? (
          <View style={styles.recommendationProductRating}>
            {[1, 2, 3, 4, 5].map((star) => (
              <FontAwesome5 
                key={star}
                name="star" 
                size={10} 
                color={star <= Math.round(product.rating || 0) ? "#FFD700" : "#E0E0E0"} 
                solid 
              />
            ))}
            <Text style={styles.recommendationRatingText}>
              {product.rating ? Number(product.rating).toFixed(1) : '0.0'}
              {product.reviewCount ? ` (${product.reviewCount})` : ''}
            </Text>
          </View>
        ) : (
          <Text style={styles.noRatingText}>No reviews yet</Text>
        )}
      </TouchableOpacity>
      <TouchableOpacity 
        style={styles.recommendationAddToCartButton}
        onPress={() => handleRecommendationProductPress(product.id)}
      >
        <FontAwesome5 name="cart-plus" size={12} color="#4CAF50" />
        <Text style={styles.recommendationAddToCartText}>Add to Cart</Text>
      </TouchableOpacity>
    </View>
  );

  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: false,
      });
    }
  }, [navigation]);

  const handleJournalPress = async () => {
    try {
      const email = await AsyncStorage.getItem('userEmail');
      if (!email) {
        router.push('/user-journal');
        return;
      }
      const { data, error } = await supabase
        .from('store-owner')
        .select('email')
        .eq('email', email)
        .single();
      if (data && data.email) {
        router.push('/sellers-journal');
      } else {
        router.push('/user-journal');
      }
    } catch (err) {
      router.push('/user-journal');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      // Reload all data
      if (userId) {
        // Fetch products and favorites
        let favoriteIds: string[] = [];
        const { data: favData, error: favError } = await supabase
          .from('my_favorite')
          .select('product_id')
          .eq('user_id', userId);
        if (!favError && favData) {
          favoriteIds = favData.map((f: any) => f.product_id);
        }

        const { data, error } = await supabase
          .from('my_products')
          .select('id, name, image_url, user_id, category, quantity');
        if (!error && data) {
          const filtered = (data || [])
            .filter((item: any) => item.user_id && item.user_id !== userId)
            .map((item: any) => ({
              id: item.id,
              name: item.name,
              image: item.image_url,
              isFavorite: favoriteIds.includes(item.id),
              category: item.category,
              quantity: item.quantity,
            }));
          setProducts(filtered);
          setAllProducts(filtered);
        }
      }
      
      // Fetch stores
      await fetchStores();
      
      // Get current location
      await getCurrentLocation();
    } catch (error) {
    } finally {
      setRefreshing(false);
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
        title="AniHan" 
        showBackButton={false}
        backgroundColor="#4CAF50"
        textColor="#fff"
      />

      <View style={styles.searchSection}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search products and stores"
            placeholderTextColor="#999"
            value={searchText}
            onChangeText={setSearchText}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={clearSearch} style={styles.clearButton}>
              <Ionicons name="close" size={18} color="#999" />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={async () => {
              const currentUserString = await AsyncStorage.getItem('currentUser');
              let email = '';
              if (currentUserString) {
                const currentUser = JSON.parse(currentUserString);
                email = currentUser.email;
              }
              router.push(`/favorite?email=${encodeURIComponent(email)}`);
            }}
          >
            <Ionicons name="heart-outline" size={24} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => router.push('/cart')}
          >
            <Ionicons name="cart-outline" size={24} color="#333" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Store Search Results */}
      {showStoreResults && (
        <View style={styles.storeSearchResultsContainer}>
          <ScrollView style={styles.storeSearchResults} showsVerticalScrollIndicator={false}>
            {filteredStores.length > 0 ? (
              filteredStores.map((store) => (
                <TouchableOpacity
                  key={store.id}
                  style={styles.storeSearchResultItem}
                  onPress={() => handleStoreSearch(store)}
                >
                  <View style={styles.storeSearchResultContent}>
                    <Text style={styles.storeSearchResultName}>{store.store_name}</Text>
                    <Text style={styles.storeSearchResultDetails}>
                      {store.municipality}
                    </Text>
                    {store.operation_time && (
                      <Text style={styles.storeSearchResultTime}>
                        Open: {store.operation_time}
                      </Text>
                    )}
                  </View>
                  <Ionicons name="location-outline" size={20} color="#4CAF50" />
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.noStoreResultsContainer}>
                <Text style={styles.noStoreResultsText}>No stores found matching "{searchText}"</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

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
            <Text style={styles.sectionTitle}>Locations</Text>
            <TouchableOpacity onPress={() => router.push('/municipalities')}>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.locationsScroll}>
            <View style={styles.locationsContainer}>
              {locations.map((location) => (
                <TouchableOpacity 
                  key={location.id} 
                  style={styles.locationCard}
                  onPress={() => {
                    
                    
                    router.push(`/map?municipality=${location.image}`);
                  }}
                >
                  <View style={styles.locationImageContainer}>
                    <Image 
                      source={getLocationImage(location.image)}
                      style={styles.locationImage}
                      resizeMode="contain"
                    />
                  </View>
                  <Text style={styles.locationName}>{location.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Category</Text>
            <TouchableOpacity onPress={() => router.push('/category')}>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>
          <View style={{ backgroundColor: '#4CAF50', marginHorizontal: 16, paddingVertical: 20, borderRadius: 12 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 15, gap: 20 }}
            >
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={styles.categoryCard}
                  onPress={async () => {
                
                    let currentUserId = userId;
                    if (!currentUserId) {
                      const currentUserString = await AsyncStorage.getItem('currentUser');
                      if (currentUserString) {
                        const currentUser = JSON.parse(currentUserString);
                        const { data, error } = await supabase
                          .from('users')
                          .select('id')
                          .eq('email', currentUser.email)
                          .single();
                        if (!error && data && data.id) {
                          currentUserId = data.id;
                        }
                      }
                    }
                 
                    router.push(`/category?category=${encodeURIComponent(cat.name)}&openModal=true${currentUserId ? `&excludeUserId=${currentUserId}` : ''}`);
                  }}
                >
                  <View style={{
                    width: 50,
                    height: 50,
                    borderRadius: 25,
                    backgroundColor: cat.iconColor,
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}>
                    <FontAwesome5 name={cat.icon} size={18} color="#fff" />
                  </View>
                  <Text style={styles.categoryName}>{cat.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Products</Text>
          </View>
          
          {/* Category Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryTabs}>
            {categories.map((category) => (
              <TouchableOpacity
                key={category.id}
                style={[
                  styles.categoryTab,
                  selectedCategory === category.name && styles.activeCategoryTab
                ]}
                onPress={() => setSelectedCategory(category.name)}
              >
                <Text style={[
                  styles.categoryTabText,
                  selectedCategory === category.name && styles.activeCategoryTabText
                ]}>
                  {category.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Products by Category */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.productsScroll}>
            <View style={styles.productsContainer}>
              {getProductsByCategory(selectedCategory).length === 0 ? (
                <View style={styles.noProductsContainer}>
                  <Text style={styles.noProductsText}>
                    {selectedCategory === 'All' ? 'No products found.' : `No ${selectedCategory.toLowerCase()} products found.`}
                  </Text>
                </View>
                
              ) : (
                getProductsByCategory(selectedCategory).map((product) => (
                  <TouchableOpacity
                    key={product.id}
                    style={styles.productCard}
                    onPress={() => fetchProductDetail(product.id)}
                  >
                    <View style={styles.productImageContainer}>
                      <View style={styles.productImage}>
                        {product.image ? (
                          <Image source={{ uri: product.image }} style={{ width: 50, height: 50, borderRadius: 8, resizeMode: 'cover' }} />
                        ) : (
                          <FontAwesome5 name="apple-alt" size={30} color="#FF6B6B" />
                        )}
                        <TouchableOpacity
                          style={styles.favoriteButtonFixed}
                          disabled={product.isFavorite}
                          onPress={async () => {
                            if (!userId || product.isFavorite) return;
                            setProducts((prev) => prev.map((p) =>
                              p.id === product.id ? { ...p, isFavorite: true } : p
                            ));
                            await supabase
                              .from('my_favorite')
                              .insert([
                                {
                                  user_id: userId,
                                  product_id: product.id,
                                },
                              ]);
                          }}
                        >
                          <Ionicons
                            name={product.isFavorite ? "heart" : "heart-outline"}
                            size={16}
                            color={product.isFavorite ? "#FF6B6B" : "#999"}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                    {parseInt(product.quantity || '0') === 0 && (
                      <View style={styles.outOfStockOverlay}>
                        <Text style={styles.outOfStockText}>OUT OF STOCK</Text>
                      </View>
                    )}
                    <Text style={styles.productName}>{product.name}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </ScrollView>
        </View>

        {/* You May Also Like Section */}
        {similarProducts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>You May Also Like</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.recommendationScrollContainer}>
              <View style={styles.recommendationProductsContainer}>
                {similarProducts.map(product => (
                  <View key={product.id}>
                    {renderProductItem(product)}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        {/* Recommended Products Section */}
        {recommendedProducts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recommended Products</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.recommendationScrollContainer}>
              <View style={styles.recommendationProductsContainer}>
                {recommendedProducts.map(product => (
                  <View key={product.id}>
                    {renderProductItem(product)}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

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
              <ScrollView showsVerticalScrollIndicator={false}>
                <Image 
                  source={{ uri: selectedProduct.image_url }} 
                  style={{ width: '100%', height: 300, backgroundColor: '#f0f0f0' }} 
                  resizeMode="cover" 
                />

                <View style={{ padding: 20 }}>
                  <Text style={{ fontSize: 22, fontWeight: 'bold', color: '#333', marginBottom: 12 }}>
                    {selectedProduct.name}
                  </Text>

                  {(() => {
                    const price = parseFloat(String(selectedProduct.price)) || 0;
                    const discount = parseFloat(String(selectedProduct.discount)) || 0;
                    const discountedPrice = discount > 0 ? price * (1 - discount / 100) : price;
                    return (
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                        {discount > 0 ? (
                          <>
                            <Text style={{ fontSize: 16, color: '#999', textDecorationLine: 'line-through', marginRight: 10 }}>
                              ₱{price.toFixed(2)}{getPriceUnit(selectedProduct.category)}
                            </Text>
                            <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#F44336' }}>
                              ₱{discountedPrice.toFixed(2)}{getPriceUnit(selectedProduct.category)}
                            </Text>
                          </>
                        ) : (
                          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#4CAF50' }}>
                            ₱{price.toFixed(2)}{getPriceUnit(selectedProduct.category)}
                          </Text>
                        )}
                      </View>
                    );
                  })()}

                  {(() => {
                    const discount = parseFloat(String(selectedProduct.discount)) || 0;
                    if (discount > 0) {
                      return (
                        <View style={{ backgroundColor: '#FFE0E0', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, alignSelf: 'flex-start', marginBottom: 16 }}>
                          <Text style={{ color: '#F44336', fontSize: 14, fontWeight: 'bold' }}>Discount: {discount}%</Text>
                        </View>
                      );
                    }
                    return null;
                  })()}

                  {selectedStoreInfo && (
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}
                      onPress={() => router.push({ pathname: '/store-products', params: { storeId: selectedStoreInfo.id, storeName: selectedStoreInfo.name } })}
                    >
                      <FontAwesome5 name="store" size={16} color="#4CAF50" />
                      <Text style={{ fontSize: 15, color: '#2e7d32', marginLeft: 10, fontWeight: '700' }}>
                        Store: {selectedStoreInfo.name || 'View Store'}
                      </Text>
                    </TouchableOpacity>
                  )}

                  <View style={{ marginBottom: 20 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                      <FontAwesome5 name="box" size={16} color="#666" />
                      <Text style={{ fontSize: 15, color: '#666', marginLeft: 10 }}>Stock: {selectedProduct.quantity}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                      <FontAwesome5 name="tag" size={16} color="#666" />
                      <Text style={{ fontSize: 15, color: '#666', marginLeft: 10 }}>Category: {selectedProduct.category}</Text>
                    </View>
                  </View>

                  <View style={{ marginBottom: 20 }}>
                    <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 10 }}>Description</Text>
                    <Text style={{ fontSize: 15, color: '#666', lineHeight: 22 }}>{selectedProduct.description}</Text>
                  </View>

                  {/* Reviews Section (unchanged logic, same UI as store-products) */}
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
                </View>
              </ScrollView>

              <View style={{ flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: '#e0e0e0', backgroundColor: '#fff' }}>
                <TouchableOpacity 
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 8, marginHorizontal: 6, backgroundColor: '#4CAF50' }}
                  onPress={() => {
                    setSelectedQuantity(1);
                    setShowQuantityModal('addToCart');
                  }}
                >
                  <FontAwesome5 name="shopping-cart" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>Add to Cart</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 8, marginHorizontal: 6, backgroundColor: '#FF5722' }}
                  onPress={() => {
                    setSelectedQuantity(1);
                    setShowQuantityModal('buyNow');
                  }}
                >
                  <FontAwesome5 name="shopping-bag" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>Buy Now</Text>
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
                  if (showQuantityModal === 'buyNow') {
                    // Buy Now logic - Check availability but DON'T deduct quantity yet
                    if (!selectedProduct) return;
                    
                    try {
                      // Get current product quantity
                      const { data: productData, error: fetchError } = await supabase
                        .from('my_products')
                        .select('quantity')
                        .eq('id', selectedProduct.id)
                        .single();

                      if (fetchError || !productData) {
                        setShowQuantityModal(false);
                        setCartSuccessMessage('Failed to check product availability');
                        setShowCartSuccessModal(true);
                        showCartSuccessAnimation();
                        return;
                      }

                      const currentStock = parseInt(productData.quantity);
                      
                      // Check if enough stock
                      if (currentStock < selectedQuantity) {
                        setShowQuantityModal(false);
                        setCartSuccessMessage(`Only ${currentStock} items available in stock`);
                        setShowCartSuccessModal(true);
                        showCartSuccessAnimation();
                        return;
                      }

                      // DON'T deduct quantity here - it will be deducted in checkout after successful order
                      // Navigate to checkout
                      setShowQuantityModal(false);
                      setShowProductDetail(false);
                      setSelectedQuantity(1);
                      (navigation as any).navigate('checkout', { 
                        productId: selectedProduct?.id,
                        quantity: selectedQuantity,
                        buyNow: true,
                        subtotal: selectedProduct ? (() => {
                          const basePrice = parseFloat(selectedProduct.price);
                          const discount = selectedProduct.discount && parseFloat(selectedProduct.discount) > 0 
                            ? parseFloat(selectedProduct.discount) 
                            : 0;
                          const discountedPrice = basePrice * (1 - discount / 100);
                          return (discountedPrice * selectedQuantity).toFixed(2);
                        })() : '0'
                      });
                    } catch (error) {
                      setShowQuantityModal(false);
                      setCartSuccessMessage('An unexpected error occurred');
                      setShowCartSuccessModal(true);
                      showCartSuccessAnimation();
                    }
                  } else if (showQuantityModal === 'addToCart') {
                    // Add to Cart logic
                    if (!userId) {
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
                  }
                }}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>
                  {showQuantityModal === 'buyNow' ? 'Proceed to Checkout' : 'Confirm'}
                </Text>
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
          <Animated.View style={[styles.cartSuccessModal, { opacity: cartSuccessFadeAnim }]}> 
            <View style={styles.successIconContainer}>
              <FontAwesome5
                name={cartSuccessMessage.includes('added') || cartSuccessMessage.includes('updated') ? 'check-circle' : 'exclamation-circle'}
                size={60}
                color={cartSuccessMessage.includes('added') || cartSuccessMessage.includes('updated') ? '#4CAF50' : '#FF9800'}
              />
            </View>
            <Text style={styles.successTitle}>
              {cartSuccessMessage.includes('added') || cartSuccessMessage.includes('updated') ? 'Success!' : 'Error'}
            </Text>
            <Text style={styles.cartSuccessMessage}>{cartSuccessMessage}</Text>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      </KeyboardAvoidingView>

      {/* Custom Alert Modal */}
      <Modal
        visible={showAlertModal}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={hideAlert}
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

      <BottomNavigation activeTab="home" />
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
  searchSection: {
    backgroundColor: '#fff',
    paddingVertical: 15,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchContainer: {
    flex: 1,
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
    paddingTop: 14.5,
    fontSize: 13,
    color: '#333',
  },
  clearButton: {
    padding: 5,
    marginLeft: 5,
  },
  storeSearchResultsContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    maxHeight: 200,
  },
  storeSearchResults: {
    maxHeight: 200,
  },
  storeSearchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  storeSearchResultContent: {
    flex: 1,
  },
  storeSearchResultName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  storeSearchResultDetails: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  storeSearchResultTime: {
    fontSize: 12,
    color: '#999',
  },
  noStoreResultsContainer: {
    padding: 20,
    alignItems: 'center',
  },
  noStoreResultsText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 8,
  },
  headerIconButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  seeAllText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
  },
  locationsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
  },
  locationCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  locationIconGreen: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 3,
    borderColor: '#388E3C',
  },
  locationIconOrange: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FF9800',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 3,
    borderColor: '#F57C00',
  },
  sealIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 2,
  },
  locationIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f0f9f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  categoriesContainer: {
    backgroundColor: '#4CAF50',
    marginHorizontal: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 12,
  },
  categoryCard: {
    flex: 1,
    alignItems: 'center',
  },
  categoryIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryIconVegetables: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryIconFruits: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FF9800',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryIconSeeds: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryIconSapling: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#795548',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  productsScroll: {
    paddingLeft: 16,
  },
  productsContainer: {
    flexDirection: 'row',
    gap: 12,
    paddingRight: 16,
  },
  productCard: {
    width: 120,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productImageContainer: {
    position: 'relative',
    marginBottom: 8,
  },
  productImage: {
    width: '100%',
    height: 80,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  favoriteButtonFixed: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 24,
    height: 24,
    backgroundColor: '#fff',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  productName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },

  locationsScroll: {
    paddingLeft: 16,
  },
  locationImageContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    overflow: 'hidden',
  },
  locationImage: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
  },
  noProductsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 100,
    width: '100%',
  },
  noProductsText: {
    textAlign: 'center',
    color: '#888',
    fontSize: 16,
    fontWeight: '500',
  },
  categoryTabs: {
    paddingLeft: 16,
    marginBottom: 16,
  },
  categoryTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  activeCategoryTab: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  categoryTabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  activeCategoryTabText: {
    color: '#fff',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    margin: 20,
    maxHeight: '80%',
    width: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 8,
  },
  productDetailImageContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  productDetailImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
  },
  placeholderImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    marginTop: 8,
    color: '#ccc',
    fontSize: 14,
  },
  productDetailInfo: {
    marginBottom: 20,
  },
  productDetailName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  productDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  productDetailLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  productDetailPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  productDetailValue: {
    fontSize: 16,
    color: '#333',
  },
  productDetailDiscount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f44336',
  },
  descriptionContainer: {
    marginTop: 16,
  },
  productDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginTop: 8,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 16,
  },
  buyNowButton: {
    flex: 1,
    backgroundColor: '#FF9800',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  buyNowText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  addToCartButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  addToCartText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  favoriteButton: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  favoriteButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
  },
  quantityModalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    margin: 20,
    maxWidth: 350,
    width: '90%',
  },
  quantityModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
  },
  productSummary: {
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  productSummaryName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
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
    marginBottom: 20,
    gap: 20,
  },
  quantityButton: {
    width: 40,
    height: 40,
    backgroundColor: '#4CAF50',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  quantityText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    minWidth: 40,
    textAlign: 'center',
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
  },
  subtotalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginBottom: 20,
  },
  subtotalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  subtotalAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  quantityModalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  proceedButton: {
    flex: 2,
    backgroundColor: '#FF6B35',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  proceedButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  // Recommendation Styles
  recommendationScrollContainer: {
    paddingHorizontal: 16,
  },
  recommendationProductsContainer: {
    flexDirection: 'row',
    gap: 16,
    paddingRight: 16,
  },
  recommendationProductItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    width: 140,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  recommendationProductImageContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    overflow: 'hidden',
  },
  recommendationProductImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  recommendationProductName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 4,
    minHeight: 32,
  },
  recommendationProductPrice: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: 4,
  },
  recommendationProductRating: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 2,
  },
  recommendationRatingText: {
    fontSize: 10,
    color: '#666',
    marginLeft: 4,
    fontWeight: '500',
  },
  noRatingText: {
    fontSize: 10,
    color: '#999',
    marginBottom: 8,
    fontStyle: 'italic',
  },
  recommendationAddToCartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#4CAF50',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
    gap: 4,
  },
  recommendationAddToCartText: {
    fontSize: 10,
    color: '#4CAF50',
    fontWeight: '600',
  },
  // Reviews Section Styles
  reviewsSection: {
    marginTop: 20,
    paddingTop: 20,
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
  detailsHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#4CAF50', 
    paddingTop: 8, 
    paddingBottom: 12, 
    paddingHorizontal: 12, 
    elevation: 4, 
    shadowColor: '#000', 
    shadowOpacity: 0.1, 
    shadowRadius: 6, 
    shadowOffset: { width: 0, height: 2 } 
  },
  detailsHeaderText: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#fff', 
    flex: 1, 
    textAlign: 'center', 
    marginRight: 32 
  },
  backButton: { 
    padding: 8, 
    marginRight: 8 
  },
  detailsCardShopee: {
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
  },
  detailsRowShopee: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  detailsDiscount: { 
    backgroundColor: '#FFF3E0', 
    borderRadius: 6, 
    alignSelf: 'flex-start', 
    paddingHorizontal: 10, 
    paddingVertical: 2, 
    marginBottom: 8 
  },
  detailsDiscountText: { 
    color: '#FF9800', 
    fontWeight: 'bold', 
    fontSize: 14 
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
  buyNowBtn: {
    flex: 1,
    backgroundColor: '#FF5722',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    marginLeft: 6,
    flexDirection: 'row',
  },
  cartSuccessModal: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
    width: 320,
  },
  successIconContainer: {
    backgroundColor: '#E8F5E9',
    borderRadius: 60,
    padding: 22,
    marginBottom: 20,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2E3A59',
    marginBottom: 10,
    textAlign: 'center',
  },
  cartSuccessMessage: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  outOfStockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  outOfStockText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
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
