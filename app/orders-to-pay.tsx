import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, FlatList, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
  image?: string;
  items: OrderItem[];
}

export default function OrdersToPayScreen() {
  const navigation = useNavigation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadToPayOrders();
  }, [navigation]);

  const loadToPayOrders = async () => {
    try {
      setIsLoading(true);
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        Alert.alert('Error', 'You must be logged in to view orders');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get user's orders that need payment (pending orders with COD payment method)
      const { data: ordersData, error: ordersError } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', currentUser.id)
        .eq('status', 'pending')
        .eq('payment_method', 'cod')
        .order('created_at', { ascending: false });

      if (ordersError) {
        console.error('Error loading orders:', ordersError);
        Alert.alert('Error', 'Failed to load orders');
        return;
      }

      if (!ordersData || ordersData.length === 0) {
        setOrders([]);
        return;
      }

      // Get order items for each order
      const orderIds = ordersData.map(order => order.id);
      const { data: orderItems, error: itemsError } = await supabase
        .from('order_items')
        .select(`
          *,
          my_products!inner(name, image_url)
        `)
        .in('order_id', orderIds);

      if (itemsError) {
        console.error('Error loading order items:', itemsError);
        return;
      }

      // Combine orders with their items
      const ordersWithItems = ordersData.map(order => ({
        ...order,
        items: orderItems?.filter(item => item.order_id === order.id) || []
      }));

      setOrders(ordersWithItems);
    } catch (error) {
      console.error('Error loading to pay orders:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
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
          <FontAwesome5 name="clock" size={10} color="#fff" style={{ marginRight: 4 }} />
          <Text style={styles.statusText}>PENDING PAYMENT</Text>
        </View>
      </View>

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
        <FontAwesome5 name="money-bill-wave" size={12} color="#666" style={{ marginRight: 4 }} />
        <Text style={styles.paymentMethodText}>Cash on Delivery</Text>
      </View>

      <View style={styles.actionButtonsContainer}>
        <TouchableOpacity style={[styles.actionButton, styles.cancelButton]}>
          <Text style={styles.actionButtonText}>Cancel Order</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionButton, styles.payButton]}>
          <Text style={styles.actionButtonText}>Ready to Pay</Text>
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

      <View style={styles.content}>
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
      </View>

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
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#F44336',
  },
  payButton: {
    backgroundColor: '#4CAF50',
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
});
