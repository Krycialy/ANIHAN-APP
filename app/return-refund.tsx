import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

interface UserData {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
}

interface OrderItem {
  id: string;
  product_id: string;
  quantity: number;
  price: number;
  my_products?: {
    name: string;
    user_id: string;
  };
}

interface Order {
  id: string;
  created_at: string;
  status: string;
  total: number;
  payment_method: string;
  items: OrderItem[];
  return_request?: {
    id: string;
    reason: string;
    status: string;
    created_at: string;
    refund_amount: number;
    proof_image?: string;
  };
}

interface ReturnRequest {
  order_id: string;
  reason: string;
  refund_amount: number;
  proof_image?: string;
}

export default function ReturnRefundScreen() {
  const navigation = useNavigation();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [proofImage, setProofImage] = useState<string | null>(null);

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
    loadUserData();
    loadOrders();
  }, [navigation]);

  const loadUserData = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in to view orders');
        return;
      }

      const currentUser = JSON.parse(currentUserString);
      setUserData(currentUser);
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const loadOrders = async () => {
    try {
      setLoading(true);
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // First, get all delivered orders for this user
      const { data: deliveredOrders, error: ordersError } = await supabase
        .from('orders')
        .select(`
          *,
          order_items (
            *,
            my_products (
              name,
              user_id
            )
          )
        `)
        .eq('user_id', currentUser.id)
        .eq('status', 'delivered')
        .order('created_at', { ascending: false });

      if (ordersError) {
        console.error('Error loading delivered orders:', ordersError);
        return;
      }

      // Then, get all return requests for this user
      const { data: returnRequests, error: returnError } = await supabase
        .from('return_requests')
        .select(`
          *,
          orders (
            *,
            order_items (
              *,
              my_products (
                name,
                user_id
              )
            )
          )
        `)
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });

      if (returnError) {
        console.error('Error loading return requests:', returnError);
      }

      // Combine orders: delivered orders + orders with return requests
      const allOrdersMap = new Map();

      // Add delivered orders
      if (deliveredOrders) {
        deliveredOrders.forEach(order => {
          allOrdersMap.set(order.id, {
            ...order,
            items: order.order_items || [],
            return_request: null
          });
        });
      }

      // Add or update orders with return requests
      if (returnRequests) {
        returnRequests.forEach(request => {
          if (request.orders) {
            const existingOrder = allOrdersMap.get(request.order_id);
            const orderData = {
              ...request.orders,
              items: request.orders.order_items || [],
              return_request: {
                id: request.id,
                reason: request.reason,
                status: request.status,
                created_at: request.created_at,
                refund_amount: request.refund_amount
              }
            };

            allOrdersMap.set(request.order_id, orderData);
          }
        });
      }

      // Convert map to array and sort by creation date
      const ordersWithItems = Array.from(allOrdersMap.values())
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setOrders(ordersWithItems);
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const handleReturnRequest = (order: Order) => {
    setSelectedOrder(order);
    setReturnReason('');
    setProofImage(null);
    setShowReturnModal(true);
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        showAlert('Permission Required', 'Please grant permission to access your photos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.5, // Reduce quality to keep file size manageable
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setProofImage(result.assets[0].base64);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      showAlert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const removeImage = () => {
    setProofImage(null);
  };

  const submitReturnRequest = async () => {
    if (!selectedOrder || !returnReason.trim()) {
      showAlert('Error', 'Please provide a reason for the return/refund request');
      return;
    }

    if (!proofImage) {
      showAlert('Error', 'Please upload a proof image for your return/refund request');
      return;
    }

    try {
      setSubmitting(true);

      // Create return request with proof image
      const { error } = await supabase
        .from('return_requests')
        .insert({
          order_id: selectedOrder.id,
          user_id: userData?.id,
          reason: returnReason.trim(),
          status: 'pending',
          refund_amount: selectedOrder.total,
          proof_image: proofImage,
          created_at: new Date().toISOString()
        });

      if (error) {
        console.error('Error submitting return request:', error);
        showAlert('Error', 'Failed to submit return request. Please try again.');
        return;
      }

      showAlert(
        'Return Request Submitted',
        'Your return/refund request has been submitted successfully. We will review it and get back to you soon.',
        () => {
          setShowReturnModal(false);
          setSelectedOrder(null);
          setReturnReason('');
          loadOrders(); // Refresh the orders list
        }
      );
    } catch (error) {
      console.error('Error submitting return request:', error);
      showAlert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return '#FF9800';
      case 'approved':
        return '#4CAF50';
      case 'rejected':
        return '#F44336';
      case 'refunded':
        return '#2196F3';
      default:
        return '#666';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return 'clock';
      case 'approved':
        return 'check-circle';
      case 'rejected':
        return 'times-circle';
      case 'refunded':
        return 'money-check-alt';
      default:
        return 'question-circle';
    }
  };

  const canRequestReturn = (order: Order) => {
    // Can request return if order is delivered and no existing return request
    return order.status === 'delivered' && !order.return_request;
  };

  const renderOrderItem = ({ item }: { item: Order }) => (
    <View style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <View style={styles.orderInfo}>
          <Text style={styles.orderIdLabel}>Order #</Text>
          <Text style={styles.orderId}>{item.id.slice(-8).toUpperCase()}</Text>
        </View>
        <Text style={styles.orderDate}>
          {new Date(item.created_at).toLocaleDateString()}
        </Text>
      </View>

      <View style={styles.orderItems}>
        {item.items.map((orderItem, index) => (
          <View key={index} style={styles.productItem}>
            <View style={styles.productInfo}>
              <Text style={styles.productName}>
                {orderItem.my_products?.name || 'Unknown Product'}
              </Text>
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
        <View style={styles.totalContainer}>
          <Text style={styles.totalLabel}>Total: </Text>
          <Text style={styles.totalAmount}>₱{item.total.toFixed(2)}</Text>
        </View>
      </View>

      {/* Return Request Status or Request Button */}
      {item.return_request ? (
        <View style={styles.returnStatus}>
          <View style={styles.statusContainer}>
            <FontAwesome5 
              name={getStatusIcon(item.return_request.status)} 
              size={16} 
              color={getStatusColor(item.return_request.status)} 
            />
            <Text style={[styles.statusText, { color: getStatusColor(item.return_request.status) }]}>
              Return Request: {item.return_request.status.toUpperCase()}
            </Text>
          </View>
          <Text style={styles.returnReason}>
            Reason: {item.return_request.reason}
          </Text>
          <Text style={styles.returnDate}>
            Requested: {new Date(item.return_request.created_at).toLocaleDateString()}
          </Text>
          {item.return_request.status === 'approved' && (
            <Text style={styles.refundAmount}>
              Refund Amount: ₱{item.return_request.refund_amount.toFixed(2)}
            </Text>
          )}
        </View>
      ) : canRequestReturn(item) ? (
        <TouchableOpacity 
          style={styles.returnButton}
          onPress={() => handleReturnRequest(item)}
        >
          <FontAwesome5 name="undo" size={16} color="#fff" />
          <Text style={styles.returnButtonText}>Request Return/Refund</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.notEligibleContainer}>
          <Text style={styles.notEligibleText}>
            Return/refund not available for this order
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      <AppHeader 
        title="Return/Refund" 
        showBackButton={true}
        onBackPress={() => router.back()}
      />

      <ScrollView 
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading orders...</Text>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <FontAwesome5 name="inbox" size={64} color="#ccc" />
            <Text style={styles.emptyTitle}>No Orders Available</Text>
            <Text style={styles.emptySubtitle}>
              You don't have any delivered orders or return requests yet.
            </Text>
          </View>
        ) : (
          <FlatList
            data={orders}
            keyExtractor={(item) => item.id}
            renderItem={renderOrderItem}
            scrollEnabled={false}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            contentContainerStyle={styles.listContainer}
          />
        )}
      </ScrollView>

      <BottomNavigation activeTab="profile" />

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

      {/* Return Request Modal */}
      <Modal
        visible={showReturnModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowReturnModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Return/Refund Request</Text>
              <TouchableOpacity 
                style={styles.closeButton}
                onPress={() => setShowReturnModal(false)}
              >
                <FontAwesome5 name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>

            {selectedOrder && (
              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                <Text style={styles.orderSummaryTitle}>Order Summary</Text>
                <Text style={styles.orderSummaryText}>
                  Order #{selectedOrder.id.slice(-8).toUpperCase()}
                </Text>
                <Text style={styles.orderSummaryText}>
                  Total: ₱{selectedOrder.total.toFixed(2)}
                </Text>

                <Text style={styles.reasonLabel}>Reason for Return/Refund *</Text>
                <TextInput
                  style={styles.reasonInput}
                  placeholder="Please explain why you want to return/refund this order..."
                  value={returnReason}
                  onChangeText={setReturnReason}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />

                <Text style={styles.proofLabel}>Proof Image *</Text>
                {proofImage ? (
                  <View style={styles.imagePreviewContainer}>
                    <Image 
                      source={{ uri: `data:image/jpeg;base64,${proofImage}` }} 
                      style={styles.imagePreview}
                    />
                    <TouchableOpacity 
                      style={styles.removeImageButton}
                      onPress={removeImage}
                    >
                      <FontAwesome5 name="times-circle" size={24} color="#F44336" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={styles.uploadButton}
                    onPress={pickImage}
                  >
                    <FontAwesome5 name="camera" size={32} color="#4CAF50" />
                    <Text style={styles.uploadButtonText}>Upload Proof Image</Text>
                    <Text style={styles.uploadButtonSubtext}>
                      (Photo of damaged item, receipt, etc.)
                    </Text>
                  </TouchableOpacity>
                )}

                <Text style={styles.noteText}>
                  Note: Your request will be reviewed and you will be notified of the decision within 3-5 business days.
                </Text>

                <View style={styles.modalActions}>
                  <TouchableOpacity 
                    style={styles.cancelButton}
                    onPress={() => setShowReturnModal(false)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                    onPress={submitReturnRequest}
                    disabled={submitting}
                  >
                    <Text style={styles.submitButtonText}>
                      {submitting ? 'Submitting...' : 'Submit Request'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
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
  listContainer: {
    padding: 16,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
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
    lineHeight: 20,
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
  orderInfo: {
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
  orderDate: {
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
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  productDetails: {
    fontSize: 12,
    color: '#666',
  },
  productTotal: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  orderFooter: {
    marginBottom: 12,
  },
  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 14,
    color: '#666',
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  returnStatus: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  returnReason: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  returnDate: {
    fontSize: 12,
    color: '#999',
  },
  refundAmount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginTop: 4,
  },
  returnButton: {
    backgroundColor: '#FF5722',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  returnButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 8,
  },
  notEligibleContainer: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  notEligibleText: {
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBody: {
    padding: 20,
  },
  orderSummaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  orderSummaryText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  reasonLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 20,
    marginBottom: 8,
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  proofLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 20,
    marginBottom: 8,
  },
  uploadButton: {
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f9f9f9',
  },
  uploadButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4CAF50',
    marginTop: 12,
  },
  uploadButtonSubtext: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  imagePreviewContainer: {
    position: 'relative',
    width: '100%',
    height: 200,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f0f0f0',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  noteText: {
    fontSize: 12,
    color: '#999',
    marginTop: 12,
    lineHeight: 16,
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: 20,
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  submitButton: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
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
  confirmButton: {
    backgroundColor: '#4CAF50',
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


