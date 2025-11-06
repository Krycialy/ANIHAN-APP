import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import { readAsStringAsync } from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, FlatList, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { useDailyCoins } from '../hooks/useDailyCoins';
import { encryptText } from '../lib/encryptionUtils';
import { supabase } from '../lib/supabase';

interface CartItem {
  id: string;
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  category: string;
  description: string;
  discount: number | null;
  image_url: string;
  user_email: string;
}

interface Voucher {
  id: number;
  created_at: string;
  voucher_type: string | null;
  voucher_name: string | null;
  stocks: number | null;
  date_end: string | null;
  file: string | null;
  minimum_spent: number | null;
  code: string | null;
}

interface UserVoucher {
  id: string;
  voucher_id: number;
  user_id: string;
  used_at: string | null;
  voucher: Voucher;
}

const CheckoutScreen = () => {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

  const router = useRouter();
  const route = useRoute<any>();
  const params = route.params || {};
  
  // Handle both cart checkout and direct "Buy Now" checkout
  const isBuyNow = params.buyNow === true;
  const items: CartItem[] = Array.isArray(params.items) ? params.items : [];
  const total: number = typeof params.total === 'number' ? params.total : 0;
  const address: string = params.address || '';
  const fullName: string = params.fullName || '';
  const phone: string = params.phone || '';
  
  // Buy Now specific parameters
  const productId: string = params.productId || '';
  const buyNowQuantity: number = params.quantity || 1;
  const buyNowSubtotal: string = params.subtotal || '0';
  
  const [message, setMessage] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'pickup' | 'emoney'>('cod');
  const [voucher, setVoucher] = useState('');
  const [useCoins, setUseCoins] = useState(false);
  const [allSameSeller, setAllSameSeller] = useState(false);
  const [checkingSeller, setCheckingSeller] = useState(true);
  const [emoneyImage, setEmoneyImage] = useState<string | null>(null);
  const [emoneyUploading, setEmoneyUploading] = useState(false);
  const [buyNowProduct, setBuyNowProduct] = useState<any>(null);
  
  // Voucher-related states
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [myVouchers, setMyVouchers] = useState<UserVoucher[]>([]);
  const [selectedVoucher, setSelectedVoucher] = useState<UserVoucher | null>(null);
  const [voucherLoading, setVoucherLoading] = useState(false);
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [userProfileData, setUserProfileData] = useState<any>(null);
  
  // Location and shipping related states
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [storeLocations, setStoreLocations] = useState<{ [userId: string]: { latitude: number; longitude: number } }>({});
  const [locationLoading, setLocationLoading] = useState(true);
  
  // Get user's coin balance
  const { coinsData, loading: coinsLoading } = useDailyCoins();
  
  // Alert modal states
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertAction, setAlertAction] = useState<(() => void) | null>(null);
  const [isProcessingOrder, setIsProcessingOrder] = useState(false);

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
  
  // Calculate distance between two coordinates using Haversine formula
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c; // Distance in kilometers
  };

  // Calculate shipping fee based on distance
  const calculateShippingFee = (distance: number): number => {
    if (distance <= 5) return 55;
    if (distance <= 10) return 60;
    if (distance <= 15) return 70;
    return 80; // 16km and above
  };

  // Get user's stored location from database
  const getUserLocation = async () => {
    try {
      const currentUserStr = await AsyncStorage.getItem('currentUser');
      if (!currentUserStr) {
        setLocationLoading(false);
        return;
      }

      const currentUser = JSON.parse(currentUserStr);
      
      // Fetch user's stored location from database
      const { data: userData, error } = await supabase
        .from('users')
        .select('latitude, longitude')
        .eq('id', currentUser.id)
        .single();

      if (error) {
        console.error('Error fetching user location:', error);
        setLocationLoading(false);
        return;
      }

      // Set user location if both coordinates exist
      if (userData && userData.latitude && userData.longitude) {
        setUserLocation({
          latitude: userData.latitude,
          longitude: userData.longitude
        });
      }
    } catch (error) {
      console.error('Error getting user location:', error);
    } finally {
      setLocationLoading(false);
    }
  };

  // Fetch store locations for all sellers in the order
  const fetchStoreLocations = useCallback(async () => {
    try {
      let userIds: string[] = [];
      
      if (isBuyNow && buyNowProduct) {
        // For Buy Now scenario
        userIds = [buyNowProduct.user_id];
      } else {
        // For cart scenario - get unique user IDs (sellers)
        const productIds = items.map(item => item.product_id);
        const { data: products, error } = await supabase
          .from('my_products')
          .select('user_id')
          .in('id', productIds);
        
        if (error || !products) {
          return;
        }
        
        userIds = [...new Set(products.map(p => p.user_id))];
      }

      // Fetch store locations using user_id field (not id field)
      const { data: stores, error } = await supabase
        .from('store-owner')
        .select('user_id, latitude, longitude')
        .in('user_id', userIds);

      if (error) {
        return;
      }

      const locations: { [userId: string]: { latitude: number; longitude: number } } = {};
      stores.forEach(store => {
        if (store.latitude && store.longitude) {
          locations[store.user_id] = {
            latitude: parseFloat(store.latitude),
            longitude: parseFloat(store.longitude)
          };
        }
      });

      setStoreLocations(locations);
    } catch (error) {
      console.error('Error fetching store locations:', error);
    }
  }, [isBuyNow, buyNowProduct, items]);
  
  const pickEmoneyImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      showAlert('Permission required', 'Permission to access media library is required!');
      return;
    }
    
    setEmoneyUploading(true);
    
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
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
          setEmoneyImage(imageDataUri);
          
        } else {
          showAlert('Error', 'Failed to process image. Please try again.');
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      showAlert('Error', 'Failed to pick image. Please try again.');
    } finally {
      setEmoneyUploading(false);
    }
  };

  const clearEmoneyImage = () => {
    setEmoneyImage(null);
  };

  // Fetch product details for Buy Now scenario
  useEffect(() => {
    const fetchBuyNowProduct = async () => {
      if (isBuyNow && productId) {
        try {
          const { data, error } = await supabase
            .from('my_products')
            .select('*')
            .eq('id', productId)
            .single();
          
          if (error) {
            console.error('Error fetching product:', error);
            showAlert('Error', 'Failed to load product details');
            return;
          }
          
          setBuyNowProduct(data);
        } catch (error) {
          console.error('Error:', error);
          showAlert('Error', 'An unexpected error occurred');
        }
      }
    };
    
    fetchBuyNowProduct();
  }, [isBuyNow, productId]);

  // Load user's vouchers
  useEffect(() => {
    loadUserVouchers();
    loadUserProfileData();
  }, []);

  const loadUserProfileData = async () => {
    try {
      const currentUserStr = await AsyncStorage.getItem('currentUser');
      if (!currentUserStr) return;
      
      const currentUser = JSON.parse(currentUserStr);
      
      // Fetch complete user data from database including address
      const { data: userData, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', currentUser.id)
        .single();
        
      if (error) {
        console.error('Error loading user profile:', error);
        return;
      }
      
      if (userData) {
        setUserProfileData(userData);
      }
    } catch (error) {
      console.error('Error loading user profile data:', error);
    }
  };

  const loadUserVouchers = async () => {
    try {
      const currentUserStr = await AsyncStorage.getItem('currentUser');
      if (!currentUserStr) return;
      
      const currentUser = JSON.parse(currentUserStr);
      setVoucherLoading(true);

      // Get user's claimed vouchers (include both used and unused)
      const { data: userVoucherData, error } = await supabase
        .from('user_vouchers')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading user vouchers:', error);
        return;
      }

      if (userVoucherData && userVoucherData.length > 0) {
        const voucherIds = userVoucherData.map((uv: any) => uv.voucher_id);
        
        // Get voucher details and filter out expired ones
        const today = new Date().toISOString().split('T')[0];
        const { data: vouchersData, error: vouchersError } = await supabase
          .from('vouchers')
          .select('*')
          .in('id', voucherIds)
          .gte('date_end', today); // Only non-expired vouchers

        if (vouchersError) {
          console.error('Error loading voucher details:', vouchersError);
          return;
        }

        // Combine data and filter based on voucher type
        const combinedData = userVoucherData.map((userVoucher: any) => {
          const voucherDetail = vouchersData?.find((v: any) => v.id === userVoucher.voucher_id);
          return {
            ...userVoucher,
            voucher: voucherDetail || null
          };
        }).filter((item: any) => {
          if (!item.voucher) return false;
          
          // Free shipping vouchers are always available (reusable)
          const isFreeShipping = item.voucher.voucher_type?.toLowerCase().includes('free shipping') || false;
          if (isFreeShipping) return true;
          
          // Discount vouchers are only available if not used
          return !item.used_at;
        });

        setMyVouchers(combinedData);
      }
    } catch (error) {
      console.error('Error loading vouchers:', error);
    } finally {
      setVoucherLoading(false);
    }
  };

  const calculateVoucherDiscount = (voucher: Voucher, orderAmount: number, withShipping: boolean = false, currentSubtotal?: number) => {
    if (!voucher) return 0;
    
    // Use passed subtotal or fallback to component state
    const checkSubtotal = currentSubtotal !== undefined ? currentSubtotal : subtotal;
    
    // Check minimum spent requirement against subtotal only
    if (voucher.minimum_spent && checkSubtotal < voucher.minimum_spent) {
      return 0;
    }

    // Extract discount from voucher_type (assuming format like "20% OFF" or "₱50 OFF")
    const voucherType = voucher.voucher_type || '';
    
    if (voucherType.includes('%')) {
      // Percentage discount applies to orderAmount (subtotal) only, NOT shipping
      // Extract percentage number from strings like "5% OFF", "20% Discount", "50% OFF", etc.
      const match = voucherType.match(/(\d+(?:\.\d+)?)/);
      const percentage = match ? parseFloat(match[0]) : 0;
      // Convert percentage to decimal (5% = 0.05, 20% = 0.20, etc.)
      const discountAmount = orderAmount * (percentage / 100);
      return discountAmount;
    } else if (voucherType.includes('₱')) {
      // Fixed amount discount applies to subtotal only
      const amount = parseFloat(voucherType.replace(/[^0-9.]/g, ''));
      return Math.min(amount, orderAmount); // Don't exceed order amount
    }
    
    return 0;
  };

  const selectVoucher = (userVoucher: UserVoucher) => {
    if (userVoucher.voucher.minimum_spent && subtotal < userVoucher.voucher.minimum_spent) {
      showAlert(
        'Minimum Order Not Met',
        `This voucher requires a minimum order of ₱${userVoucher.voucher.minimum_spent.toFixed(2)}`
      );
      return;
    }

    setSelectedVoucher(userVoucher);
    setVoucher(userVoucher.voucher.code || '');
    setShowVoucherModal(false);
  };

  const clearVoucher = () => {
    setSelectedVoucher(null);
    setVoucherDiscount(0);
    setVoucher('');
  };

  const applyVoucherCode = async () => {
    if (!voucher || voucher.trim() === '') {
      showAlert('Invalid Code', 'Please enter a voucher code.');
      return;
    }

    try {
      const currentUserStr = await AsyncStorage.getItem('currentUser');
      if (!currentUserStr) {
        showAlert('Error', 'You must be logged in to use vouchers.');
        return;
      }
      
      const currentUser = JSON.parse(currentUserStr);
      setVoucherLoading(true);

      // Search for the voucher by code
      const today = new Date().toISOString().split('T')[0];
      const { data: voucherData, error: voucherError } = await supabase
        .from('vouchers')
        .select('*')
        .eq('code', voucher.trim().toUpperCase())
        .gte('date_end', today) // Not expired
        .maybeSingle();

      if (voucherError || !voucherData) {
        showAlert('Invalid Code', 'This voucher code is invalid or has expired.');
        setVoucherLoading(false);
        return;
      }

      // Check if user has claimed this voucher
      const { data: userVoucherData, error: userVoucherError } = await supabase
        .from('user_vouchers')
        .select('*')
        .eq('user_id', currentUser.id)
        .eq('voucher_id', voucherData.id)
        .maybeSingle();

      if (userVoucherError) {
        console.error('Error checking user voucher:', userVoucherError);
        showAlert('Error', 'Failed to verify voucher. Please try again.');
        setVoucherLoading(false);
        return;
      }

      if (!userVoucherData) {
        showAlert('Voucher Not Claimed', 'You need to claim this voucher first from the Vouchers page.');
        setVoucherLoading(false);
        return;
      }

      // Check if voucher is a discount type (not free shipping) and already used
      const isFreeShipping = voucherData.voucher_type?.toLowerCase().includes('free shipping') || false;
      const isDiscountVoucher = !isFreeShipping;
      
      if (isDiscountVoucher && userVoucherData.used_at) {
        showAlert('Voucher Already Used', 'This discount voucher has already been used and cannot be reused.');
        setVoucherLoading(false);
        return;
      }

      // Check minimum spent requirement
      if (voucherData.minimum_spent && subtotal < voucherData.minimum_spent) {
        showAlert(
          'Minimum Order Not Met',
          `This voucher requires a minimum order of ₱${voucherData.minimum_spent.toFixed(2)}`
        );
        setVoucherLoading(false);
        return;
      }

      // Apply the voucher
      const userVoucher: UserVoucher = {
        id: userVoucherData.id,
        voucher_id: userVoucherData.voucher_id,
        user_id: userVoucherData.user_id,
        used_at: userVoucherData.used_at,
        voucher: voucherData
      };

      setSelectedVoucher(userVoucher);
      showAlert('Success', `Voucher "${voucherData.voucher_name}" applied successfully!`);
      setVoucherLoading(false);
    } catch (error) {
      console.error('Error applying voucher:', error);
      showAlert('Error', 'Failed to apply voucher. Please try again.');
      setVoucherLoading(false);
    }
  };

  useEffect(() => {
    const checkSameSeller = async () => {
      // For Buy Now scenario, always allow e-money since it's a single seller
      if (isBuyNow && buyNowProduct) {
        setAllSameSeller(true);
        setCheckingSeller(false);
        return;
      }
      
      // For cart scenario
      if (!items || items.length === 0) {
        setAllSameSeller(false);
        setCheckingSeller(false);
        return;
      }

      const productIds = items.map(item => item.product_id);

      const { data, error } = await supabase
        .from('my_products')
        .select('id, user_id')
        .in('id', productIds);
      if (error || !data || data.length !== items.length) {
        setAllSameSeller(false);
        setCheckingSeller(false);
        return;
      }
      const userIds = data.map(row => row.user_id);
      const firstUserId = userIds[0];
      const same = userIds.every(uid => uid === firstUserId);
      setAllSameSeller(same);
      setCheckingSeller(false);
    };
    setCheckingSeller(true);
    checkSameSeller();
  }, [items, isBuyNow, buyNowProduct]);

  // Initialize location data
  useEffect(() => {
    const initializeLocation = async () => {
      await Promise.all([
        getUserLocation(),
        fetchStoreLocations()
      ]);
    };
    
    initializeLocation();
  }, [fetchStoreLocations]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });

    return () => backHandler.remove();
  }, [router]);

  // Calculate subtotal based on scenario
  const subtotal = isBuyNow ? parseFloat(buyNowSubtotal) : total;
  
  // Calculate shipping fee - free if Pick Up or Free Shipping voucher is applied
  const shipping = useMemo(() => {
    // Free shipping for pickup or free shipping voucher
    if (paymentMethod === 'pickup' || selectedVoucher?.voucher.voucher_type?.toLowerCase().includes('free shipping')) {
      return 0;
    }

    // If no location data available, use base fee
    if (!userLocation || Object.keys(storeLocations).length === 0) {
      return 55.0; // Default base fee
    }

    // Calculate shipping based on distance to stores
    let maxDistance = 0;
    
    if (isBuyNow && buyNowProduct) {
      // For Buy Now scenario - single store
      const storeLocation = storeLocations[buyNowProduct.user_id];
      if (storeLocation) {
        const distance = calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          storeLocation.latitude,
          storeLocation.longitude
        );
        maxDistance = distance;
      }
    } else {
      // For cart scenario - multiple stores, use the farthest store
      Object.keys(storeLocations).forEach(userId => {
        const storeLocation = storeLocations[userId];
        if (storeLocation) {
          const distance = calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            storeLocation.latitude,
            storeLocation.longitude
          );
          maxDistance = Math.max(maxDistance, distance);
        }
      });
    }

    const calculatedFee = calculateShippingFee(maxDistance);
    return calculatedFee;
  }, [paymentMethod, selectedVoucher, userLocation, storeLocations, items, isBuyNow, buyNowProduct]);
  
  // Calculate initial bag total (subtotal + shipping)
  const initialBagTotal = subtotal + shipping;
  
  // Calculate voucher discount - apply to subtotal only (shipping is excluded from discount)
  let voucherDiscountAmount = 0;
  if (selectedVoucher) {
    const voucherType = selectedVoucher.voucher.voucher_type || '';
    
    if (voucherType.includes('%')) {
      // Percentage discount applies to subtotal only (not shipping)
      // Extract percentage number from strings like "5% OFF", "20% Discount", "50% OFF", etc.
      const match = voucherType.match(/(\d+(?:\.\d+)?)/);
      const percentage = match ? parseFloat(match[0]) : 0;
      // Convert percentage to decimal (5% = 0.05, 20% = 0.20, etc.)
      voucherDiscountAmount = subtotal * (percentage / 100);
    } else if (voucherType.includes('₱')) {
      // Fixed amount discount applies to subtotal only
      const amount = parseFloat(voucherType.replace(/[^0-9.]/g, ''));
      voucherDiscountAmount = Math.min(amount, subtotal); // Don't exceed subtotal
    }
  }
  
  // Apply voucher discount to bag total
  const bagTotalAfterVoucher = initialBagTotal - voucherDiscountAmount;
  
  // Calculate coin deduction (1 coin = ₱1, max deduction is user's available coins)
  const availableCoins = coinsData?.total_coins || 0;
  const maxCoinDeduction = Math.min(availableCoins, bagTotalAfterVoucher); // Can't deduct more than bag total after voucher
  const coinDeduction = useCoins ? maxCoinDeduction : 0;
  
  // Apply coin deduction
  const bagTotal = bagTotalAfterVoucher - coinDeduction;
  
  // Calculate final subtotal for display (bag total minus shipping)
  const finalSubtotal = bagTotal - shipping;

  const handlePlaceOrder = async () => {
    // Prevent double submission
    if (isProcessingOrder) {
      console.log('Order already being processed, ignoring duplicate request');
      return;
    }

    try {
      setIsProcessingOrder(true);
      
      // Check if we have items for cart checkout or product for buy now
      if (!isBuyNow && (!items || items.length === 0)) {
        showAlert("No items", "Your cart is empty.");
        setIsProcessingOrder(false);
        return;
      }
      
      if (isBuyNow && (!buyNowProduct || !productId)) {
        showAlert("Error", "Product information is missing.");
        setIsProcessingOrder(false);
        return;
      }

      const currentUserStr = await AsyncStorage.getItem('currentUser');
      if (!currentUserStr) {
        showAlert("Error", "You must be logged in to place an order.");
        setIsProcessingOrder(false);
        return;
      }
      const currentUser = JSON.parse(currentUserStr);
      if (!currentUser.id) {
        showAlert("Error", "User info missing. Please log in again.");
        setIsProcessingOrder(false);
        return;
      }

      // Validate e-money payment has image
      if (paymentMethod === 'emoney' && !emoneyImage) {
        showAlert("Payment Proof Required", "Please upload your e-money payment proof before placing the order.");
        return;
      }

      // Encrypt the message before storing
      const encryptedMessage = message ? await encryptText(message) : '';

      // Use current user's information as the primary order details
      // But fallback to route params if available (for delivery address override)
      const orderData = {
        user_id: currentUser.id,
        subtotal: finalSubtotal, // Use final subtotal after coin deduction
        shipping,
        total: bagTotal,
        payment_method: paymentMethod,
        message: encryptedMessage,
        voucher,
        use_coins: useCoins,
        // coins_used: coinDeduction, // Temporarily commented out until DB column is added
        status: "pending",
        fullName: fullName || currentUser.fullName || userProfileData?.full_name || 'Unknown User', // Delivery recipient name
        address: address || (userProfileData?.address || userProfileData?.barangay || userProfileData?.municipality 
          ? `${userProfileData?.address ? userProfileData.address + ', ' : ''}${userProfileData?.barangay ? userProfileData.barangay + ', ' : ''}${userProfileData?.municipality || ''}`
          : currentUser.address || 'No address provided'), // Delivery address - use combined address format
        phone: phone || currentUser.phoneNumber || userProfileData?.phone_number || 'No phone provided', // Delivery contact
        image: paymentMethod === 'emoney' ? emoneyImage : null, // Save base64 image for e-money payments
      };

      

      const { data: orderInsertData, error: insertError } = await supabase
        .from("orders")
        .insert([orderData])
        .select('id')
        .single();

      if (insertError || !orderInsertData) {
        console.error(insertError);
        showAlert("Error", "Failed to place order. Please try again.");
        setIsProcessingOrder(false);
        return;
      }

      // Create order items based on scenario
      const orderItems = isBuyNow 
        ? [{
            order_id: orderInsertData.id,
            product_id: productId,
            quantity: buyNowQuantity,
            price: buyNowProduct?.price ? parseFloat(buyNowProduct.price) : 0,
          }]
        : items.map(i => ({
            order_id: orderInsertData.id,
            product_id: i.product_id, 
            quantity: i.quantity,
            price: i.price,
          }));

      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      for (const item of orderItems) {
        if (!uuidRegex.test(item.product_id)) {
          showAlert("Error", `Product ID ${item.product_id} is not a valid uuid.`);
          setIsProcessingOrder(false);
          return;
        }
      }

      const { error: orderItemsError } = await supabase
        .from('order_items')
        .insert(orderItems);

      if (orderItemsError) {
        console.error(orderItemsError);
        showAlert("Error", "Order placed but failed to save items.");
        setIsProcessingOrder(false);
        return;
      }

      // Deduct quantities from my_products for each ordered item
      for (const item of orderItems) {
        try {
          // Get current product quantity
          const { data: productData, error: fetchError } = await supabase
            .from('my_products')
            .select('quantity')
            .eq('id', item.product_id)
            .single();

          if (fetchError) {
            console.error('Error fetching product quantity:', fetchError);
            continue; // Skip this item but continue processing others
          }

          if (productData) {
            const currentStock = parseInt(productData.quantity);
            const orderedQty = item.quantity;
            
            // Calculate new quantity (don't go below 0)
            const newQuantity = Math.max(0, currentStock - orderedQty);
            
            // Update the product quantity
            const { error: updateError } = await supabase
              .from('my_products')
              .update({ quantity: newQuantity.toString() })
              .eq('id', item.product_id);

            if (updateError) {
              console.error('Error updating product quantity:', updateError);
              // Don't fail the order, just log the error
            } else {
              console.log(`Updated product ${item.product_id}: ${currentStock} -> ${newQuantity}`);
            }
          }
        } catch (quantityErr) {
          console.error('Quantity deduction error:', quantityErr);
          // Don't fail the order, just log the error
        }
      }

      // Deduct coins if used
      if (useCoins && coinDeduction > 0) {
        try {
          // First, get the current coin balance
          const { data: coinData, error: fetchError } = await supabase
            .from('daily_coins')
            .select('total_coins')
            .eq('user_id', currentUser.id)
            .single();

          if (fetchError) {
            console.error('Error fetching coin balance:', fetchError);
            showAlert("Warning", "Order placed successfully but failed to deduct coins. Please contact support.");
          } else if (coinData) {
            const currentBalance = coinData.total_coins;
            const newBalance = Math.max(0, currentBalance - coinDeduction);

            // Update the coin balance
            const { error: updateError } = await supabase
              .from('daily_coins')
              .update({ total_coins: newBalance })
              .eq('user_id', currentUser.id);

            if (updateError) {
              console.error('Coin deduction error:', updateError);
              showAlert("Warning", "Order placed successfully but failed to deduct coins. Please contact support.");
            } else {
              // Log the transaction
              await supabase
                .from('coin_transactions')
                .insert([{
                  user_id: currentUser.id,
                  transaction_type: 'deduction',
                  amount: -coinDeduction,
                  balance_before: currentBalance,
                  balance_after: newBalance,
                  description: `Order payment for Order #${orderInsertData.id}`
                }]);
            }
          }
        } catch (coinErr) {
          console.error('Coin deduction error:', coinErr);
          // Don't fail the order, just log the error
        }
      }

      // Mark voucher as used if one was applied (only for discount vouchers, not free shipping)
      if (selectedVoucher) {
        try {
          const isFreeShipping = selectedVoucher.voucher.voucher_type?.toLowerCase().includes('free shipping') || false;
          
          // Only mark as used if it's a discount voucher (not free shipping)
          if (!isFreeShipping) {
            const { error: voucherError } = await supabase
              .from('user_vouchers')
              .update({ used_at: new Date().toISOString() })
              .eq('id', selectedVoucher.id);

            if (voucherError) {
              console.error('Voucher usage error:', voucherError);
              // Don't fail the order, just log the error
            }
          }
        } catch (voucherErr) {
          console.error('Voucher usage error:', voucherErr);
          // Don't fail the order, just log the error
        }
      }

      // Only delete cart items if this is a cart checkout (not Buy Now)
      if (!isBuyNow) {
        const { error: deleteCartError } = await supabase
          .from('add_to_cart')
          .delete()
          .eq('user_id', currentUser.id);
        if (deleteCartError) {
          console.error(deleteCartError);
        }
      }

      router.push({
        pathname: '/checkout-confirmation',
        params: {
          orderId: orderInsertData.id,
          subtotal: subtotal.toString(),
          finalSubtotal: finalSubtotal.toString(),
          shipping: shipping.toString(),
          total: bagTotal.toString(),
          coinsUsed: coinDeduction.toString(),
          voucherType: selectedVoucher?.voucher.voucher_type || '',
          voucherDiscount: voucherDiscountAmount.toString(),
        },
      });
      
      // Reset processing state after successful navigation
      setIsProcessingOrder(false);
    } catch (err) {
      console.error(err);
      showAlert("Error", "Something went wrong.");
      setIsProcessingOrder(false);
    }
  };

  const renderItem = ({ item }: { item: CartItem }) => (
    <View style={styles.cartItem}>
      {item.image_url ? (
        <Image source={{ uri: item.image_url }} style={styles.itemImage} />
      ) : (
        <View style={styles.itemPlaceholder}>
          <FontAwesome5 name="box" size={24} color="#bbb" />
        </View>
      )}
      <View style={styles.itemDetails}>
        <Text style={styles.itemName}>{item.name}</Text>
        {item.discount && item.discount > 0 && (
          <Text style={[styles.itemQty, { color: '#E53935', fontWeight: '600' }]}>
            {`${item.discount}% OFF`}
          </Text>
        )}
        <Text style={styles.itemQty}>{`Qty: ${item.quantity}`}</Text>
      </View>
      {item.discount && item.discount > 0 ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.itemPrice, { textDecorationLine: 'line-through', color: '#999', fontSize: 12 }]}>
            {`₱${item.price.toFixed(2)}`}
          </Text>
          <Text style={styles.itemPrice}>
            {`₱${(item.price * (1 - item.discount / 100)).toFixed(2)}`}
          </Text>
        </View>
      ) : (
        <Text style={styles.itemPrice}>{`₱${item.price.toFixed(2)}`}</Text>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <AppHeader title="Checkout" showBackButton={true} />
      <ScrollView contentContainerStyle={styles.scrollContent}>

        <View style={styles.addressCard}>
          <View style={{ marginRight: 14, marginTop: 2 }}>
            <FontAwesome5 name="map-marker-alt" size={22} color="#4CAF50" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: 'bold', fontSize: 15, color: '#222', marginBottom: 3, letterSpacing: 0.2 }}>Delivery Address</Text>
            <Text style={{ color: '#444', fontSize: 14, lineHeight: 20 }} numberOfLines={3} ellipsizeMode="tail">
              {address || (userProfileData?.address || userProfileData?.barangay || userProfileData?.municipality 
                ? `${userProfileData?.address ? userProfileData.address + ', ' : ''}${userProfileData?.barangay ? userProfileData.barangay + ', ' : ''}${userProfileData?.municipality || ''}`
                : 'No address provided.')}
            </Text>
            <Text style={{ color: '#666', fontSize: 13, marginTop: 6 }}>
              {fullName ? `Recipient: ${fullName}` : userProfileData?.full_name ? `Recipient: ${userProfileData.full_name}` : 'Recipient: -'}
            </Text>
            <Text style={{ color: '#666', fontSize: 13, marginTop: 2 }}>
              {phone ? `Phone: ${phone}` : userProfileData?.phone_number ? `Phone: ${userProfileData.phone_number}` : 'Phone: -'}
            </Text>
          </View>
        </View>

        <View style={styles.itemsSection}>
          <Text style={styles.itemsTitle}>Items to Checkout</Text>
          {isBuyNow ? (
            // Show Buy Now product
            buyNowProduct ? (
              <View style={styles.cartItem}>
                {buyNowProduct.image_url ? (
                  <Image source={{ uri: buyNowProduct.image_url }} style={styles.itemImage} />
                ) : (
                  <View style={styles.itemPlaceholder}>
                    <FontAwesome5 name="box" size={24} color="#bbb" />
                  </View>
                )}
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{buyNowProduct.name}</Text>
                  {buyNowProduct.discount && parseFloat(buyNowProduct.discount) > 0 ? (
                    <>
                      <Text style={styles.itemQuantity}>{`Discount: ${String(buyNowProduct.discount)}%`}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                        <Text style={[styles.itemPrice, { textDecorationLine: 'line-through', color: '#999', fontSize: 13, marginRight: 6 }]}>
                          {`₱${parseFloat(String(buyNowProduct.price)).toFixed(2)}`}
                        </Text>
                        <Text style={styles.itemPrice}>
                          {`₱${(parseFloat(String(buyNowProduct.price)) * (1 - parseFloat(String(buyNowProduct.discount)) / 100)).toFixed(2)}`}
                        </Text>
                      </View>
                    </>
                  ) : (
                    <Text style={styles.itemPrice}>{`₱${String(buyNowProduct.price)}`}</Text>
                  )}
                  <Text style={styles.itemQuantity}>{`Quantity: ${buyNowQuantity}`}</Text>
                  <Text style={styles.itemSubtotal}>{`Subtotal: ₱${buyNowSubtotal}`}</Text>
                </View>
              </View>
            ) : (
              <Text style={styles.noItemsText}>Loading product...</Text>
            )
          ) : (
            // Show cart items
            items.length === 0 ? (
              <Text style={styles.noItemsText}>No items selected.</Text>
            ) : (
              <FlatList
                data={items}
                keyExtractor={(item) => item.id}
                renderItem={renderItem}
                scrollEnabled={false}
              />
            )
          )}
        </View>

        <Text style={styles.sectionTitle}>Payment Method</Text>
        <View style={styles.paymentRow}>
          <FontAwesome5 name="money-bill-wave" size={20} color="#4CAF50" style={styles.iconMargin} />
          <Text style={styles.paymentLabel}>Cash on Delivery</Text>
          <TouchableOpacity style={styles.radioBtn} onPress={() => setPaymentMethod('cod')}>
            <View style={[styles.radioOuter, paymentMethod === 'cod' && styles.radioOuterActive]}>
              {paymentMethod === 'cod' && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.paymentRow}>
          <FontAwesome5 name="store" size={20} color="#4CAF50" style={styles.iconMargin} />
          <Text style={styles.paymentLabel}>Pick Up</Text>
          <TouchableOpacity style={styles.radioBtn} onPress={() => setPaymentMethod('pickup')}>
            <View style={[styles.radioOuter, paymentMethod === 'pickup' && styles.radioOuterActive]}>
              {paymentMethod === 'pickup' && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>
        </View>

        {checkingSeller ? (
          <ActivityIndicator size="small" color="#9C27B0" style={{ marginVertical: 8 }} />
        ) : allSameSeller && (
          <>
            <View style={styles.paymentRow}>
              <FontAwesome5 name="credit-card" size={20} color="#9C27B0" style={styles.iconMargin} />
              <Text style={styles.paymentLabel}>E-Money</Text>
              <TouchableOpacity style={styles.radioBtn} onPress={() => setPaymentMethod('emoney')}>
                <View style={[styles.radioOuter, paymentMethod === 'emoney' && styles.radioOuterActive, { borderColor: '#9C27B0' }]}> 
                  {paymentMethod === 'emoney' && <View style={[styles.radioInner, { backgroundColor: '#9C27B0' }]} />}
                </View>
              </TouchableOpacity>
            </View>
            {paymentMethod === 'emoney' && (
              <View style={styles.emoneyProofBox}>
                <Text style={styles.emoneyProofTitle}>Upload E-Money Payment Proof</Text>
                <Text style={styles.emoneyProofDesc}>Please upload a screenshot or photo of your E-Money payment/transaction receipt.</Text>
                
                {emoneyUploading ? (
                  <View style={styles.uploadingContainer}>
                    <ActivityIndicator size="large" color="#9C27B0" />
                    <Text style={styles.uploadingText}>Processing image...</Text>
                  </View>
                ) : emoneyImage ? (
                  <View style={{ alignItems: 'center' }}>
                    <TouchableOpacity onPress={pickEmoneyImage} style={{ alignItems: 'center' }}>
                      <Image source={{ uri: emoneyImage }} style={{ width: 180, height: 180, borderRadius: 12, marginBottom: 10 }} />
                      <Text style={{ color: '#4CAF50', fontWeight: 'bold', marginBottom: 8 }}>Change Photo</Text>
                    </TouchableOpacity>
                    <Text style={styles.imageStatusText}>✓ Payment proof uploaded</Text>
                    <TouchableOpacity onPress={clearEmoneyImage} style={styles.removeImageBtn}>
                      <FontAwesome5 name="trash" size={12} color="#E53935" style={{ marginRight: 4 }} />
                      <Text style={styles.removeImageText}>Remove Image</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity 
                    onPress={pickEmoneyImage} 
                    style={styles.emoneyProofBtn}
                    disabled={emoneyUploading}
                  >
                    <FontAwesome5 name="upload" size={18} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.emoneyProofBtnText}>Upload Photo</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        )}

        <View style={styles.voucherRow}>
          <FontAwesome5 name="ticket-alt" size={18} color="#E53935" style={styles.iconMarginSmall} />
          <View style={{ flex: 1 }}>
            <Text style={styles.voucherLabel}>Voucher & Code</Text>
            {selectedVoucher ? (
              <View style={styles.selectedVoucherContainer}>
                <Text style={styles.selectedVoucherText}>
                  {selectedVoucher.voucher.voucher_name} - {selectedVoucher.voucher.voucher_type}
                </Text>
                <Text style={styles.selectedVoucherDiscount}>
                  Discount: -₱{voucherDiscountAmount.toFixed(2)}
                </Text>
                <TouchableOpacity onPress={clearVoucher} style={styles.clearVoucherBtn}>
                  <Text style={styles.clearVoucherText}>Remove</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.voucherInputContainer}>
                <TextInput
                  style={styles.voucherInput}
                  placeholder="Enter voucher code"
                  value={voucher}
                  onChangeText={setVoucher}
                  autoCapitalize="characters"
                  editable={!voucherLoading}
                />
                <TouchableOpacity 
                  style={styles.applyVoucherBtn}
                  onPress={applyVoucherCode}
                  disabled={voucherLoading || !voucher || voucher.trim() === ''}
                >
                  {voucherLoading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <FontAwesome5 name="check" size={12} color="#fff" style={{ marginRight: 4 }} />
                      <Text style={styles.applyVoucherBtnText}>Apply</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
        
        {!selectedVoucher && (
          <TouchableOpacity 
            style={styles.myVouchersFullBtn}
            onPress={() => setShowVoucherModal(true)}
            disabled={voucherLoading}
          >
            <FontAwesome5 name="ticket-alt" size={16} color="#4CAF50" style={{ marginRight: 8 }} />
            <Text style={styles.myVouchersFullBtnText}>
              Or select from My Vouchers ({myVouchers.length})
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.coinsRow}>
          <FontAwesome5 name="coins" size={18} color="#FFD600" style={styles.iconMarginSmall} />
          <View style={{ flex: 1 }}>
            <Text style={styles.coinsLabel}>Use Coins</Text>
            <Text style={styles.coinsBalance}>
              {coinsLoading ? 'Loading...' : `Available: ${Number(availableCoins).toFixed(2)} coins`}
            </Text>
            {useCoins && coinDeduction > 0 && (
              <Text style={styles.coinsUsage}>
                Using: {Number(coinDeduction).toFixed(2)} coins (-₱{Number(coinDeduction).toFixed(2)})
              </Text>
            )}
            {useCoins && availableCoins <= 0 && (
              <Text style={styles.coinsError}>No coins available</Text>
            )}
          </View>
          <TouchableOpacity 
            onPress={() => {
              if (availableCoins <= 0) {
                showAlert('No Coins', 'You don\'t have any coins to use. Complete daily check-ins to earn coins!');
                return;
              }
              setUseCoins((v) => !v);
            }}
            disabled={coinsLoading}
          >
            <View style={[
              styles.toggleSwitch, 
              useCoins && styles.toggleSwitchActive,
              availableCoins <= 0 && styles.toggleSwitchDisabled
            ]}>
              <View style={[
                styles.toggleCircle, 
                useCoins && styles.toggleCircleActive,
                availableCoins <= 0 && styles.toggleCircleDisabled
              ]} />
            </View>
          </TouchableOpacity>
        </View>

        <TextInput
          style={styles.messageInput}
          placeholder="Leave a Message"
          placeholderTextColor="#999"
          value={message}
          onChangeText={setMessage}
          multiline
        />

        <View style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>₱{subtotal.toFixed(2)}</Text>
          </View>
          {selectedVoucher && voucherDiscountAmount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Voucher Discount</Text>
              <Text style={[styles.summaryValue, { color: '#E53935' }]}>-₱{voucherDiscountAmount.toFixed(2)}</Text>
            </View>
          )}
          {useCoins && coinDeduction > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Coins Discount</Text>
              <Text style={[styles.summaryValue, { color: '#FFD600' }]}>-₱{coinDeduction.toFixed(2)}</Text>
            </View>
          )}
          <View style={styles.summaryRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.summaryLabel}>Shipping</Text>
              {locationLoading && (
                <ActivityIndicator size="small" color="#4CAF50" style={{ marginLeft: 8 }} />
              )}
              {paymentMethod === 'pickup' && (
                <View style={styles.pickupBadge}>
                  <Text style={styles.pickupText}>PICK UP</Text>
                </View>
              )}
              {selectedVoucher?.voucher.voucher_type?.toLowerCase().includes('free shipping') && paymentMethod !== 'pickup' && (
                <View style={styles.freeShippingBadge}>
                  <Text style={styles.freeShippingText}>FREE</Text>
                </View>
              )}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[
                styles.summaryValue,
                shipping === 0 && styles.freeShippingValue
              ]}>
                ₱{shipping.toFixed(2)}
              </Text>
              {!locationLoading && userLocation && Object.keys(storeLocations).length > 0 && paymentMethod !== 'pickup' && !selectedVoucher?.voucher.voucher_type?.toLowerCase().includes('free shipping') && (
                <Text style={{ fontSize: 10, color: '#666', marginTop: 2 }}>
                  {'Distance-based fee'}
                </Text>
              )}
            </View>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Bag Total</Text>
            <Text style={styles.summaryValue}>
              ({isBuyNow ? 1 : items.length} items) ₱{bagTotal.toFixed(2)}
            </Text>
          </View>
        </View>

      </ScrollView>

      {/* Voucher Selection Modal */}
      <Modal
        visible={showVoucherModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowVoucherModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>My Vouchers</Text>
              <TouchableOpacity 
                onPress={() => setShowVoucherModal(false)}
                style={styles.modalCloseBtn}
              >
                <FontAwesome5 name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalContent}>
              {voucherLoading ? (
                <ActivityIndicator size="large" color="#4CAF50" style={{ marginVertical: 20 }} />
              ) : myVouchers.length === 0 ? (
                <View style={styles.emptyVoucherContainer}>
                  <FontAwesome5 name="ticket-alt" size={48} color="#ccc" />
                  <Text style={styles.emptyVoucherText}>No vouchers available</Text>
                  <Text style={styles.emptyVoucherSubText}>
                    Visit the vouchers page to claim some!
                  </Text>
                </View>
              ) : (
                <>
                  {myVouchers
                    .filter((userVoucher) => userVoucher?.voucher) // Filter out invalid vouchers first
                    .map((userVoucher) => {
                    const voucherType = userVoucher.voucher.voucher_type || '';
                    const isPercentageDiscount = voucherType.includes('%');
                    const isFreeShipping = voucherType.toLowerCase().includes('free shipping');
                    const currentSubtotal = isBuyNow ? parseFloat(buyNowSubtotal) : total;
                    const discount = calculateVoucherDiscount(userVoucher.voucher, currentSubtotal, isPercentageDiscount, currentSubtotal);
                    const canUse = !userVoucher.voucher.minimum_spent || currentSubtotal >= userVoucher.voucher.minimum_spent;
                    
                    return (
                      <TouchableOpacity
                        key={userVoucher.id}
                        style={[
                          styles.voucherModalItem,
                          !canUse && styles.voucherModalItemDisabled
                        ]}
                        onPress={() => canUse && selectVoucher(userVoucher)}
                        disabled={!canUse}
                      >
                        <View style={styles.voucherModalLeft}>
                          <Text style={styles.voucherModalDiscount}>
                            {voucherType || 'Discount'}
                          </Text>
                        </View>
                        <View style={styles.voucherModalRight}>
                          <Text style={styles.voucherModalName}>
                            {userVoucher.voucher.voucher_name || 'Voucher'}
                          </Text>
                          <Text style={styles.voucherModalCode}>
                            Code: {userVoucher.voucher.code || 'N/A'}
                          </Text>
                          {(userVoucher.voucher.minimum_spent && userVoucher.voucher.minimum_spent > 0) ? (
                            <Text style={styles.voucherModalMinOrder}>
                              Min. order: ₱{Number(userVoucher.voucher.minimum_spent).toFixed(2)}
                            </Text>
                          ) : null}
                          {canUse ? (
                            isFreeShipping ? (
                              <Text style={styles.voucherModalSavings}>
                                Free shipping will be applied
                              </Text>
                            ) : (
                              <Text style={styles.voucherModalSavings}>
                                You'll save: ₱{Number(discount).toFixed(2)}{isPercentageDiscount ? ' (applied to total)' : ''}
                              </Text>
                            )
                          ) : (
                            <Text style={styles.voucherModalCannotUse}>
                              Minimum order not met
                            </Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <View style={styles.footer}>
        <Text style={styles.totalText}>
          Total: <Text style={styles.totalValue}>₱{bagTotal.toFixed(2)}</Text>
        </Text>
        <TouchableOpacity 
          style={[styles.placeOrderBtn, isProcessingOrder && styles.placeOrderBtnDisabled]} 
          onPress={handlePlaceOrder}
          disabled={isProcessingOrder}
        >
          <Text style={styles.placeOrderText}>
            {isProcessingOrder ? 'PROCESSING...' : 'PLACE ORDER'}
          </Text>
          <FontAwesome5 name="shopping-cart" size={18} color="#fff" style={styles.iconMarginLeft} />
        </TouchableOpacity>
      </View>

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
    </View>
    
  );
};

const styles = StyleSheet.create({
  addressCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    elevation: 2,
    shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  container: { 
    flex: 1, 
    backgroundColor: '#F8F8F8' 
  },
  scrollContent: { 
    paddingBottom: 120 
  },
  itemsSection: { 
    paddingHorizontal: 16, 
    marginVertical: 10 
  },
  itemsTitle: { 
    fontWeight: 'bold', 
    fontSize: 16, 
    marginBottom: 10,
    marginTop: 10
  },
  noItemsText: { 
    color: '#888' 
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 8,
    elevation: 1,
  },
  itemImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: '#eee',
  },
  itemPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: '#eee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemDetails: { 
    flex: 1 
  },
  itemName: { 
    fontWeight: 'bold', 
    fontSize: 15 
  },
  itemQty: { 
    color: '#888', 
    fontSize: 13 
  },
  itemPrice: { 
    color: '#4CAF50', 
    fontWeight: 'bold', 
    fontSize: 15 
  },
  sectionTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#222',
    marginLeft: 16,
    marginTop: 8,
    marginBottom: 8,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 10,
    padding: 12,
    elevation: 1,
  },
  iconMargin: { 
    marginRight: 10 
  },
  iconMarginSmall: { 
    marginRight: 8 
  },
  iconMarginLeft: { 
    marginLeft: 8 
  },
  paymentLabel: { 
    flex: 1, 
    fontSize: 15, 
    color: '#222' 
  },
  radioBtn: { 
    marginLeft: 10 
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  radioOuterActive: { 
    borderColor: '#4CAF50' 
  },
  radioInner: { 
    width: 12, 
    height: 12, 
    borderRadius: 6, 
    backgroundColor: '#4CAF50' 
  },

  voucherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    elevation: 1,
  },
  voucherLabel: { 
    fontWeight: 'bold', 
    fontSize: 15, 
    marginRight: 6 
  },
  voucherInput: {
    flex: 1,
    fontSize: 14,
    backgroundColor: '#F7F7F7',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    color: '#000',
  },

  coinsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    elevation: 1,
  },
  coinsLabel: { 
    flex: 1, 
    fontSize: 15, 
    color: '#222' 
  },
  toggleSwitch: {
    width: 40,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#eee',
    justifyContent: 'center',
    padding: 2,
    marginLeft: 8,
  },
  toggleSwitchActive: { 
    backgroundColor: '#FFD600' 
  },
  toggleCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ccc',
    alignSelf: 'flex-start',
  },
  toggleCircleActive: { 
    backgroundColor: '#fff', 
    alignSelf: 'flex-end' 
  },

  messageInput: {
    backgroundColor: '#fff',
    borderRadius: 10,
    margin: 16,
    padding: 12,
    fontSize: 15,
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#eee',
    color: '#000',
  },

  summaryBox: {
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 10,
    padding: 12,
    elevation: 1,
  },
  summaryRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 6 
  },
  summaryLabel: { 
    fontSize: 15, 
    color: '#222' 
  },
  summaryValue: { 
    fontWeight: 'bold', 
    fontSize: 15, 
    color: '#222' 
  },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderColor: '#eee',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    elevation: 10,
  },
  totalText: { 
    fontWeight: 'bold', 
    fontSize: 18, 
    color: '#222' 
},
  totalValue: { 
    color: '#4CAF50', 
    fontWeight: 'bold', 
    fontSize: 18 
  },
  placeOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  placeOrderBtnDisabled: {
    backgroundColor: '#9E9E9E',
    opacity: 0.6,
  },
  placeOrderText: { 
    color: '#fff', 
    fontWeight: 'bold', 
    fontSize: 16 
  },
  emoneyProofBox: {
    backgroundColor: '#F3D9FA',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#E1BEE7',
    alignItems: 'flex-start',
  },
  emoneyProofTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#7B1FA2',
    marginBottom: 4,
  },
  emoneyProofDesc: {
    color: '#7B1FA2',
    fontSize: 13,
    marginBottom: 12,
  },
  emoneyProofBtnRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
  emoneyProofBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#9C27B0',
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 8,
    marginRight: 10,
    flex: 1,
    justifyContent: 'center',
  },
  emoneyProofBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  itemQuantity: {
    color: '#666',
    fontSize: 14,
    marginTop: 2,
  },
  itemSubtotal: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  coinsBalance: {
    color: '#666',
    fontSize: 12,
    marginTop: 2,
  },
  coinsUsage: {
    color: '#FFD600',
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  coinsError: {
    color: '#E53935',
    fontSize: 12,
    marginTop: 2,
  },
  toggleSwitchDisabled: {
    backgroundColor: '#f0f0f0',
  },
  toggleCircleDisabled: {
    backgroundColor: '#ccc',
  },
  // Voucher-related styles
  voucherInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginTop: 8,
  },
  myVouchersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E8',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  myVouchersBtnText: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  applyVoucherBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    marginLeft: 8,
    minWidth: 70,
    justifyContent: 'center',
  },
  applyVoucherBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  myVouchersFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E8F5E8',
    elevation: 1,
  },
  myVouchersFullBtnText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
  },
  selectedVoucherContainer: {
    backgroundColor: '#E8F5E8',
    borderRadius: 8,
    padding: 8,
    marginTop: 4,
  },
  selectedVoucherText: {
    color: '#2E7D32',
    fontSize: 14,
    fontWeight: '600',
  },
  selectedVoucherDiscount: {
    color: '#E53935',
    fontSize: 12,
    marginTop: 2,
  },
  clearVoucherBtn: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  clearVoucherText: {
    color: '#666',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    minHeight: '50%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#222',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  emptyVoucherContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyVoucherText: {
    fontSize: 16,
    color: '#666',
    marginTop: 12,
    fontWeight: '600',
  },
  emptyVoucherSubText: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
  },
  voucherModalItem: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    borderWidth: 1,
    borderColor: '#E8F5E8',
  },
  voucherModalItemDisabled: {
    opacity: 0.5,
    backgroundColor: '#f8f8f8',
  },
  voucherModalLeft: {
    backgroundColor: '#4CAF50',
    padding: 16,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 80,
  },
  voucherModalDiscount: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
    textAlign: 'center',
  },
  voucherModalRight: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  voucherModalName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#222',
    marginBottom: 4,
  },
  voucherModalCode: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  voucherModalMinOrder: {
    fontSize: 12,
    color: '#FF9800',
    marginBottom: 4,
  },
  voucherModalSavings: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600',
  },
  voucherModalCannotUse: {
    fontSize: 12,
    color: '#E53935',
    fontStyle: 'italic',
  },
  // E-money upload styles
  uploadingContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  uploadingText: {
    fontSize: 14,
    color: '#9C27B0',
    marginTop: 8,
    fontWeight: '500',
  },
  imageStatusText: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600',
    textAlign: 'center',
  },
  removeImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#FFE5E5',
    borderRadius: 6,
  },
  removeImageText: {
    fontSize: 12,
    color: '#E53935',
    fontWeight: '500',
  },
  freeShippingBadge: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 8,
  },
  freeShippingText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  pickupBadge: {
    backgroundColor: '#FF9800',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 8,
  },
  pickupText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  freeShippingValue: {
    color: '#4CAF50',
    textDecorationLine: 'line-through',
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

export default CheckoutScreen;
