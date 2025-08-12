import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';

interface JournalEntry {
  id: string;
  title: string;
  area: string;
  icon: string;
  color: string;
  date: string;
}

function MyJournal() {
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([
    {
      id: '1',
      title: 'Tomatoes',
      area: '5,000 sq',
      icon: '🍅',
      color: '#FF5722',
      date: '2024-01-15'
    },
    {
      id: '2', 
      title: 'Palay',
      area: '8,000 sq',
      icon: '🌾',
      color: '#FFC107',
      date: '2024-01-10'
    },
    {
      id: '3',
      title: 'Dragon Fruit',
      area: '3,500 sq',
      icon: '🐉',
      color: '#E91E63',
      date: '2024-01-05'
    }
  ]);

  const navigation = useNavigation();

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  const handleEntryPress = (entry: JournalEntry) => {
    // Navigate to journal entry details or edit screen
    console.log('Pressed entry:', entry.title);
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="My Journal" 
        showBackButton={true}
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.entriesList}>
          {journalEntries.map((entry) => (
            <TouchableOpacity 
              key={entry.id} 
              style={styles.entryCard}
              onPress={() => handleEntryPress(entry)}
            >
              <View style={[styles.entryIconContainer, { backgroundColor: entry.color }]}>
                <Text style={styles.entryIcon}>{entry.icon}</Text>
              </View>
              
              <View style={styles.entryContent}>
                <View style={styles.entryHeader}>
                  <View style={styles.entryInfo}>
                    <Text style={styles.entryTitle}>{entry.title}</Text>
                    <Text style={styles.entryArea}>{entry.area}</Text>
                  </View>
                  <TouchableOpacity style={styles.entryMenuButton}>
                    <FontAwesome5 name="ellipsis-v" size={16} color="#666" />
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      <BottomNavigation />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  entriesList: {
    paddingTop: 20,
  },
  entryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  entryIconContainer: {
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  entryIcon: {
    fontSize: 48,
    marginBottom: 4,
  },
  entryContent: {
    padding: 16,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entryInfo: {
    flex: 1,
  },
  entryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  entryArea: {
    fontSize: 14,
    color: '#666',
  },
  entryMenuButton: {
    padding: 8,
  },
  bottomSpacing: {
    height: 100,
  },
});

export default MyJournal;
