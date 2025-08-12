import { FontAwesome5 } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface NavIconProps {
  name: string;
  label: string;
  isActive?: boolean;
  onPress?: () => void;
}

const NavIcon = ({ name, label, isActive = false, onPress }: NavIconProps) => (
  <TouchableOpacity style={styles.navItem} onPress={onPress}>
    <FontAwesome5 
      name={name} 
      size={20} 
      color={isActive ? '#4CAF50' : '#666'} 
    />
    <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>{label}</Text>
  </TouchableOpacity>
);

interface BottomNavigationProps {
  activeTab?: 'community' | 'message' | 'home' | 'notification' | 'profile';
}

export default function BottomNavigation({ activeTab = 'home' }: BottomNavigationProps) {
  return (
    <View style={styles.bottomNavigation}>
      <NavIcon 
        name="users" 
        label="Community" 
        isActive={activeTab === 'community'}
      />
      <NavIcon 
        name="comments" 
        label="Message" 
        isActive={activeTab === 'message'}
      />
      <NavIcon 
        name="home" 
        label="Home" 
        isActive={activeTab === 'home'}
        onPress={() => router.push('/home')}
      />
      <NavIcon 
        name="bell" 
        label="Notification" 
        isActive={activeTab === 'notification'}
      />
      <NavIcon 
        name="user" 
        label="Profile" 
        isActive={activeTab === 'profile'}
        onPress={() => router.push('/manage-products')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNavigation: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  navItem: {
    alignItems: 'center',
    gap: 4,
  },
  navLabel: {
    fontSize: 10,
    color: '#666',
    fontWeight: '500',
  },
  navLabelActive: {
    color: '#4CAF50',
  },
});
