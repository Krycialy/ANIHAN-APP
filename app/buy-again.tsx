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
    TouchableOpacity,
    View
} from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { decryptText } from '../lib/encryptionUtils';
import { supabase } from '../lib/supabase';

interface UserData {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
}

interface DeliveredProduct {
  id: string;
  product_id: string;
  name: string;
  price: number;
  category: string;
  description: string;
  discount?: number;
  image_url?: string;
  quantity: number;
  order_date: string;
  order_id: string;
  last_ordered: string;
  total_times_ordered: number;
  seller_info?: {
    store_name: string;
    user_id: string;
  };
}

export default function BuyAgainScreen() {
  const navigation = useNavigation();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [deliveredProducts, setDeliveredProducts] = useState<DeliveredProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingToCart, setAddingToCart] = useState<string | null>(null);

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
    loadDeliveredProducts();
  }, [navigation]);

  const loadUserData = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in to view your purchase history');
        return;
      }

      const currentUser = JSON.parse(currentUserString);
      setUserData(currentUser);
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const loadDeliveredProducts = async () => {
    try {
      setLoading(true);
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get all delivered orders for this user
      const { data: deliveredOrders, error: ordersError } = await supabase
        .from('orders')
        .select(`
          id,
          created_at,
          order_items (
            id,
            product_id,
            quantity,
            price,
            my_products (
              id,
              name,
              price,
              category,
              description,
              discount,
              image_url,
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

      

      if (!deliveredOrders || deliveredOrders.length === 0) {
        setDeliveredProducts([]);
        return;
      }

      // Process the data to create a unique list of products with order history
      const productMap = new Map<string, DeliveredProduct>();

      // Use for...of loop instead of forEach to handle async operations
      for (const order of deliveredOrders) {
        if (order.order_items) {
          for (const item of order.order_items as any[]) {
            if (item.my_products) {
              const productId = item.product_id;
              const product = Array.isArray(item.my_products) ? item.my_products[0] : item.my_products;
              
              if (!product) continue;
              
              if (productMap.has(productId)) {
                // Update existing product entry
                const existingProduct = productMap.get(productId)!;
                existingProduct.total_times_ordered += 1;
                
                // Update if this order is more recent
                if (new Date(order.created_at) > new Date(existingProduct.last_ordered)) {
                  existingProduct.last_ordered = order.created_at;
                  existingProduct.order_id = order.id;
                  existingProduct.quantity = item.quantity;
                  existingProduct.price = item.price; // Use the price from the order item
                }
              } else {
                // Decrypt description if it exists
                let decryptedDescription = product.description || '';
                if (decryptedDescription) {
                  try {
                    decryptedDescription = await decryptText(decryptedDescription);
                  } catch (decryptError) {
                    console.error('Error decrypting product description:', decryptError);
                    // Keep original description if decryption fails
                  }
                }
                
                // Create new product entry
                productMap.set(productId, {
                  id: item.id,
                  product_id: productId,
                  name: product.name,
                  price: item.price, // Use the price from the order item
                  category: product.category || 'General',
                  description: decryptedDescription,
                  discount: product.discount,
                  image_url: product.image_url,
                  quantity: item.quantity,
                  order_date: order.created_at,
                  order_id: order.id,
                  last_ordered: order.created_at,
                  total_times_ordered: 1,
                  seller_info: {
                    store_name: 'Store', // We'll fetch this separately if needed
                    user_id: product.user_id
                  }
                });
              }
            }
          }
        }
      }

      // Convert map to array and sort by last ordered date
      const productsArray = Array.from(productMap.values())
        .sort((a, b) => new Date(b.last_ordered).getTime() - new Date(a.last_ordered).getTime());

      // Get store names for the sellers
      if (productsArray.length > 0) {
        const sellerIds = [...new Set(productsArray.map(p => p.seller_info?.user_id).filter(Boolean))];
        
        if (sellerIds.length > 0) {
          // First, get user names
          const { data: userData, error: userError } = await supabase
            .from('users')
            .select('id, full_name')
            .in('id', sellerIds);

          // Then, get store names from store-owner table
          const { data: storeData, error: storeError } = await supabase
            .from('store-owner')
            .select('user_id, store_name')
            .in('user_id', sellerIds);

          
          
          

          if (!userError && userData) {
            // Update products with user names and store names
            productsArray.forEach(product => {
              const userInfo = userData.find(user => user.id === product.seller_info?.user_id);
              const storeInfo = storeData?.find(store => store.user_id === product.seller_info?.user_id);
              
              if (userInfo && product.seller_info) {
                // Use store name if available, otherwise use user's full name
                product.seller_info.store_name = storeInfo?.store_name || userInfo.full_name || 'Unknown Seller';
              }
            });
          }
        }
      }

      setDeliveredProducts(productsArray);
    } catch (error) {
      console.error('Error loading delivered products:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadDeliveredProducts();
  };

  const addToCart = async (product: DeliveredProduct) => {
    if (!userData) {
      showAlert('Error', 'You must be logged in to add items to cart');
      return;
    }

    try {
      setAddingToCart(product.product_id);

      // Check if product already exists in cart
      const { data: existingItem, error: checkError } = await supabase
        .from('add_to_cart')
        .select('id, quantity')
        .eq('product_id', product.product_id)
        .eq('user_id', userData.id)
        .maybeSingle();

      if (checkError) {
        console.error('Error checking cart:', checkError);
        showAlert('Error', 'Failed to check cart. Please try again.');
        return;
      }

      if (existingItem) {
        // Update quantity if item already exists
        const { error: updateError } = await supabase
          .from('add_to_cart')
          .update({ 
            quantity: Number(existingItem.quantity) + 1,
            created_at: new Date().toISOString()
          })
          .eq('id', existingItem.id);

        if (updateError) {
          console.error('Error updating cart:', updateError);
          showAlert('Error', 'Failed to update cart. Please try again.');
          return;
        }

        showAlert('Success', `Added another ${product.name} to your cart!`);
      } else {
        // Add new item to cart
        const { error: insertError } = await supabase
          .from('add_to_cart')
          .insert({
            product_id: product.product_id,
            name: product.name,
            price: product.price,
            category: product.category,
            description: product.description,
            discount: product.discount,
            image_url: product.image_url,
            user_email: userData.email || null,
            user_id: userData.id,
            quantity: 1,
            created_at: new Date().toISOString()
          });

        if (insertError) {
          console.error('Error adding to cart:', insertError);
          showAlert('Error', 'Failed to add item to cart. Please try again.');
          return;
        }

        showAlert('Success', `${product.name} added to your cart!`);
      }
    } catch (error) {
      console.error('Error adding to cart:', error);
      showAlert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setAddingToCart(null);
    }
  };

  const getProductIcon = (category: string) => {
    switch (category?.toLowerCase()) {
      case 'vegetables':
        return 'leaf';
      case 'fruits':
        return 'apple-alt';
      case 'grains':
        return 'seedling';
      case 'herbs':
        return 'spa';
      default:
        return 'shopping-bag';
    }
  };

  const getProductColor = (category: string) => {
    switch (category?.toLowerCase()) {
      case 'vegetables':
        return '#4CAF50';
      case 'fruits':
        return '#FF9800';
      case 'grains':
        return '#8BC34A';
      case 'herbs':
        return '#9C27B0';
      default:
        return '#666';
    }
  };

  const renderProductItem = ({ item }: { item: DeliveredProduct }) => (
    <View style={styles.productCard}>
      <View style={styles.productHeader}>
        <View style={styles.productIconContainer}>
          <FontAwesome5 
            name={getProductIcon(item.category)} 
            size={24} 
            color={getProductColor(item.category)} 
          />
        </View>
        <View style={styles.productInfo}>
          <Text style={styles.productName}>{item.name}</Text>
          <Text style={styles.sellerName}>{item.seller_info?.store_name}</Text>
          <Text style={styles.categoryText}>{item.category}</Text>
        </View>
        <View style={styles.priceContainer}>
          <Text style={styles.productPrice}>₱{item.price.toFixed(2)}</Text>
          {item.discount && item.discount > 0 && (
            <Text style={styles.discountText}>{item.discount}% off</Text>
          )}
        </View>
      </View>

      {item.description && (
        <Text style={styles.productDescription} numberOfLines={2}>
          {item.description}
        </Text>
      )}

      <View style={styles.orderHistory}>
        <View style={styles.historyItem}>
          <FontAwesome5 name="calendar" size={12} color="#666" />
          <Text style={styles.historyText}>
            Last ordered: {new Date(item.last_ordered).toLocaleDateString()}
          </Text>
        </View>
        <View style={styles.historyItem}>
          <FontAwesome5 name="redo" size={12} color="#666" />
          <Text style={styles.historyText}>
            Ordered {item.total_times_ordered} time{item.total_times_ordered > 1 ? 's' : ''}
          </Text>
        </View>
        <View style={styles.historyItem}>
          <FontAwesome5 name="shopping-basket" size={12} color="#666" />
          <Text style={styles.historyText}>
            Last quantity: {item.quantity}
          </Text>
        </View>
      </View>

      <View style={styles.productActions}>        
        <TouchableOpacity 
          style={[
            styles.addToCartButton,
            addingToCart === item.product_id && styles.addToCartButtonDisabled
          ]}
          onPress={() => addToCart(item)}
          disabled={addingToCart === item.product_id}
        >
          <FontAwesome5 
            name={addingToCart === item.product_id ? "spinner" : "shopping-cart"} 
            size={14} 
            color="#fff" 
          />
          <Text style={styles.addToCartText}>
            {addingToCart === item.product_id ? 'Adding...' : 'Buy Again'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      <AppHeader 
        title="Buy Again" 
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
            <FontAwesome5 name="spinner" size={32} color="#4CAF50" />
            <Text style={styles.loadingText}>Loading your purchase history...</Text>
          </View>
        ) : deliveredProducts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <FontAwesome5 name="shopping-bag" size={64} color="#ccc" />
            <Text style={styles.emptyTitle}>No Previous Orders</Text>
            <Text style={styles.emptySubtitle}>
              You haven't received any delivered orders yet. Once you receive products, they'll appear here for easy reordering.
            </Text>
            <TouchableOpacity 
              style={styles.shopNowButton}
              onPress={() => router.push('/home')}
            >
              <FontAwesome5 name="store" size={16} color="#fff" />
              <Text style={styles.shopNowText}>Start Shopping</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Your Purchase History</Text>
              <Text style={styles.summaryText}>
                {deliveredProducts.length} different product{deliveredProducts.length > 1 ? 's' : ''} from your delivered orders
              </Text>
              <Text style={styles.summarySubtext}>
                Tap "Buy Again" to quickly add items to your cart
              </Text>
            </View>

            <FlatList
              data={deliveredProducts}
              keyExtractor={(item) => item.product_id}
              renderItem={renderProductItem}
              scrollEnabled={false}
              ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
              contentContainerStyle={styles.listContainer}
            />
          </>
        )}
      </ScrollView>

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

      <BottomNavigation activeTab="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 24,
    marginBottom: 12,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  shopNowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  shopNowText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  summaryCard: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  summaryText: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: '600',
    marginBottom: 4,
  },
  summarySubtext: {
    fontSize: 14,
    color: '#666',
    lineHeight: 18,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  productCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  productIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f8f8f8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  productInfo: {
    flex: 1,
    marginRight: 12,
  },
  productName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  sellerName: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
    marginBottom: 2,
  },
  categoryText: {
    fontSize: 12,
    color: '#888',
    textTransform: 'capitalize',
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  productPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  discountText: {
    fontSize: 12,
    color: '#FF5722',
    fontWeight: '600',
  },
  productDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 18,
    marginBottom: 12,
  },
  orderHistory: {
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  historyText: {
    fontSize: 12,
    color: '#666',
    flex: 1,
  },
  productActions: {
    flexDirection: 'row',
  },
  addToCartButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  addToCartButtonDisabled: {
    backgroundColor: '#ccc',
  },
  addToCartText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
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

