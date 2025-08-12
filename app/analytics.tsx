import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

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
      value: '₱wla pa database',
      percentage: '+6%',
      icon: 'money-bill-wave',
      iconColor: '#4CAF50',
    },
    {
      id: '2',
      title: 'Total Customer',
      value: 'wala pa ngani',
      percentage: '+6%',
      icon: 'users',
      iconColor: '#4CAF50',
    },
    {
      id: '3',
      title: 'Total Transaction',
      value: 'aahh ahh',
      percentage: '+6%',
      icon: 'exchange-alt',
      iconColor: '#4CAF50',
    },
    {
      id: '4',
      title: 'Total Product',
      value: 'wala pa nga',
      percentage: '+6%',
      icon: 'box',
      iconColor: '#4CAF50',
    },
  ]);

  // Hide navigation header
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
    // Navigate back or to previous screen
    router.back();
  };

  const handleFilterPress = () => {
    // Handle filter by date functionality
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
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Dashboard</Text>
        </View>
      </View>

      {/* Filter Option */}
      <TouchableOpacity style={styles.filterButton} onPress={handleFilterPress}>
        <Text style={styles.filterText}>Filter by Date</Text>
        <Ionicons name="chevron-down" size={16} color="#4CAF50" />
      </TouchableOpacity>

      {/* Dashboard Cards */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.cardsContainer}>
          {dashboardData.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <FontAwesome5 name={item.icon} size={20} color={item.iconColor} />
                </View>
                <Text style={styles.cardPercentage}>{item.percentage}</Text>
              </View>
              
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardValue}>{item.value}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.bottomNavigation}>
        <NavIcon name="people-outline" label="Community" />
        <NavIcon name="chatbubble-outline" label="Message" />
        <NavIcon name="home" label="Home" isActive={true} />
        <NavIcon name="notifications-outline" label="Notification" />
        <NavIcon name="person-outline" label="Profile" onPress={() => router.push('/manage-products')} />
      </View>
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
    paddingBottom: 5,
    paddingHorizontal: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 10,
  },
  filterText: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: '500',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 20,
  },
  cardsContainer: {
    gap: 16,
    paddingBottom: 100, // Space for bottom navigation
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
  cardPercentage: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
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
