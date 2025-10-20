import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

interface DashboardCard {
  id: string;
  title: string;
  value: string;
  percentage: string;
  icon: string;
  iconColor: string;
}

export default function HomeScreen() {
  const [dashboardData, setDashboardData] = useState<DashboardCard[]>([
    {
      id: '1',
      title: 'Total Revenue',
      value: '₱Loading...',
      percentage: '+6%',
      icon: 'money-bill-wave',
      iconColor: '#4CAF50',
    },
    {
      id: '2',
      title: 'Total Customer',
      value: 'Loading...',
      percentage: '+6%',
      icon: 'users',
      iconColor: '#4CAF50',
    },
    {
      id: '3',
      title: 'Total Transaction',
      value: 'Loading...',
      percentage: '+6%',
      icon: 'exchange-alt',
      iconColor: '#4CAF50',
    },
    {
      id: '4',
      title: 'Total Product',
      value: '0',
      percentage: '+6%',
      icon: 'box',
      iconColor: '#4CAF50',
    },
  ]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Get current user
        let userEmail = null;
        let userId = null;
        let userPhoneNumber = null;
        
        try {
          const currentUserString = await AsyncStorage.getItem('currentUser');
          if (currentUserString) {
            const currentUser = JSON.parse(currentUserString);
            userEmail = currentUser.email;
            userId = currentUser.id; // Try to get ID directly from stored user
            userPhoneNumber = currentUser.phoneNumber;
          }
        } catch (error) {
          console.error('Error getting current user:', error);
        }

        // If we don't have userId, userEmail, or phoneNumber, we can't proceed
        if (!userId && !userEmail && !userPhoneNumber) {
          setDashboardData(prev => prev.map(card => ({
            ...card,
            value: card.title === 'Total Product' ? 'No user' : 
                   card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue' ? 'No user' : card.value
          })));
          return;
        }

        // If we don't have userId from storage, fetch it from database
        if (!userId) {
          let query = supabase.from('users').select('id');
          
          if (userEmail) {
            query = query.eq('email', userEmail);
          } else if (userPhoneNumber) {
            query = query.eq('phone_number', userPhoneNumber);
          }
          
          const { data: userData, error: userError } = await query.single();
            
          if (userError || !userData || !userData.id) {
            console.error('Error fetching user data:', userError);
            setDashboardData(prev => prev.map(card => ({
              ...card,
              value: card.title === 'Total Product' ? 'User not found' : 
                     card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue' ? 'User not found' : card.value
            })));
            return;
          }
          userId = userData.id;
        }

        console.log('Fetching products for user ID:', userId);

        // Fetch user's products
        const { data: myProducts, error: prodError } = await supabase
          .from('my_products')
          .select('id')
          .eq('user_id', userId);

        console.log('Products query result:', { myProducts, prodError });

        if (prodError) {
          console.error('Error fetching products:', prodError);
          setDashboardData(prev => prev.map(card => ({
            ...card,
            value: card.title === 'Total Product' ? 'Error' : card.value
          })));
          return;
        }

        if (!myProducts) {
          console.log('No products data returned');
          setDashboardData(prev => prev.map(card => ({
            ...card,
            value: card.title === 'Total Product' ? '0' : card.value
          })));
          return;
        }

        const productCount = myProducts.length;
        const myProductIds = myProducts.map((p: any) => p.id);
        
        console.log('Found products:', productCount, 'Product IDs:', myProductIds);

        // Update Total Product immediately
        setDashboardData(prev => prev.map(card => 
          card.title === 'Total Product' 
            ? { ...card, value: productCount.toString() }
            : card
        ));

        // If no products, set other metrics to 0
        if (myProductIds.length === 0) {
          setDashboardData(prev => prev.map(card => {
            if (card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue') {
              return { ...card, value: card.title === 'Total Revenue' ? '₱0' : '0' };
            }
            return card;
          }));
          return;
        }

        // Fetch order items for revenue and transaction calculations
        const { data: orderItems, error: orderItemsError } = await supabase
          .from('order_items')
          .select('id, product_id, order_id, orders!inner(status)')
          .in('product_id', myProductIds)
          .not('orders.status', 'in', '(declined,cancelled)');

        if (orderItemsError || !orderItems) {
          console.error('Error fetching order items:', orderItemsError);
          setDashboardData(prev => prev.map(card => {
            if (card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue') {
              return { ...card, value: 'Error' };
            }
            return card;
          }));
          return;
        }

        const orderIds = Array.from(new Set(orderItems.map((oi: any) => oi.order_id)));
        let totalRevenue = 0;
        
        if (orderIds.length > 0) {
          const { data: orders, error: ordersError } = await supabase
            .from('orders')
            .select('id, total, status')
            .in('id', orderIds)
            .not('status', 'in', '(declined,cancelled)');
            
          if (!ordersError && orders) {
            totalRevenue = orders.reduce((sum: number, order: any) => sum + (Number(order.total) || 0), 0);
          }
        }

        // Update all dashboard data
        setDashboardData(prev => prev.map(card => {
          switch (card.title) {
            case 'Total Product':
              return { ...card, value: productCount.toString() };
            case 'Total Customer':
            case 'Total Transaction':
              return { ...card, value: orderItems.length.toString() };
            case 'Total Revenue':
              return { ...card, value: `₱${totalRevenue.toLocaleString()}` };
            default:
              return card;
          }
        }));

      } catch (error) {
        console.error('Dashboard fetch error:', error);
        setDashboardData(prev => prev.map(card => ({
          ...card,
          value: 'Error'
        })));
      }
    };

    fetchDashboardData();
  }, []);

  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: false,
      });
    }
  }, [navigation]);

  const handleBackPress = () => {

    router.back();
  };

  const handleFilterPress = () => {

    console.log('Filter by date pressed');
  };

  const NavIcon = ({ name, label, isActive = false, onPress }: { 
    name: string; 
    label: string; 
    isActive?: boolean;
    onPress?: () => void;
  }) => (
    <TouchableOpacity style={styles.navItem} onPress={onPress}>
      <Ionicons 
        name={name as any} 
        size={24} 
        color={isActive ? '#4CAF50' : '#666'} 
      />
      <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <AppHeader
        title="Dashboard"
        showBackButton={true}
        onBackPress={handleBackPress}
        backgroundColor="#4CAF50"
        textColor="#fff"
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.cardsContainer}>
          {dashboardData.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <FontAwesome5 name={item.icon} size={20} color={item.iconColor} />
                </View>
              </View>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardValue}>{item.value}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <BottomNavigation activeTab="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: '#4CAF50',
    paddingTop: 10,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 20,
  },
  cardsContainer: {
    gap: 16,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f9f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    fontWeight: '500',
  },
  cardValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  bottomNavigation: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  navItem: {
    alignItems: 'center',
    gap: 4,
  },
  navLabel: {
    fontSize: 10,
    color: '#666',
    fontWeight: '500',
  },
  navLabelActive: {
    color: '#4CAF50',
  },
});
