import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export interface StoreStatus {
  hasStore: boolean;
  status: 'pending' | 'accepted' | 'declined' | null;
  storeData?: any;
}

export const checkStoreStatus = async (): Promise<StoreStatus> => {
  try {
    const currentUserString = await AsyncStorage.getItem('currentUser');
    
    if (!currentUserString) {
      return { hasStore: false, status: null };
    }

    const currentUser = JSON.parse(currentUserString);

    // Check if user has a store in the database
    const { data: storeData, error } = await supabase
      .from('store-owner')
      .select('*')
      .eq('user_id', currentUser.id)
      .single();

    if (error) {
      console.log('No store found for user:', error.message);
      // Update local storage to remove hasStore if no store exists in DB
      const updatedUser = {
        ...currentUser,
        hasStore: false,
        storeStatus: null
      };
      await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));
      return { hasStore: false, status: null };
    }

    if (!storeData) {
      return { hasStore: false, status: null };
    }

    console.log('Store data found:', storeData);

    // Update user data in AsyncStorage with current store status
    const updatedUser = {
      ...currentUser,
      hasStore: true,
      storeStatus: storeData.status,
      storeId: storeData.id
    };
    await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));

    return {
      hasStore: true,
      status: storeData.status,
      storeData
    };
  } catch (error) {
    console.error('Error checking store status:', error);
    return { hasStore: false, status: null };
  }
};

export const canAccessSellerFunctions = async (): Promise<boolean> => {
  const storeStatus = await checkStoreStatus();
  return storeStatus.hasStore && storeStatus.status === 'accepted';
};

export const getStoreStatusMessage = (status: string | null): string => {
  switch (status) {
    case 'pending':
      return 'Your store registration is pending approval. Please wait for admin approval.';
    case 'declined':
      return 'Your store registration has been declined. Please contact support for more information.';
    case 'accepted':
      return 'Your store has been approved! You can now access all seller functions.';
    default:
      return 'No store registration found.';
  }
};
