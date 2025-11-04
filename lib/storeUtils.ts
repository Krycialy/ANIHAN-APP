import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export interface StoreStatus {
  hasStore: boolean;
  status: 'pending' | 'accepted' | 'approved' | 'declined' | 'rejected' | null;
  storeData?: any;
}

export const checkStoreStatus = async (): Promise<StoreStatus> => {
  try {
    const currentUserString = await AsyncStorage.getItem('currentUser');
    
    if (!currentUserString) {
      console.log('[checkStoreStatus] No current user in AsyncStorage');
      return { hasStore: false, status: null };
    }

    const currentUser = JSON.parse(currentUserString);
    console.log('[checkStoreStatus] Checking store for user:', currentUser.id);

    // Check if user has a store in the database
    const { data: storeData, error } = await supabase
      .from('store-owner')
      .select('*')
      .eq('user_id', currentUser.id)
      .single();

    if (error) {
      console.log('[checkStoreStatus] No store found or error:', error.message);
      // Silently handle case where no store exists for user
      const updatedUser = {
        ...currentUser,
        hasStore: false,
        storeStatus: null
      };
      await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));
      return { hasStore: false, status: null };
    }

    if (!storeData) {
      console.log('[checkStoreStatus] No store data returned');
      return { hasStore: false, status: null };
    }

    console.log('[checkStoreStatus] Store found! Status:', storeData.status);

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
  // Accept both 'accepted' and 'approved' status
  return storeStatus.hasStore && (storeStatus.status === 'accepted' || storeStatus.status === 'approved');
};

export const getStoreStatusMessage = (status: string | null): string => {
  switch (status) {
    case 'pending':
      return 'Your store registration is pending approval. Please wait for admin approval.';
    case 'declined':
    case 'rejected':
      return 'Your store registration has been declined. Please contact support for more information.';
    case 'accepted':
    case 'approved':
      return 'Your store has been approved! You can now access all seller functions.';
    default:
      return 'No store registration found.';
  }
};
