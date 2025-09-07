import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

interface JournalEntry {
  id: string;
  name: string;
  number: string;
  location: string;
  date: string | null;
  crop: string;
  value: string | null;
  harvest: string | null;
  image: string | null;
  created_at: string;
}

function JournalDetail() {
  const navigation = useNavigation();
  const route = useRoute();
  const { entryId } = route.params as { entryId: string };
  
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [images, setImages] = useState<string[]>([]);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  useEffect(() => {
    fetchJournalEntry();
  }, [entryId]);

  const fetchJournalEntry = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('journal_entry')
        .select('*')
        .eq('id', entryId)
        .single();

      if (error) {
        console.error('Error fetching journal entry:', error);
        Alert.alert('Error', 'Failed to load journal entry details.');
        navigation.goBack();
        return;
      }

      setEntry(data);
      
      // Parse images if they exist
      if (data.image) {
        try {
          const parsedImages = JSON.parse(data.image);
          setImages(Array.isArray(parsedImages) ? parsedImages : []);
        } catch {
          setImages([]);
        }
      }
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'An unexpected error occurred.');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = () => {
    // Navigate to edit screen
    (navigation as any).navigate('edit-journal', { entryId: entry?.id });
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Journal Entry',
      'Are you sure you want to delete this journal entry? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: confirmDelete
        }
      ]
    );
  };

  const confirmDelete = async () => {
    try {
      const { error } = await supabase
        .from('journal_entry')
        .delete()
        .eq('id', entry?.id);

      if (error) {
        console.error('Error deleting journal entry:', error);
        Alert.alert('Error', 'Failed to delete journal entry.');
        return;
      }

      Alert.alert(
        'Success',
        'Journal entry deleted successfully.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'An unexpected error occurred.');
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader 
          title="Journal Details" 
          showBackButton={true}
          onBackPress={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
        <BottomNavigation />
      </View>
    );
  }

  if (!entry) {
    return (
      <View style={styles.container}>
        <AppHeader 
          title="Journal Details" 
          showBackButton={true}
          onBackPress={() => navigation.goBack()}
        />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Journal entry not found</Text>
        </View>
        <BottomNavigation />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Journal Details" 
        showBackButton={true}
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header with title and menu */}
        <View style={styles.header}>
          <View style={styles.titleContainer}>
            <Text style={styles.cropTitle}>{entry.crop}</Text>
            <Text style={styles.farmerName}>{entry.name}</Text>
          </View>
          <View style={styles.menuContainer}>
            <TouchableOpacity style={styles.menuButton} onPress={handleEdit}>
              <FontAwesome5 name="edit" size={20} color="#4CAF50" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuButton} onPress={handleDelete}>
              <FontAwesome5 name="trash" size={20} color="#f44336" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Images */}
        {images.length > 0 && (
          <View style={styles.imagesContainer}>
            <Text style={styles.sectionTitle}>Images</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesScroll}>
              {images.map((imageUri, index) => (
                <View key={index} style={styles.imageContainer}>
                  <Image source={{ uri: imageUri }} style={styles.image} />
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Details */}
        <View style={styles.detailsContainer}>
          <Text style={styles.sectionTitle}>Details</Text>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Farmer Name:</Text>
            <Text style={styles.detailValue}>{entry.name}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Contact Number:</Text>
            <Text style={styles.detailValue}>{entry.number || 'Not provided'}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Location:</Text>
            <Text style={styles.detailValue}>{entry.location}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Crop Type:</Text>
            <Text style={styles.detailValue}>{entry.crop}</Text>
          </View>

          {entry.date && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Date:</Text>
              <Text style={styles.detailValue}>{entry.date}</Text>
            </View>
          )}

          {entry.value && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Target Value:</Text>
              <Text style={styles.detailValue}>{entry.value}</Text>
            </View>
          )}

          {entry.harvest && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Harvest Timing:</Text>
              <Text style={styles.detailValue}>{entry.harvest}</Text>
            </View>
          )}

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Created:</Text>
            <Text style={styles.detailValue}>
              {new Date(entry.created_at).toLocaleDateString()}
            </Text>
          </View>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#f44336',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 20,
  },
  titleContainer: {
    flex: 1,
  },
  cropTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  farmerName: {
    fontSize: 16,
    color: '#666',
  },
  menuContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  menuButton: {
    padding: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  imagesContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  imagesScroll: {
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  imageContainer: {
    marginRight: 12,
  },
  image: {
    width: 120,
    height: 120,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  detailsContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    color: '#333',
    flex: 2,
    textAlign: 'right',
  },
  bottomSpacing: {
    height: 100,
  },
});

export default JournalDetail;
