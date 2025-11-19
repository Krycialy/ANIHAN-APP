import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { supabase } from '../lib/supabase';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function MessageScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const scrollViewRef = useRef<ScrollView>(null);
  const params = (route as any).params || {};
  const chat_id = params.chat_id;
  const friendName = params.friendName;
  const friendEmail = params.friendEmail;
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>({});
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [lastSeenTime, setLastSeenTime] = useState<string>('');
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [forceUpdate, setForceUpdate] = useState(0);
  const [canChat, setCanChat] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);

  // Refs to track previous states and prevent excessive logging
  const lastSeenSearchRef = useRef<string>('');
  const lastMessageStatusRef = useRef<boolean | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    const keyboardWillShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const keyboardWillHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );

    return () => {
      keyboardWillShowListener.remove();
      keyboardWillHideListener.remove();
    };
  }, []);

  useEffect(() => {
    const fetchUser = async () => {
      const userData = await AsyncStorage.getItem('currentUser');
      if (userData) setCurrentUser(JSON.parse(userData));
    };
    fetchUser();
  }, []);

  // Check if chat relationship exists and is accepted
  const checkChatPermission = async () => {
    if (!currentUser.fullName || !friendName) return false;
    
    const { data, error } = await supabase
      .from('chat')
      .select('status')
      .eq('status', 'accepted')
      .or(`and(user_name.eq.${currentUser.fullName},friend_name.eq.${friendName}),and(user_name.eq.${friendName},friend_name.eq.${currentUser.fullName})`)
      .single();
      
    const hasPermission = !error && data !== null;
    setCanChat(hasPermission);
    return hasPermission;
  };

  // Fetch messages function with improved querying
  const fetchMessages = async (silent = false) => {
    if (!currentUser.fullName) return;
    
    // Check if chat is allowed before fetching messages
    const chatPermission = await checkChatPermission();
    if (!chatPermission) {
      setMessages([]);
      return;
    }
    
    try {
      // Query messages using both name and email for better matching
      const { data, error } = await supabase
        .from('messages')
        .select('id, sender_email, sender_name, receiver_name, content, created_at')
        .or(`and(sender_name.eq.${currentUser.fullName},receiver_name.eq.${friendName}),and(sender_name.eq.${friendName},receiver_name.eq.${currentUser.fullName}),and(sender_email.eq.${currentUser.email},receiver_name.eq.${friendName}),and(sender_name.eq.${friendName},receiver_name.eq.${currentUser.fullName})`)
        .order('created_at', { ascending: true });
      
      if (!error && data) {
        // Filter messages to ensure they belong to this conversation
        const filteredMessages = data.filter(msg => {
          const isSenderMatch = msg.sender_name === currentUser.fullName || msg.sender_email === currentUser.email;
          const isReceiverMatch = msg.receiver_name === friendName;
          const isReverseMatch = msg.sender_name === friendName && msg.receiver_name === currentUser.fullName;
          
          return (isSenderMatch && isReceiverMatch) || isReverseMatch;
        });
        
        setMessages(prevMessages => {
          // Only update if the message count or content has changed
          if (prevMessages.length !== filteredMessages.length || 
              JSON.stringify(prevMessages) !== JSON.stringify(filteredMessages)) {
            return filteredMessages;
          }
          return prevMessages;
        });
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
      if (!silent) {
        setMessages([]);
      }
    }
  };

  useEffect(() => {
    if (!currentUser.fullName) return;
    
    const initializeMessages = async () => {
      setLoading(true);
      await fetchMessages();
      setLoading(false);
    };
    
    initializeMessages();
    loadLastSeenTime();
    
    // Don't automatically mark messages as read - only when viewing new messages from friend
  }, [currentUser, friendName]);

  // Real-time message subscription and AsyncStorage listener
  useEffect(() => {
    if (!currentUser.fullName || !friendName) return;

    // Set up real-time subscription for new messages with better filtering
    const messageSubscription = supabase
      .channel(`messages-${currentUser.fullName}-${friendName}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages'
      }, (payload) => {
        // Validate that this message belongs to our conversation
        const newMessage = payload.new;
        const isSenderMatch = newMessage.sender_name === currentUser.fullName || newMessage.sender_email === currentUser.email;
        const isReceiverMatch = newMessage.receiver_name === friendName;
        const isReverseMatch = newMessage.sender_name === friendName && newMessage.receiver_name === currentUser.fullName;
        
        if ((isSenderMatch && isReceiverMatch) || isReverseMatch) {
          // Add the new message to the existing messages
          setMessages(prevMessages => {
            // Check if message already exists to avoid duplicates
            const messageExists = prevMessages.some(msg => msg.id === newMessage.id);
            if (!messageExists) {
              return [...prevMessages, newMessage];
            }
            return prevMessages;
          });
          
          // Auto-scroll to bottom when new message arrives
          setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
          
          // If this is a message FROM the friend, update our read status
          if (newMessage.sender_name === friendName) {
            markMessagesFromFriendAsRead(); // Remove red dot AND mark messages as viewed
          }
          
          // If this is ANY message in our conversation, refresh seen status
          // This is important for real-time "seen" status updates
          setTimeout(async () => {
            await loadLastSeenTime();
            setForceUpdate(prev => prev + 1);
          }, 100);
          
          // Also check again after a short delay in case the other user is actively viewing
          setTimeout(async () => {
            await loadLastSeenTime();
            setForceUpdate(prev => prev + 1);
          }, 1000);
        }
      })
      .subscribe();

    // More frequent polling for real-time "seen" status updates (only when screen is focused)
    let seenStatusInterval: any;
    
    const startSeenStatusPolling = () => {
      if (seenStatusInterval) clearInterval(seenStatusInterval);
      seenStatusInterval = setInterval(async () => {
        if (isScreenFocused) {
          const oldTime = lastSeenTime;
          
          // Don't automatically mark as read during polling - only when actually viewing new messages
          
          // Check for seen status updates 
          await loadLastSeenTime();
          if (oldTime !== lastSeenTime) {
            console.log(`👁️ SEEN CHANGE: "${oldTime}" -> "${lastSeenTime}"`);
            setForceUpdate(prev => prev + 1);
          }
        }
      }, 500); // Check every 500ms (reduced from 50ms)
    };
    
    startSeenStatusPolling();

    // Polling fallback - check for new messages every 3 seconds
    const pollingInterval = setInterval(async () => {
      await fetchMessages(true); // Silent fetch to avoid unnecessary re-renders
    }, 3000);

    return () => {
      supabase.removeChannel(messageSubscription);
      clearInterval(pollingInterval);
      clearInterval(seenStatusInterval);
    };
  }, [currentUser.fullName, friendName]);

  // Listen for focus events to refresh messages and mark as read
  useEffect(() => {
    const unsubscribeFocus = navigation.addListener('focus', () => {
      setIsScreenFocused(true);
        // Refresh messages and last seen time when screen comes into focus
      if (currentUser.fullName && friendName) {
        // First fetch messages, then check if we need to mark anything as read
        fetchMessages().then(async () => {
          // Only mark as read if there are actually NEW messages from the friend
          const hasNewMessages = await checkForNewMessagesFromFriend();
          console.log(`🔍 FOCUS CHECK: User "${currentUser.fullName}" opened conversation with "${friendName}"`);
          if (hasNewMessages) {
            console.log(`📱 VIEWING NEW MESSAGES: Found new messages FROM ${friendName} TO ${currentUser.fullName} - marking as read`);
            markMessagesFromFriendAsRead();
          } else {
            console.log(`📱 NO NEW MESSAGES: No new messages FROM ${friendName} TO ${currentUser.fullName} - NOT marking as seen`);
          }
          // Load the seen time for this user's sent messages
          setTimeout(() => loadLastSeenTime(), 200);
        });
        
        // Also set a flag to indicate we've viewed this conversation
        AsyncStorage.setItem('lastViewedConversation', `${currentUser.id}_${friendName}_${Date.now()}`);
      }
    });

    const unsubscribeBlur = navigation.addListener('blur', () => {
      setIsScreenFocused(false);
      // Don't automatically mark as read when leaving - only when actually viewing new messages
    });

    return () => {
      unsubscribeFocus();
      unsubscribeBlur();
    };
  }, [navigation, currentUser.fullName, friendName]);

  // Function to check if there are actually new messages from friend that need to be marked as seen
  const checkForNewMessagesFromFriend = async (): Promise<boolean> => {
    try {
      if (!currentUser.fullName || !friendName) return false;

      // Check what our last "seen" timestamp was
      const lastSeenKey = `lastSeen_${currentUser.id}_${friendName}`;
      const lastSeenTimestamp = await AsyncStorage.getItem(lastSeenKey);
      
      // If no previous timestamp, we haven't seen any messages yet
      const checkAfterTime = lastSeenTimestamp || '1970-01-01T00:00:00Z';
      
      // Check for messages FROM the friend TO current user that are newer than last seen
      const { data: newMessages } = await supabase
        .from('messages')
        .select('id, created_at')
        .eq('sender_name', friendName)
        .or(`receiver_name.eq.${currentUser.fullName},receiver_name.eq.${currentUser.email}`)
        .gt('created_at', checkAfterTime)
        .limit(1);

      const hasNewMessages = newMessages && newMessages.length > 0;
      console.log(`🔍 NEW MESSAGE CHECK: ${hasNewMessages ? 'Found' : 'No'} new messages from ${friendName} after ${checkAfterTime}`);
      
      return hasNewMessages;
    } catch (error) {
      console.error('Error checking for new messages:', error);
      return false;
    }
  };

  // Function to mark that current user (RECEIVER) has viewed messages from friend (SENDER)
  const markMessagesFromFriendAsRead = async () => {
    try {
      if (!currentUser.fullName || !friendName) return;
      
      // CRITICAL: Only mark messages as read if current user is ACTUALLY receiving messages FROM the friend
      // Don't let users mark their own sent messages as "seen"
      const messagesFromFriend = messages.filter(msg => 
        msg.sender_name === friendName && 
        (msg.receiver_name === currentUser.fullName || msg.receiver_name === currentUser.email)
      );
      
      const messagesToFriend = messages.filter(msg => 
        msg.sender_name === currentUser.fullName && 
        msg.receiver_name === friendName
      );
      
      console.log(`📊 MESSAGE ANALYSIS for ${currentUser.fullName}:`);
      console.log(`📥 Messages FROM ${friendName} TO ${currentUser.fullName}: ${messagesFromFriend.length}`);
      console.log(`📤 Messages FROM ${currentUser.fullName} TO ${friendName}: ${messagesToFriend.length}`);
      
      if (messagesFromFriend.length === 0) {
        console.log(`🚫 BLOCKED: ${currentUser.fullName} cannot mark messages as seen - no messages FROM ${friendName}`);
        return;
      }
      
      console.log(`✅ ALLOWED: ${currentUser.fullName} can mark ${messagesFromFriend.length} messages FROM ${friendName} as seen`);
      
      if (currentUser.fullName && friendName) {
        // Find the latest message timestamp in the conversation by querying the database
        // This ensures we mark as "read" up to the most recent message, not just the current time
        let latestMessageTime = new Date().toISOString();
        
        try {
          // Get the most recent message timestamp from the database
          const { data: latestMessage } = await supabase
            .from('messages')
            .select('created_at')
            .or(`and(sender_name.eq.${currentUser.fullName},receiver_name.eq.${friendName}),and(sender_name.eq.${friendName},receiver_name.eq.${currentUser.fullName}),and(sender_email.eq.${currentUser.email},receiver_name.eq.${friendName}),and(sender_name.eq.${friendName},receiver_name.eq.${currentUser.fullName})`)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();
          
          if (latestMessage) {
            latestMessageTime = latestMessage.created_at;
          }
        } catch (dbError) {
          console.log('No messages found in database, using current time');
        }
        
        console.log(`🔴 RED DOT REMOVAL: Using timestamp ${latestMessageTime} (latest message time from DB) for ${friendName}`);
        
        // Store multiple red dot removal keys to ensure compatibility
        const redDotKeys = [
          `lastSeen_${currentUser.id}_${friendName}`,
          `lastSeen_${currentUser.fullName}_${friendName}`,
          `lastSeen_${currentUser.email}_${friendName}`,
          // Also try with current user's different identifiers
          `lastSeen_${currentUser.id}_${currentUser.fullName}`, // In case friendName is currentUser
        ];
        
        for (const key of redDotKeys) {
          await AsyncStorage.setItem(key, latestMessageTime);
        }
        console.log(`🔴 RED DOT REMOVAL: Stored ${redDotKeys.length} keys for ${friendName}`);
        
        // IMPORTANT: Store keys indicating RECEIVER (currentUser) has viewed messages
        // The sender checks for keys in format: messagesSeen_{SENDER}_by_{RECEIVER}
        // So we need to determine who is the sender and store keys accordingly
        
        // Since we're in the receiver's context viewing messages, we need to store keys
        // for EACH potential sender that the receiver can check
        // But looking at the logs, the sender "Ken Ryan Garcia Loyola" searches for:
        // "messagesSeen_Ken Ryan Garcia Loyola_by_K Ryan Garcia Loyola"
        // So when "K Ryan Garcia Loyola" (currentUser) views messages, store keys that 
        // "Ken Ryan Garcia Loyola" (any potential sender) can find
        
        const receiverViewedKeys = [
          // Format: messagesSeen_{POTENTIAL_SENDER}_by_{CURRENT_RECEIVER}
          // Store keys for both directions since we don't know who the sender is
          `messagesSeen_${friendName}_by_${currentUser.fullName}`,
          `messagesSeen_${friendName}_by_${currentUser.email}`,
          `messagesSeen_${friendName}_by_${currentUser.id}`,
          `SEEN_${friendName}_by_${currentUser.fullName}`,
          `SEEN_${friendName}_by_${currentUser.email}`, 
          `SEEN_${friendName}_by_${currentUser.id}`,
          // Also store reverse direction keys
          `messagesSeen_${currentUser.fullName}_by_${friendName}`,
          `messagesSeen_${currentUser.email}_by_${friendName}`,
          `messagesSeen_${currentUser.id}_by_${friendName}`,
          `SEEN_${currentUser.fullName}_by_${friendName}`,
          `SEEN_${currentUser.email}_by_${friendName}`, 
          `SEEN_${currentUser.id}_by_${friendName}`,
        ];
        
        // Store timestamp for when receiver viewed sender's messages
        for (const key of receiverViewedKeys) {
          await AsyncStorage.setItem(key, latestMessageTime);
        }
        console.log(`✅ STORED ${receiverViewedKeys.length} seen keys for "${friendName}" at ${latestMessageTime}`);
      }
    } catch (error) {
      console.error('Failed to mark messages as read:', error);
    }
  };

  // Function to send friend request
  const sendFriendRequest = async () => {
    try {
      if (currentUser.fullName && friendName) {
        const { error } = await supabase.from('chat').insert([
          { user_name: currentUser.fullName, friend_name: friendName, status: 'pending' }
        ]);
        
        if (!error) {
          // Show success message or navigate back
          navigation.goBack();
        }
      }
    } catch (error) {
      console.error('Failed to send friend request:', error);
    }
  };

  // Function to validate message content
  const validateMessage = (content: string): boolean => {
    if (!content || content.trim().length === 0) return false;
    if (content.length > 500) return false;
    return true;
  };

  // Function to get conversation ID for better organization
  const getConversationId = () => {
    if (!currentUser.fullName || !friendName) return '';
    
    // Create consistent conversation ID regardless of sender/receiver order
    const users = [currentUser.fullName, friendName].sort();
    return `${users[0]}_${users[1]}`;
  };

  // Debug function to show current logic (remove in production)
  const debugSeenStatus = () => {
    console.log('=== SEEN STATUS DEBUG ===');
    console.log(`Current User (Viewer): ${currentUser.fullName}`);
    console.log(`Friend (Other User): ${friendName}`);
    console.log(`When ${currentUser.fullName} views messages:`);
    console.log(`  Stores: SEEN_${friendName}_by_${currentUser.fullName}`);
    console.log(`When ${friendName} wants to see if their messages are seen:`);
    console.log(`  Checks: SEEN_${friendName}_by_${currentUser.fullName}`);
    console.log(`Last seen time found: ${lastSeenTime || 'none'}`);
    console.log('========================');
  };



  const loadLastSeenTime = async () => {
    try {
      if (currentUser.fullName && friendName) {
        // Get friend's user data from users table
        let friendData = await supabase
          .from('users')
          .select('id, email')
          .eq('full_name', friendName)
          .single();

        // If not found by full_name, try by email or other identifier
        if (friendData.error) {
          friendData = await supabase
            .from('users')
            .select('id, email')
            .or(`full_name.eq.${friendName},email.eq.${friendName},phone_number.eq.${friendName}`)
            .single();
        }
        
        const friendId = friendData.data?.id;
        const friendEmail = friendData.data?.email;
        
        // Check for keys indicating when FRIEND (receiver) has seen CURRENT USER's (sender) messages
        const possibleKeys = [
          // Keys showing when friend has seen current user's messages
          `messagesSeen_${currentUser.fullName}_by_${friendName}`,
          `messagesSeen_${currentUser.email}_by_${friendName}`,
          `messagesSeen_${currentUser.id}_by_${friendName}`,
          
          // SEEN keys - current user's messages seen by friend
          `SEEN_${currentUser.fullName}_by_${friendName}`,
          `SEEN_${currentUser.email}_by_${friendName}`,
          `SEEN_${currentUser.id}_by_${friendName}`,
          
          // Additional keys with friend's actual user data
          friendId ? `messagesSeen_${currentUser.fullName}_by_${friendId}` : null,
          friendId ? `messagesSeen_${currentUser.email}_by_${friendId}` : null,
          friendId ? `messagesSeen_${currentUser.id}_by_${friendId}` : null,
          friendId ? `SEEN_${currentUser.fullName}_by_${friendId}` : null,
          friendId ? `SEEN_${currentUser.email}_by_${friendId}` : null,
          friendId ? `SEEN_${currentUser.id}_by_${friendId}` : null,
          
          // Keys with friend's email
          friendEmail ? `messagesSeen_${currentUser.fullName}_by_${friendEmail}` : null,
          friendEmail ? `messagesSeen_${currentUser.email}_by_${friendEmail}` : null,
          friendEmail ? `messagesSeen_${currentUser.id}_by_${friendEmail}` : null,
          friendEmail ? `SEEN_${currentUser.fullName}_by_${friendEmail}` : null,
          friendEmail ? `SEEN_${currentUser.email}_by_${friendEmail}` : null,
          friendEmail ? `SEEN_${currentUser.id}_by_${friendEmail}` : null
        ].filter(Boolean);

        // Only log detailed info if this is a new search or something changed
        const currentSearch = JSON.stringify(possibleKeys.slice(0,3));
        const shouldLogDetails = !lastSeenSearchRef.current || lastSeenSearchRef.current !== currentSearch;
        
        if (shouldLogDetails) {
          // console.log(`👁️ SEEN SEARCH: Looking for seen status for "${currentUser.fullName}" -> "${friendName}"`);
        }

        let mostRecentTime = '';
        let foundKeys = [];
        
        for (const key of possibleKeys) {
          const storedTime = await AsyncStorage.getItem(key);
          if (storedTime) {
            foundKeys.push({ key, time: storedTime });
            if (!mostRecentTime || new Date(storedTime) > new Date(mostRecentTime)) {
              mostRecentTime = storedTime;
            }
          }
        }
        
        // Only log if there's a change or this is first time
        if (shouldLogDetails && foundKeys.length > 0) {
          // console.log(`👁️ SEEN FOUND: ${foundKeys.length} keys, latest: "${mostRecentTime}"`);
        }
        
        lastSeenSearchRef.current = currentSearch;
        
        // Validate that this timestamp makes sense (not in the future)
        if (mostRecentTime) {
          const now = new Date();
          const mostRecentDate = new Date(mostRecentTime);
          
          if (mostRecentDate > now) {
            console.log(`⚠️ WARNING: mostRecentTime "${mostRecentTime}" is in the future! Ignoring.`);
            mostRecentTime = '';
          } else {
            const timeDiff = now.getTime() - mostRecentDate.getTime();
            // console.log(`✅ VALID: mostRecentTime "${mostRecentTime}" is ${Math.round(timeDiff / 1000)} seconds ago`);
          }
        }
        
        // Force update if the time changed
        if (mostRecentTime !== lastSeenTime) {
          // console.log(`📱 SEEN TIME UPDATE: Changed from "${lastSeenTime}" to "${mostRecentTime}"`);
          setLastSeenTime(mostRecentTime);
          setForceUpdate(prev => prev + 1); // Force component re-render
        } else {
          // console.log(`📱 SEEN TIME UNCHANGED: Still "${lastSeenTime}"`);
        }
      }
    } catch (error) {
      console.error('Failed to load last seen time:', error);
    }
  };

  const isMessageSeen = (messageTime: string, messageSender: string, messageEmail: string) => {
    // Only show "seen" for messages sent by current user to friend
    const isCurrentUserSender = messageSender === currentUser.fullName || 
                               messageEmail === currentUser.email || 
                               messageEmail === currentUser.phoneNumber;
    
    // Debug logging for messages sent by current user
    if (isCurrentUserSender) {
      // console.log(`📱 CHECKING MY MESSAGE: "${messageSender}" → "${friendName}" at ${messageTime.slice(-13)}`);
      // console.log(`📱 Current lastSeenTime: ${lastSeenTime ? lastSeenTime.slice(-13) : 'none'}`);
    }
    
    if (!isCurrentUserSender) {
      return false; // Not my message
    }
    
    // If no lastSeenTime, message is only delivered, not seen
    if (!lastSeenTime || !messageTime) {
      return false; // No seen time available
    }
    
    const messageDate = new Date(messageTime);
    const lastSeenDate = new Date(lastSeenTime);
    const now = new Date();
    
    // Validation: lastSeenTime shouldn't be in the future
    if (lastSeenDate > now) {
      console.log(`⚠️ Invalid seen time (future): ${lastSeenTime}`);
      return false;
    }
    
    // Message is "seen" only if it was sent BEFORE or AT the time receiver viewed the conversation
    const isSeen = messageDate <= lastSeenDate;
    
    // Only log when there's a status change or important info
    if (lastMessageStatusRef.current !== isSeen) {
      const timeDiff = ((lastSeenDate.getTime() - messageDate.getTime()) / 1000).toFixed(1);
      // console.log(`📱 Message status: ${isSeen ? 'SEEN' : 'DELIVERED'} (diff: ${timeDiff}s)`);
      lastMessageStatusRef.current = isSeen;
    }
    
    return isSeen;
  };

  const SECRET_KEY = 'anihan_secret_key_2025';

  const encryptMessage = async (text: string) => {
    const hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      text + SECRET_KEY
    );
  
    return btoa(unescape(encodeURIComponent(text))) + ':' + hash;
  };

  const decryptMessage = (cipher: string) => {
    try {
      const [b64, hash] = cipher.split(':');
      if (!b64) return '[Decryption error]';
      return decodeURIComponent(escape(atob(b64)));
    } catch {
      return '[Decryption error]';
    }
  };

  const sendMessage = async () => {
    // Validate message content
    if (!validateMessage(input)) return;
    
    // Check if chat permission exists before sending
    const chatPermission = await checkChatPermission();
    if (!chatPermission) {
      // Could show an alert here that users need to be friends first
      return;
    }
    
    let receiverEmail = friendEmail;

    if (friendName) {
      const { data, error } = await supabase
        .from('users')
        .select('email')
        .eq('fullName', friendName)
        .single();
      if (!error && data && data.email) {
        receiverEmail = data.email;
      }
    }
    try {
      setSendingMessage(true);
      const encrypted = await encryptMessage(input);
      
      // Validate required fields before inserting
      if (!currentUser.fullName || !friendName) {
        console.error('Missing sender or receiver information');
        setSendingMessage(false);
        return;
      }
      
      const messageData = {
        sender_email: currentUser.email || currentUser.phoneNumber || currentUser.id || '',
        sender_name: currentUser.fullName,
        receiver_name: friendName,
        content: encrypted,
      };
      
      const { data, error: insertError } = await supabase
        .from('messages')
        .insert([messageData])
        .select()
        .single();
        
    if (!insertError && data) {
      // Clear input immediately for better UX
      setInput('');
      
      // The real-time subscription will handle adding the message to the list
      // Just scroll to bottom after a brief delay to ensure message is rendered
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 200);
      
      // Start checking for "seen" status immediately after sending
      setTimeout(async () => {
        await loadLastSeenTime();
        setForceUpdate(prev => prev + 1);
      }, 100);
      
      // Continue checking VERY frequently for the next 30 seconds after sending
      let checkCount = 0;
      const quickCheckInterval = setInterval(async () => {
        const oldTime = lastSeenTime;
        await loadLastSeenTime();
        if (oldTime !== lastSeenTime) {
          setForceUpdate(prev => prev + 1);
        }
        checkCount++;
        if (checkCount >= 300) { // Stop after 30 seconds (300 * 100ms)
          clearInterval(quickCheckInterval);
        }
      }, 100); // Check every 100ms after sending
      
      // Fallback: If real-time doesn't work, refresh messages after 1 second
      setTimeout(async () => {
        await fetchMessages();
      }, 1000);
    } else {
      console.error('Failed to send message:', insertError);
    }
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSendingMessage(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      <AppHeader 
        title={friendName || 'Message'} 
        showBackButton={true}
        onBackPress={() => navigation.goBack()}
      />

      <KeyboardAvoidingView 
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          {loading ? (
            <Text style={styles.loadingText}>Loading...</Text>
          ) : !canChat ? (
            <View style={styles.noChatContainer}>
              <Ionicons name="lock-closed" size={48} color="#999" />
              <Text style={styles.noChatTitle}>Can't send messages</Text>
              <Text style={styles.noChatText}>
                You need to be friends with {friendName} to send messages.
              </Text>
              <TouchableOpacity 
                style={styles.addFriendButton}
                onPress={sendFriendRequest}
              >
                <Text style={styles.addFriendButtonText}>Send Friend Request</Text>
              </TouchableOpacity>
              <Text style={styles.noChatSubtext}>
                Send a friend request from the Chats screen.
              </Text>
            </View>
          ) : messages.length === 0 ? (
            <Text style={styles.emptyText}>No messages yet.</Text>
          ) : (
            messages.map((msg, idx) => (
              <View key={`${idx}-${forceUpdate}`}>
                <View
                  style={[
                    styles.messageBubble,
                    msg.sender_email === currentUser.email || msg.sender_name === currentUser.fullName
                      ? styles.myMessage
                      : styles.theirMessage,
                  ]}
                >
                  <Text style={styles.messageText}>{decryptMessage(msg.content)}</Text>
                </View>
                {/* Show status only on the last message sent by current user */}
                {(() => {
                  // Check if this is a message sent by current user
                  const isMyMessage = msg.sender_email === currentUser.email || msg.sender_name === currentUser.fullName;
                  
                  if (!isMyMessage) return null;
                  
                  // Find the last message sent by current user
                  const myMessages = messages.filter(m => 
                    m.sender_email === currentUser.email || m.sender_name === currentUser.fullName
                  );
                  const lastMyMessage = myMessages[myMessages.length - 1];
                  const isLastMessage = lastMyMessage && (
                    lastMyMessage.created_at === msg.created_at && 
                    lastMyMessage.content === msg.content
                  );
                  
                  // Only show status on the last message sent by current user
                  if (!isLastMessage) return null;
                  
                  // Check if friend has replied after this message
                  const friendMessages = messages.filter(m => 
                    m.sender_email !== currentUser.email && m.sender_name !== currentUser.fullName
                  );
                  const lastFriendMessage = friendMessages[friendMessages.length - 1];
                  
                  // If friend replied after my last message, show nothing
                  if (lastFriendMessage && new Date(lastFriendMessage.created_at) > new Date(msg.created_at)) {
                    return null;
                  }
                  
                  const isSeen = isMessageSeen(msg.created_at, msg.sender_name, msg.sender_email);
                  
                  return (
                    <Text style={[
                      styles.seenText,
                      styles.seenTextRight
                    ]}>
                      {isSeen ? 'Seen' : 'Delivered'}
                    </Text>
                  );
                })()}
              </View>
            ))
          )}
        </ScrollView>
        {canChat && (
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Type a message"
              placeholderTextColor="#888"
              multiline
              maxLength={500}
            />
            <TouchableOpacity 
              style={[styles.sendButton, sendingMessage && styles.sendButtonDisabled]} 
              onPress={sendMessage}
              disabled={sendingMessage}
            >
              {sendingMessage ? (
                <Ionicons name="hourglass" size={24} color="#fff" />
              ) : (
                <Ionicons name="send" size={24} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#f8f9fa',
  },
  keyboardView: {
    flex: 1,
  },
  messagesContainer: { 
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 20,
    flexGrow: 1,
  },
  loadingText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 15,
    marginTop: 20,
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 15,
    marginTop: 20,
  },
  messageBubble: {
    maxWidth: '80%',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  myMessage: {
    backgroundColor: '#E8F5E9',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  theirMessage: {
    backgroundColor: '#fff',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
  messageText: { 
    fontSize: 15, 
    color: '#222',
    lineHeight: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    minHeight: 60,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    borderRadius: 22,
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    marginRight: 8,
    color: '#222',
    textAlignVertical: 'center',
  },
  sendButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 22,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
  },
  sendButtonDisabled: {
    backgroundColor: '#CCCCCC',
  },
  seenText: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  seenTextRight: {
    textAlign: 'right',
    marginRight: 16,
  },
  seenTextLeft: {
    textAlign: 'left',
    marginLeft: 16,
  },
  noChatContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 60,
  },
  noChatTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  noChatText: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 8,
  },
  noChatSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  addFriendButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginVertical: 16,
  },
  addFriendButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
