import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    FlatList,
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
import SellerProtectedScreen from '../components/SellerProtectedScreen';
import { supabase } from '../lib/supabase';

interface UserData {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
}

interface ReturnRequest {
  id: string;
  order_id: string;
  user_id: string;
  reason: string;
  status: string;
  refund_amount: number;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  users?: {
    full_name: string;
    email: string;
  };
  orders?: {
    id: string;
    total: number;
    created_at: string;
    order_items?: {
      my_products?: {
        name: string;
      };
    }[];
  };
}

export default function ManageReturnRequestsScreen() {
  const navigation = useNavigation();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ReturnRequest | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [processing, setProcessing] = useState(false);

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
    if (alertAction) {
      alertAction();
      setAlertAction(null);
    }
  };

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadUserData();
    loadReturnRequests();
  }, [navigation]);

  const loadUserData = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in to view return requests');
        return;
      }

      const currentUser = JSON.parse(currentUserString);
      setUserData(currentUser);
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const loadReturnRequests = async () => {
    try {
      setLoading(true);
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
        
        setReturnRequests([]);
        return;
      }

      const productIds = sellerProducts.map(p => p.id);

      // Get all order items for these products
      const { data: orderItems, error: orderItemsError } = await supabase
        .from('order_items')
        .select('order_id')
        .in('product_id', productIds);

      if (orderItemsError || !orderItems) {
        console.error('Error loading order items:', orderItemsError);
        return;
      }

      // Get unique order IDs
      const orderIds = [...new Set(orderItems.map(item => item.order_id))];

      if (orderIds.length === 0) {
        setReturnRequests([]);
        return;
      }

      // Get return requests for these orders
      const { data: requests, error: requestsError } = await supabase
        .from('return_requests')
        .select(`
          *,
          users!return_requests_user_id_fkey (
            full_name,
            email
          ),
          orders!return_requests_order_id_fkey (
            id,
            total,
            created_at,
            order_items (
              my_products (
                name
              )
            )
          )
        `)
        .in('order_id', orderIds)
        .order('created_at', { ascending: false });

      if (requestsError) {
        console.error('Error loading return requests:', requestsError);
        return;
      }

      setReturnRequests(requests || []);
    } catch (error) {
      console.error('Error loading return requests:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadReturnRequests();
  };

  const handleRequestAction = (request: ReturnRequest) => {
    setSelectedRequest(request);
    setAdminNotes(request.admin_notes || '');
    setShowModal(true);
  };

  const updateRequestStatus = async (status: 'approved' | 'rejected') => {
    if (!selectedRequest) return;

    try {
      setProcessing(true);

      const { error } = await supabase
        .from('return_requests')
        .update({
          status,
          admin_notes: adminNotes.trim() || null,
          processed_at: new Date().toISOString()
        })
        .eq('id', selectedRequest.id);

      if (error) {
        console.error('Error updating return request:', error);
        showAlert('Error', 'Failed to update return request. Please try again.');
        return;
      }

      showAlert(
        'Success',
        `Return request has been ${status}.`,
        () => {
          setShowModal(false);
          setSelectedRequest(null);
          setAdminNotes('');
          loadReturnRequests(); // Refresh the list
        }
      );
    } catch (error) {
      console.error('Error updating return request:', error);
      showAlert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setProcessing(false);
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

  const renderRequestItem = ({ item }: { item: ReturnRequest }) => (
    <View style={styles.requestCard}>
      <View style={styles.requestHeader}>
        <View style={styles.requestInfo}>
          <Text style={styles.orderIdLabel}>Return Request</Text>
          <Text style={styles.orderId}>#{item.id.slice(-8).toUpperCase()}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
          <FontAwesome5 
            name={getStatusIcon(item.status)} 
            size={10} 
            color="#fff" 
            style={{ marginRight: 4 }} 
          />
          <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.customerInfo}>
        <Text style={styles.customerName}>
          Customer: {item.users?.full_name || 'Unknown'}
        </Text>
        <Text style={styles.customerEmail}>
          {item.users?.email || 'No email'}
        </Text>
      </View>

      <View style={styles.orderInfo}>
        <Text style={styles.orderInfoText}>
          Order #{item.order_id.slice(-8).toUpperCase()}
        </Text>
        <Text style={styles.orderInfoText}>
          Order Total: ₱{item.orders?.total?.toFixed(2) || '0.00'}
        </Text>
        <Text style={styles.orderInfoText}>
          Refund Amount: ₱{item.refund_amount.toFixed(2)}
        </Text>
      </View>

      <View style={styles.reasonContainer}>
        <Text style={styles.reasonLabel}>Reason:</Text>
        <Text style={styles.reasonText}>{item.reason}</Text>
      </View>

      {item.admin_notes && (
        <View style={styles.notesContainer}>
          <Text style={styles.notesLabel}>Admin Notes:</Text>
          <Text style={styles.notesText}>{item.admin_notes}</Text>
        </View>
      )}

      <View style={styles.requestFooter}>
        <Text style={styles.requestDate}>
          Requested: {new Date(item.created_at).toLocaleDateString()}
        </Text>
        {item.status === 'pending' && (
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => handleRequestAction(item)}
          >
            <Text style={styles.actionButtonText}>Review</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  return (
    <SellerProtectedScreen>
      <View style={styles.container}>
        <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
        
        <AppHeader 
          title="Return Requests" 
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
              <Text style={styles.loadingText}>Loading return requests...</Text>
            </View>
          ) : returnRequests.length === 0 ? (
            <View style={styles.emptyContainer}>
              <FontAwesome5 name="clipboard-list" size={64} color="#ccc" />
              <Text style={styles.emptyTitle}>No Return Requests</Text>
              <Text style={styles.emptySubtitle}>
                Return requests for your products will appear here.
              </Text>
            </View>
          ) : (
            <FlatList
              data={returnRequests}
              keyExtractor={(item) => item.id}
              renderItem={renderRequestItem}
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
            <View style={styles.alertBox}>
              <Text style={styles.alertTitle}>{alertTitle}</Text>
              <Text style={styles.alertMessage}>{alertMessage}</Text>
              <TouchableOpacity onPress={hideAlert} style={{ marginTop: 20, alignSelf: 'flex-end' }}>
                <Text style={{ color: '#4CAF50', fontWeight: 'bold', fontSize: 16 }}>OK</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* Action Modal */}
        <Modal
          visible={showModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Review Return Request</Text>
                <TouchableOpacity 
                  style={styles.closeButton}
                  onPress={() => setShowModal(false)}
                >
                  <FontAwesome5 name="times" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              {selectedRequest && (
                <View style={styles.modalBody}>
                  <Text style={styles.requestSummary}>
                    Customer: {selectedRequest.users?.full_name}
                  </Text>
                  <Text style={styles.requestSummary}>
                    Order: #{selectedRequest.order_id.slice(-8).toUpperCase()}
                  </Text>
                  <Text style={styles.requestSummary}>
                    Refund: ₱{selectedRequest.refund_amount.toFixed(2)}
                  </Text>
                  <Text style={styles.requestSummary}>
                    Reason: {selectedRequest.reason}
                  </Text>

                  <Text style={styles.notesLabel}>Admin Notes (Optional):</Text>
                  <TextInput
                    style={styles.notesInput}
                    placeholder="Add notes about your decision..."
                    value={adminNotes}
                    onChangeText={setAdminNotes}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                  />

                  <View style={styles.modalActions}>
                    <TouchableOpacity 
                      style={[styles.rejectButton, processing && styles.buttonDisabled]}
                      onPress={() => updateRequestStatus('rejected')}
                      disabled={processing}
                    >
                      <FontAwesome5 name="times" size={16} color="#fff" />
                      <Text style={styles.rejectButtonText}>Reject</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity 
                      style={[styles.approveButton, processing && styles.buttonDisabled]}
                      onPress={() => updateRequestStatus('approved')}
                      disabled={processing}
                    >
                      <FontAwesome5 name="check" size={16} color="#fff" />
                      <Text style={styles.approveButtonText}>Approve</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </View>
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
  requestCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  requestInfo: {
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
  customerInfo: {
    marginBottom: 12,
  },
  customerName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  customerEmail: {
    fontSize: 12,
    color: '#666',
  },
  orderInfo: {
    marginBottom: 12,
  },
  orderInfoText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  reasonContainer: {
    marginBottom: 12,
  },
  reasonLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  reasonText: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  notesContainer: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  notesText: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  requestFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  requestDate: {
    fontSize: 11,
    color: '#999',
  },
  actionButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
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
  requestSummary: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#F44336',
    borderRadius: 8,
  },
  rejectButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 8,
  },
  approveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#4CAF50',
    borderRadius: 8,
  },
  approveButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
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
});


