import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';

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

  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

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

  // Pseudo-encryption using expo-crypto (hash+base64, not true AES)
  const SECRET_KEY = 'anihan_secret_key_2025';

  const encryptMessage = async (text: string) => {
    const hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      text + SECRET_KEY
    );
    // Store as base64(message):hash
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
        sender_email: currentUser.email,
        sender_name: currentUser.fullName,
        receiver_name: friendName,
        content: encrypted,
      },
    ]);
    if (!insertError) {
      setMessages(prev => [
        ...prev,
        {
          sender_email: currentUser.email,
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
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#222" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{friendName}</Text>
      </View>
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        contentContainerStyle={{ padding: 16 }}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {loading ? (
          <Text>Loading...</Text>
        ) : messages.length === 0 ? (
          <Text>No messages yet.</Text>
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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={80}
        style={styles.inputContainer}
      >
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Type a message"
          placeholderTextColor="#888"
        />
        <TouchableOpacity style={styles.sendButton} onPress={sendMessage}>
          <Ionicons name="send" size={24} color="#fff" />
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingTop: 40,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  backButton: { marginRight: 12 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  messagesContainer: { flex: 1 },
  messageBubble: {
    maxWidth: '80%',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  myMessage: {
    backgroundColor: '#E8F5E9',
    alignSelf: 'flex-end',
  },
  theirMessage: {
    backgroundColor: '#fff',
    alignSelf: 'flex-start',
  },
  messageText: { fontSize: 15, color: '#222' },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 16,
    fontSize: 15,
    marginRight: 8,
    color: '#222',
  },
  sendButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 22,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
