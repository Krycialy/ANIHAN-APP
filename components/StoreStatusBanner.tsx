import { FontAwesome5 } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { checkStoreStatus, getStoreStatusMessage, StoreStatus } from '../lib/storeUtils';

interface StoreStatusBannerProps {
  onStatusChange?: (status: StoreStatus) => void;
}

export default function StoreStatusBanner({ onStatusChange }: StoreStatusBannerProps) {
  const [storeStatus, setStoreStatus] = useState<StoreStatus>({ hasStore: false, status: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStoreStatus();
  }, []);

  const loadStoreStatus = async () => {
    try {
      const status = await checkStoreStatus();
      setStoreStatus(status);
      onStatusChange?.(status);
    } catch (error) {
      console.error('Error loading store status:', error);
    } finally {
      setLoading(false);
    }
  };

  const showStatusDetails = () => {
    Alert.alert(
      'Store Status',
      getStoreStatusMessage(storeStatus.status),
      [{ text: 'OK' }]
    );
  };

  if (loading || !storeStatus.hasStore) {
    return null;
  }

  const getStatusColor = () => {
    switch (storeStatus.status) {
      case 'accepted':
        return '#4CAF50';
      case 'pending':
        return '#FF9800';
      case 'declined':
        return '#F44336';
      default:
        return '#757575';
    }
  };

  const getStatusIcon = () => {
    switch (storeStatus.status) {
      case 'accepted':
        return 'check-circle';
      case 'pending':
        return 'clock';
      case 'declined':
        return 'times-circle';
      default:
        return 'question-circle';
    }
  };

  const getStatusText = () => {
    switch (storeStatus.status) {
      case 'accepted':
        return 'Store Approved';
      case 'pending':
        return 'Store Pending Approval';
      case 'declined':
        return 'Store Registration Declined';
      default:
        return 'Unknown Status';
    }
  };

  return (
    <TouchableOpacity 
      style={[styles.banner, { backgroundColor: getStatusColor() + '15', borderColor: getStatusColor() }]}
      onPress={showStatusDetails}
    >
      <View style={styles.content}>
        <FontAwesome5 
          name={getStatusIcon()} 
          size={16} 
          color={getStatusColor()} 
          style={styles.icon} 
        />
        <View style={styles.textContainer}>
          <Text style={[styles.statusText, { color: getStatusColor() }]}>
            {getStatusText()}
          </Text>
          <Text style={styles.tapText}>Tap for details</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: {
    margin: 16,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  tapText: {
    fontSize: 12,
    color: '#666',
  },
});
