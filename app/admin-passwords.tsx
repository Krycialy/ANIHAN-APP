/**
 * ADMIN PASSWORD VIEWER - TEMPORARY TEST SCREEN
 * Add this as a route in your app to view decrypted passwords
 * File: app/admin-passwords.tsx
 */

import { getAllUsersWithPasswords } from '@/lib/adminPasswordHelper';
import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function AdminPasswordsScreen() {
  const navigation = useNavigation();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  const loadPasswords = async () => {
    setLoading(true);
    setError('');
    
    try {
      const result = await getAllUsersWithPasswords();
      
      if (result.success && result.users) {
        setUsers(result.users);
        console.log('=== DECRYPTED PASSWORDS ===');
        result.users.forEach((user, index) => {
          console.log(`${index + 1}. ${user.full_name} (${user.phone_number})`);
          console.log(`   Password: ${user.password}`);
          console.log(`   Status: ${user.status}`);
          console.log('---');
        });
      } else {
        setError(result.error || 'Failed to load users');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <FontAwesome5 name="arrow-left" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Admin - View Passwords</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* Warning */}
        <View style={styles.warningBox}>
          <FontAwesome5 name="exclamation-triangle" size={24} color="#ff9800" />
          <Text style={styles.warningText}>
            This screen is for admin/panel demonstration only. In production, passwords should never be viewable.
          </Text>
        </View>

        {/* Load Button */}
        <TouchableOpacity 
          style={styles.loadButton} 
          onPress={loadPasswords}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <FontAwesome5 name="key" size={20} color="#fff" style={{ marginRight: 10 }} />
              <Text style={styles.loadButtonText}>Load All Passwords</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Error */}
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Users List */}
        {users.length > 0 && (
          <View style={styles.usersList}>
            <Text style={styles.usersCount}>
              Total Users: {users.length}
            </Text>
            
            {users.map((user, index) => (
              <View key={user.id} style={styles.userCard}>
                <View style={styles.userHeader}>
                  <Text style={styles.userName}>{index + 1}. {user.full_name}</Text>
                  <View style={[
                    styles.statusBadge, 
                    user.status === 'accepted' && styles.statusAccepted,
                    user.status === 'pending' && styles.statusPending,
                    user.status === 'declined' && styles.statusDeclined,
                  ]}>
                    <Text style={styles.statusText}>{user.status}</Text>
                  </View>
                </View>
                
                <View style={styles.userDetail}>
                  <Text style={styles.label}>Phone:</Text>
                  <Text style={styles.value}>{user.phone_number}</Text>
                </View>
                
                {user.email && (
                  <View style={styles.userDetail}>
                    <Text style={styles.label}>Email:</Text>
                    <Text style={styles.value}>{user.email}</Text>
                  </View>
                )}
                
                <View style={styles.userDetail}>
                  <Text style={styles.label}>Password:</Text>
                  <Text style={styles.passwordValue}>{user.password || 'N/A'}</Text>
                </View>
                
                {user.municipality && (
                  <View style={styles.userDetail}>
                    <Text style={styles.label}>Location:</Text>
                    <Text style={styles.value}>{user.municipality}, {user.barangay}</Text>
                  </View>
                )}
                
                <View style={styles.userDetail}>
                  <Text style={styles.label}>Registered:</Text>
                  <Text style={styles.value}>
                    {new Date(user.created_at).toLocaleDateString()}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2E7D32',
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 20,
  },
  backButton: {
    marginRight: 15,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  warningBox: {
    flexDirection: 'row',
    backgroundColor: '#fff3cd',
    borderLeftWidth: 4,
    borderLeftColor: '#ff9800',
    padding: 15,
    marginBottom: 20,
    borderRadius: 8,
  },
  warningText: {
    flex: 1,
    marginLeft: 10,
    color: '#856404',
    fontSize: 14,
  },
  loadButton: {
    flexDirection: 'row',
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  loadButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: '#f8d7da',
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
    padding: 15,
    marginBottom: 20,
    borderRadius: 8,
  },
  errorText: {
    color: '#721c24',
    fontSize: 14,
  },
  usersList: {
    marginBottom: 20,
  },
  usersCount: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  userCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  userHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#ccc',
  },
  statusAccepted: {
    backgroundColor: '#4CAF50',
  },
  statusPending: {
    backgroundColor: '#ff9800',
  },
  statusDeclined: {
    backgroundColor: '#f44336',
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  userDetail: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    width: 100,
  },
  value: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  passwordValue: {
    flex: 1,
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '700',
    fontFamily: 'monospace',
  },
});
