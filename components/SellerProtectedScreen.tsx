import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { canAccessSellerFunctions, checkStoreStatus, getStoreStatusMessage } from '../lib/storeUtils';

interface SellerProtectedScreenProps {
  children: React.ReactNode;
  fallbackScreen?: string;
}

export default function SellerProtectedScreen({ children, fallbackScreen = 'profile' }: SellerProtectedScreenProps) {
  const [canAccess, setCanAccess] = useState<boolean | null>(null);
  const [storeStatus, setStoreStatus] = useState<string | null>(null);
  const navigation = useNavigation();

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
        Alert.alert(
          'Store Registration Required',
          'You need to register your store before accessing seller functions.',
          [
            {
              text: 'Register Store',
              onPress: () => navigation.navigate('store-registration' as never)
            },
            {
              text: 'Cancel',
              onPress: () => navigation.navigate(fallbackScreen as never)
            }
          ]
        );
      }
    } catch (error) {
      console.error('Error checking seller access:', error);
      setCanAccess(false);
    }
  };

  if (canAccess === null) {
    // Loading state
    return (
      <View style={styles.loadingContainer}>
        <FontAwesome5 name="spinner" size={32} color="#4CAF50" />
        <Text style={styles.loadingText}>Checking permissions...</Text>
      </View>
    );
  }

  if (canAccess) {
    // User has access, render the protected content
    return <>{children}</>;
  }

  // User doesn't have access, show status message
  return (
    <View style={styles.accessDeniedContainer}>
      <View style={styles.iconContainer}>
        <FontAwesome5 
          name={storeStatus === 'pending' ? 'clock' : storeStatus === 'declined' ? 'times-circle' : 'store'} 
          size={64} 
          color={storeStatus === 'pending' ? '#FF9800' : storeStatus === 'declined' ? '#F44336' : '#757575'} 
        />
      </View>
      
      <Text style={styles.title}>
        {storeStatus === 'pending' ? 'Store Pending Approval' : 
         storeStatus === 'declined' ? 'Store Registration Declined' : 
         'Store Registration Required'}
      </Text>
      
      <Text style={styles.message}>
        {getStoreStatusMessage(storeStatus)}
      </Text>

      <View style={styles.buttonContainer}>
        {!storeStatus && (
          <TouchableOpacity 
            style={styles.registerButton}
            onPress={() => navigation.navigate('store-registration' as never)}
          >
            <FontAwesome5 name="store" size={16} color="#fff" style={styles.buttonIcon} />
            <Text style={styles.registerButtonText}>Register Store</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.navigate(fallbackScreen as never)}
        >
          <FontAwesome5 name="arrow-left" size={16} color="#4CAF50" style={styles.buttonIcon} />
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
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
});
