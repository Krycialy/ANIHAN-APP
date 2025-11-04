import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import {
    Dimensions,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { supabase } from '../lib/supabase';

interface DailyCoinsData {
  id?: string;
  user_id: string;
  total_coins: number;
  current_day: number;
  last_claim_date: string | null;
  claimed_days: boolean[];
  month_started: string;
}

interface CoinTransaction {
  id?: string;
  user_id: string;
  transaction_type: 'daily_claim' | 'monthly_reset' | 'bonus' | 'deduction';
  amount: number;
  balance_before: number;
  balance_after: number;
  day_claimed?: number;
  description?: string;
}

const COIN_REWARDS = [0.10, 0.10, 0.20, 0.20, 0.30, 0.30, 1.00];

export default function DailyCoins() {
  const [coinsData, setCoinsData] = useState<DailyCoinsData>({
    user_id: '',
    total_coins: 0,
    current_day: 1,
    last_claim_date: null,
    claimed_days: [false, false, false, false, false, false, false],
    month_started: new Date().toISOString().slice(0, 7) // YYYY-MM format
  });

  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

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
    initializeUser();
  }, []);

  useEffect(() => {
    if (userId) {
      loadCoinsData();
    }
  }, [userId]);

  const initializeUser = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (currentUserString) {
        const currentUser = JSON.parse(currentUserString);
        setUserId(currentUser.id);
      } else {
        showAlert('Error', 'Please login to access daily coins');
      }
    } catch (error) {
      console.error('Error loading user:', error);
      showAlert('Error', 'Failed to load user data');
    }
  };

  const loadCoinsData = async () => {
    if (!userId) return;

    try {
      const currentMonth = new Date().toISOString().slice(0, 7);
      
      // First, try to get existing data
      const { data: existingData, error: fetchError } = await supabase
        .from('daily_coins')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') {
        console.error('Error fetching coins data:', fetchError);
        setLoading(false);
        return;
      }

      if (existingData) {
        // Check if it's a new month - reset coins if so
        if (existingData.month_started !== currentMonth) {
          await resetMonthlyCoins(existingData);
        } else {
          setCoinsData(existingData);
        }
      } else {
        // Create new record for user
        await createInitialCoinsRecord();
      }
    } catch (error) {
      console.error('Error loading coins data:', error);
      showAlert('Error', 'Failed to load coins data');
    } finally {
      setLoading(false);
    }
  };

  const createInitialCoinsRecord = async () => {
    if (!userId) return;

    const currentMonth = new Date().toISOString().slice(0, 7);
    const initialData: Partial<DailyCoinsData> = {
      user_id: userId,
      total_coins: 0,
      current_day: 1,
      last_claim_date: null,
      claimed_days: [false, false, false, false, false, false, false],
      month_started: currentMonth
    };

    const { data, error } = await supabase
      .from('daily_coins')
      .insert([initialData])
      .select()
      .single();

    if (error) {
      console.error('Error creating initial coins record:', error);
      showAlert('Error', 'Failed to initialize coins data');
    } else {
      setCoinsData(data);
    }
  };

  const resetMonthlyCoins = async (existingData: DailyCoinsData) => {
    if (!userId) return;

    const currentMonth = new Date().toISOString().slice(0, 7);
    
    // Log the reset transaction
    if (existingData.total_coins > 0) {
      await supabase
        .from('coin_transactions')
        .insert([{
          user_id: userId,
          transaction_type: 'monthly_reset',
          amount: -existingData.total_coins,
          balance_before: existingData.total_coins,
          balance_after: 0,
          description: `Monthly coin expiration - ${currentMonth}`
        }]);
    }

    // Reset the coins data
    const resetData: Partial<DailyCoinsData> = {
      total_coins: 0,
      current_day: 1,
      last_claim_date: null,
      claimed_days: [false, false, false, false, false, false, false],
      month_started: currentMonth
    };

    const { data, error } = await supabase
      .from('daily_coins')
      .update(resetData)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      console.error('Error resetting monthly coins:', error);
    } else {
      setCoinsData(data);
    }
  };

  const canClaimToday = () => {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
    return coinsData.last_claim_date !== today;
  };

  const claimDailyCoins = async () => {
    if (!userId || !canClaimToday()) {
      showAlert('Already Claimed', 'You have already claimed your coins today!');
      return;
    }

    try {
      const today = new Date().toISOString().split('T')[0];
      const coinReward = COIN_REWARDS[coinsData.current_day - 1];
      
      const newClaimedDays = [...coinsData.claimed_days];
      newClaimedDays[coinsData.current_day - 1] = true;

      const newTotalCoins = coinsData.total_coins + coinReward;
      const newCurrentDay = coinsData.current_day === 7 ? 1 : coinsData.current_day + 1;

      // If we completed day 7, reset the claimed days for next cycle
      const updatedClaimedDays = coinsData.current_day === 7 
        ? [false, false, false, false, false, false, false]
        : newClaimedDays;

      const updateData: Partial<DailyCoinsData> = {
        total_coins: newTotalCoins,
        last_claim_date: today,
        claimed_days: updatedClaimedDays,
        current_day: newCurrentDay
      };

      // Update the database
      const { data, error } = await supabase
        .from('daily_coins')
        .update(updateData)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) {
        console.error('Error claiming coins:', error);
        showAlert('Error', 'Failed to claim coins. Please try again.');
        return;
      }

      // Log the transaction
      await supabase
        .from('coin_transactions')
        .insert([{
          user_id: userId,
          transaction_type: 'daily_claim',
          amount: coinReward,
          balance_before: coinsData.total_coins,
          balance_after: newTotalCoins,
          day_claimed: coinsData.current_day,
          description: `Daily check-in reward for day ${coinsData.current_day}`
        }]);

      setCoinsData(data);

      showAlert(
        'Coins Claimed!',
        `You received ${coinReward.toFixed(2)} coins!\nTotal: ${newTotalCoins.toFixed(2)} coins`
      );
    } catch (error) {
      console.error('Error claiming daily coins:', error);
      showAlert('Error', 'An unexpected error occurred');
    }
  };

  const getDayStatus = (dayIndex: number) => {
    if (coinsData.claimed_days[dayIndex]) {
      return 'claimed';
    } else if (dayIndex === coinsData.current_day - 1) {
      return 'current';
    } else {
      return 'upcoming';
    }
  };

  const getDaysUntilExpiry = () => {
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const diffTime = nextMonth.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <>
    <ScrollView style={styles.container}>
      {/* Coin Balance Banner */}
      <View style={styles.coinBanner}>
        <View style={styles.coinBalanceContainer}>
          <Ionicons name="diamond" size={32} color="#FFD700" />
          <Text style={styles.coinBalanceText}>
            {coinsData.total_coins.toFixed(2)} Coins
          </Text>
        </View>
        <Text style={styles.expiryText}>
          Expires in {getDaysUntilExpiry()} days
        </Text>
      </View>

      {/* Daily Check-in Grid */}
      <View style={styles.checkInSection}>
        <Text style={styles.sectionTitle}>Daily Check-in Rewards</Text>
        <Text style={styles.sectionSubtitle}>
          Current Day: {coinsData.current_day} of 7
        </Text>

        <View style={styles.daysGrid}>
          {COIN_REWARDS.map((reward, index) => {
            const status = getDayStatus(index);
            return (
              <View
                key={index}
                style={[
                  styles.dayCard,
                  status === 'claimed' && styles.dayCardClaimed,
                  status === 'current' && styles.dayCardCurrent,
                ]}
              >
                <Text style={styles.dayNumber}>Day {index + 1}</Text>
                <View style={styles.rewardContainer}>
                  <Ionicons 
                    name="diamond" 
                    size={20} 
                    color={status === 'claimed' ? '#4CAF50' : status === 'current' ? '#FF9800' : '#999'} 
                  />
                  <Text style={[
                    styles.rewardText,
                    status === 'claimed' && styles.rewardTextClaimed,
                    status === 'current' && styles.rewardTextCurrent,
                  ]}>
                    +{reward.toFixed(2)}
                  </Text>
                </View>
                {status === 'claimed' && (
                  <View style={styles.claimedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
                    <Text style={styles.claimedText}>Claimed</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      {/* Claim Button */}
      <View style={styles.claimSection}>
        <TouchableOpacity
          style={[
            styles.claimButton,
            !canClaimToday() && styles.claimButtonDisabled
          ]}
          onPress={claimDailyCoins}
          disabled={!canClaimToday()}
        >
          <Ionicons 
            name={canClaimToday() ? "gift" : "checkmark-circle"} 
            size={24} 
            color="#fff" 
          />
          <Text style={styles.claimButtonText}>
            {canClaimToday() 
              ? `Claim ${COIN_REWARDS[coinsData.current_day - 1].toFixed(2)} Coins` 
              : 'Already Claimed Today'
            }
          </Text>
        </TouchableOpacity>

        {!canClaimToday() && (
          <Text style={styles.nextClaimText}>
            Come back tomorrow for your next reward!
          </Text>
        )}
      </View>

      {/* Stats Section */}
      <View style={styles.statsSection}>
        <Text style={styles.sectionTitle}>Your Progress</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{coinsData.total_coins.toFixed(2)}</Text>
            <Text style={styles.statLabel}>Total Coins</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {coinsData.claimed_days.filter(Boolean).length}
            </Text>
            <Text style={styles.statLabel}>Days Claimed</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{coinsData.current_day}</Text>
            <Text style={styles.statLabel}>Current Day</Text>
          </View>
        </View>
      </View>

      {/* Info Section */}
      <View style={styles.infoSection}>
        <Text style={styles.infoTitle}>How it works:</Text>
        <Text style={styles.infoText}>
          • Check in daily to earn coins{'\n'}
          • Rewards increase throughout the 7-day cycle{'\n'}
          • Get the biggest reward on day 7{'\n'}
          • Cycle resets after day 7{'\n'}
          • All coins expire at the start of next month
        </Text>
      </View>
    </ScrollView>

    {/* Custom Alert Modal */}
    <Modal
      visible={showAlertModal}
      transparent
      animationType="fade"
      onRequestClose={hideAlert}
    >
      <TouchableOpacity 
        style={styles.alertOverlay}
        activeOpacity={1}
        onPress={(e) => e.stopPropagation()}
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

const { width } = Dimensions.get('window');
const dayCardWidth = (width - 60) / 4; // 4 cards per row with margins

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  coinBanner: {
    backgroundColor: '#4CAF50',
    padding: 20,
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  coinBalanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  coinBalanceText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginLeft: 12,
  },
  expiryText: {
    fontSize: 14,
    color: '#E8F5E8',
    opacity: 0.9,
  },
  checkInSection: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  dayCard: {
    width: dayCardWidth,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  dayCardClaimed: {
    borderColor: '#4CAF50',
    backgroundColor: '#E8F5E8',
  },
  dayCardCurrent: {
    borderColor: '#FF9800',
    backgroundColor: '#FFF3E0',
  },
  dayNumber: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  rewardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  rewardText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#666',
    marginLeft: 4,
  },
  rewardTextClaimed: {
    color: '#4CAF50',
  },
  rewardTextCurrent: {
    color: '#FF9800',
  },
  claimedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  claimedText: {
    fontSize: 10,
    color: '#4CAF50',
    fontWeight: '600',
    marginLeft: 2,
  },
  claimSection: {
    padding: 20,
    alignItems: 'center',
  },
  claimButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  claimButtonDisabled: {
    backgroundColor: '#999',
  },
  claimButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  nextClaimText: {
    fontSize: 14,
    color: '#666',
    marginTop: 12,
    textAlign: 'center',
  },
  statsSection: {
    padding: 20,
    backgroundColor: '#fff',
    marginHorizontal: 20,
    borderRadius: 12,
    marginBottom: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statCard: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  infoSection: {
    padding: 20,
    backgroundColor: '#fff',
    marginHorizontal: 20,
    borderRadius: 12,
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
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

