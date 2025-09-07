import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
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

export const useDailyCoins = () => {
  const [coinsData, setCoinsData] = useState<DailyCoinsData>({
    user_id: '',
    total_coins: 0,
    current_day: 1,
    last_claim_date: null,
    claimed_days: [false, false, false, false, false, false, false],
    month_started: new Date().toISOString().slice(0, 7)
  });

  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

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
      }
    } catch (error) {
      console.error('Error loading user:', error);
    }
  };

  const loadCoinsData = async () => {
    if (!userId) return;

    try {
      const currentMonth = new Date().toISOString().slice(0, 7);
      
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
        // Check if it's a new month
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

    if (!error && data) {
      setCoinsData(data);
    }
  };

  const resetMonthlyCoins = async (existingData: DailyCoinsData) => {
    if (!userId) return;

    const currentMonth = new Date().toISOString().slice(0, 7);
    
    // Log the reset transaction if there were coins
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

    if (!error && data) {
      setCoinsData(data);
    }
  };

  const refreshCoinsData = () => {
    if (userId) {
      loadCoinsData();
    }
  };

  return {
    coinsData,
    loading,
    refreshCoinsData,
    userId
  };
};

export default useDailyCoins;
