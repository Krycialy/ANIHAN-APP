import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Picker } from '@react-native-picker/picker';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Dimensions, FlatList, Image, Modal, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import SellerProtectedScreen from '../components/SellerProtectedScreen';
import { decryptText } from '../lib/encryptionUtils';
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

interface Rider {
  id: string;
  name: string;
  phone_number: string;
  email?: string;
  license_number?: string;
  vehicle_type: string;
  is_active: boolean;
  seller_id: string;
  address?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

interface CustomerOrder {
  id: string;
  created_at: string;
  fullName: string; // Delivery recipient name
  address: string; // Delivery address
  phone: string; // Delivery contact
  status: string;
  total: number;
  payment_method: string;
  voucher?: string;
  voucher_name?: string;
  message?: string; // Customer message from checkout
  image?: string; // E-money payment proof image (base64)
  rider_id?: string; // Reference to rider
  rider?: Rider; // Joined rider data
  cancellation_reason?: string; // Cancellation reason from customer
  cancellation_requested_at?: string; // When cancellation was requested
  cancelled_at?: string; // When order was cancelled
  cancellation_approved_by?: string; // Seller ID who approved cancellation
  cancellation_denied_at?: string; // When cancellation was denied
  cancellation_denied_by?: string; // Seller ID who denied cancellation
  users?: { // Joined user data from users table
    email: string;
    full_name: string;
    phone_number: string;
  };
  items: OrderItem[];
}

interface OrderItem {
  id: string;
  product_id: string;
  quantity: number;
  price: number;
  product_name: string;
}

interface UserOrder {
  id: string;
  created_at: string;
  status: string;
  total: number;
  payment_method: string;
  cancelled_at?: string;
}

interface Product {
  id: string;
  name: string;
  price: number | string;
  image_url?: string;
  category?: string;
  description?: string;
}

export default function SellersProfileScreen() {
  const navigation = useNavigation();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [storeData, setStoreData] = useState<StoreData | null>(null);
  const [customerOrders, setCustomerOrders] = useState<CustomerOrder[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [imagePreviewVisible, setImagePreviewVisible] = useState(false);
  const [previewImageUri, setPreviewImageUri] = useState<string | null>(null);
  const [newReviewsCount, setNewReviewsCount] = useState(0);
  const [showCancellationModal, setShowCancellationModal] = useState(false);
  const [selectedCancellationOrder, setSelectedCancellationOrder] = useState<CustomerOrder | null>(null);
  const [cancelledOrders, setCancelledOrders] = useState<UserOrder[]>([]);
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [selectedOrderForDelivery, setSelectedOrderForDelivery] = useState<CustomerOrder | null>(null);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [selectedRiderId, setSelectedRiderId] = useState<string>('');
  const [showAddRiderModal, setShowAddRiderModal] = useState(false);
  const [newRiderName, setNewRiderName] = useState('');
  const [newRiderPhone, setNewRiderPhone] = useState('');
  const [newRiderVehicleType, setNewRiderVehicleType] = useState('motorcycle');
  const [orderCounts, setOrderCounts] = useState({
    toPay: 0,
    toReceive: 0,
    toReview: 0,
    returnRefund: 0,
    cancelledDeclined: 0
  });
  const [refreshing, setRefreshing] = useState(false);

  // Alert Modal State
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertAction, setAlertAction] = useState<(() => void) | null>(null);

  // Decline Order State
  const [orderToDecline, setOrderToDecline] = useState<string | null>(null);
  
  // Claim Order State
  const [orderToClaim, setOrderToClaim] = useState<string | null>(null);
  
  // Mark as Delivered State
  const [orderToDeliver, setOrderToDeliver] = useState<string | null>(null);


  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadUserData();
    loadCustomerOrders();
    loadNewReviewsCount();
    loadUserOrders();
    loadRiders();
    loadProducts();
  }, [navigation]);

  // Refresh order counts when the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadUserOrders();
    }, [])
  );

  // Alert Modal Helper Functions
  const showAlert = (title: string, message: string, action?: () => void) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertAction(action ? () => action : null);
    setAlertVisible(true);
  };

  const hideAlert = () => {
    setAlertVisible(false);
    setAlertTitle('');
    setAlertMessage('');
    setAlertAction(null);
  };

  const loadUserData = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in to view profile');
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
        .select('id, status, total, payment_method, created_at, cancelled_at')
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
          returnRefund: returnRequests ? returnRequests.length : 0,
          cancelledDeclined: orders.filter(order => order.status === 'cancelled' || order.status === 'declined').length
        };

        setOrderCounts(counts);
        
        // Set cancelled and declined orders for the screen
        const cancelledAndDeclinedOrders = orders.filter(order => order.status === 'cancelled' || order.status === 'declined');
        setCancelledOrders(cancelledAndDeclinedOrders);
      }
    } catch (error) {
      console.error('Error loading user orders:', error);
    }
  };

  const loadCustomerOrders = async () => {
    try {
      setOrdersLoading(true);
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get all products belonging to this seller
      const { data: sellerProducts, error: productsError } = await supabase
        .from('my_products')
        .select('id')
        .eq('user_id', currentUser.id);

      if (productsError || !sellerProducts || sellerProducts.length === 0) {
        
        setCustomerOrders([]);
        return;
      }

      const productIds = sellerProducts.map(p => p.id);

      // Get all order items for these products
      const { data: orderItems, error: orderItemsError } = await supabase
        .from('order_items')
        .select(`
          *,
          my_products!inner(name, user_id)
        `)
        .in('product_id', productIds);

      if (orderItemsError || !orderItems) {
        console.error('Error loading order items:', orderItemsError);
        return;
      }

      // Get unique order IDs
      const orderIds = [...new Set(orderItems.map(item => item.order_id))];

      if (orderIds.length === 0) {
        setCustomerOrders([]);
        return;
      }

      // Get order details with user information and rider information
      const { data: orders, error: ordersError } = await supabase
        .from('orders')
        .select(`
          *,
          users!orders_user_id_fkey (
            email,
            full_name,
            phone_number
          ),
          riders (
            id,
            name,
            phone_number,
            vehicle_type
          )
        `)
        .in('id', orderIds)
        .neq('status', 'declined') // Exclude declined orders but include cancelled
        .order('created_at', { ascending: false });

      if (ordersError || !orders) {
        console.error('Error loading orders:', ordersError);
        return;
      }

      // Get voucher information for orders that have vouchers
      const ordersWithVouchers = orders.filter(order => order.voucher);
      const voucherCodes = ordersWithVouchers.map(order => order.voucher);
      
      let vouchersData: { code: string; voucher_name: string }[] = [];
      if (voucherCodes.length > 0) {
        const { data: vouchers, error: vouchersError } = await supabase
          .from('vouchers')
          .select('code, voucher_name')
          .in('code', voucherCodes);
        
        if (!vouchersError) {
          vouchersData = vouchers || [];
        }
      }

      // Create a map of voucher code to voucher name for quick lookup
      const voucherMap = new Map();
      vouchersData.forEach(voucher => {
        voucherMap.set(voucher.code, voucher.voucher_name);
      });

      // Combine orders with their items and extract voucher name
      const ordersWithItems = orders.map(order => ({
        ...order,
        rider: order.riders || null, // Map riders to rider for consistency
        voucher_name: order.voucher ? voucherMap.get(order.voucher) : null,
        items: orderItems
          .filter(item => item.order_id === order.id)
          .map(item => ({
            ...item,
            product_name: item.my_products?.name || 'Unknown Product'
          }))
      }));

      setCustomerOrders(ordersWithItems);
    } catch (error) {
      console.error('Error loading customer orders:', error);
    } finally {
      setOrdersLoading(false);
    }
  };

  const loadRiders = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // First get the store owner's ID
      const { data: storeOwner, error: storeError } = await supabase
        .from('store-owner')
        .select('id')
        .eq('user_id', currentUser.id)
        .single();

      if (storeError || !storeOwner) {
        console.error('Error getting store owner:', storeError);
        return;
      }

      const { data: ridersData, error } = await supabase
        .from('riders')
        .select('*')
        .eq('seller_id', storeOwner.id)
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (error) {
        console.error('Error loading riders:', error);
        return;
      }

      setRiders(ridersData || []);
    } catch (error) {
      console.error('Error loading riders:', error);
    }
  };

  const loadNewReviewsCount = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get all products belonging to this seller
      const { data: sellerProducts, error: productsError } = await supabase
        .from('my_products')
        .select('id')
        .eq('user_id', currentUser.id);

      if (productsError || !sellerProducts || sellerProducts.length === 0) {
        return;
      }

      const productIds = sellerProducts.map(p => p.id);

      // Get all order items for these products to find orders
      const { data: orderItems, error: orderItemsError } = await supabase
        .from('order_items')
        .select('order_id')
        .in('product_id', productIds);

      if (orderItemsError || !orderItems) {
        return;
      }

      // Get unique order IDs
      const orderIds = [...new Set(orderItems.map(item => item.order_id))];

      if (orderIds.length === 0) {
        return;
      }

      // Count new reviews (last 7 days)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data: newReviews, error: reviewsError } = await supabase
        .from('reviews')
        .select('id')
        .in('order_id', orderIds)
        .gte('created_at', sevenDaysAgo.toISOString());

      if (!reviewsError && newReviews) {
        setNewReviewsCount(newReviews.length);
      }
    } catch (error) {
      console.error('Error loading new reviews count:', error);
    }
  };

  const loadProducts = async () => {
    try {
      const { data: allProducts, error } = await supabase
        .from('my_products')
        .select('id, name, price, image_url, description, category')
        .limit(20);

      if (error) {
        console.error('Error loading products:', error);
        return;
      }

      if (allProducts && allProducts.length > 0) {
        // Get product ratings
        const productsWithRatings = await Promise.all(
          allProducts.map(async (product) => {
            try {
              const { data: reviews, error: reviewError } = await supabase
                .from('reviews')
                .select('rating')
                .eq('product_id', product.id);

              if (reviewError) {
                return {
                  id: product.id,
                  name: product.name,
                  price: product.price,
                  image_url: product.image_url,
                  description: product.description,
                  category: product.category,
                  rating: 4.0,
                  reviewCount: 0
                };
              }

              const allRatings = reviews || [];
              const averageRating = allRatings.length > 0 
                ? allRatings.reduce((acc, review) => acc + review.rating, 0) / allRatings.length 
                : 4.0;

              return {
                id: product.id,
                name: product.name,
                price: typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0,
                image_url: product.image_url,
                description: product.description,
                category: product.category,
                rating: averageRating,
                reviewCount: allRatings.length
              };
            } catch (err) {
              console.error('Error getting reviews for product:', product.id, err);
              return {
                id: product.id,
                name: product.name,
                price: typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0,
                image_url: product.image_url,
                description: product.description,
                category: product.category,
                rating: 4.0,
                reviewCount: 0
              };
            }
          })
        );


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
          // Basic products loaded successfully
        }
      } catch (fallbackError) {
        console.error('Fallback error:', fallbackError);
      }
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadUserData(),
        loadCustomerOrders(),
        loadNewReviewsCount()
      ]);
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleProductPress = (productId: string) => {
    // Navigate to product details or show product info
    showAlert('Product Details', `Product ID: ${productId}\nThis will open product details screen.`);
  };





  const handleShipOrder = async (orderId: string) => {
    // Find the order to get order details
    const order = customerOrders.find(o => o.id === orderId);
    if (!order) {
      showAlert('Error', 'Order not found');
      return;
    }

    // Show delivery form modal
    setSelectedOrderForDelivery(order);
    setSelectedRiderId('');
    setShowDeliveryModal(true);
  };

  const confirmShipOrder = async () => {
    if (!selectedOrderForDelivery) return;

    // Validate rider selection
    if (!selectedRiderId) {
      showAlert('Error', 'Please select a rider for delivery');
      return;
    }

    try {
      const { error } = await supabase
        .from('orders')
        .update({ 
          status: 'shipped',
          rider_id: selectedRiderId
        })
        .eq('id', selectedOrderForDelivery.id);

      if (error) {
        console.error('Error updating order status:', error);
        showAlert('Error', 'Failed to update order status');
        return;
      }

      const selectedRider = riders.find(r => r.id === selectedRiderId);
      setShowDeliveryModal(false);
      showAlert('Success', `Order assigned to rider: ${selectedRider?.name || 'Unknown'}`);
      loadCustomerOrders(); // Refresh the orders
    } catch (error) {
      console.error('Error shipping order:', error);
      showAlert('Error', 'An error occurred while updating order status');
    }
  };

  const addRider = async () => {
    // Validate inputs
    if (!newRiderName.trim()) {
      showAlert('Error', 'Please enter rider name');
      return;
    }

    if (!newRiderPhone.trim()) {
      showAlert('Error', 'Please enter rider phone number');
      return;
    }

    // Basic phone validation
    const phoneRegex = /^[\d\s\-\+\(\)]{10,}$/;
    if (!phoneRegex.test(newRiderPhone.trim())) {
      showAlert('Error', 'Please enter a valid phone number');
      return;
    }

    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // First get the store owner's ID
      const { data: storeOwner, error: storeError } = await supabase
        .from('store-owner')
        .select('id')
        .eq('user_id', currentUser.id)
        .single();

      if (storeError || !storeOwner) {
        console.error('Error getting store owner:', storeError);
        showAlert('Error', 'You must be a registered store owner to add riders');
        return;
      }

      const { data, error } = await supabase
        .from('riders')
        .insert([{
          name: newRiderName.trim(),
          phone_number: newRiderPhone.trim(),
          vehicle_type: newRiderVehicleType,
          seller_id: storeOwner.id,
          is_active: true
        }])
        .select()
        .single();

      if (error) {
        console.error('Error adding rider:', error);
        showAlert('Error', 'Failed to add rider');
        return;
      }

      // Reset form
      setNewRiderName('');
      setNewRiderPhone('');
      setNewRiderVehicleType('motorcycle');
      setShowAddRiderModal(false);

      // Refresh riders list
      loadRiders();
      
      showAlert('Success', 'Rider added successfully');
    } catch (error) {
      console.error('Error adding rider:', error);
      showAlert('Error', 'An error occurred while adding rider');
    }
  };

  const handleDeclineOrder = async (orderId: string) => {
    setOrderToDecline(orderId);
    showAlert(
      'Decline Order',
      'Are you sure you want to decline this order? This action cannot be undone.',
      () => executeDeclineOrder(orderId)
    );
  };

  const executeDeclineOrder = async (orderId: string) => {
    try {
      // First, get the order items to restore quantities
      const { data: orderItems, error: itemsError } = await supabase
        .from('order_items')
        .select('product_id, quantity')
        .eq('order_id', orderId);

      if (itemsError) {
        console.error('Error fetching order items:', itemsError);
        showAlert('Error', 'Failed to fetch order items. Please try again.');
        return;
      }

      // Update order status to declined
      const { error } = await supabase
        .from('orders')
        .update({ status: 'declined' })
        .eq('id', orderId);

      if (error) {
        console.error('Error declining order:', error);
        showAlert('Error', 'Failed to decline order');
        return;
      }

      // Restore quantities back to my_products
      if (orderItems && orderItems.length > 0) {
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
              continue; // Skip this item but continue with others
            }

            if (productData) {
              const currentStock = parseInt(productData.quantity);
              const returnedQty = item.quantity;
              
              // Add back the quantity
              const newQuantity = currentStock + returnedQty;
              
              // Update the product quantity
              const { error: updateError } = await supabase
                .from('my_products')
                .update({ quantity: newQuantity.toString() })
                .eq('id', item.product_id);

              if (updateError) {
                console.error('Error restoring product quantity:', updateError);
              } else {
                console.log(`Restored product ${item.product_id}: ${currentStock} -> ${newQuantity}`);
              }
            }
          } catch (quantityErr) {
            console.error('Quantity restoration error:', quantityErr);
            // Don't fail the decline, just log the error
          }
        }
      }

      showAlert('Success', 'Order declined. Product quantities have been restored.');
      loadCustomerOrders(); // Refresh the orders
    } catch (error) {
      console.error('Error declining order:', error);
      showAlert('Error', 'An error occurred while declining order');
    }
  };

  const handleMarkAsDelivered = async (orderId: string) => {
    setOrderToDeliver(orderId);
    showAlert(
      'Mark as Delivered',
      'Are you sure this order has been delivered to the customer?',
      () => executeMarkAsDelivered(orderId)
    );
  };

  const executeMarkAsDelivered = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: 'delivered' })
        .eq('id', orderId);

      if (error) {
        console.error('Error marking order as delivered:', error);
        showAlert('Error', 'Failed to update order status');
        return;
      }

      showAlert('Success', 'Order marked as delivered');
      loadCustomerOrders(); // Refresh the orders
    } catch (error) {
      console.error('Error marking order as delivered:', error);
      showAlert('Error', 'An error occurred while updating order status');
    }
  };

  const handleImagePreview = (imageBase64: string) => {
    const imageUri = imageBase64.startsWith('data:') 
      ? imageBase64 
      : `data:image/jpeg;base64,${imageBase64}`;
    setPreviewImageUri(imageUri);
    setImagePreviewVisible(true);
  };

  const handleCancellationRequest = (order: CustomerOrder) => {
    setSelectedCancellationOrder(order);
    setShowCancellationModal(true);
  };

  const approveCancellation = async () => {
    if (!selectedCancellationOrder) return;

    try {
      // First, get the order items to restore quantities
      const { data: orderItems, error: itemsError } = await supabase
        .from('order_items')
        .select('product_id, quantity')
        .eq('order_id', selectedCancellationOrder.id);

      if (itemsError) {
        console.error('Error fetching order items:', itemsError);
        showAlert('Error', 'Failed to fetch order items. Please try again.');
        return;
      }

      // Update order status to cancelled
      const { error } = await supabase
        .from('orders')
        .update({ 
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          cancellation_approved_by: userData?.id
        })
        .eq('id', selectedCancellationOrder.id);

      if (error) {
        console.error('Error approving cancellation:', error);
        showAlert('Error', 'Failed to approve cancellation. Please try again.');
        return;
      }

      // Restore quantities back to my_products
      if (orderItems && orderItems.length > 0) {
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
              continue; // Skip this item but continue with others
            }

            if (productData) {
              const currentStock = parseInt(productData.quantity);
              const returnedQty = item.quantity;
              
              // Add back the quantity
              const newQuantity = currentStock + returnedQty;
              
              // Update the product quantity
              const { error: updateError } = await supabase
                .from('my_products')
                .update({ quantity: newQuantity.toString() })
                .eq('id', item.product_id);

              if (updateError) {
                console.error('Error restoring product quantity:', updateError);
              } else {
                console.log(`Restored product ${item.product_id}: ${currentStock} -> ${newQuantity}`);
              }
            }
          } catch (quantityErr) {
            console.error('Quantity restoration error:', quantityErr);
            // Don't fail the cancellation, just log the error
          }
        }
      }

      setShowCancellationModal(false);
      showAlert('Success', 'Cancellation approved. Product quantities have been restored.');
      loadCustomerOrders(); // Refresh the orders list
    } catch (error) {
      console.error('Error approving cancellation:', error);
      showAlert('Error', 'An unexpected error occurred.');
    }
  };

  const denyCancellation = async (order?: CustomerOrder) => {
    const orderToProcess = order || selectedCancellationOrder;
    if (!orderToProcess) return;

    try {
      const { error } = await supabase
        .from('orders')
        .update({ 
          status: 'pending', // Return to pending status so seller can ship it
          cancellation_denied_at: new Date().toISOString(),
          cancellation_denied_by: userData?.id
        })
        .eq('id', orderToProcess.id);

      if (error) {
        console.error('Error denying cancellation:', error);
        showAlert('Error', 'Failed to deny cancellation. Please try again.');
        return;
      }

      setShowCancellationModal(false);
      showAlert('Success', 'Cancellation request has been denied. You can now ship the order.');
      loadCustomerOrders(); // Refresh the orders list
    } catch (error) {
      console.error('Error denying cancellation:', error);
      showAlert('Error', 'An unexpected error occurred.');
    }
  };

  const handleDenyCancellationFromModal = () => {
    showAlert(
      'Deny Cancellation',
      'Are you sure you want to deny this cancellation request? The order will return to pending status.',
      () => denyCancellation()
    );
  };

  const handleApproveCancellationFromModal = () => {
    showAlert(
      'Approve Cancellation',
      'Are you sure you want to approve this cancellation? Product quantities will be restored.',
      () => approveCancellation()
    );
  };

  const closeImagePreview = () => {
    setImagePreviewVisible(false);
    setPreviewImageUri(null);
  };

  const isPickupExpired = (createdAt: string): boolean => {
    const orderDate = new Date(createdAt);
    const currentDate = new Date();
    const daysDifference = Math.floor((currentDate.getTime() - orderDate.getTime()) / (1000 * 3600 * 24));
    return daysDifference > 7;
  };

  const getPickupStatus = (item: CustomerOrder): string => {
    if (item.payment_method !== 'pickup') return item.status;
    
    if (item.status === 'delivered') return 'claimed';
    if ((item.status === 'pending' || item.status === 'confirmed') && isPickupExpired(item.created_at)) return 'expired';
    
    return item.status;
  };

  const handleClaimOrder = async (orderId: string) => {
    setOrderToClaim(orderId);
    showAlert(
      'Mark as Claimed',
      'Confirm that the customer has picked up this order?',
      () => executeClaimOrder(orderId)
    );
  };

  const executeClaimOrder = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: 'delivered' }) // Using 'delivered' as claimed status
        .eq('id', orderId);

      if (error) {
        console.error('Error marking order as claimed:', error);
        showAlert('Error', 'Failed to update order status');
        return;
      }

      showAlert('Success', 'Order marked as claimed');
      loadCustomerOrders(); // Refresh the orders
    } catch (error) {
      console.error('Error claiming order:', error);
      showAlert('Error', 'An error occurred while updating order status');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return '#FF9800';
      case 'confirmed':
        return '#2196F3';
      case 'shipped':
        return '#9C27B0';
      case 'delivered':
        return '#4CAF50';
      case 'cancelled':
        return '#F44336';
      case 'pending_cancellation':
        return '#FF5722';
      case 'claimed':
        return '#4CAF50';
      case 'expired':
        return '#9E9E9E';
      default:
        return '#666';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return 'clock';
      case 'confirmed':
        return 'check-circle';
      case 'shipped':
        return 'shipping-fast';
      case 'delivered':
        return 'check-double';
      case 'cancelled':
        return 'times-circle';
      case 'pending_cancellation':
        return 'exclamation-triangle';
      case 'claimed':
        return 'hand-holding';
      case 'expired':
        return 'clock-o';
      default:
        return 'question-circle';
    }
  };

  const renderOrderItem = ({ item }: { item: CustomerOrder }) => {
    const displayStatus = getPickupStatus(item);
    const isExpired = item.payment_method === 'pickup' && displayStatus === 'expired';
    
    return (
      <TouchableOpacity style={styles.orderItem}>
        <View style={styles.orderHeader}>
          <View style={styles.orderIdContainer}>
            <Text style={styles.orderIdLabel}>Order #</Text>
            <Text style={styles.orderId}>{item.id.slice(-8).toUpperCase()}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(displayStatus) }]}>
            <FontAwesome5 
              name={getStatusIcon(displayStatus)} 
              size={10} 
              color="#fff" 
              style={{ marginRight: 4 }} 
            />
            <Text style={styles.orderStatusText}>
              {displayStatus?.toUpperCase() || 'PENDING'}
            </Text>
          </View>
        </View>

      {/* Store Information */}
      {storeData?.store_name && (
        <View style={styles.storeInfo}>
          <FontAwesome5 name="store" size={12} color="#4CAF50" style={{ marginRight: 6 }} />
          <Text style={styles.storeText}>{storeData.store_name}</Text>
        </View>
      )}

      <View style={styles.customerInfo}>
        <View style={styles.customerDetail}>
          <FontAwesome5 name="user" size={12} color="#666" style={{ marginRight: 6 }} />
          <Text style={styles.customerName}>
            {item.users?.full_name || item.fullName || 'Unknown Customer'}
          </Text>
        </View>
        <View style={styles.customerDetail}>
          <FontAwesome5 name="envelope" size={12} color="#666" style={{ marginRight: 6 }} />
          <Text style={styles.customerPhone}>
            {item.users?.email || 'No email'}
          </Text>
        </View>
        <View style={styles.customerDetail}>
          <FontAwesome5 name="phone" size={12} color="#666" style={{ marginRight: 6 }} />
          <Text style={styles.customerPhone}>
            {item.users?.phone_number || item.phone || 'No phone'}
          </Text>
        </View>
        {item.address && (
          <View style={styles.customerDetail}>
            <FontAwesome5 name="map-marker-alt" size={12} color="#666" style={{ marginRight: 6 }} />
            <Text style={styles.customerPhone} numberOfLines={2}>
              {item.address}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.orderItems}>
        {item.items.map((orderItem, index) => (
          <View key={index} style={styles.productItem}>
            <View style={styles.productInfo}>
              <Text style={styles.productName}>{orderItem.product_name}</Text>
              <Text style={styles.productDetails}>
                Qty: {orderItem.quantity} × ₱{orderItem.price.toFixed(2)}
              </Text>
            </View>
            <Text style={styles.productTotal}>
              ₱{(orderItem.quantity * orderItem.price).toFixed(2)}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.orderFooter}>
        <View style={styles.orderDate}>
          <FontAwesome5 name="calendar" size={12} color="#666" style={{ marginRight: 4 }} />
          <Text style={styles.dateText}>
            {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
        <View style={styles.orderTotal}>
          <Text style={styles.totalLabel}>Total: </Text>
          <Text style={styles.totalAmount}>₱{item.total.toFixed(2)}</Text>
        </View>
      </View>

      <View style={styles.paymentMethod}>
        <FontAwesome5 
          name={item.payment_method === 'cod' ? 'money-bill-wave' : 
                item.payment_method === 'pickup' ? 'store' : 'credit-card'} 
          size={12} 
          color="#666" 
          style={{ marginRight: 4 }} 
        />
        <Text style={styles.paymentText}>
          {item.payment_method === 'cod' ? 'Cash on Delivery' :
           item.payment_method === 'pickup' ? 'Pick Up' :
           item.payment_method === 'emoney' ? 'E-Money' : 'Unknown'}
        </Text>
      </View>

      {/* Pickup expiration warning */}
      {item.payment_method === 'pickup' && (item.status === 'pending' || item.status === 'confirmed') && (
        <View style={styles.pickupInfoContainer}>
          {isExpired ? (
            <View style={styles.expiredWarning}>
              <FontAwesome5 name="exclamation-triangle" size={12} color="#F44336" style={{ marginRight: 6 }} />
              <Text style={styles.expiredText}>
                This pickup order has expired (7+ days old)
              </Text>
            </View>
          ) : (
            <View style={styles.pickupReminder}>
              <FontAwesome5 name="clock" size={12} color="#FF9800" style={{ marginRight: 6 }} />
              <Text style={styles.pickupReminderText}>
                Customer has {7 - Math.floor((new Date().getTime() - new Date(item.created_at).getTime()) / (1000 * 3600 * 24))} days left to pick up
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Rider Information */}
      {item.rider ? (
        <View style={styles.deliveryPersonContainer}>
          <View style={styles.deliveryPersonHeader}>
            <FontAwesome5 name="motorcycle" size={12} color="#2196F3" style={{ marginRight: 6 }} />
            <Text style={styles.deliveryPersonTitle}>Assigned Rider</Text>
          </View>
          <View style={styles.deliveryPersonDetail}>
            <FontAwesome5 name="user" size={10} color="#666" style={{ marginRight: 6 }} />
            <Text style={styles.deliveryPersonText}>{item.rider.name}</Text>
          </View>
          <View style={styles.deliveryPersonDetail}>
            <FontAwesome5 name="phone" size={10} color="#666" style={{ marginRight: 6 }} />
            <Text style={styles.deliveryPersonText}>{item.rider.phone_number}</Text>
          </View>
          <View style={styles.deliveryPersonDetail}>
            <FontAwesome5 name="motorcycle" size={10} color="#666" style={{ marginRight: 6 }} />
            <Text style={styles.deliveryPersonText}>{item.rider.vehicle_type}</Text>
          </View>
        </View>
      ) : (item.status === 'confirmed' || item.status === 'shipped') ? (
        <View style={styles.deliveryPersonContainer}>
          <View style={styles.deliveryPersonHeader}>
            <FontAwesome5 name="motorcycle" size={12} color="#FF9800" style={{ marginRight: 6 }} />
            <Text style={[styles.deliveryPersonTitle, { color: '#FF9800' }]}>No Rider Assigned</Text>
          </View>
          <Text style={styles.deliveryPersonText}>Assign a rider to this order for delivery</Text>
        </View>
      ) : null}

      {/* Voucher Information */}
      {item.voucher && (
        <View style={styles.voucherContainer}>
          <FontAwesome5 name="ticket-alt" size={12} color="#FF6B35" style={{ marginRight: 6 }} />
          <Text style={styles.voucherText}>Voucher: {item.voucher_name || item.voucher}</Text>
        </View>
      )}

      {/* Customer Message */}
      {item.message && (
        <View style={styles.messageContainer}>
          <FontAwesome5 name="comment" size={12} color="#4CAF50" style={{ marginRight: 6 }} />
          <Text style={styles.messageLabel}>Message: </Text>
          <Text style={styles.messageText}>{decryptText(item.message)}</Text>
        </View>
      )}

      {/* E-Money Payment Proof Image */}
      {item.payment_method === 'emoney' && (
        <View style={styles.paymentProofContainer}>
          <Text style={styles.paymentProofLabel}>Payment Proof:</Text>
          {item.image ? (
            <TouchableOpacity 
              style={styles.paymentProofImageContainer}
              onPress={() => handleImagePreview(item.image!)}
            >
              <Image 
                source={{ 
                  uri: item.image.startsWith('data:') 
                    ? item.image 
                    : `data:image/jpeg;base64,${item.image}` 
                }} 
                style={styles.paymentProofImage}
                resizeMode="cover"
              />
              <View style={styles.imageOverlay}>
                <FontAwesome5 name="search-plus" size={16} color="#fff" />
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.noImageContainer}>
              <FontAwesome5 name="image" size={32} color="#ccc" />
              <Text style={styles.noImageText}>No payment proof uploaded</Text>
            </View>
          )}
        </View>
      )}

      {/* Action Buttons */}

      {/* Action Buttons for Delivery and Pickup */}
      {/* For pending orders (delivery) */}
      {item.status === 'pending' && item.payment_method !== 'pickup' && (
        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity 
            style={[styles.orderActionButton, styles.declineButton]}
            onPress={() => handleDeclineOrder(item.id)}
          >
            <FontAwesome5 name="times" size={14} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.orderActionButtonText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.orderActionButton, styles.shipButton]}
            onPress={() => handleShipOrder(item.id)}
          >
            <FontAwesome5 name="shipping-fast" size={14} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.orderActionButtonText}>Ship</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* For pickup orders (pending or confirmed, not yet picked up, not expired) */}
      {item.payment_method === 'pickup' && (item.status === 'pending' || item.status === 'confirmed') && !isExpired && (
        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity
            style={[styles.orderActionButton, styles.shipButton]}
            onPress={() => handleClaimOrder(item.id)}
          >
            <FontAwesome5 name="hand-holding" size={14} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.orderActionButtonText}>Mark as Claimed</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* For pickup orders (already claimed) */}
      {item.payment_method === 'pickup' && displayStatus === 'claimed' && (
        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity
            style={[styles.orderActionButton, styles.deliveredButton]}
            disabled
          >
            <FontAwesome5 name="check-double" size={14} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.orderActionButtonText}>Claimed</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* For pickup orders (expired) */}
      {item.payment_method === 'pickup' && isExpired && (
        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity
            style={[styles.orderActionButton, { backgroundColor: '#9E9E9E' }]}
            disabled
          >
            <FontAwesome5 name="clock-o" size={14} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.orderActionButtonText}>Expired (7+ days)</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Delivered Button for Shipped Orders (delivery) */}
      {item.status === 'shipped' && item.payment_method !== 'pickup' && (
        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity 
            style={[styles.orderActionButton, styles.deliveredButton]}
            onPress={() => handleMarkAsDelivered(item.id)}
          >
            <FontAwesome5 name="check-double" size={14} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.orderActionButtonText}>Mark as Delivered</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Cancellation Request Section */}
      {item.status === 'pending_cancellation' && (
        <View style={styles.cancellationRequestContainer}>
          <View style={styles.cancellationHeader}>
            <FontAwesome5 name="exclamation-triangle" size={16} color="#FF5722" />
            <Text style={styles.cancellationTitle}>Cancellation Request</Text>
          </View>
          
          {item.cancellation_reason && (
            <View style={styles.cancellationReasonContainer}>
              <Text style={styles.cancellationReasonLabel}>Reason:</Text>
              <Text style={styles.cancellationReasonText}>{item.cancellation_reason}</Text>
            </View>
          )}

          <View style={styles.cancellationButtons}>
            <TouchableOpacity 
              style={[styles.orderActionButton, styles.denyButton]}
              onPress={() => {
                showAlert(
                  'Deny Cancellation',
                  'Are you sure you want to deny this cancellation request? The order will return to pending status.',
                  () => denyCancellation(item)
                );
              }}
            >
              <FontAwesome5 name="times" size={14} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.orderActionButtonText}>Deny</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.orderActionButton, styles.approveButton]}
              onPress={() => handleCancellationRequest(item)}
            >
              <FontAwesome5 name="check" size={14} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.orderActionButtonText}>View & Approve</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
};

  return (
    <SellerProtectedScreen>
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
          {/* My Orders Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>My Orders</Text>
              <TouchableOpacity onPress={() => {
                // Scroll to customer orders section or show customer purchase history
                showAlert(
                  'Customer Purchase History',
                  `Total Customer Orders: ${customerOrders.length}\nCompleted Orders: ${customerOrders.filter(order => order.status === 'delivered').length}\nTotal Revenue: ₱${customerOrders.filter(order => order.status === 'delivered').reduce((sum, order) => sum + order.total, 0).toFixed(2)}`
                );
              }}>
                <Text style={styles.seeAllText}>View History ›</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.ordersContainer}>
              <TouchableOpacity style={styles.myOrderItem} onPress={() => router.push('/orders-to-pay')}>
                <View style={styles.myOrderIconContainer}>
                  <FontAwesome5 name="credit-card" size={20} color="#fff" />
                  {orderCounts.toPay > 0 && (
                    <View style={styles.orderBadge}>
                      <Text style={styles.orderBadgeText}>{orderCounts.toPay}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.orderText}>To Pay</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.myOrderItem} onPress={() => router.push('/orders-to-receive')}>
                <View style={styles.myOrderIconContainer}>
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
                style={styles.myOrderItem}
                onPress={() => router.push('/orders-to-review')}
              >
                <View style={styles.myOrderIconContainer}>
                  <FontAwesome5 name="star" size={20} color="#fff" />
                  {orderCounts.toReview > 0 && (
                    <View style={styles.orderBadge}>
                      <Text style={styles.orderBadgeText}>{orderCounts.toReview}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.orderText}>To Review</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.myOrderItem} onPress={() => router.push('/return-refund')}>
                <View style={styles.myOrderIconContainer}>
                  <FontAwesome5 name="undo" size={20} color="#fff" />
                  {orderCounts.returnRefund > 0 && (
                    <View style={styles.orderBadge}>
                      <Text style={styles.orderBadgeText}>{orderCounts.returnRefund}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.orderText}>Return/Refund</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.myOrderItem} 
                onPress={() => router.push('/cancelled-declined-orders')}
              >
                <View style={styles.myOrderIconContainer}>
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

          {/* Additional Action Buttons */}
          <View style={styles.actionsGrid}>
            <TouchableOpacity style={styles.gridActionButton} onPress={() => router.push('/favorite')}>
              <FontAwesome5 name="heart" size={16} color="#4CAF50" />
              <Text style={styles.gridActionText}>My Favorite</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.gridActionButton} onPress={() => router.push('/buy-again')}>
              <FontAwesome5 name="redo" size={16} color="#4CAF50" />
              <Text style={styles.gridActionText}>Buy Again</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.gridActionButton} onPress={() => router.push('/daily-coins')}>
              <FontAwesome5 name="coins" size={16} color="#4CAF50" />
              <Text style={styles.gridActionText}>Daily Coins</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.gridActionButton} onPress={() => router.push('/vouchers')}>
              <FontAwesome5 name="ticket-alt" size={16} color="#4CAF50" />
              <Text style={styles.gridActionText}>Vouchers</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.actionButtons}>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => router.push('/my-reviews')}
            >
              <FontAwesome5 name="star" size={16} color="#4CAF50" />
              <View style={styles.reviewButtonContent}>
                <Text style={styles.actionButtonText}>My Reviews</Text>
                {newReviewsCount > 0 && (
                  <View style={styles.reviewNotificationBadge}>
                    <Text style={styles.reviewNotificationText}>
                      {newReviewsCount}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.actionButton}
            onPress={() => router.push({ pathname: '/my-store', params: { tab: 'Manage Product' } })}
          >
            <FontAwesome5 name="box" size={16} color="#4CAF50" />
            <Text style={styles.actionButtonText}>View Products</Text>
          </TouchableOpacity>
        </View>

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

        <View style={styles.infoCards}>
          <TouchableOpacity style={styles.infoCard} onPress={() => router.push('/manage-return-requests')}>
            <FontAwesome5 name="undo" size={16} color="#fff" />
            <Text style={styles.infoCardText}>Return Requests</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.ordersSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Customer's Orders</Text>
            <TouchableOpacity onPress={loadCustomerOrders}>
              <Text style={styles.seeAllText}>
                {ordersLoading ? 'Loading...' : 'Refresh ↻'}
              </Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.orderStats}>
            <View style={styles.orderStat}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="shopping-cart" size={16} color="#666" />
              </View>
              <Text style={styles.orderStatNumber}>{customerOrders.length}</Text>
              <Text style={styles.orderStatLabel}>Total Orders</Text>
            </View>
            
            <View style={styles.orderStat}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="clock" size={16} color="#666" />
              </View>
              <Text style={styles.orderStatNumber}>
                {customerOrders.filter(order => order.status === 'pending').length}
              </Text>
              <Text style={styles.orderStatLabel}>Pending Orders</Text>
            </View>

            <View style={styles.orderStat}>
              <View style={styles.orderIconContainer}>
                <FontAwesome5 name="times-circle" size={16} color="#F44336" />
              </View>
              <Text style={styles.orderStatNumber}>
                {customerOrders.filter(order => order.status === 'cancelled').length}
              </Text>
              <Text style={styles.orderStatLabel}>Cancelled Orders</Text>
            </View>
          </View>

          {ordersLoading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading orders...</Text>
            </View>
          ) : customerOrders.length === 0 ? (
            <View style={styles.emptyOrdersContainer}>
              <FontAwesome5 name="inbox" size={48} color="#ccc" />
              <Text style={styles.emptyOrdersText}>No customer orders yet</Text>
              <Text style={styles.emptyOrdersSubText}>
                Orders for your products will appear here
              </Text>
            </View>
          ) : (
            <FlatList
              data={customerOrders}
              keyExtractor={(item) => item.id}
              renderItem={renderOrderItem}
              scrollEnabled={false}
              ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            />
          )}

        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <BottomNavigation activeTab="profile" />

      {/* Image Preview Modal */}
      <Modal
        visible={imagePreviewVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={closeImagePreview}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.modalCloseArea} 
            onPress={closeImagePreview}
            activeOpacity={1}
          >
            <View style={styles.modalContent}>
              <TouchableOpacity 
                style={styles.closeButton}
                onPress={closeImagePreview}
              >
                <FontAwesome5 name="times" size={24} color="#fff" />
              </TouchableOpacity>
              
              {previewImageUri && (
                <Image 
                  source={{ uri: previewImageUri }} 
                  style={styles.previewImage}
                  resizeMode="contain"
                />
              )}
            </View>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Cancellation Request Modal */}
      <Modal
        visible={showCancellationModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCancellationModal(false)}
      >
        <View style={styles.cancellationModalOverlay}>
          <View style={styles.cancellationModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cancellation Request</Text>
              <TouchableOpacity 
                onPress={() => setShowCancellationModal(false)}
                style={styles.cancellationCloseButton}
              >
                <FontAwesome5 name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>

            {selectedCancellationOrder && (
              <>
                <View style={styles.orderDetailsContainer}>
                  <Text style={styles.orderDetailsTitle}>Order Details:</Text>
                  <Text style={styles.orderDetailsText}>
                    Order #{selectedCancellationOrder.id.slice(-8).toUpperCase()}
                  </Text>
                  <Text style={styles.orderDetailsText}>
                    Customer: {selectedCancellationOrder.users?.full_name || selectedCancellationOrder.fullName}
                  </Text>
                  <Text style={styles.orderDetailsText}>
                    Total: ₱{selectedCancellationOrder.total.toFixed(2)}
                  </Text>
                </View>

                <View style={styles.reasonContainer}>
                  <Text style={styles.reasonTitle}>Cancellation Reason:</Text>
                  <Text style={styles.reasonText}>
                    {selectedCancellationOrder.cancellation_reason || 'No reason provided'}
                  </Text>
                </View>

                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={styles.modalDenyButton}
                    onPress={handleDenyCancellationFromModal}
                  >
                    <FontAwesome5 name="times" size={16} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.modalButtonText}>Deny Request</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.modalApproveButton}
                    onPress={handleApproveCancellationFromModal}
                  >
                    <FontAwesome5 name="check" size={16} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.modalButtonText}>Approve Cancel</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Delivery Form Modal */}
      <Modal
        visible={showDeliveryModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDeliveryModal(false)}
      >
        <View style={styles.deliveryModalOverlay}>
          <View style={styles.deliveryModal}>
            <View style={styles.deliveryModalHeader}>
              <Text style={styles.deliveryModalTitle}>Assign Delivery Person</Text>
              <TouchableOpacity 
                onPress={() => setShowDeliveryModal(false)}
                style={styles.deliveryCloseButton}
              >
                <FontAwesome5 name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>

            {selectedOrderForDelivery && (
              <>
                <View style={styles.orderDetailsContainer}>
                  <Text style={styles.orderDetailsTitle}>Order Details:</Text>
                  <Text style={styles.orderDetailsText}>
                    Order #{selectedOrderForDelivery.id.slice(-8).toUpperCase()}
                  </Text>
                  <Text style={styles.orderDetailsText}>
                    Customer: {selectedOrderForDelivery.users?.full_name || selectedOrderForDelivery.fullName}
                  </Text>
                  <Text style={styles.orderDetailsText}>
                    Address: {selectedOrderForDelivery.address}
                  </Text>
                  <Text style={styles.orderDetailsText}>
                    Total: ₱{selectedOrderForDelivery.total.toFixed(2)}
                  </Text>
                </View>

                <View style={styles.deliveryFormContainer}>
                  <View style={styles.deliveryInputGroup}>
                    <Text style={styles.deliveryInputLabel}>Select Rider *</Text>
                    <View style={styles.pickerContainer}>
                      <Picker
                        selectedValue={selectedRiderId}
                        onValueChange={(itemValue) => setSelectedRiderId(itemValue)}
                        style={styles.picker}
                        dropdownIconColor="#000"
                        mode="dropdown"
                        itemStyle={{ backgroundColor: '#fff', color: '#000' }}
                      >
                        <Picker.Item label="Select a rider..." value="" color="#999" style={{ backgroundColor: '#fff' }} />
                        {riders.map((rider) => (
                          <Picker.Item 
                            key={rider.id} 
                            label={`${rider.name} (${rider.vehicle_type})`} 
                            value={rider.id}
                            color="#000"
                            style={{ backgroundColor: '#fff' }}
                          />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  {riders.length === 0 && (
                    <View style={styles.noRidersContainer}>
                      <Text style={styles.noRidersText}>No riders available</Text>
                      <TouchableOpacity 
                        style={styles.addRiderButton}
                        onPress={() => setShowAddRiderModal(true)}
                      >
                        <FontAwesome5 name="plus" size={14} color="#fff" style={{ marginRight: 6 }} />
                        <Text style={styles.addRiderButtonText}>Add Rider</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {riders.length > 0 && (
                    <TouchableOpacity 
                      style={styles.addRiderLinkButton}
                      onPress={() => setShowAddRiderModal(true)}
                    >
                      <FontAwesome5 name="plus" size={12} color="#4CAF50" style={{ marginRight: 6 }} />
                      <Text style={styles.addRiderLinkText}>Add New Rider</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <View style={styles.deliveryModalButtons}>
                  <TouchableOpacity
                    style={styles.deliveryCancelButton}
                    onPress={() => setShowDeliveryModal(false)}
                  >
                    <FontAwesome5 name="times" size={16} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.deliveryModalButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deliveryConfirmButton}
                    onPress={confirmShipOrder}
                  >
                    <FontAwesome5 name="shipping-fast" size={16} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.deliveryModalButtonText}>Ship Order</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Add Rider Modal */}
      <Modal
        visible={showAddRiderModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddRiderModal(false)}
      >
        <View style={styles.addRiderModalOverlay}>
          <View style={styles.addRiderModal}>
            <Text style={styles.addRiderModalTitle}>Add New Rider</Text>

            <View style={styles.deliveryInputGroup}>
              <Text style={styles.deliveryInputLabel}>Rider Name *</Text>
              <TextInput
                style={styles.deliveryInput}
                value={newRiderName}
                onChangeText={setNewRiderName}
                placeholder="Enter rider's full name"
                placeholderTextColor="#666"
                autoCapitalize="words"
              />
            </View>

            <View style={styles.deliveryInputGroup}>
              <Text style={styles.deliveryInputLabel}>Phone Number *</Text>
              <TextInput
                style={styles.deliveryInput}
                value={newRiderPhone}
                onChangeText={setNewRiderPhone}
                placeholder="Enter rider's phone number"
                placeholderTextColor="#666"
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.deliveryInputGroup}>
              <Text style={styles.deliveryInputLabel}>Vehicle Type</Text>
              <View style={styles.vehiclePickerContainer}>
                <Picker
                  selectedValue={newRiderVehicleType}
                  onValueChange={(itemValue) => setNewRiderVehicleType(itemValue)}
                  style={styles.vehiclePicker}
                  dropdownIconColor="#000"
                  mode="dropdown"
                  itemStyle={{ backgroundColor: '#fff', color: '#000' }}
                >
                  <Picker.Item label="Motorcycle" value="motorcycle" color="#000" style={{ backgroundColor: '#fff' }} />
                  <Picker.Item label="Bicycle" value="bicycle" color="#000" style={{ backgroundColor: '#fff' }} />
                  <Picker.Item label="Car" value="car" color="#000" style={{ backgroundColor: '#fff' }} />
                  <Picker.Item label="Tricycle" value="tricycle" color="#000" style={{ backgroundColor: '#fff' }} />
                  <Picker.Item label="Jeepney" value="jeepney" color="#000" style={{ backgroundColor: '#fff' }} />
                </Picker>
              </View>
            </View>

            <View style={styles.addRiderModalButtons}>
              <TouchableOpacity
                style={styles.addRiderCancelButton}
                onPress={() => setShowAddRiderModal(false)}
              >
                <FontAwesome5 name="times" size={16} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.deliveryModalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.addRiderConfirmButton}
                onPress={addRider}
              >
                <FontAwesome5 name="plus" size={16} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.deliveryModalButtonText}>Add Rider</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Custom Alert Modal */}
      <Modal
        visible={alertVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={hideAlert}
      >
        <TouchableOpacity 
          style={styles.alertOverlay} 
          activeOpacity={1}
          onPress={hideAlert}
        >
          <View style={styles.alertBox}>
            <Text style={styles.alertTitle}>{alertTitle}</Text>
            <Text style={styles.alertMessage}>{alertMessage}</Text>
            
            {alertAction ? (
              <View style={styles.alertButtonContainer}>
                <TouchableOpacity
                  style={[styles.alertButton, styles.cancelButton]}
                  onPress={hideAlert}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.alertButton, styles.confirmButton]}
                  onPress={() => {
                    hideAlert();
                    if (alertAction) alertAction();
                  }}
                >
                  <Text style={styles.confirmButtonText}>OK</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.alertButton, styles.confirmButton, styles.singleAlertButton]}
                onPress={hideAlert}
              >
                <Text style={styles.confirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
      </View>
    </SellerProtectedScreen>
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
  // Order item styles
  orderItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  orderIdContainer: {
    flex: 1,
  },
  orderIdLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 2,
  },
  orderId: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  orderStatusText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
  },
  customerInfo: {
    marginBottom: 12,
  },
  customerDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  customerName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
  customerPhone: {
    fontSize: 12,
    color: '#666',
  },
  orderItems: {
    marginBottom: 12,
  },
  productItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  productDetails: {
    fontSize: 11,
    color: '#666',
  },
  productTotal: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderDate: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 11,
    color: '#666',
  },
  orderTotal: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 12,
    color: '#666',
  },
  totalAmount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  paymentMethod: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  paymentText: {
    fontSize: 11,
    color: '#666',
  },
  // Empty states and loading
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
  },
  emptyOrdersContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyOrdersText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
    marginTop: 12,
    marginBottom: 4,
  },
  emptyOrdersSubText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
  viewAllOrdersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginHorizontal: 20,
    marginTop: 8,
    backgroundColor: '#E8F5E8',
    borderRadius: 8,
  },
  viewAllOrdersText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4CAF50',
    marginRight: 6,
  },
  // Payment proof styles
  paymentProofContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  paymentProofLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  paymentProofImageContainer: {
    alignSelf: 'flex-start',
    position: 'relative',
  },
  paymentProofImage: {
    width: 120,
    height: 120,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.8,
  },
  // Action button styles
  actionButtonsContainer: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  orderActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 6,
  },
  declineButton: {
    backgroundColor: '#F44336',
  },
  shipButton: {
    backgroundColor: '#4CAF50',
  },
  deliveredButton: {
    backgroundColor: '#2196F3',
  },
  orderActionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  // Modal styles for image preview
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseArea: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: Dimensions.get('window').width * 0.9,
    height: Dimensions.get('window').height * 0.8,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  closeButton: {
    position: 'absolute',
    top: -50,
    right: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  previewImage: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  noImageContainer: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  noImageText: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  // Review button styles
  reviewButtonContent: {
    position: 'relative',
  },
  reviewNotificationBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#FF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  reviewNotificationText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
  },
  // Cancellation request styles
  cancellationRequestContainer: {
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#FF5722',
  },
  cancellationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  cancellationTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FF5722',
    marginLeft: 8,
  },
  cancellationReasonContainer: {
    marginBottom: 12,
  },
  cancellationReasonLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  cancellationReasonText: {
    fontSize: 14,
    color: '#333',
    fontStyle: 'italic',
  },
  cancellationButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  denyButton: {
    backgroundColor: '#FF5722',
  },
  approveButton: {
    backgroundColor: '#4CAF50',
  },
  // Modal styles
  cancellationModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cancellationModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  cancellationCloseButton: {
    padding: 4,
  },
  orderDetailsContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  orderDetailsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  orderDetailsText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  reasonContainer: {
    marginBottom: 20,
  },
  reasonTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  reasonText: {
    fontSize: 16,
    color: '#333',
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#FF5722',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalDenyButton: {
    flex: 1,
    backgroundColor: '#FF5722',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
  },
  modalApproveButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  storeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#E8F5E8',
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#4CAF50',
  },
  storeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2E7D32',
  },
  voucherContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#FFF3E0',
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#FF6B35',
  },
  voucherText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#E65100',
  },
  messageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#E8F5E9',
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#4CAF50',
  },
  messageLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2E7D32',
  },
  messageText: {
    fontSize: 14,
    color: '#1B5E20',
    flex: 1,
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 20,
  },
  ordersContainer: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingVertical: 20,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  myOrderItem: {
    alignItems: 'center',
    flex: 1,
  },
  myOrderIconContainer: {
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
  gridActionButton: {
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
  gridActionText: {
    fontSize: 13,
    color: '#4CAF50',
    fontWeight: '500',
    marginLeft: 8,
  },
  // Delivery person styles
  deliveryPersonContainer: {
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#2196F3',
  },
  deliveryPersonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  deliveryPersonTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1976D2',
  },
  deliveryPersonDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  deliveryPersonText: {
    fontSize: 13,
    color: '#333',
  },
  // Delivery modal styles
  deliveryModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  deliveryModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxHeight: '80%',
  },
  deliveryModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  deliveryModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  deliveryCloseButton: {
    padding: 4,
  },
  deliveryFormContainer: {
    marginBottom: 20,
  },
  deliveryInputGroup: {
    marginBottom: 16,
  },
  deliveryInputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  deliveryInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#000',
  },
  deliveryInputFocused: {
    borderColor: '#4CAF50',
    borderWidth: 2,
  },
  deliveryModalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  deliveryCancelButton: {
    flex: 1,
    backgroundColor: '#666',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
  },
  deliveryConfirmButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
  },
  deliveryModalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  // Picker and rider management styles
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  picker: {
    height: 50,
    fontSize: 16,
    color: '#000',
    backgroundColor: '#fff',
  },
  noRidersContainer: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginTop: 10,
  },
  noRidersText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
    textAlign: 'center',
  },
  addRiderButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  addRiderButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  addRiderLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginTop: 10,
  },
  addRiderLinkText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '500',
  },
  // Add rider modal styles
  addRiderModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  addRiderModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxHeight: '80%',
  },
  addRiderModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  vehiclePickerContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: '#fff',
    marginBottom: 16,
    overflow: 'hidden',
  },
  vehiclePicker: {
    height: 50,
    fontSize: 16,
    color: '#000',
    backgroundColor: '#fff',
  },
  addRiderModalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  addRiderCancelButton: {
    flex: 1,
    backgroundColor: '#666',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
  },
  addRiderConfirmButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
  },
  // Product recommendation styles (copied from manage-products.tsx)
  recommendationProductItem: {
    flex: 1,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  recommendationProductImageContainer: {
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
  recommendationProductImage: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
  },
  recommendationProductName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 4,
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
    gap: 2,
  },
  recommendationRatingText: {
    fontSize: 10,
    color: '#666',
    marginLeft: 4,
    fontWeight: '500',
  },
  recommendationProductImagePlaceholder: {
    fontSize: 12,
    color: '#666',
    fontWeight: 'bold',
  },
  recommendationAddToCartButton: {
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
  recommendationAddToCartText: {
    fontSize: 12,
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
  // Pickup-related styles
  pickupInfoContainer: {
    marginTop: 8,
    padding: 10,
    borderRadius: 8,
  },
  expiredWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    padding: 8,
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#F44336',
  },
  expiredText: {
    fontSize: 12,
    color: '#D32F2F',
    fontWeight: '500',
  },
  pickupReminder: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    padding: 8,
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#FF9800',
  },
  pickupReminderText: {
    fontSize: 12,
    color: '#F57C00',
    fontWeight: '500',
  },
  ordersListModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  ordersListModal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  ordersListModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  ordersListModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  ordersListContent: {
    padding: 16,
  },
  orderListItem: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  orderListItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderListItemId: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  orderListItemStatus: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  orderListItemStatusText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
  },
  orderListItemDate: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  orderListItemCancelDate: {
    fontSize: 12,
    color: '#F44336',
    marginBottom: 8,
    fontStyle: 'italic',
  },
  orderListItemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  orderListItemTotal: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  orderListItemPayment: {
    fontSize: 12,
    color: '#666',
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  // Alert Modal Styles
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    width: '80%',
    maxWidth: 340,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  alertTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  alertMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  alertButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  alertButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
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
    fontSize: 14,
    fontWeight: '600',
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  singleAlertButton: {
    alignSelf: 'center',
  },
});
