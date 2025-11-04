import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import { FlatList, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { supabase } from '../lib/supabase';

interface Voucher {
  id: number;
  created_at: string;
  voucher_type: string | null;
  voucher_name: string | null;
  stocks: number | null;
  date_end: string | null;
  file: string | null;
  minimum_spent: number | null;
  code: string | null;
}

interface UserVoucher {
  id: string;
  voucher_id: number;
  user_id: string; // Changed to string to match database
  used_at: string | null;
  voucher: Voucher;
}

export default function VouchersScreen() {
  const [availableVouchers, setAvailableVouchers] = useState<Voucher[]>([]);
  const [myVouchers, setMyVouchers] = useState<UserVoucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'available' | 'my'>('available');
  const [currentUser, setCurrentUser] = useState<any>(null);
  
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

  const navigation = useNavigation();
  const router = useRouter();

  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    loadCurrentUser();
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadVouchers();
    }
  }, [currentUser, activeTab]);

  const loadCurrentUser = async () => {
    try {
      const userStr = await AsyncStorage.getItem('currentUser');
      if (userStr) {
        setCurrentUser(JSON.parse(userStr));
      }
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const loadVouchers = async () => {
    try {
      setLoading(true);
      
      if (activeTab === 'available') {
        // Load available vouchers (not expired and have stocks)
        const today = new Date().toISOString().split('T')[0]; // Get today's date in YYYY-MM-DD format
        
        const { data, error } = await supabase
          .from('vouchers')
          .select('*')
          .gte('date_end', today) // Only get non-expired vouchers
          .gt('stocks', 0) // Only get vouchers with stocks
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error loading vouchers:', error);
          showAlert('Error', 'Failed to load vouchers');
          return;
        }

        setAvailableVouchers(data || []);
      } else {
        // Load user's claimed vouchers - use manual join instead of relationship
        const { data: userVoucherData, error } = await supabase
          .from('user_vouchers')
          .select('*')
          .eq('user_id', currentUser.id)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error loading user vouchers:', error);
          showAlert('Error', 'Failed to load your vouchers');
          return;
        }

        // If we have user vouchers, fetch the actual voucher details
        if (userVoucherData && userVoucherData.length > 0) {
          const voucherIds = userVoucherData.map(uv => uv.voucher_id);
          
          const { data: vouchersData, error: vouchersError } = await supabase
            .from('vouchers')
            .select('*')
            .in('id', voucherIds);

          if (vouchersError) {
            console.error('Error loading voucher details:', vouchersError);
            showAlert('Error', 'Failed to load voucher details');
            return;
          }

          // Combine user voucher data with voucher details
          const combinedData = userVoucherData.map(userVoucher => ({
            ...userVoucher,
            voucher: vouchersData?.find(v => v.id === userVoucher.voucher_id) || null
          })).filter(item => item.voucher !== null); // Only include items where we found the voucher

          setMyVouchers(combinedData);
        } else {
          setMyVouchers([]);
        }
      }
    } catch (error) {
      console.error('Error:', error);
      showAlert('Error', 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const claimVoucher = async (voucherId: number) => {
    try {
      // Check if user already has this voucher
      const { data: existingVoucher, error: checkError } = await supabase
        .from('user_vouchers')
        .select('id')
        .eq('user_id', currentUser.id)
        .eq('voucher_id', voucherId)
        .maybeSingle();

      if (checkError) {
        console.error('Error checking voucher:', checkError);
        showAlert('Error', 'Failed to check voucher status');
        return;
      }

      if (existingVoucher) {
        showAlert('Already Claimed', 'You have already claimed this voucher!');
        return;
      }

      // Claim the voucher
      const { error } = await supabase
        .from('user_vouchers')
        .insert({
          user_id: currentUser.id,
          voucher_id: voucherId,
        });

      if (error) {
        console.error('Error claiming voucher:', error);
        showAlert('Error', 'Failed to claim voucher');
        return;
      }

      // Decrease voucher stock
      const { data: currentVoucher } = await supabase
        .from('vouchers')
        .select('stocks')
        .eq('id', voucherId)
        .single();

      if (currentVoucher && currentVoucher.stocks > 0) {
        const { error: updateError } = await supabase
          .from('vouchers')
          .update({ stocks: currentVoucher.stocks - 1 })
          .eq('id', voucherId);

        if (updateError) {
          console.error('Error updating voucher stock:', updateError);
        }
      }

      showAlert('Success', 'Voucher claimed successfully!');
      loadVouchers(); // Refresh the list
    } catch (error) {
      console.error('Error:', error);
      showAlert('Error', 'An unexpected error occurred');
    }
  };

  const formatDiscount = (voucher: Voucher) => {
    // Since your schema uses voucher_type, we'll determine discount from that
    if (voucher.voucher_type) {
      return voucher.voucher_type.toUpperCase();
    }
    return 'DISCOUNT';
  };

  const formatValidUntil = (dateString: string | null) => {
    if (!dateString) return 'No expiry date';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const isExpired = (dateString: string | null) => {
    if (!dateString) return false;
    return new Date(dateString) < new Date();
  };

  const renderAvailableVoucher = ({ item }: { item: Voucher }) => (
    <View style={styles.voucherCard}>
      <View style={styles.voucherLeft}>
        <View style={styles.discountContainer}>
          <Text style={styles.discountText}>{formatDiscount(item)}</Text>
        </View>
      </View>
      <View style={styles.voucherRight}>
        <Text style={styles.voucherTitle}>{item.voucher_name || 'Voucher'}</Text>
        <Text style={styles.voucherDescription} numberOfLines={2}>
          {item.voucher_type || 'Special discount voucher'}
        </Text>
        <Text style={styles.voucherCode}>Code: {item.code || 'N/A'}</Text>
        <Text style={styles.voucherExpiry}>
          Valid until {formatValidUntil(item.date_end)}
        </Text>
        <Text style={styles.minOrder}>
          Min. order: ₱{item.minimum_spent || 0}
        </Text>
        <Text style={styles.stockInfo}>
          Stocks: {item.stocks || 0}
        </Text>
        <TouchableOpacity 
          style={styles.claimButton}
          onPress={() => claimVoucher(item.id)}
        >
          <Text style={styles.claimButtonText}>Claim</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderMyVoucher = ({ item }: { item: UserVoucher }) => {
    const isUsed = !!item.used_at;
    const expired = isExpired(item.voucher.date_end);
    
    return (
      <View style={[
        styles.voucherCard,
        (isUsed || expired) && styles.voucherCardDisabled
      ]}>
        <View style={styles.voucherLeft}>
          <View style={[
            styles.discountContainer,
            (isUsed || expired) && styles.discountContainerDisabled
          ]}>
            <Text style={[
              styles.discountText,
              (isUsed || expired) && styles.discountTextDisabled
            ]}>
              {formatDiscount(item.voucher)}
            </Text>
          </View>
        </View>
        <View style={styles.voucherRight}>
          <Text style={[
            styles.voucherTitle,
            (isUsed || expired) && styles.textDisabled
          ]}>
            {item.voucher.voucher_name || 'Voucher'}
          </Text>
          <Text style={[
            styles.voucherDescription,
            (isUsed || expired) && styles.textDisabled
          ]} numberOfLines={2}>
            {item.voucher.voucher_type || 'Special discount voucher'}
          </Text>
          <Text style={[
            styles.voucherCode,
            (isUsed || expired) && styles.textDisabled
          ]}>
            Code: {item.voucher.code || 'N/A'}
          </Text>
          <Text style={[
            styles.voucherExpiry,
            (isUsed || expired) && styles.textDisabled
          ]}>
            Valid until {formatValidUntil(item.voucher.date_end)}
          </Text>
          <Text style={[
            styles.minOrder,
            (isUsed || expired) && styles.textDisabled
          ]}>
            Min. order: ₱{item.voucher.minimum_spent || 0}
          </Text>
          {isUsed && (
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>Used</Text>
            </View>
          )}
          {expired && !isUsed && (
            <View style={[styles.statusBadge, styles.expiredBadge]}>
              <Text style={styles.statusText}>Expired</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <AppHeader title="Vouchers" showBackButton={true} />
      
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'available' && styles.activeTab]}
          onPress={() => setActiveTab('available')}
        >
          <Text style={[styles.tabText, activeTab === 'available' && styles.activeTabText]}>
            Available
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'my' && styles.activeTab]}
          onPress={() => setActiveTab('my')}
        >
          <Text style={[styles.tabText, activeTab === 'my' && styles.activeTabText]}>
            My Vouchers
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {activeTab === 'available' ? (
          <FlatList
            data={availableVouchers}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderAvailableVoucher}
            scrollEnabled={false}
            contentContainerStyle={styles.listContainer}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <FontAwesome5 name="ticket-alt" size={48} color="#ccc" />
                <Text style={styles.emptyText}>No vouchers available</Text>
              </View>
            }
          />
        ) : (
          <FlatList
            data={myVouchers}
            keyExtractor={(item) => item.id}
            renderItem={renderMyVoucher}
            scrollEnabled={false}
            contentContainerStyle={styles.listContainer}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <FontAwesome5 name="inbox" size={48} color="#ccc" />
                <Text style={styles.emptyText}>You have no vouchers yet</Text>
                <Text style={styles.emptySubText}>
                  Check the Available tab to claim vouchers
                </Text>
              </View>
            }
          />
        )}
      </ScrollView>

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#4CAF50',
  },
  tabText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  activeTabText: {
    color: '#fff',
  },
  content: {
    flex: 1,
    marginTop: 16,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  voucherCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: 'row',
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  voucherCardDisabled: {
    opacity: 0.6,
  },
  voucherLeft: {
    backgroundColor: '#4CAF50',
    width: 100,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  discountContainer: {
    alignItems: 'center',
  },
  discountContainerDisabled: {
    backgroundColor: '#999',
  },
  discountText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  discountTextDisabled: {
    color: '#ccc',
  },
  voucherRight: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
  },
  voucherTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  voucherDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    lineHeight: 20,
  },
  voucherCode: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600',
    marginBottom: 4,
  },
  voucherExpiry: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  minOrder: {
    fontSize: 12,
    color: '#999',
    marginBottom: 12,
  },
  stockInfo: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
    marginBottom: 12,
  },
  textDisabled: {
    color: '#ccc',
  },
  claimButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  claimButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  statusBadge: {
    backgroundColor: '#666',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  expiredBadge: {
    backgroundColor: '#E53935',
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    color: '#999',
    marginTop: 16,
    fontWeight: '600',
  },
  emptySubText: {
    fontSize: 14,
    color: '#ccc',
    marginTop: 8,
    textAlign: 'center',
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



