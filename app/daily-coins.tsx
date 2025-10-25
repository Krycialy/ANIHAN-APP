import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import DailyCoins from '../components/DailyCoins';

export default function DailyCoinsScreen() {
  const navigation = useNavigation();
  const [refreshKey, setRefreshKey] = useState(0);

  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

  // Refresh the DailyCoins component when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      setRefreshKey(prev => prev + 1);
    }, [])
  );

  return (
    <View style={styles.container}>
      <AppHeader title="Daily Coins" showBackButton={true} />
      <DailyCoins key={refreshKey} />
      <BottomNavigation activeTab="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
});
