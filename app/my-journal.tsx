import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { ImageBackground, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { checkStoreStatus } from '../lib/storeUtils';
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

function MyJournal() {
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  // Fetch journal entries from database
  useEffect(() => {
    fetchJournalEntries();
  }, []);

  const fetchJournalEntries = async () => {
    try {
      setLoading(true);
      
      // Get store owner data
      const storeStatus = await checkStoreStatus();
      if (!storeStatus.hasStore || !storeStatus.storeData) {
        
        setLoading(false);
        return;
      }

      // Fetch journal entries for this store owner
      const { data: journalData, error } = await supabase
        .from('journal_entry')
        .select('*')
        .eq('store_owner_id', storeStatus.storeData.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching journal entries:', error);
        showAlert('Error', 'Failed to load journal entries');
        setLoading(false);
        return;
      }

      
      setJournalEntries(journalData || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching journal entries:', error);
      setLoading(false);
    }
  };

  // Helper function to format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  // Helper function to get first image from JSON array
  const getFirstImage = (imageString: string | null): string | null => {
    if (!imageString) return null;
    try {
      const images = JSON.parse(imageString);
      return Array.isArray(images) && images.length > 0 ? images[0] : null;
    } catch {
      return null;
    }
  };

  const handleEntryPress = (entry: JournalEntry) => {
    (navigation as any).navigate('journal-detail', { entryId: entry.id });
  };

  const handleMenuPress = (entry: JournalEntry, event: any) => {
    // Stop event propagation to prevent triggering handleEntryPress
    event.stopPropagation();
    
    // Navigate to detail view
    (navigation as any).navigate('journal-detail', { entryId: entry.id });
  };

  const confirmDelete = (entry: JournalEntry) => {
    showAlert(
      'Delete Journal Entry',
      `Are you sure you want to delete "${entry.crop}" journal entry? This action cannot be undone.`,
      () => deleteEntry(entry.id)
    );
  };

  const deleteEntry = async (entryId: string) => {
    try {
      const { error } = await supabase
        .from('journal_entry')
        .delete()
        .eq('id', entryId);

      if (error) {
        console.error('Error deleting journal entry:', error);
        showAlert('Error', 'Failed to delete journal entry.');
        return;
      }

      // Refresh the journal entries list
      fetchJournalEntries();
      showAlert('Success', 'Journal entry deleted successfully.');
    } catch (error) {
      console.error('Error:', error);
      showAlert('Error', 'An unexpected error occurred.');
    }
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
          {loading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading journal entries...</Text>
            </View>
          ) : journalEntries.length === 0 ? (
            <View style={styles.emptyContainer}>
              <FontAwesome5 name="book-open" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No journal entries found</Text>
              <Text style={styles.emptySubText}>Create your first journal entry to get started</Text>
            </View>
          ) : (
            journalEntries.map((entry) => {
              const firstImage = getFirstImage(entry.image);
              return (
                <TouchableOpacity 
                  key={entry.id} 
                  style={styles.entryCard}
                  onPress={() => handleEntryPress(entry)}
                >
                  {firstImage ? (
                    <ImageBackground 
                      source={{ uri: firstImage }} 
                      style={styles.entryBackground}
                      imageStyle={styles.backgroundImage}
                    >
                      <View style={styles.overlayContainer}>
                        <View style={styles.entryContent}>
                          <View style={styles.entryHeader}>
                            <View style={styles.entryInfo}>
                              <Text style={styles.entryTitle}>{entry.crop}</Text>
                              <Text style={styles.entrySubtitle}>{entry.name}</Text>
                              <Text style={styles.entryLocation}>{entry.location}</Text>
                              {entry.date && (
                                <Text style={styles.entryDate}>Date: {entry.date}</Text>
                              )}
                            </View>
                            <TouchableOpacity 
                              style={styles.entryMenuButton}
                              onPress={(event) => handleMenuPress(entry, event)}
                            >
                              <FontAwesome5 name="ellipsis-v" size={16} color="#fff" />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    </ImageBackground>
                  ) : (
                    <View style={styles.entryBackground}>
                      <View style={styles.noImageContainer}>
                        <FontAwesome5 name="seedling" size={24} color="#4CAF50" />
                      </View>
                      <View style={styles.entryContent}>
                        <View style={styles.entryHeader}>
                          <View style={styles.entryInfo}>
                            <Text style={[styles.entryTitle, styles.entryTitleNoImage]}>{entry.crop}</Text>
                            <Text style={[styles.entrySubtitle, styles.entrySubtitleNoImage]}>{entry.name}</Text>
                            <Text style={[styles.entryLocation, styles.entryLocationNoImage]}>{entry.location}</Text>
                            {entry.date && (
                              <Text style={[styles.entryDate, styles.entryDateNoImage]}>Date: {entry.date}</Text>
                            )}
                          </View>
                          <TouchableOpacity 
                            style={styles.entryMenuButton}
                            onPress={(event) => handleMenuPress(entry, event)}
                          >
                            <FontAwesome5 name="ellipsis-v" size={16} color="#666" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </View>

        <View style={styles.bottomSpacing} />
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
          onPress={hideAlert}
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
    color: '#fff',
    marginBottom: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  entryArea: {
    fontSize: 14,
    color: '#666',
  },
  entryMenuButton: {
    padding: 8,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#999',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubText: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  entryBackground: {
    height: 150,
    justifyContent: 'flex-end',
  },
  backgroundImage: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  overlayContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    padding: 16,
  },
  noImageContainer: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  entrySubtitle: {
    fontSize: 14,
    color: '#fff',
    marginBottom: 2,
    fontWeight: '500',
  },
  entryLocation: {
    fontSize: 12,
    color: '#fff',
    marginBottom: 2,
  },
  entryDate: {
    fontSize: 11,
    color: '#fff',
  },
  entryTitleNoImage: {
    color: '#333',
  },
  entrySubtitleNoImage: {
    color: '#666',
  },
  entryLocationNoImage: {
    color: '#666',
  },
  entryDateNoImage: {
    color: '#999',
  },
  bottomSpacing: {
    height: 100,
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

export default MyJournal;

