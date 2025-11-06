import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    BackHandler,
    FlatList,
    Image,
    Modal,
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

interface OrderToReview {
  id: string;
  created_at: string;
  status: string;
  total: number;
  payment_method: string;
  fullName: string;
  address: string;
  phone: string;
  rider_id?: string;
  rider?: {
    id: string;
    name: string;
    phone_number: string;
    vehicle_type: string;
  };
  items: OrderItem[];
}

interface OrderItem {
  id: string;
  product_id: string;
  quantity: number;
  price: number;
  product_name: string;
  my_products?: {
    name: string;
    user_id: string;
  };
}

interface ReviewData {
  orderId: string;
  rating: number;
  comment: string;
  imageBase64?: string;
}

export default function OrdersToReviewScreen() {
  const navigation = useNavigation();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [ordersToReview, setOrdersToReview] = useState<OrderToReview[]>([]);
  const [existingReviews, setExistingReviews] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<OrderToReview | null>(null);
  const [reviewData, setReviewData] = useState<ReviewData>({
    orderId: '',
    rating: 0,
    comment: ''
  });
  const [showReviewForm, setShowReviewForm] = useState(false);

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
  const [submittingReview, setSubmittingReview] = useState(false);

  // Function to pick and convert image to base64
  const pickImage = async () => {
    try {
      // Request permission
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (permissionResult.granted === false) {
        showAlert('Permission Required', 'Permission to access camera roll is required!');
        return;
      }

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0] && result.assets[0].base64) {
        const base64 = result.assets[0].base64;
        setReviewData(prev => ({ ...prev, imageBase64: base64 }));
      }
    } catch (error) {
      console.error('Error picking image:', error);
      showAlert('Error', 'Failed to pick image');
    }
  };

  // Function to remove selected image
  const removeImage = () => {
    setReviewData(prev => ({ ...prev, imageBase64: undefined }));
  };

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadUserData();
    loadOrdersToReview();
  }, [navigation]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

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

  const loadOrdersToReview = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get delivered orders that haven't been reviewed with rider information
      const { data: orders, error: ordersError } = await supabase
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
        .eq('status', 'delivered')
        .order('created_at', { ascending: false });

      if (ordersError || !orders) {
        console.error('Error loading orders to review:', ordersError);
        return;
      }

      // Get order items for these orders
      const orderIds = orders.map(order => order.id);
      
      if (orderIds.length === 0) {
        setOrdersToReview([]);
        return;
      }

      const { data: orderItems, error: itemsError } = await supabase
        .from('order_items')
        .select(`
          *,
          my_products (
            name,
            user_id
          )
        `)
        .in('order_id', orderIds);

      if (itemsError || !orderItems) {
        console.error('Error loading order items:', itemsError);
        return;
      }

      // Combine orders with their items
      const ordersWithItems = orders.map(order => ({
        ...order,
        items: orderItems.filter(item => item.order_id === order.id)
      }));

      // Check for existing reviews
      const { data: existingReviewsData, error: reviewsError } = await supabase
        .from('reviews')
        .select('order_id')
        .eq('user_id', currentUser.id)
        .in('order_id', orderIds);

      if (!reviewsError && existingReviewsData) {
        const reviewedOrderIds = new Set(existingReviewsData.map(review => review.order_id));
        setExistingReviews(reviewedOrderIds);
      } else {
        setExistingReviews(new Set());
      }

      setOrdersToReview(ordersWithItems);
    } catch (error) {
      console.error('Error loading orders to review:', error);
    }
  };

  const handleReviewOrder = (order: OrderToReview) => {
    setSelectedOrder(order);
    setReviewData({
      orderId: order.id,
      rating: 0,
      comment: ''
    });
    setShowReviewForm(true);
  };

  const handleStarPress = (rating: number) => {
    setReviewData(prev => ({
      ...prev,
      rating
    }));
  };

  const submitReview = async () => {
    if (reviewData.rating === 0) {
      showAlert('Error', 'Please select a rating');
      return;
    }

    try {
      setSubmittingReview(true);

      // Submit review to database
      const { error } = await supabase
        .from('reviews')
        .insert({
          order_id: reviewData.orderId,
          user_id: userData?.id,
          rating: reviewData.rating,
          comment: reviewData.comment.trim() || null,
          img_url: reviewData.imageBase64 || undefined,
          created_at: new Date().toISOString()
        });

      if (error) {
        console.error('Error submitting review:', error);
        showAlert('Error', 'Failed to submit review');
        return;
      }

      // Add the order to existing reviews set
      setExistingReviews(prev => new Set([...prev, reviewData.orderId]));

      showAlert('Success', 'Review submitted successfully!', () => {
        setShowReviewForm(false);
        setSelectedOrder(null);
        loadOrdersToReview(); // Refresh the list
      });

    } catch (error) {
      console.error('Error submitting review:', error);
      showAlert('Error', 'An error occurred while submitting review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const renderStars = () => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <TouchableOpacity
          key={i}
          onPress={() => handleStarPress(i)}
          style={styles.starButton}
        >
          <FontAwesome5
            name="star"
            size={32}
            color={i <= reviewData.rating ? '#FFD700' : '#DDD'}
            solid={i <= reviewData.rating}
          />
        </TouchableOpacity>
      );
    }
    return stars;
  };

  const renderOrderItem = ({ item }: { item: OrderToReview }) => (
    <View style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <View style={styles.orderIdContainer}>
          <Text style={styles.orderIdLabel}>Order #</Text>
          <Text style={styles.orderId}>{item.id.slice(-8).toUpperCase()}</Text>
        </View>
        <View style={styles.statusBadge}>
          <FontAwesome5 name="check-double" size={10} color="#fff" style={{ marginRight: 4 }} />
          <Text style={styles.statusText}>DELIVERED</Text>
        </View>
      </View>

      <View style={styles.orderDetails}>
        <View style={styles.detailRow}>
          <FontAwesome5 name="calendar" size={12} color="#666" style={{ marginRight: 8 }} />
          <Text style={styles.detailText}>
            Delivered on {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
        
        <View style={styles.detailRow}>
          <FontAwesome5 name="map-marker-alt" size={12} color="#666" style={{ marginRight: 8 }} />
          <Text style={styles.detailText} numberOfLines={2}>
            {item.address}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <FontAwesome5 name="credit-card" size={12} color="#666" style={{ marginRight: 8 }} />
          <Text style={styles.detailText}>
            Total: ₱{item.total.toFixed(2)}
          </Text>
        </View>
      </View>

      {/* Delivery Rider Information */}
      {item.rider && (
        <View style={styles.deliveryPersonContainer}>
          <View style={styles.deliveryPersonHeader}>
            <FontAwesome5 name="motorcycle" size={14} color="#2196F3" style={{ marginRight: 8 }} />
            <Text style={styles.deliveryPersonTitle}>Delivered by</Text>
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
      )}

      <View style={styles.itemsSection}>
        <Text style={styles.itemsTitle}>Items Ordered:</Text>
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

      {existingReviews.has(item.id) ? (
        <TouchableOpacity 
          style={[styles.reviewButton, styles.reviewedButton]}
          disabled={true}
        >
          <FontAwesome5 name="check-circle" size={16} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.reviewButtonText}>Already Reviewed</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity 
          style={styles.reviewButton}
          onPress={() => handleReviewOrder(item)}
        >
          <FontAwesome5 name="star" size={16} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.reviewButtonText}>Write Review</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (showReviewForm && selectedOrder) {
    return (
      <View style={styles.container}>
        <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
        
        <AppHeader 
          title="Write Review" 
          showBackButton={true}
          onBackPress={() => setShowReviewForm(false)}
        />

        <ScrollView style={styles.reviewFormContainer}>
          <View style={styles.orderSummary}>
            <Text style={styles.reviewTitle}>Review Your Order</Text>
            <Text style={styles.orderIdText}>
              Order #{selectedOrder.id.slice(-8).toUpperCase()}
            </Text>
            
            <View style={styles.itemsList}>
              {selectedOrder.items.map((item, index) => (
                <View key={index} style={styles.reviewItemRow}>
                  <Text style={styles.reviewItemName}>
                    {item.my_products?.name || 'Unknown Product'}
                  </Text>
                  <Text style={styles.reviewItemQty}>Qty: {item.quantity}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.ratingSection}>
            <Text style={styles.ratingTitle}>How was your experience?</Text>
            <View style={styles.starsContainer}>
              {renderStars()}
            </View>
            <Text style={styles.ratingText}>
              {reviewData.rating === 0 ? 'Tap to rate' : 
               reviewData.rating === 1 ? 'Poor' :
               reviewData.rating === 2 ? 'Fair' :
               reviewData.rating === 3 ? 'Good' :
               reviewData.rating === 4 ? 'Very Good' : 'Excellent'}
            </Text>
          </View>

          <View style={styles.commentSection}>
            <Text style={styles.commentTitle}>Write your review</Text>
            <TextInput
              style={styles.commentInput}
              placeholder="Share your experience with this order..."
              multiline
              numberOfLines={4}
              value={reviewData.comment}
              onChangeText={(text) => setReviewData(prev => ({ ...prev, comment: text }))}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.photoSection}>
            <Text style={styles.photoTitle}>Upload Photo (Optional)</Text>
            {reviewData.imageBase64 ? (
              <View style={styles.imagePreviewContainer}>
                <Image 
                  source={{ uri: `data:image/jpeg;base64,${reviewData.imageBase64}` }} 
                  style={styles.imagePreview}
                />
                <TouchableOpacity 
                  style={styles.removeImageButton}
                  onPress={removeImage}
                >
                  <FontAwesome5 name="times" size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.uploadButton}
                onPress={pickImage}
              >
                <FontAwesome5 name="camera" size={24} color="#4CAF50" />
                <Text style={styles.uploadButtonText}>Tap to upload photo</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.submitSection}>
            <TouchableOpacity 
              style={[styles.submitButton, submittingReview && styles.disabledButton]}
              onPress={submitReview}
              disabled={submittingReview}
            >
              <Text style={styles.submitButtonText}>
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      <AppHeader 
        title="Orders to Review" 
        showBackButton={true}
        onBackPress={() => router.back()}
      />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Delivered Orders</Text>
        <Text style={styles.headerSubtitle}>
          Share your experience with these completed orders
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading orders...</Text>
        </View>
      ) : ordersToReview.length === 0 ? (
        <View style={styles.emptyContainer}>
          <FontAwesome5 name="star" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>No Orders to Review</Text>
          <Text style={styles.emptySubtitle}>
            Completed orders that need reviews will appear here
          </Text>
        </View>
      ) : (
        <FlatList
          data={ordersToReview}
          keyExtractor={(item) => item.id}
          renderItem={renderOrderItem}
          contentContainerStyle={styles.listContainer}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        />
      )}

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
              <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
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
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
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
    lineHeight: 20,
  },
  listContainer: {
    padding: 16,
    paddingBottom: 80,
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
    backgroundColor: '#4CAF50',
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
  },
  orderDetails: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailText: {
    fontSize: 12,
    color: '#666',
    flex: 1,
  },
  itemsSection: {
    marginBottom: 16,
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
  storeName: {
    fontSize: 10,
    color: '#4CAF50',
    fontStyle: 'italic',
  },
  itemTotal: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  reviewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    borderRadius: 8,
  },
  reviewedButton: {
    backgroundColor: '#9E9E9E',
    opacity: 0.6,
  },
  reviewButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  // Review form styles
  reviewFormContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  orderSummary: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
  },
  reviewTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  orderIdText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  itemsList: {
    paddingTop: 8,
  },
  reviewItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  reviewItemName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  reviewItemQty: {
    fontSize: 12,
    color: '#666',
  },
  ratingSection: {
    backgroundColor: '#fff',
    margin: 16,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  ratingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  starsContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  starButton: {
    padding: 4,
  },
  ratingText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  commentSection: {
    backgroundColor: '#fff',
    margin: 16,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
  },
  commentTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  commentInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#333',
    minHeight: 100,
    backgroundColor: '#f8f9fa',
  },
  photoSection: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
  },
  photoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  uploadButton: {
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8f9fa',
  },
  uploadButtonText: {
    fontSize: 14,
    color: '#4CAF50',
    marginTop: 8,
    fontWeight: '500',
  },
  imagePreviewContainer: {
    position: 'relative',
    alignItems: 'center',
  },
  imagePreview: {
    width: 200,
    height: 150,
    borderRadius: 8,
    resizeMode: 'cover',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FF5722',
    borderRadius: 15,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitSection: {
    padding: 16,
  },
  submitButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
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

