import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Image, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function LoginScreen() {
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorTitle, setErrorTitle] = useState('');
  const [fadeAnim] = useState(new Animated.Value(0));

  const verifyPassword = async (inputPassword: string, storedHash: string): Promise<boolean> => {
    try {

      if (!storedHash) {
        return false;
      }
      
      if (storedHash === inputPassword) {
        return true;
      }
      
      if (!storedHash.includes(':')) {
      
        const directHash = await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          inputPassword
        );
        const directMatch = directHash === storedHash;
        
        if (directMatch) return true;
        
        return false;
      }
      
      const [salt, hash] = storedHash.split(':');
      if (!salt || !hash) {
        return false;
      }
      
      const saltedInputPassword = inputPassword + salt;
      
      const inputHash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        saltedInputPassword
      );
      
      return inputHash === hash;
    } catch (error) {
      return false;
    }
  };

  const navigation = useNavigation();
  
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  const showError = (title: string, message: string) => {
    setErrorTitle(title);
    setErrorMessage(message);
    setShowErrorModal(true);
    
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const hideError = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowErrorModal(false);
      setErrorTitle('');
      setErrorMessage('');
    });
  };

  const validateForm = () => {
    if (!emailOrPhone.trim()) {
      showError('Error', 'Please enter your email address or phone number');
      return false;
    }
    if (!password.trim()) {
      showError('Error', 'Please enter your password');
      return false;
    }

    // Check if it's a phone number (starts with 09 or +639 and has correct length)
    const phoneRegex09 = /^09\d{9}$/;
    const phoneRegex63 = /^\+639\d{9}$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    // Remove spaces and dashes from phone number input for validation
    const cleanedInput = emailOrPhone.replace(/[\s-]/g, '');
    
    const isPhoneNumber = phoneRegex09.test(cleanedInput) || phoneRegex63.test(cleanedInput);
    const isEmail = emailRegex.test(emailOrPhone);
    
    if (!isPhoneNumber && !isEmail) {
      showError('Error', 'Please enter a valid email address or phone number (09xxxxxxxxx or +639xxxxxxxxx format)');
      return false;
    }

    return true;
  };

  const handleLogin = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    
    try {
      // Determine if the input is a phone number or email
      const phoneRegex09 = /^09\d{9}$/;
      const phoneRegex63 = /^\+639\d{9}$/;
      
      // Remove spaces and dashes from input
      const cleanedInput = emailOrPhone.replace(/[\s-]/g, '').trim();
      let phoneNumber = cleanedInput;
      
      // Convert 09 format to +639 format
      if (phoneRegex09.test(phoneNumber)) {
        phoneNumber = '+63' + phoneNumber.substring(1); // Remove leading 0 and add +63
      }
      
      const isPhoneNumber = phoneRegex09.test(cleanedInput) || phoneRegex63.test(cleanedInput);
      
      console.log('Login Debug:', {
        originalInput: emailOrPhone.trim(),
        cleanedInput: cleanedInput,
        convertedPhone: phoneNumber,
        isPhoneNumber: isPhoneNumber,
        regex09Match: phoneRegex09.test(cleanedInput),
        regex63Match: phoneRegex63.test(cleanedInput)
      });
      
      // Query the user based on whether it's email or phone
      let userData, userError;
      
      if (isPhoneNumber) {
        console.log('Querying with phone number:', phoneNumber);
        
        // First, let's see what phone numbers exist in the database for debugging
        const { data: allPhones, error: allPhonesError } = await supabase
          .from('users')
          .select('phone_number')
          .not('phone_number', 'is', null)
          .limit(5);
        
        console.log('Sample phone numbers in database:', allPhones?.map(u => u.phone_number));
        
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('phone_number', phoneNumber)
          .maybeSingle();
        userData = data;
        userError = error;
        console.log('Phone query result:', { userData: !!userData, userError });
        
        // If no exact match, let's try different variations
        if (!userData && !userError) {
          console.log('Trying alternative phone number formats...');
          
          // Try with the original 09 format
          const { data: alt1, error: err1 } = await supabase
            .from('users')
            .select('*')
            .eq('phone_number', cleanedInput)
            .maybeSingle();
          
          if (alt1) {
            console.log('Found user with 09 format:', cleanedInput);
            userData = alt1;
            userError = err1;
          } else {
            // Try to find any phone number containing the digits
            const phoneDigits = phoneNumber.replace(/[^0-9]/g, '');
            console.log('Searching for phone digits:', phoneDigits);
            
            const { data: searchResults, error: searchError } = await supabase
              .from('users')
              .select('phone_number, full_name')
              .like('phone_number', `%${phoneDigits.slice(-9)}%`)
              .limit(3);
            
            console.log('Similar phone numbers found:', searchResults);
          }
        }
      } else {
        console.log('Querying with email:', emailOrPhone.trim());
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('email', emailOrPhone.trim())
          .maybeSingle();
        userData = data;
        userError = error;
        console.log('Email query result:', { userData: !!userData, userError });
      }

      

      if (userError) {
        if (userError.message.includes('fetch')) {
          showError('Connection Error', 'Could not connect to the server. Please check your internet connection and try again.');
        } else {
          showError('Login Error', 'Failed to verify credentials: ' + userError.message);
        }
        return;
      }

      if (!userData) {
        showError('Login Error', 'Invalid credentials. Please check your email/phone and password.');
        return;
      }

      
      const isPasswordValid = await verifyPassword(password, userData.password_hash);
      
      if (!isPasswordValid) {
        showError('Login Error', 'Invalid credentials. Please check your email/phone and password.');
        return;
      }

      // Check user account status
      if (userData.status === 'pending') {
        showError(
          'Account Pending Verification', 
          'Your account is currently pending verification. Please wait for admin approval before you can access the app. You will be notified once your account is verified.'
        );
        return;
      }

      if (userData.status === 'declined') {
        showError(
          'Account Declined', 
          'Your account has been declined. Please contact support for more information or register with correct credentials.'
        );
        return;
      }

      if (userData.status !== 'accepted') {
        showError(
          'Account Status Error', 
          'Your account status is invalid. Please contact support for assistance.'
        );
        return;
      }

      
      const { data: storeData, error: storeError } = await supabase
        .from('store-owner')
        .select('*')
        .eq('user_id', userData.id)
        .maybeSingle();

      const hasStore = !storeError && storeData;
      const storeStatus = storeData?.status || null;

      
      await AsyncStorage.setItem('currentUser', JSON.stringify({
        id: userData.id,
        email: userData.email,
        fullName: userData.full_name,
        phoneNumber: userData.phone_number,
        createdAt: userData.created_at,
        hasStore: hasStore,
        storeStatus: storeStatus,
        storeId: storeData?.id || null
      }));
      
      // Use setTimeout to ensure AsyncStorage operation completes
      setTimeout(() => {
        router.replace('/home');
      }, 100);
      
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('fetch') || error.message.includes('network') || error.message.includes('connection')) {
          showError('Connection Error', 'Could not connect to the server. Please check your internet connection and try again.');
        } else {
          showError('Error', 'An unexpected error occurred: ' + error.message);
        }
      } else {
        showError('Error', 'An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
  
      <View style={styles.logoContainer}>
        <Image 
          source={require('@/assets/images/anihanlogo.png')} 
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      <Text style={styles.title}>Sign In</Text>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Email or Phone Number"
          placeholderTextColor="#000"
          value={emailOrPhone}
          onChangeText={setEmailOrPhone}
          keyboardType="default"
          autoCapitalize="none"
        />
        
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Password"
            placeholderTextColor="#000"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            textContentType="password"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity 
            style={styles.eyeButton}
            onPress={() => setShowPassword(!showPassword)}
          >
            <FontAwesome 
              name={showPassword ? "eye-slash" : "eye"} 
              size={18} 
              color="#666" 
            />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity 
        style={styles.forgotPasswordContainer}
        onPress={() => router.push('/forgot-password')}
      >
        <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
        onPress={handleLogin}
        disabled={isLoading}
      >
        <Text style={styles.loginButtonText}>
          {isLoading ? 'LOGGING IN...' : 'LOGIN'}
        </Text>
      </TouchableOpacity>

      <View style={styles.signUpContainer}>
        <Text style={styles.signUpText}>Don't have an Account? </Text>
        <TouchableOpacity onPress={() => router.push('/register')}>
          <Text style={styles.signUpLink}>Sign Up</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={showErrorModal}
        transparent={true}
        animationType="none"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.errorModal, { opacity: fadeAnim }]}>
            <View style={styles.errorIconContainer}>
              <FontAwesome name="exclamation-triangle" size={50} color="#f44336" />
            </View>
            <Text style={styles.errorTitle}>{errorTitle}</Text>
            <Text style={styles.errorMessage}>{errorMessage}</Text>
            <TouchableOpacity style={styles.errorButton} onPress={hideError}>
              <Text style={styles.errorButtonText}>OK</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 40,
  },
  logo: {
    width: 100,
    height: 100,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 40,
    color: '#222',
  },
  inputContainer: {
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: 16,
    backgroundColor: '#fff',
  },
  passwordContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  passwordInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    paddingRight: 50,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#fff',
  },
  eyeButton: {
    position: 'absolute',
    right: 16,
    top: '50%',
    transform: [{ translateY: -9 }],
    padding: 4,
  },
  forgotPasswordContainer: {
    alignItems: 'flex-end',
    marginVertical: 16,
  },
  forgotPasswordText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '500',
  },
  loginButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 32,
  },
  loginButtonDisabled: {
    backgroundColor: '#A5D6A7',
    opacity: 0.7,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  signUpContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signUpText: {
    color: '#666',
    fontSize: 14,
  },
  signUpLink: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorModal: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
    minWidth: 300,
    maxWidth: 350,
  },
  errorIconContainer: {
    backgroundColor: '#FFEBEE',
    borderRadius: 50,
    padding: 20,
    marginBottom: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 25,
  },
  errorButton: {
    backgroundColor: '#f44336',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 100,
  },
  errorButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});
