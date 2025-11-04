import { FontAwesome5 } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { checkStoreStatus, getStoreStatusMessage, StoreStatus } from '../lib/storeUtils';

interface StoreStatusBannerProps {
  onStatusChange?: (status: StoreStatus) => void;
}

export default function StoreStatusBanner({ onStatusChange }: StoreStatusBannerProps) {
  const [storeStatus, setStoreStatus] = useState<StoreStatus>({ hasStore: false, status: null });
  const [loading, setLoading] = useState(true);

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
    showAlert(
      'Store Status',
      getStoreStatusMessage(storeStatus.status)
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
    <>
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
        onPress={() => {
          if (!alertAction) {
            hideAlert();
          }
        }}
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
    </>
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


