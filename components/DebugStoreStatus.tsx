import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { checkStoreStatus } from '../lib/storeUtils';
import { supabase } from '../lib/supabase';

export default function DebugStoreStatus() {
  const [storeStatus, setStoreStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const checkStatus = async () => {
    setLoading(true);
    try {
      const status = await checkStoreStatus();
      console.log('Debug - Store Status:', status);
      setStoreStatus(status);

      // Also check directly from database
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (currentUserString) {
        const currentUser = JSON.parse(currentUserString);
        
        const { data: dbStoreData, error } = await supabase
          .from('store-owner')
          .select('*')
          .eq('user_id', currentUser.id);

        console.log('Debug - DB Store Data:', dbStoreData);
        console.log('Debug - DB Error:', error);
      }
    } catch (error) {
      console.error('Debug error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Store Status Debug</Text>
      
      <TouchableOpacity style={styles.button} onPress={checkStatus} disabled={loading}>
        <Text style={styles.buttonText}>
          {loading ? 'Checking...' : 'Refresh Status'}
        </Text>
      </TouchableOpacity>

      <View style={styles.statusContainer}>
        <Text style={styles.label}>Has Store:</Text>
        <Text style={styles.value}>{storeStatus?.hasStore ? 'Yes' : 'No'}</Text>
        
        <Text style={styles.label}>Status:</Text>
        <Text style={styles.value}>{storeStatus?.status || 'None'}</Text>
        
        <Text style={styles.label}>Store Data:</Text>
        <Text style={styles.value}>
          {storeStatus?.storeData ? JSON.stringify(storeStatus.storeData, null, 2) : 'None'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
  },
  buttonText: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 16,
    fontWeight: 'bold',
  },
  statusContainer: {
    flex: 1,
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 10,
    color: '#333',
  },
  value: {
    fontSize: 14,
    marginBottom: 10,
    color: '#666',
    fontFamily: 'monospace',
  },
});
