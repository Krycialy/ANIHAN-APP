import { createClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';

// Platform-aware storage import
let AsyncStorage: any = null;
if (typeof window !== 'undefined') {
  // We're on client-side, safe to import AsyncStorage
  try {
    AsyncStorage = require('@react-native-async-storage/async-storage').default;
  } catch (error) {
    console.warn('AsyncStorage not available:', error);
  }
}

const supabaseUrl = 'https://ontuivohwjfkxjwrjnot.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9udHVpdm9od2pma3hqd3Jqbm90Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ2Njg3MTAsImV4cCI6MjA3MDI0NDcxMH0.jGQhshEtfnABK8xNF98WxB10c66vIkTzAoLrhxbeQwE';

// Create supabase client with platform-aware configuration
const createSupabaseClient = () => {
  const config: any = {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 2,
      },
    },
    global: {
      headers: {
        'Content-Type': 'application/json',
      },
    },
  };

  // Only add AsyncStorage if it's available (client-side)
  if (AsyncStorage) {
    config.auth.storage = AsyncStorage;
  }

  return createClient(supabaseUrl, supabaseAnonKey, config);
};

export const supabase = createSupabaseClient();
