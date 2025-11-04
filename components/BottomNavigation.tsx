import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { canAccessSellerFunctions, checkStoreStatus } from '../lib/storeUtils';

interface NavIconProps {
  name: string;
  label: string;
  isActive?: boolean;
  onPress?: () => void;
}

const NavIcon = ({ name, label, isActive = false, onPress }: NavIconProps) => (
  <TouchableOpacity style={styles.navItem} onPress={onPress}>
    <FontAwesome5 
      name={name} 
      size={20} 
      color={isActive ? '#4CAF50' : '#666'} 
    />
    <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>{label}</Text>
  </TouchableOpacity>
);

interface BottomNavigationProps {
  activeTab?: 'community' | 'message' | 'home' | 'notification' | 'profile';
}

export default function BottomNavigation({ activeTab = 'home' }: BottomNavigationProps) {
  const [hasApprovedStore, setHasApprovedStore] = useState(false);
  const [storeStatus, setStoreStatus] = useState<string | null>(null);

  useEffect(() => {
    checkUserStoreStatus();
  }, []);

  const checkUserStoreStatus = async () => {
    try {
      const canAccess = await canAccessSellerFunctions();
      setHasApprovedStore(canAccess);

      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (currentUserString) {
        const currentUser = JSON.parse(currentUserString);
        setStoreStatus(currentUser.storeStatus || null);
      }
    } catch (error) {
      console.error('Error checking user store status:', error);
    }
  };

  const handleProfilePress = async () => {
    console.log('[BottomNav] Profile pressed, checking store status...');
    // Check latest store status from database
    const storeStatus = await checkStoreStatus();
    console.log('[BottomNav] Store status result:', { hasStore: storeStatus.hasStore, status: storeStatus.status });

    if (!storeStatus.hasStore) {
      // User is NOT registered as store owner - go to manage-products (regular user)
      console.log('[BottomNav] No store, navigating to manage-products');
      router.push('/manage-products');
      return;
    }

    // User has a store - check if accepted/approved
    if (storeStatus.status === 'accepted' || storeStatus.status === 'approved') {
      // Store is accepted/approved - go to sellers-manageproducts
      console.log('[BottomNav] Store accepted/approved, navigating to sellers-manageproducts');
      router.push('/sellers-manageproducts');
    } else {
      // Store is pending or declined - go to manage-products
      console.log('[BottomNav] Store status:', storeStatus.status, ', navigating to manage-products');
      router.push('/manage-products');
    }
  };

  return (
    <View style={styles.bottomNavigation}>
      <NavIcon 
        name="users" 
        label="Community" 
        isActive={activeTab === 'community'}
        onPress={() => router.push('/community')}
      />
      <NavIcon 
        name="comments" 
        label="Message" 
        isActive={activeTab === 'message'}
        onPress={() => router.push('/chats')}
      />
      <NavIcon 
        name="home" 
        label="Home" 
        isActive={activeTab === 'home'}
        onPress={() => router.push('/home')}
      />
      <NavIcon 
        name="bell" 
        label="Notification" 
        isActive={activeTab === 'notification'}
        onPress={() => router.push('/notification')}
      />
      <NavIcon 
        name="user" 
        label="Profile" 
        isActive={activeTab === 'profile'}
        onPress={handleProfilePress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNavigation: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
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
