import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, FlatList, Modal, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

interface OrderItem {
  id: string;
  product_id: string;
  quantity: number;
  price: number;
  my_products?: {
    name: string;
    image_url?: string;
    user_id: string;
    store_owner?: {
      store_name: string;
    };
  };
}

interface Order {
  id: string;
  created_at: string;
  fullName: string;
  address: string;
  phone: string;
  status: string;
  total: number;
  payment_method: string;
  voucher?: string;
  voucher_name?: string;
  image?: string;
  rider_id?: string;
  rider?: {
    id: string;
    name: string;
    phone_number: string;
    vehicle_type: string;
  };
  items: OrderItem[];
  userAddress?: string;
  userBarangay?: string;
  userMunicipality?: string;
}

export default function OrdersToReceiveScreen() {
  const navigation = useNavigation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadToReceiveOrders();
  }, [navigation]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

  const loadToReceiveOrders = async () => {
    try {
      setIsLoading(true);
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in to view orders');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get user profile data for address details
      const { data: userProfileData, error: userProfileError } = await supabase
        .from('users')
        .select('address, barangay, municipality')
        .eq('id', currentUser.id)
        .single();

      if (userProfileError) {
        console.error('Error loading user profile:', userProfileError);
      }

      // Get user's orders that are shipped (need to be received) with rider information
      const { data: ordersData, error: ordersError } = await supabase
        .from('orders')
        .select(`
          *,
          riders (
            id,
            name,
            phone_number,
            vehicle_type
          )
        `)
        .eq('user_id', currentUser.id)
        .eq('status', 'shipped')
        .order('created_at', { ascending: false });

      if (ordersError) {
        console.error('Error loading orders:', ordersError);
        console.error('Orders error details:', {
          message: ordersError.message,
          details: ordersError.details,
          hint: ordersError.hint,
          code: ordersError.code
        });
        showAlert('Error', 'Failed to load orders');
        return;
      }

      if (!ordersData || ordersData.length === 0) {
        setOrders([]);
        return;
      }

      // If Supabase join didn't work, manually fetch rider data
      const ordersNeedingRiders = ordersData.filter(order => order.rider_id);
      let ridersMap = new Map();
      
      if (ordersNeedingRiders.length > 0) {
        const riderIds = ordersNeedingRiders.map(order => order.rider_id).filter(Boolean);
        
        
        const { data: ridersData, error: ridersError } = await supabase
          .from('riders')
          .select('*')
          .in('id', riderIds);
          
        
        
        if (ridersData && !ridersError) {
          ridersData.forEach(rider => {
            ridersMap.set(rider.id, rider);
          });
        }
      }

      // Get voucher information for orders that have vouchers
      const ordersWithVouchers = ordersData.filter(order => order.voucher);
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

      // Get order items for each order
      const orderIds = ordersData.map(order => order.id);
      const { data: orderItems, error: itemsError } = await supabase
        .from('order_items')
        .select(`
          *,
          my_products!inner(
            name, 
            image_url, 
            user_id
          )
        `)
        .in('order_id', orderIds);

      if (itemsError) {
        console.error('Error loading order items:', itemsError);
        return;
      }

      // Get unique seller user_ids to fetch store information
      const sellerIds = [...new Set(orderItems?.map(item => item.my_products?.user_id).filter(Boolean))];
      const { data: storeData, error: storeError } = await supabase
        .from('store-owner')
        .select('user_id, store_name')
        .in('user_id', sellerIds);

      if (storeError) {
        console.error('Error loading store data:', storeError);
      }

      // Create a map of user_id to store_name for quick lookup
      const storeMap = new Map();
      storeData?.forEach(store => {
        storeMap.set(store.user_id, store.store_name);
      });

      // Add store information to order items
      const orderItemsWithStore = orderItems?.map(item => ({
        ...item,
        my_products: item.my_products ? {
          ...item.my_products,
          store_owner: {
            store_name: storeMap.get(item.my_products.user_id) || 'Unknown Store'
          }
        } : undefined
      }));

      // Create a map of voucher code to voucher name for quick lookup
      const voucherMap = new Map();
      vouchersData.forEach(voucher => {
        voucherMap.set(voucher.code, voucher.voucher_name);
      });

      // Combine orders with their items and extract voucher name
      const ordersWithItems = ordersData.map(order => ({
        ...order,
        rider: order.riders || ridersMap.get(order.rider_id) || null, // Use join data first, then manual fetch, then null
        voucher_name: order.voucher ? voucherMap.get(order.voucher) : null,
        items: orderItemsWithStore?.filter(item => item.order_id === order.id) || [],
        userAddress: userProfileData?.address || '',
        userBarangay: userProfileData?.barangay || '',
        userMunicipality: userProfileData?.municipality || ''
      }));

      setOrders(ordersWithItems);      // Debug: Also check if any orders have rider_id set
      const ordersWithRiderIds = ordersWithItems.filter(order => order.rider_id);
      

      // Debug: Manual check for rider data
      if (ordersWithRiderIds.length > 0) {
        const riderIds = ordersWithRiderIds.map(order => order.rider_id).filter(Boolean);
        
        
        const { data: ridersCheck, error: ridersError } = await supabase
          .from('riders')
          .select('*')
          .in('id', riderIds);
          
        
      }

      setOrders(ordersWithItems);
    } catch (error) {
      console.error('Error loading to receive orders:', error);
      showAlert('Error', 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOrderReceived = async (orderId: string) => {
    try {
      showAlert(
        'Confirm Receipt',
        'Are you sure you have received this order?',
        async () => {
          const { error } = await supabase
            .from('orders')
            .update({ status: 'delivered' })
            .eq('id', orderId);

          if (error) {
            console.error('Error updating order status:', error);
            showAlert('Error', 'Failed to update order status');
            return;
          }

          showAlert('Success', 'Order marked as received');
          loadToReceiveOrders(); // Refresh the orders
        }
      );
    } catch (error) {
      console.error('Error confirming order receipt:', error);
      showAlert('Error', 'An unexpected error occurred');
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
      default:
        return '#666';
    }
  };

  const renderOrderItem = ({ item }: { item: Order }) => (
    <TouchableOpacity style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <View style={styles.orderIdContainer}>
          <Text style={styles.orderIdLabel}>Order #</Text>
          <Text style={styles.orderId}>{item.id.slice(-8).toUpperCase()}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
          <FontAwesome5 name="shipping-fast" size={10} color="#fff" style={{ marginRight: 4 }} />
          <Text style={styles.statusText}>SHIPPED</Text>
        </View>
      </View>

      {/* Store Information */}
      {item.items.length > 0 && item.items[0].my_products?.store_owner?.store_name && (
        <View style={styles.storeInfo}>
          <FontAwesome5 name="store" size={12} color="#4CAF50" style={{ marginRight: 6 }} />
          <Text style={styles.storeText}>{item.items[0].my_products.store_owner.store_name}</Text>
        </View>
      )}

      <View style={styles.trackingInfo}>
        <View style={styles.trackingStep}>
          <View style={[styles.trackingDot, { backgroundColor: '#4CAF50' }]} />
          <Text style={styles.trackingText}>Order Confirmed</Text>
        </View>
        <View style={styles.trackingLine} />
        <View style={styles.trackingStep}>
          <View style={[styles.trackingDot, { backgroundColor: '#4CAF50' }]} />
          <Text style={styles.trackingText}>Order Shipped</Text>
        </View>
        <View style={styles.trackingLine} />
        <View style={styles.trackingStep}>
          <View style={[styles.trackingDot, { backgroundColor: '#ddd' }]} />
          <Text style={[styles.trackingText, { color: '#999' }]}>Order Delivered</Text>
        </View>
      </View>

      <View style={styles.orderInfo}>
        <View style={styles.deliveryInfo}>
          <FontAwesome5 name="user" size={14} color="#666" style={{ marginRight: 8 }} />
          <Text style={styles.deliveryText}>{item.fullName}</Text>
        </View>
        <View style={styles.deliveryInfo}>
          <FontAwesome5 name="home" size={14} color="#666" style={{ marginRight: 8 }} />
          <Text style={styles.deliveryText} numberOfLines={2}>
            {item.userAddress || item.userBarangay || item.userMunicipality 
              ? `${item.userAddress ? item.userAddress + ', ' : ''}${item.userBarangay ? item.userBarangay + ', ' : ''}${item.userMunicipality || ''}`
              : item.address || 'No address found'}
          </Text>
        </View>
        <View style={styles.deliveryInfo}>
          <FontAwesome5 name="phone" size={14} color="#666" style={{ marginRight: 8 }} />
          <Text style={styles.deliveryText}>{item.phone}</Text>
        </View>
      </View>

      {/* Delivery Rider Information */}
      {item.rider ? (
        <View style={styles.deliveryPersonContainer}>
          <View style={styles.deliveryPersonHeader}>
            <FontAwesome5 name="motorcycle" size={14} color="#2196F3" style={{ marginRight: 8 }} />
            <Text style={styles.deliveryPersonTitle}>Delivery Rider</Text>
          </View>
          <View style={styles.deliveryPersonDetail}>
            <FontAwesome5 name="user" size={12} color="#666" style={{ marginRight: 6 }} />
            <Text style={styles.deliveryPersonText}>{item.rider.name}</Text>
          </View>
          <View style={styles.deliveryPersonDetail}>
            <FontAwesome5 name="phone" size={12} color="#666" style={{ marginRight: 6 }} />
            <Text style={styles.deliveryPersonText}>{item.rider.phone_number}</Text>
          </View>
          <View style={styles.deliveryPersonDetail}>
            <FontAwesome5 name="motorcycle" size={12} color="#666" style={{ marginRight: 6 }} />
            <Text style={styles.deliveryPersonText}>{item.rider.vehicle_type}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.noRiderContainer}>
          <View style={styles.noRiderHeader}>
            <FontAwesome5 name="exclamation-circle" size={14} color="#FF9800" style={{ marginRight: 8 }} />
            <Text style={styles.noRiderTitle}>No Rider Assigned</Text>
          </View>
          <Text style={styles.noRiderText}>This order hasn't been assigned to a delivery rider yet.</Text>
        </View>
      )}

      <View style={styles.itemsContainer}>
        <Text style={styles.itemsTitle}>Items ({item.items.length}):</Text>
        {item.items.map((orderItem, index) => (
          <View key={index} style={styles.itemRow}>
            <View style={styles.itemInfo}>
              <Text style={styles.itemName}>{orderItem.my_products?.name || 'Unknown Product'}</Text>
              <Text style={styles.itemDetails}>
                Qty: {orderItem.quantity} × ₱{orderItem.price.toFixed(2)}
              </Text>
            </View>
            <Text style={styles.itemTotal}>
              ₱{(orderItem.quantity * orderItem.price).toFixed(2)}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.orderFooter}>
        <View style={styles.orderDate}>
          <FontAwesome5 name="calendar" size={12} color="#666" style={{ marginRight: 4 }} />
          <Text style={styles.dateText}>
            Shipped: {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
        <View style={styles.totalContainer}>
          <Text style={styles.totalLabel}>Total: </Text>
          <Text style={styles.totalAmount}>₱{item.total.toFixed(2)}</Text>
        </View>
      </View>

      <View style={styles.paymentMethodContainer}>
        <FontAwesome5 
          name={item.payment_method === 'cod' ? 'money-bill-wave' : 
                item.payment_method === 'pickup' ? 'store' : 'credit-card'} 
          size={12} 
          color="#666" 
          style={{ marginRight: 4 }} 
        />
        <Text style={styles.paymentMethodText}>
          {item.payment_method === 'cod' ? 'Cash on Delivery' :
           item.payment_method === 'pickup' ? 'Pick Up' :
           item.payment_method === 'emoney' ? 'E-Money' : 'Unknown'}
        </Text>
      </View>

      {/* Voucher Information */}
      {item.voucher && (
        <View style={styles.voucherContainer}>
          <FontAwesome5 name="ticket-alt" size={12} color="#FF6B35" style={{ marginRight: 6 }} />
          <Text style={styles.voucherText}>Voucher: {item.voucher_name || item.voucher}</Text>
        </View>
      )}

      <View style={styles.actionButtonsContainer}>
        <TouchableOpacity 
          style={[styles.actionButton, styles.receivedButton]}
          onPress={() => handleOrderReceived(item.id)}
        >
          <FontAwesome5 name="check" size={12} color="#fff" style={{ marginRight: 4 }} />
          <Text style={styles.actionButtonText}>Order Received</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      <AppHeader 
        title="Orders To Receive" 
        showBackButton={true}
        onBackPress={() => router.back()}
      />

      <View style={styles.content}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading orders...</Text>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <FontAwesome5 name="truck" size={64} color="#ccc" />
            <Text style={styles.emptyTitle}>No Orders to Receive</Text>
            <Text style={styles.emptySubtitle}>
              Shipped orders will appear here for you to track and receive
            </Text>
          </View>
        ) : (
          <FlatList
            data={orders}
            keyExtractor={(item) => item.id}
            renderItem={renderOrderItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContainer}
            ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
          />
        )}
      </View>

      {/* Custom Alert Modal */}
      <Modal
        visible={showAlertModal}
        transparent
        animationType="fade"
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

      <BottomNavigation activeTab="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  content: {
    flex: 1,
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  listContainer: {
    padding: 16,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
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
    marginBottom: 16,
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
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
  },
  trackingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  trackingStep: {
    alignItems: 'center',
  },
  trackingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginBottom: 4,
  },
  trackingText: {
    fontSize: 10,
    color: '#333',
    fontWeight: '500',
  },
  trackingLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#4CAF50',
    marginHorizontal: 8,
  },
  orderInfo: {
    marginBottom: 12,
  },
  deliveryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  deliveryText: {
    fontSize: 12,
    color: '#666',
    flex: 1,
  },
  itemsContainer: {
    marginBottom: 12,
  },
  itemsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  itemDetails: {
    fontSize: 11,
    color: '#666',
  },
  itemTotal: {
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
  totalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 12,
    color: '#666',
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  paymentMethodContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  paymentMethodText: {
    fontSize: 12,
    color: '#666',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 6,
  },
  receivedButton: {
    backgroundColor: '#4CAF50',
  },
  actionButtonText: {
    fontSize: 12,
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
  // Delivery person styles
  deliveryPersonContainer: {
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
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
  // No rider styles
  noRiderContainer: {
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
    marginTop: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#FF9800',
  },
  noRiderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  noRiderTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F57C00',
  },
  noRiderText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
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

