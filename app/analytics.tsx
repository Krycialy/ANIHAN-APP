import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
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
        let userEmail = null;
        try {
          const currentUserString = await AsyncStorage.getItem('currentUser');
          if (currentUserString) {
            const currentUser = JSON.parse(currentUserString);
            userEmail = currentUser.email;
          }
        } catch {}
        if (!userEmail) {
          setDashboardData(prev => prev.map(card =>
            card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue'
              ? { ...card, value: 'No user' }
              : card
          ));
          return;
        }

        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('id')
          .eq('email', userEmail)
          .single();
        if (userError || !userData || !userData.id) {
          setDashboardData(prev => prev.map(card =>
            card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue'
              ? { ...card, value: 'No user' }
              : card
          ));
          return;
        }
        const userId = userData.id;
        const { data: myProducts, error: prodError } = await supabase
          .from('my_products')
          .select('id')
          .eq('user_id', userId);
        if (prodError || !myProducts) {
          setDashboardData(prev => prev.map(card =>
            card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue'
              ? { ...card, value: 'Error' }
              : card
          ));
          return;
        }
        const myProductIds = myProducts.map((p: any) => p.id);
        if (myProductIds.length === 0) {
          setDashboardData(prev => prev.map(card =>
            card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue'
              ? { ...card, value: '0' }
              : card
          ));
          return;
        }
        const { data: orderItems, error: orderItemsError } = await supabase
          .from('order_items')
          .select('id, product_id, order_id')
          .in('product_id', myProductIds);
        if (orderItemsError || !orderItems) {
          setDashboardData(prev => prev.map(card =>
            card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue'
              ? { ...card, value: 'Error' }
              : card
          ));
          return;
        }
        // For revenue, get all order_ids from these orderItems
        const orderIds = Array.from(new Set(orderItems.map((oi: any) => oi.order_id)));
        let totalRevenue = 0;
        if (orderIds.length > 0) {
          const { data: orders, error: ordersError } = await supabase
            .from('orders')
            .select('id, subtotal')
            .in('id', orderIds);
          if (!ordersError && orders) {
            totalRevenue = orders.reduce((sum: number, order: any) => sum + (Number(order.subtotal) || 0), 0);
          }
        }
        setDashboardData(prev => prev.map(card => {
          if (card.title === 'Total Customer' || card.title === 'Total Transaction') {
            return { ...card, value: orderItems.length.toString() };
          }
          if (card.title === 'Total Revenue') {
            return { ...card, value: `₱${totalRevenue.toLocaleString()}` };
          }
          return card;
        }));
      } catch (e) {
        setDashboardData(prev => prev.map(card =>
          card.title === 'Total Customer' || card.title === 'Total Transaction' || card.title === 'Total Revenue'
            ? { ...card, value: 'Error' }
            : card
        ));
      }

      try {
        let userEmail = null;
        try {
          const currentUserString = await (await import('@react-native-async-storage/async-storage')).default.getItem('currentUser');
          if (currentUserString) {
            const currentUser = JSON.parse(currentUserString);
            userEmail = currentUser.email;
          }
        } catch {}
        if (!userEmail) {
          setDashboardData(prev => prev.map(card =>
            card.title === 'Total Product'
              ? { ...card, value: 'No user' }
              : card
          ));
          return;
        }
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('id')
          .eq('email', userEmail)
          .single();
        if (userError || !userData || !userData.id) {
          setDashboardData(prev => prev.map(card =>
            card.title === 'Total Product'
              ? { ...card, value: 'No user' }
              : card
          ));
          return;
        }
        const userId = userData.id;
        const { data: myProducts, error: prodError } = await supabase
          .from('my_products')
          .select('id')
          .eq('user_id', userId);
        if (!prodError && myProducts) {
          setDashboardData(prev => prev.map(card =>
            card.title === 'Total Product'
              ? { ...card, value: myProducts.length.toString() }
              : card
          ));
        } else {
          setDashboardData(prev => prev.map(card =>
            card.title === 'Total Product'
              ? { ...card, value: 'Error' }
              : card
          ));
        }
      } catch (e) {
        setDashboardData(prev => prev.map(card =>
          card.title === 'Total Product'
            ? { ...card, value: 'Error' }
            : card
        ));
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
