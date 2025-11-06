import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import { BackHandler, Dimensions, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
  const [storeNotifications, setStoreNotifications] = useState<any[]>([]);
  const [storeReportNotifications, setStoreReportNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState('');
  const [userFullName, setUserFullName] = useState('');
  const [currentUserId, setCurrentUserId] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {

    const fetchUser = async () => {
      try {
        const userData = await AsyncStorage.getItem('currentUser');
        if (userData) {
          const user = JSON.parse(userData);
          setUserEmail(user.email || '');
          setUserFullName(user.fullName || '');
          setCurrentUserId(user.id || '');
        }
      } catch (e) {}
    };
    fetchUser();
  }, []);

  useEffect(() => {
    const fetchStoreNotifications = async () => {
      if (!currentUserId) return;
      
      try {
        const { data: storeData, error } = await supabase
          .from('store-owner')
          .select('*')
          .eq('user_id', currentUserId)
          .maybeSingle();

        if (!error && storeData) {
          const storeNotif: any[] = [];
          
          if (storeData.status === 'pending') {
            storeNotif.push({
              id: 'store-pending',
              type: 'store-approval',
              status: 'pending',
              store_name: storeData.store_name,
              created_at: storeData.created_at || new Date().toISOString(),
              message: `Your store "${storeData.store_name}" registration is pending approval by the admin.`,
            });
          } else if (storeData.status === 'accepted') {
            storeNotif.push({
              id: 'store-accepted',
              type: 'store-approval',
              status: 'accepted',
              store_name: storeData.store_name,
              created_at: storeData.updated_at || storeData.created_at || new Date().toISOString(),
              message: `Your store "${storeData.store_name}" has been approved! You can now access seller functions.`,
            });
          } else if (storeData.status === 'declined') {
            storeNotif.push({
              id: 'store-declined',
              type: 'store-approval',
              status: 'declined',
              store_name: storeData.store_name,
              created_at: storeData.updated_at || storeData.created_at || new Date().toISOString(),
              message: `Your store "${storeData.store_name}" registration has been declined. Please contact support for more information.`,
            });
          }
          
          setStoreNotifications(storeNotif);
        } else {
          setStoreNotifications([]);
        }
      } catch (error) {
        console.error('Error fetching store notifications:', error);
        setStoreNotifications([]);
      }
    };

    fetchStoreNotifications();
  }, [currentUserId]);

  // Fetch store report notifications (reports ABOUT your store AND reports YOU submitted)
  useEffect(() => {
    const fetchStoreReportNotifications = async () => {
      if (!currentUserId) return;
      
      try {
        const allReportNotifications: any[] = [];

        // 1. Get reports ABOUT your store (if you have one)
        const { data: storeData, error: storeError } = await supabase
          .from('store-owner')
          .select('id')
          .eq('user_id', currentUserId)
          .maybeSingle();

        if (!storeError && storeData) {
          // Fetch all reports for this store
          const { data: reportsAboutStore, error: reportsError } = await supabase
            .from('store_reports')
            .select('*')
            .eq('store_id', storeData.id)
            .order('reported_at', { ascending: false });

          if (!reportsError && reportsAboutStore) {
            // Map reports about your store
            const storeReports = reportsAboutStore.map((report) => ({
              id: `report-received-${report.id}`,
              type: 'store-report',
              reportType: 'received', // Report about YOUR store
              status: report.status,
              store_name: report.store_name,
              created_at: report.reported_at || new Date().toISOString(),
              message: report.status === 'pending' 
                ? `A report about your store "${report.store_name}" is pending review.`
                : report.status === 'resolved'
                ? `The report about your store "${report.store_name}" has been resolved.`
                : `The report about your store "${report.store_name}" has been dismissed.`,
              report_description: report.report_description,
            }));
            allReportNotifications.push(...storeReports);
          }
        }

        // 2. Get reports YOU submitted
        const { data: submittedReports, error: submittedError } = await supabase
          .from('store_reports')
          .select('*')
          .eq('reporter_user_id', currentUserId)
          .order('reported_at', { ascending: false });

        if (!submittedError && submittedReports) {
          // Map reports you submitted
          const yourReports = submittedReports.map((report) => ({
            id: `report-submitted-${report.id}`,
            type: 'store-report',
            reportType: 'submitted', // Report YOU submitted
            status: report.status,
            store_name: report.store_name,
            created_at: report.reported_at || new Date().toISOString(),
            message: report.status === 'pending' 
              ? `The report about the store "${report.store_name}" is pending.`
              : report.status === 'resolved'
              ? `The report about the store "${report.store_name}" has been resolved.`
              : `The report about the store "${report.store_name}" has been dismissed.`,
            report_description: report.report_description,
          }));
          allReportNotifications.push(...yourReports);
        }

        setStoreReportNotifications(allReportNotifications);
      } catch (error) {
        console.error('Error fetching store report notifications:', error);
        setStoreReportNotifications([]);
      }
    };

    fetchStoreReportNotifications();
  }, [currentUserId]);

  useEffect(() => {
    const fetchNotifications = async () => {
      setLoading(true);
      // Clear notifications at the start of each fetch
      setNotifications([]);
      
      if (!userFullName) {
        setNotifications([]);
        setLoading(false);
        return;
      }
      
      let query = supabase.from('chat').select('id, user_name, friend_name, status, created_at');
      
      // Build the query condition - use both email and fullName, but handle null email
      let queryCondition = `friend_name.eq.${userFullName},user_name.eq.${userFullName}`;
      if (userEmail) {
        queryCondition += `,friend_name.eq.${userEmail},user_name.eq.${userEmail}`;
      }
      
      if (activeTab === 'friend_request') {
        // Show ALL friend requests (pending, accepted, denied) in friend request tab
        query = query.or(queryCondition);
        const { data, error } = await query;
        if (!error && data) {
          // Only set friend requests, no store notifications for this tab
          setNotifications(data);
        } else {
          setNotifications([]);
        }
      } else if (activeTab === 'approval') {
        // For approval tab, show only store notifications (no friend requests)
        setNotifications(storeNotifications);
      } else {
        // For "all" tab, combine all notification types
        query = query.or(queryCondition);
        const { data, error } = await query;
        const friendNotifications = (!error && data) ? data : [];
        
        // Combine store notifications, store report notifications, and friend notifications for "all" tab
        const combinedNotifications = [...storeNotifications, ...storeReportNotifications, ...friendNotifications];
        setNotifications(combinedNotifications);
      }
      setLoading(false);
    };
    fetchNotifications();
  }, [activeTab, userEmail, userFullName, storeNotifications, storeReportNotifications]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      // Refetch user data
      const userData = await AsyncStorage.getItem('currentUser');
      if (userData) {
        const user = JSON.parse(userData);
        setUserEmail(user.email || '');
        setUserFullName(user.fullName || '');
        setCurrentUserId(user.id || '');
      }
      
      // The useEffect hooks will automatically refetch notifications when state updates
    } catch (error) {
      console.error('Error refreshing notifications:', error);
    } finally {
      setRefreshing(false);
    }
  };

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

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
  <ScrollView 
    contentContainerStyle={styles.content}
    refreshControl={
      <RefreshControl
        refreshing={refreshing}
        onRefresh={onRefresh}
        colors={['#4CAF50']}
        tintColor="#4CAF50"
      />
    }
  >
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
            notif.type === 'store-approval' ? (
              <View key={notif.id || idx} style={styles.notificationRow}>
                <View style={styles.avatarContainer}>
                  <Ionicons 
                    name={notif.status === 'pending' ? 'time-outline' : 
                          notif.status === 'accepted' ? 'checkmark-circle' : 'close-circle'} 
                    size={48} 
                    color={notif.status === 'pending' ? '#FF9800' : 
                           notif.status === 'accepted' ? '#4CAF50' : '#F44336'} 
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.notificationTitle}>
                    <Text style={{ fontWeight: 'bold', color: '#222' }}>Store Registration</Text>
                  </Text>
                  <Text style={styles.notificationMessage}>{notif.message}</Text>
                  <Text style={styles.notificationTime}>{new Date(notif.created_at).toLocaleString()}</Text>
                  {notif.status === 'pending' && (
                    <Text style={styles.pendingText}>Pending Admin Approval</Text>
                  )}
                  {notif.status === 'accepted' && (
                    <Text style={styles.acceptedText}>Approved</Text>
                  )}
                  {notif.status === 'declined' && (
                    <Text style={styles.deniedText}>Declined</Text>
                  )}
                </View>
              </View>
            ) : notif.type === 'store-report' ? (
              <View key={notif.id || idx} style={styles.notificationRow}>
                <View style={styles.avatarContainer}>
                  <Ionicons 
                    name={notif.status === 'pending' ? 'alert-circle-outline' : 
                          notif.status === 'resolved' ? 'checkmark-circle' : 'close-circle'} 
                    size={48} 
                    color={notif.status === 'pending' ? '#FF9800' : 
                           notif.status === 'resolved' ? '#4CAF50' : '#9E9E9E'} 
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.notificationTitle}>
                    <Text style={{ fontWeight: 'bold', color: '#222' }}>
                      {notif.reportType === 'submitted' ? 'Your Report' : 'Store Report'}
                    </Text>
                  </Text>
                  <Text style={styles.notificationMessage}>
                    {notif.reportType === 'submitted' 
                      ? (notif.status === 'pending' 
                          ? `The report about ${notif.store_name} is pending.`
                          : notif.status === 'resolved'
                          ? `The report about ${notif.store_name} has been resolved.`
                          : `The report about ${notif.store_name} has been dismissed.`)
                      : notif.message
                    }
                  </Text>
                  <Text style={styles.notificationTime}>{new Date(notif.created_at).toLocaleString()}</Text>
                  {notif.status === 'pending' && (
                    <Text style={styles.pendingText}>
                      {notif.reportType === 'submitted' ? 'Pending' : 'Pending Review'}
                    </Text>
                  )}
                  {notif.status === 'resolved' && (
                    <Text style={styles.acceptedText}>Resolved</Text>
                  )}
                  {notif.status === 'dismissed' && (
                    <Text style={styles.dismissedText}>Dismissed</Text>
                  )}
                </View>
              </View>
            ) : (
              <View key={notif.id || idx} style={styles.notificationRow}>
                <View style={styles.avatarContainer}>
                  <Ionicons name="person-circle" size={48} color="#BDBDBD" />
                </View>
                <View style={{ flex: 1 }}>
                  {/* Check if current user is the one who sent the request or received it */}
                  {(notif.user_name === userEmail || notif.user_name === userFullName) ? (
                    // Current user sent the request
                    <Text style={styles.notificationTitle}>
                      You sent a friend request to <Text style={{ fontWeight: 'bold', color: '#222' }}>{notif.friend_name}</Text>
                    </Text>
                  ) : (
                    // Current user received the request
                    <Text style={styles.notificationTitle}>
                      <Text style={{ fontWeight: 'bold', color: '#222' }}>{notif.user_name}</Text> sent you a friend request
                    </Text>
                  )}
                  <Text style={styles.notificationTime}>{notif.created_at ? new Date(notif.created_at).toLocaleString() : ''}</Text>
                  {/* Only show Accept/Deny buttons if current user received the request and it's pending */}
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
                  {/* Show status for sent requests (pending/accepted/denied) */}
                  {notif.status === 'pending' &&
                    (notif.user_name === userEmail || notif.user_name === userFullName) && (
                    <Text style={styles.pendingText}>Pending</Text>
                  )}
                  {notif.status === 'accepted' && (
                    <Text style={styles.acceptedText}>Accepted</Text>
                  )}
                  {notif.status === 'denied' && (
                    <Text style={styles.deniedText}>Denied</Text>
                  )}
                </View>
              </View>
            )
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
  notificationMessage: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
    lineHeight: 20,
  },
  pendingText: {
    color: '#FF9800',
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 4,
  },
  dismissedText: {
    color: '#9E9E9E',
    marginTop: 10,
    fontWeight: 'bold',
    fontSize: 15,
  },
});
