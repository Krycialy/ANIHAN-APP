import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'approval', label: 'Approval' },
  { key: 'friend_request', label: 'Friend Request' },
];

export default function NotificationScreen() {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);
  const [activeTab, setActiveTab] = useState('all');
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState('');
  const [userFullName, setUserFullName] = useState('');

  useEffect(() => {

    const fetchUser = async () => {
      try {
        const userData = await AsyncStorage.getItem('currentUser');
        if (userData) {
          const user = JSON.parse(userData);
          setUserEmail(user.email || '');
          setUserFullName(user.fullName || '');
        }
      } catch (e) {}
    };
    fetchUser();
  }, []);

  useEffect(() => {
    const fetchNotifications = async () => {
      setLoading(true);
      if (!userEmail && !userFullName) {
        setNotifications([]);
        setLoading(false);
        return;
      }
      let query = supabase.from('chat').select('id, user_name, friend_name, status, created_at');
      if (activeTab === 'friend_request') {
        query = query.or(`friend_name.eq.${userEmail},friend_name.eq.${userFullName},user_name.eq.${userEmail},user_name.eq.${userFullName}`).eq('status', 'pending');
      } else if (activeTab === 'approval') {
        query = query.or(`friend_name.eq.${userEmail},friend_name.eq.${userFullName},user_name.eq.${userEmail},user_name.eq.${userFullName}`).eq('status', 'accepted');
      } else {
        query = query.or(`friend_name.eq.${userEmail},friend_name.eq.${userFullName},user_name.eq.${userEmail},user_name.eq.${userFullName}`);
      }
      const { data, error } = await query;
      if (!error && data) {
        setNotifications(data);
      } else {
        setNotifications([]);
      }
      setLoading(false);
    };
    fetchNotifications();
  }, [activeTab, userEmail, userFullName]);

  return (
    <View style={styles.container}>
      <AppHeader title="Notifications" showBackButton={true} backgroundColor="#4CAF50" textColor="#fff" />
      <View style={styles.tabsContainer}>
        {TABS.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.activeTab]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
  <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <Text style={styles.emptyText}>Loading...</Text>
        ) : notifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="notifications-outline" size={48} color="#BDBDBD" style={{ marginBottom: 16 }} />
            <Text style={styles.emptyTitle}>Oops! No notifications yet</Text>
            <Text style={styles.emptyText}>It seems that you've got a blank state. We'll let you know when updates arrive!</Text>
          </View>
        ) : (
          notifications.map((notif, idx) => (
            <View key={notif.id || idx} style={styles.notificationRow}>
              <View style={styles.avatarContainer}>
                <Ionicons name="person-circle" size={48} color="#BDBDBD" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.notificationTitle}>
                  <Text style={{ fontWeight: 'bold', color: '#222' }}>{notif.user_name}</Text> sent you a friend request
                </Text>
                <Text style={styles.notificationTime}>{notif.created_at ? new Date(notif.created_at).toLocaleString() : ''}</Text>
                {notif.status === 'pending' &&
                  (notif.friend_name === userEmail || notif.friend_name === userFullName) && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.acceptButton}
                      onPress={async () => {
                        await supabase.from('chat').update({ status: 'accepted' }).eq('id', notif.id);
                        setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, status: 'accepted' } : n));
                      }}
                    >
                      <Text style={styles.acceptButtonText}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.denyButton}
                      onPress={async () => {
                        await supabase.from('chat').update({ status: 'denied' }).eq('id', notif.id);
                        setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, status: 'denied' } : n));
                      }}
                    >
                      <Text style={styles.denyButtonText}>Deny</Text>
                    </TouchableOpacity>
                  </View>
                )}
                {notif.status === 'accepted' && (
                  <Text style={styles.acceptedText}>Accepted</Text>
                )}
                {notif.status === 'denied' && (
                  <Text style={styles.deniedText}>Denied</Text>
                )}
              </View>
            </View>
          ))
        )}
        <View style={{ height: 70 }} />
      </ScrollView>
      <BottomNavigation activeTab="notification" />
    </View>
    
  );
}


const width = Dimensions.get('window').width;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#4CAF50',
    backgroundColor: '#fff',
  },
  tabText: {
    color: '#888',
    fontWeight: '600',
    fontSize: 15,
  },
  activeTabText: {
    color: '#4CAF50',
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    padding: 24,
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#222',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    marginBottom: 8,
  },
  notificationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginBottom: 16,
    width: width - 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  notificationTitle: {
    fontSize: 15,
    color: '#222',
    fontWeight: '500',
    marginBottom: 2,
  },
  notificationTime: {
    fontSize: 12,
    color: '#888',
  },
  avatarContainer: {
    marginRight: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 10,
  },
  acceptButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingHorizontal: 22,
    paddingVertical: 8,
    marginRight: 8,
  },
  acceptButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  denyButton: {
    backgroundColor: '#f44336',
    borderRadius: 8,
    paddingHorizontal: 22,
    paddingVertical: 8,
  },
  denyButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  acceptedText: {
    color: '#4CAF50',
    marginTop: 10,
    fontWeight: 'bold',
    fontSize: 15,
  },
  deniedText: {
    color: '#f44336',
    marginTop: 10,
    fontWeight: 'bold',
    fontSize: 15,
  },
});
