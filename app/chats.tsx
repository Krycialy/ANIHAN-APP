import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import { BackHandler, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

export default function Chats() {
    const navigation = useNavigation();
      useLayoutEffect(() => {
        navigation.setOptions?.({ headerShown: false });
      }, [navigation]);
  const [friends, setFriends] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserName, setCurrentUserName] = useState('');
  const [currentUserEmail, setCurrentUserEmail] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showAllFriends, setShowAllFriends] = useState(false);
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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
    const fetchCurrentUserAndData = async () => {
      setLoading(true);
     
      let userEmail = '';
      let userName = '';
      let userId = '';
      try {
        const userData = await AsyncStorage.getItem('currentUser');
        if (userData) {
          const user = JSON.parse(userData);
          userEmail = user.email || '';
          userName = user.fullName || '';
          userId = user.id || '';
        }
      } catch (e) {
        
      }
      setCurrentUserEmail(userEmail);
      setCurrentUserName(userName);

      let friendsQuery = supabase
        .from('chat')
        .select('id, friend_name, user_name, status')
        .eq('status', 'accepted')
        .or(`user_name.eq.${userEmail},user_name.eq.${userName},friend_name.eq.${userEmail},friend_name.eq.${userName}`);
      const { data: friendsData, error: friendsError } = await friendsQuery;
      if (!friendsError && friendsData) {
        setFriends(friendsData);
      } else {
        setFriends([]);
      }

      if (userId) {
        // Fetch all users except the current user (using ID instead of email)
        const { data: usersData, error: usersError } = await supabase
          .from('users')
          .select('id, full_name, email, phone_number')
          .neq('id', userId);
        if (!usersError && usersData) {
         
          const { data: chatsData, error: chatsError } = await supabase
            .from('chat')
            .select('user_name, friend_name, status')
            .or(`user_name.eq.${userName},user_name.eq.${userEmail},friend_name.eq.${userName},friend_name.eq.${userEmail}`)
            .in('status', ['pending', 'accepted']);
          let filteredSuggestions = usersData;
          if (!chatsError && chatsData) {
            filteredSuggestions = usersData.filter(s => {
     
              return !chatsData.some(chat =>
                (
                  (chat.user_name === userName || chat.user_name === userEmail) &&
                  (chat.friend_name === s.full_name || chat.friend_name === (s.email || s.phone_number))
                ) || (
                  (chat.friend_name === userName || chat.friend_name === userEmail) &&
                  (chat.user_name === s.full_name || chat.user_name === (s.email || s.phone_number))
                )
              );
            });
          }
          setSuggestions(filteredSuggestions);
        } else {
          setSuggestions([]);
        }
      } else {
        setSuggestions([]);
      }
      setLoading(false);
    };
    fetchCurrentUserAndData();
  }, []);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

  // Filter friends based on search query
  const filteredFriends = friends.filter(friend => {
    let friendDisplay = '';
    if (friend.user_name === currentUserEmail || friend.user_name === currentUserName) {
      friendDisplay = friend.friend_name;
    } else {
      friendDisplay = friend.user_name;
    }
    if (friendDisplay === currentUserEmail || friendDisplay === currentUserName) return false;
    return friendDisplay.toLowerCase().includes(searchQuery.toLowerCase());
  });

  // Filter suggestions based on search query
  const filteredSuggestions = suggestions.filter(s => {
    const name = s.full_name || s.email || s.phone_number || '';
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <View style={styles.container}>
    <AppHeader 
      title="Friends" 
      showBackButton={true} 
      backgroundColor="#4CAF50" 
      textColor="#fff" 
      onBackPress={() => navigation.goBack()} 
    />
      
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search friends or users..."
          placeholderTextColor="#999"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#999" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView 
        style={{ flex: 1 }} 
        contentContainerStyle={{ paddingBottom: 100 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.section}>
          <View style={styles.friendsHeader}>
            <Text style={styles.friendsTitle}>Friends</Text>
            <TouchableOpacity onPress={() => setShowAllFriends(true)}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.friendsScroll}>
            <View style={styles.friendsRow}>
              {loading ? (
                <Text>Loading...</Text>
              ) : (
                <>
                 
                  {currentUserName ? (
                    <View key="current-user" style={styles.friendCircle}>
                      <Ionicons name="person-circle" size={60} color="#4CAF50" style={styles.friendImage} />
                      <Text style={styles.friendName}>{currentUserName}</Text>
                    </View>
                  ) : null}
               
                  {filteredFriends.length === 0 ? (
                    <Text>{searchQuery ? 'No friends match your search.' : 'No friends found.'}</Text>
                  ) : (
                    filteredFriends
                      .map(friend => {
                 
                        let friendDisplay = '';
                        if (
                          (friend.user_name === currentUserEmail || friend.user_name === currentUserName)
                        ) {
                          friendDisplay = friend.friend_name;
                        } else {
                          friendDisplay = friend.user_name;
                        }

                        if (friendDisplay === currentUserEmail || friendDisplay === currentUserName) return null;
                        return (
                          <TouchableOpacity
                            key={friend.id}
                            style={styles.friendCircle}
                            onPress={() => {
                              let friendEmail = '';
                              if (friend.friend_name === friendDisplay) {
                                friendEmail = friend.friend_name.includes('@') ? friend.friend_name : '';
                              } else if (friend.user_name === friendDisplay) {
                                friendEmail = friend.user_name.includes('@') ? friend.user_name : '';
                              }
                              (navigation as any).navigate('message', {
                                friendName: friendDisplay,
                                friendEmail: friendEmail,
                              });
                            }}
                          >
                            <Ionicons name="person-circle" size={60} color="#BDBDBD" style={styles.friendImage} />
                            <Text style={styles.friendName}>{friendDisplay || 'No Name'}</Text>
                          </TouchableOpacity>
                        );
                      })
                  )}
                </>
              )}
            </View>
          </ScrollView>
        </View>
        <View style={styles.section}>
          <View style={styles.suggestionHeader}>
            <Text style={styles.suggestionTitle}>Friends Suggestion</Text>
            <TouchableOpacity onPress={() => setShowAllSuggestions(true)}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.suggestionList}>
            {loading ? (
              <Text>Loading...</Text>
            ) : filteredSuggestions.length === 0 ? (
              <Text>{searchQuery ? 'No users match your search.' : 'No suggestions found.'}</Text>
            ) : (
              filteredSuggestions.map(s => (
                      <View key={s.id} style={styles.suggestionRow}>
                        <Ionicons name="person-circle" size={40} color="#BDBDBD" style={{ marginRight: 12 }} />
                        <Text style={styles.suggestionName}>{s.full_name || 'No Name'}</Text>
                        <TouchableOpacity
                          style={styles.addButton}
                          onPress={async () => {
                       
                            const { error } = await supabase.from('chat').insert([
                              { user_name: currentUserName, friend_name: s.full_name, status: 'pending' }
                            ]);
                            if (!error) {
                              showAlert('Friend Request Sent', `You have sent a friend request to ${s.full_name}.`);
                           
                              setSuggestions(prev => prev.filter(u => u.id !== s.id));
                            } else {
                              showAlert('Error', 'Failed to send friend request.');
                            }
                          }}
                        >
                          <Text style={styles.addButtonText}>Add</Text>
                        </TouchableOpacity>
                      </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
  
  {/* Bottom Navigation - Fixed Position */}
  <View style={styles.bottomNavContainer}>
    <BottomNavigation activeTab="message" />
  </View>
  
  {/* Full Screen Friends Modal */}
  <Modal
    visible={showAllFriends}
    animationType="slide"
    onRequestClose={() => setShowAllFriends(false)}
  >
    <View style={styles.modalContainer}>
      <AppHeader 
        title="All Friends" 
        showBackButton={true} 
        backgroundColor="#4CAF50" 
        textColor="#fff" 
        onBackPress={() => setShowAllFriends(false)}
      />
      <ScrollView style={styles.modalContent}>
        {loading ? (
          <Text style={styles.loadingText}>Loading...</Text>
        ) : friends.length === 0 ? (
          <Text style={styles.emptyText}>No friends found.</Text>
        ) : (
          friends.map(friend => {
            let friendDisplay = '';
            if (
              (friend.user_name === currentUserEmail || friend.user_name === currentUserName)
            ) {
              friendDisplay = friend.friend_name;
            } else {
              friendDisplay = friend.user_name;
            }

            if (friendDisplay === currentUserEmail || friendDisplay === currentUserName) return null;
            
            return (
              <TouchableOpacity
                key={friend.id}
                style={styles.fullScreenFriendRow}
                onPress={() => {
                  let friendEmail = '';
                  if (friend.friend_name === friendDisplay) {
                    friendEmail = friend.friend_name.includes('@') ? friend.friend_name : '';
                  } else if (friend.user_name === friendDisplay) {
                    friendEmail = friend.user_name.includes('@') ? friend.user_name : '';
                  }
                  setShowAllFriends(false);
                  (navigation as any).navigate('message', {
                    friendName: friendDisplay,
                    friendEmail: friendEmail,
                  });
                }}
              >
                <Ionicons name="person-circle" size={50} color="#BDBDBD" style={{ marginRight: 16 }} />
                <Text style={styles.fullScreenFriendName}>{friendDisplay || 'No Name'}</Text>
                <Ionicons name="chevron-forward" size={24} color="#999" />
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  </Modal>

  {/* Full Screen Suggestions Modal */}
  <Modal
    visible={showAllSuggestions}
    animationType="slide"
    onRequestClose={() => setShowAllSuggestions(false)}
  >
    <View style={styles.modalContainer}>
      <AppHeader 
        title="Friend Suggestions" 
        showBackButton={true} 
        backgroundColor="#4CAF50" 
        textColor="#fff" 
        onBackPress={() => setShowAllSuggestions(false)}
      />
      <ScrollView style={styles.modalContent}>
        {loading ? (
          <Text style={styles.loadingText}>Loading...</Text>
        ) : suggestions.length === 0 ? (
          <Text style={styles.emptyText}>No suggestions found.</Text>
        ) : (
          suggestions.map(s => (
            <View key={s.id} style={styles.fullScreenSuggestionRow}>
              <Ionicons name="person-circle" size={50} color="#BDBDBD" style={{ marginRight: 16 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.fullScreenSuggestionName}>{s.full_name || s.email || s.phone_number || 'No Name'}</Text>
                {s.email && <Text style={styles.suggestionEmail}>{s.email}</Text>}
              </View>
              <TouchableOpacity
                style={styles.addButton}
                onPress={async () => {
                  let recipientIdentifier = s.full_name || s.email || s.phone_number;
                  const { error } = await supabase.from('chat').insert([
                    {
                      user_name: currentUserName || currentUserEmail,
                      friend_name: recipientIdentifier,
                      status: 'pending',
                    },
                  ]);
                  if (error) {
                    showAlert('Error', 'Failed to send friend request.');
                  } else {
                    showAlert('Success', 'Friend request sent!');
                    setSuggestions(prev => prev.filter(item => item.id !== s.id));
                  }
                }}
              >
                <Text style={styles.addButtonText}>Add</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  </Modal>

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

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffcfcff',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#222',
  },
  section: {
    marginBottom: 24,
  },
  friendsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 16,
    marginBottom: 8,
  },
  friendsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#222',
  },
  seeAll: {
    color: '#219653',
    fontWeight: '600',
    fontSize: 14,
  },
  friendsScroll: {
    paddingLeft: 20,
    marginBottom: 8,
  },
  friendsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  friendCircle: {
    alignItems: 'center',
    marginRight: 20,
  },
  friendImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: 6,
    backgroundColor: '#E0E0E0',
  },
  friendName: {
    fontSize: 13,
    color: '#222',
    fontWeight: '500',
  },
  suggestionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  suggestionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#222',
  },
  suggestionList: {
    paddingHorizontal: 20,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  suggestionName: {
    flex: 1,
    fontSize: 15,
    color: '#222',
    fontWeight: '500',
  },
  addButton: {
    backgroundColor: '#008e3bff',
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 6,
  },
  addButtonText: {
    color: '#ffffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  bottomNavContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  loadingText: {
    textAlign: 'center',
    marginTop: 40,
    fontSize: 16,
    color: '#666',
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 40,
    fontSize: 16,
    color: '#999',
  },
  fullScreenFriendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  fullScreenFriendName: {
    flex: 1,
    fontSize: 16,
    color: '#222',
    fontWeight: '600',
  },
  fullScreenSuggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  fullScreenSuggestionName: {
    fontSize: 16,
    color: '#222',
    fontWeight: '600',
    marginBottom: 4,
  },
  suggestionEmail: {
    fontSize: 13,
    color: '#666',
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

