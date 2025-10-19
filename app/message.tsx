import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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

  useEffect(() => {
    if (!currentUser.fullName) return;
    const fetchMessages = async () => {
      setLoading(true);
   
      const all = await supabase.from('messages').select('*');

      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_name.eq.${currentUser.fullName},receiver_name.eq.${friendName}),and(sender_name.eq.${friendName},receiver_name.eq.${currentUser.fullName})`)
        .order('created_at', { ascending: true });
      if (!error && data) setMessages(data);
      setLoading(false);
    };
    fetchMessages();
 
  }, [currentUser, friendName]);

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
    if (!input.trim()) return;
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
    const encrypted = await encryptMessage(input);
    const { error: insertError } = await supabase.from('messages').insert([
      {
        sender_email: currentUser.email || currentUser.phoneNumber || currentUser.id,
        sender_name: currentUser.fullName,
        receiver_name: friendName,
        content: encrypted,
      },
    ]);
    if (!insertError) {
      setMessages(prev => [
        ...prev,
        {
          sender_email: currentUser.email || currentUser.phoneNumber || currentUser.id,
          sender_name: currentUser.fullName,
          receiver_name: friendName,
          content: encrypted,
          created_at: new Date().toISOString(),
        },
      ]);
      setInput('');
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.headerSafeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{friendName}</Text>
        </View>
      </View>
      <KeyboardAvoidingView 
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
          ) : messages.length === 0 ? (
            <Text style={styles.emptyText}>No messages yet.</Text>
          ) : (
            messages.map((msg, idx) => (
              <View
                key={idx}
                style={[
                  styles.messageBubble,
                  msg.sender_email === currentUser.email || msg.sender_name === currentUser.fullName
                    ? styles.myMessage
                    : styles.theirMessage,
                ]}
              >
                <Text style={styles.messageText}>{decryptMessage(msg.content)}</Text>
              </View>
            ))
          )}
        </ScrollView>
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
          <TouchableOpacity style={styles.sendButton} onPress={sendMessage}>
            <Ionicons name="send" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#4CAF50',
  },
  headerSafeArea: {
    backgroundColor: '#4CAF50',
    paddingTop: Platform.OS === 'android' ? 40 : 0,
  },
  container: { 
    flex: 1, 
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingTop: 10,
    paddingBottom: 16,
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  backButton: { 
    marginRight: 12,
    padding: 4,
  },
  headerTitle: { 
    color: '#fff', 
    fontSize: 20, 
    fontWeight: 'bold',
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
    paddingBottom: 8,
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
});
