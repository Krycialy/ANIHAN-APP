import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, FlatList, Image, Modal, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { decryptText } from '../lib/encryptionUtils';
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
  message?: string;
  image?: string;
  rider_id?: string;
  rider?: {
    id: string;
    name: string;
    phone_number: string;
    vehicle_type: string;
  };
  items: OrderItem[];
}

export default function OrdersToPayScreen() {
  const navigation = useNavigation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [customReason, setCustomReason] = useState('');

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

  const cancellationReasons = [
    'Changed my mind',
    'Found a better deal elsewhere',
    'Order was placed by mistake',
    'Delivery time too long',
    'Product no longer needed',
    'Financial constraints',
    'Other (please specify)'
  ];

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadToPayOrders();
  }, [navigation]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

  const loadToPayOrders = async () => {
    try {
      setIsLoading(true);
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in to view orders');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get user's orders that need payment (all pending orders)
      const { data: ordersData, error: ordersError } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', currentUser.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (ordersError) {
        showAlert('Error', 'Failed to load orders');
        return;
      }

      if (!ordersData || ordersData.length === 0) {
        setOrders([]);
        return;
      }

      // Get rider information for orders that have rider_id
      const ordersWithRiders = ordersData.filter(order => order.rider_id);
      const riderIds = ordersWithRiders.map(order => order.rider_id);
      
      let ridersData: any[] = [];
      if (riderIds.length > 0) {
        const { data: riders, error: ridersError } = await supabase
          .from('riders')
          .select('id, name, phone_number, vehicle_type')
          .in('id', riderIds);
        
        
        
        if (!ridersError) {
          ridersData = riders || [];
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
        return;
      }

      // Get unique seller user_ids to fetch store information
      const sellerIds = [...new Set(orderItems?.map(item => item.my_products?.user_id).filter(Boolean))];
      const { data: storeData, error: storeError } = await supabase
        .from('store-owner')
        .select('user_id, store_name')
        .in('user_id', sellerIds);

      if (storeError) {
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

      // Create a map of rider ID to rider data for quick lookup
      const riderMap = new Map();
      ridersData.forEach(rider => {
        riderMap.set(rider.id, rider);
      });

      // Combine orders with their items and extract voucher name
      const ordersWithItems = ordersData.map(order => ({
        ...order,
        rider: order.rider_id ? riderMap.get(order.rider_id) : null, // Map rider data manually
        voucher_name: order.voucher ? voucherMap.get(order.voucher) : null,
        items: orderItemsWithStore?.filter(item => item.order_id === order.id) || []
      }));

      setOrders(ordersWithItems);
    } catch (error) {
      showAlert('Error', 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const cancelOrder = async (orderId: string) => {
    // Find the order to check its creation time
    const order = orders.find(o => o.id === orderId);
    if (!order) {
      showAlert('Error', 'Order not found.');
      return;
    }

    // Check if order is within 24 hours of creation
    const orderTime = new Date(order.created_at).getTime();
    const currentTime = new Date().getTime();
    const hoursDifference = (currentTime - orderTime) / (1000 * 60 * 60);

    if (hoursDifference > 24) {
      showAlert(
        'Cannot Cancel Order',
        'Orders cannot be cancelled after 24 hours of placement. Please contact customer support for assistance.'
      );
      return;
    }

    // Show cancellation reason modal
    setSelectedOrderId(orderId);
    setSelectedOrder(order);
    setCancelReason('');
    setCustomReason('');
    setShowCancelModal(true);
  };

  const handleCancelConfirm = async () => {
    if (!cancelReason) {
      showAlert('Error', 'Please select a reason for cancellation.');
      return;
    }

    if (cancelReason === 'Other (please specify)' && !customReason.trim()) {
      showAlert('Error', 'Please specify your reason for cancellation.');
      return;
    }

    try {
      const finalReason = cancelReason === 'Other (please specify)' 
        ? customReason.trim() 
        : cancelReason;

      const { error } = await supabase
        .from('orders')
        .update({ 
          status: 'pending_cancellation',
          cancellation_reason: finalReason,
          cancellation_requested_at: new Date().toISOString()
        })
        .eq('id', selectedOrderId);

      if (error) {
        showAlert('Error', 'Failed to cancel order. Please try again.');
        return;
      }

      setShowCancelModal(false);
      showAlert('Cancellation Request Sent', 'Your cancellation request has been sent to the seller for review.');
      loadToPayOrders(); // Refresh the orders list
    } catch (error) {
      showAlert('Error', 'An unexpected error occurred.');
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
          <FontAwesome5 name="clock" size={10} color="#fff" style={{ marginRight: 4 }} />
          <Text style={styles.statusText}>PENDING PAYMENT</Text>
        </View>
      </View>

      {/* Store Information */}
      {item.items.length > 0 && item.items[0].my_products?.store_owner?.store_name && (
        <View style={styles.storeInfo}>
          <FontAwesome5 name="store" size={12} color="#4CAF50" style={{ marginRight: 6 }} />
          <Text style={styles.storeText}>{item.items[0].my_products.store_owner.store_name}</Text>
        </View>
      )}

      <View style={styles.orderInfo}>
        <View style={styles.deliveryInfo}>
          <FontAwesome5 name="user" size={12} color="#666" style={{ marginRight: 6 }} />
          <Text style={styles.deliveryText}>{item.fullName}</Text>
        </View>
        <View style={styles.deliveryInfo}>
          <FontAwesome5 name="map-marker-alt" size={12} color="#666" style={{ marginRight: 6 }} />
          <Text style={styles.deliveryText} numberOfLines={2}>{item.address}</Text>
        </View>
        <View style={styles.deliveryInfo}>
          <FontAwesome5 name="phone" size={12} color="#666" style={{ marginRight: 6 }} />
          <Text style={styles.deliveryText}>{item.phone}</Text>
        </View>
      </View>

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
            {new Date(item.created_at).toLocaleDateString()}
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
                item.payment_method === 'pickup' ? 'hand-paper' : 
                'credit-card'} 
          size={12} 
          color="#666" 
          style={{ marginRight: 4 }} 
        />
        <Text style={styles.paymentMethodText}>
          {item.payment_method === 'cod' ? 'Cash on Delivery' :
           item.payment_method === 'pickup' ? 'Pickup' :
           item.payment_method === 'emoney' ? 'E-Money' :
           item.payment_method}
        </Text>
      </View>

      {/* Voucher Information */}
      {item.voucher && (
        <View style={styles.voucherContainer}>
          <FontAwesome5 name="ticket-alt" size={12} color="#FF6B35" style={{ marginRight: 6 }} />
          <Text style={styles.voucherText}>Voucher: {item.voucher_name || item.voucher}</Text>
        </View>
      )}

      {/* Message from Customer */}
      {item.message && (
        <View style={styles.messageContainer}>
          <FontAwesome5 name="comment" size={12} color="#4CAF50" style={{ marginRight: 6 }} />
          <Text style={styles.messageLabel}>Message: </Text>
          <Text style={styles.messageText}>{decryptText(item.message)}</Text>
        </View>
      )}

      {/* E-Money Payment Image */}
      {item.payment_method === 'emoney' && item.image && (
        <View style={styles.paymentImageContainer}>
          <FontAwesome5 name="image" size={12} color="#2196F3" style={{ marginRight: 6 }} />
          <Text style={styles.paymentImageLabel}>Payment Receipt:</Text>
          <TouchableOpacity
            style={styles.paymentImageTouchable}
            onPress={() => {
              // You can add modal functionality here to view full image
              console.log('View payment image:', item.image);
            }}
          >
            <Image 
              source={{ uri: item.image }} 
              style={styles.paymentImage}
              resizeMode="cover"
            />
            <FontAwesome5 name="expand" size={12} color="#fff" style={styles.expandIcon} />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.actionButtonContainer}>
        <TouchableOpacity 
          style={styles.cancelButton}
          onPress={() => cancelOrder(item.id)}
        >
          <FontAwesome5 name="times" size={14} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.cancelButtonText}>Cancel Order</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      <AppHeader 
        title="Orders To Pay" 
        showBackButton={true}
        onBackPress={() => router.back()}
      />

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading orders...</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <FontAwesome5 name="receipt" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>No Orders to Pay</Text>
          <Text style={styles.emptySubtitle}>
            Orders that require payment will appear here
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

      <BottomNavigation activeTab="profile" />

      {/* Cancellation Reason Modal */}
      <Modal
        visible={showCancelModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCancelModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.cancelModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cancel Order</Text>
              <TouchableOpacity 
                onPress={() => setShowCancelModal(false)}
                style={styles.closeButton}
              >
                <FontAwesome5 name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Please select a reason for cancelling this order:
            </Text>

            <ScrollView 
              style={styles.reasonsList}
              showsVerticalScrollIndicator={true}
              nestedScrollEnabled={true}
            >
              {cancellationReasons.map((reason, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.reasonItem,
                    cancelReason === reason && styles.reasonItemSelected
                  ]}
                  onPress={() => setCancelReason(reason)}
                >
                  <View style={[
                    styles.radioButton,
                    cancelReason === reason && styles.radioButtonSelected
                  ]}>
                    {cancelReason === reason && (
                      <View style={styles.radioButtonInner} />
                    )}
                  </View>
                  <Text style={[
                    styles.reasonText,
                    cancelReason === reason && styles.reasonTextSelected
                  ]}>
                    {reason}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {cancelReason === 'Other (please specify)' && (
              <TextInput
                style={styles.customReasonInput}
                placeholder="Please specify your reason..."
                value={customReason}
                onChangeText={setCustomReason}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowCancelModal(false)}
              >
                <Text style={styles.modalCancelButtonText}>Keep Order</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmButton}
                onPress={handleCancelConfirm}
              >
                <Text style={styles.modalConfirmButtonText}>Cancel Order</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
                  style={[styles.alertButton, styles.alertConfirmButton]}
                >
                  <Text style={styles.alertConfirmButtonText}>Confirm</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
                <Text style={styles.alertConfirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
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
    paddingBottom: 100,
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
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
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
  actionButtonContainer: {
    alignItems: 'flex-end',
    marginTop: 8,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F44336',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  cancelButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cancelModal: {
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
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  modalSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
  },
  reasonsList: {
    maxHeight: 300,
    marginBottom: 12,
    paddingVertical: 4,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  reasonItemSelected: {
    backgroundColor: '#E8F5E8',
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#ddd',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioButtonSelected: {
    borderColor: '#4CAF50',
  },
  radioButtonInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#4CAF50',
  },
  reasonText: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  reasonTextSelected: {
    color: '#4CAF50',
    fontWeight: '600',
  },
  customReasonInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginTop: 12,
    marginBottom: 20,
    minHeight: 80,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  modalCancelButton: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  modalConfirmButton: {
    flex: 1,
    backgroundColor: '#F44336',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalConfirmButtonText: {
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
    alignItems: 'flex-start',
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
    color: '#2E7D32',
    flex: 1,
  },
  paymentImageContainer: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#E3F2FD',
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#2196F3',
  },
  paymentImageLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1565C0',
    marginBottom: 8,
  },
  paymentImageTouchable: {
    position: 'relative',
    alignSelf: 'flex-start',
    borderRadius: 8,
    overflow: 'hidden',
  },
  paymentImage: {
    width: 120,
    height: 120,
    borderRadius: 8,
  },
  expandIcon: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: 4,
    borderRadius: 12,
  },
  deliveryPersonContainer: {
    backgroundColor: '#f8f9fa',
    margin: 16,
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  deliveryPersonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  deliveryPersonTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2196F3',
  },
  deliveryPersonDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  deliveryPersonText: {
    fontSize: 12,
    color: '#666',
    flex: 1,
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
  alertCancelButton: {
    backgroundColor: '#f5f5f5',
  },
  alertConfirmButton: {
    backgroundColor: '#4CAF50',
  },
  alertCancelButtonText: {
    color: '#666',
    fontWeight: 'bold',
    fontSize: 14,
  },
  alertConfirmButtonText: {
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

