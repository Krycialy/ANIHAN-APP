import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDailyCoins } from '../hooks/useDailyCoins';

interface CoinBalanceProps {
  showNavigateButton?: boolean;
  compact?: boolean;
}

export default function CoinBalance({ showNavigateButton = false, compact = false }: CoinBalanceProps) {
  const { coinsData, loading } = useDailyCoins();

  if (loading) {
    return (
      <View style={[styles.container, compact && styles.compactContainer]}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  const handleNavigateToCoins = () => {
    router.push('/daily-coins');
  };

  return (
    <TouchableOpacity 
      style={[styles.container, compact && styles.compactContainer]}
      onPress={showNavigateButton ? handleNavigateToCoins : undefined}
      disabled={!showNavigateButton}
    >
      <View style={styles.coinInfo}>
        <Ionicons name="diamond" size={compact ? 16 : 20} color="#FFD700" />
        <Text style={[styles.coinText, compact && styles.compactCoinText]}>
          {coinsData.total_coins.toFixed(2)} Coins
        </Text>
      </View>
      {showNavigateButton && (
        <Ionicons name="chevron-forward" size={16} color="#666" />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  compactContainer: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  coinInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  coinText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginLeft: 6,
  },
  compactCoinText: {
    fontSize: 12,
    marginLeft: 4,
  },
  loadingText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
});
