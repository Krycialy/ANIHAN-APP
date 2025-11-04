import { FontAwesome5 } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { canAccessSellerFunctions, checkStoreStatus, getStoreStatusMessage } from '../lib/storeUtils';

interface SellerProtectedScreenProps {
  children: React.ReactNode;
  fallbackScreen?: string;
}

export default function SellerProtectedScreen({ children, fallbackScreen = '/manage-products' }: SellerProtectedScreenProps) {
  const [canAccess, setCanAccess] = useState<boolean | null>(true);
  const [storeStatus, setStoreStatus] = useState<string | null>(null);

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
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const hasAccess = await canAccessSellerFunctions();
      const status = await checkStoreStatus();
      
      setCanAccess(hasAccess);
      setStoreStatus(status.status);

      if (!hasAccess && !status.hasStore) {
        // No store registered
        showAlert(
          'Store Registration Required',
          'You need to register your store before accessing seller functions.',
          () => router.push('/store-registration')
        );
      }
    } catch (error) {
      console.error('Error checking seller access:', error);
      setCanAccess(false);
    }
  };

  if (canAccess) {
    // User has access, render the protected content
    return <>{children}</>;
  }

  // User doesn't have access, show status message
  return (
    <View style={styles.accessDeniedContainer}>
      <View style={styles.iconContainer}>
        <FontAwesome5 
          name={storeStatus === 'pending' ? 'clock' : (storeStatus === 'declined' || storeStatus === 'rejected') ? 'times-circle' : 'store'} 
          size={64} 
          color={storeStatus === 'pending' ? '#FF9800' : (storeStatus === 'declined' || storeStatus === 'rejected') ? '#F44336' : '#757575'} 
        />
      </View>
      
      <Text style={styles.title}>
        {storeStatus === 'pending' ? 'Store Pending Approval' : 
         (storeStatus === 'declined' || storeStatus === 'rejected') ? 'Store Registration Declined' : 
         'Store Registration Required'}
      </Text>
      
      <Text style={styles.message}>
        {getStoreStatusMessage(storeStatus)}
      </Text>

      <View style={styles.buttonContainer}>
        {!storeStatus && (
          <TouchableOpacity 
            style={styles.registerButton}
            onPress={() => router.push('/store-registration')}
          >
            <FontAwesome5 name="store" size={16} color="#fff" style={styles.buttonIcon} />
            <Text style={styles.registerButtonText}>Register Store</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.push(fallbackScreen as any)}
        >
          <FontAwesome5 name="arrow-left" size={16} color="#4CAF50" style={styles.buttonIcon} />
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>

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
              <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
                <Text style={styles.confirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  accessDeniedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    backgroundColor: '#fff',
  },
  iconContainer: {
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  message: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
  },
  registerButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  registerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  backButton: {
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  backButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  buttonIcon: {
    width: 16,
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


