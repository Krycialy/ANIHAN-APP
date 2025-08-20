import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useLayoutEffect } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';


const allCommunities = [
  { name: 'KaAnihan', icon: 'leaf' },
  { name: 'Golden Acres', icon: 'sunny' },
  { name: 'EcoHarvest Hub', icon: 'earth' },
  { name: 'AgriNova', icon: 'flower' },
];

const myCommunities = [
  {
    name: 'Gulayan sa Paraiso',
    icon: 'nutrition',
  },
  {
    name: 'BukidTech',
    icon: 'construct',
  },
];

export default function CommunityScreen() {
    const navigation = useNavigation();
      useLayoutEffect(() => {
        navigation.setOptions?.({ headerShown: false });
      }, [navigation]);
  return (
    <View style={styles.container}>
      <AppHeader title="Community" />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <Text style={styles.sectionTitle}>All Community</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.allCommunityScroll}>
          {allCommunities.map((c, idx) => (
            <View key={idx} style={styles.circleContainer}>
              <View style={styles.circleIconBg}>
                <Ionicons name={c.icon as any} size={32} color="#4CAF50" />
              </View>
              <Text style={styles.circleLabel}>{c.name}</Text>
            </View>
          ))}
          <TouchableOpacity style={styles.seeAllBtn}>
            <Text style={styles.seeAllText}>See all</Text>
          </TouchableOpacity>
        </ScrollView>
        <Text style={styles.sectionTitle}>My Communities</Text>
        {myCommunities.map((c, idx) => (
          <View key={idx} style={styles.communityCard}>
            <View style={styles.communityIconBg}>
              <Ionicons name={c.icon as any} size={48} color="#4CAF50" />
            </View>
            <View style={styles.communityInfo}>
              <Text style={styles.communityName}>{c.name}</Text>
              <TouchableOpacity style={styles.viewBtn}>
                <Text style={styles.viewBtnText}>View Community</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.bottomSpace} />
  <BottomNavigation activeTab="community" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', marginTop: 20, marginLeft: 16, marginBottom: 8, color: '#222' },
  allCommunityScroll: { paddingLeft: 16, flexDirection: 'row' },
  circleContainer: { alignItems: 'center', marginRight: 16 },
  circleIconBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  circleLabel: { fontSize: 12, color: '#222', textAlign: 'center', maxWidth: 70 },
  seeAllBtn: { justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  seeAllText: { color: '#388E3C', fontWeight: 'bold', fontSize: 13 },
  communityCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    flexDirection: 'row',
    overflow: 'hidden',
    elevation: 2,
  },
  communityIconBg: {
    width: 100,
    height: 100,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  communityInfo: { flex: 1, padding: 16, justifyContent: 'center' },
  communityName: { fontSize: 17, fontWeight: 'bold', color: '#222', marginBottom: 10 },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
  },
  viewBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  bottomSpace: { height: 24 },
});
