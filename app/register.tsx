import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Animated, Image, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function RegisterScreen() {
  const municipalities = [
    'Balayan', 'Calaca City', 'Calatagan', 'Lemery', 'Lian', 'Nasugbu', 'Taal', 'Tuy',
    'Bauan', 'Lobo', 'Mabini', 'San Luis', 'San Pascual', 'Tingloy', 'Tanuan City',
    'Agoncillo', 'Alitagtag', 'Balete', 'Cuenca', 'Laurel', 'Malvar', 'Mataas na Kahoy',
    'San Nicolas', 'Sta. Teresita', 'Sto. Tomas City', 'Talisay', 'Ibaan', 'Padre Garcia',
    'Rosario', 'San Jose', 'San Juan', 'Tysan', 'Batangas City', 'Lipa City'
  ];
  const [fullName, setFullName] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));


  const hashPassword = async (password: string): Promise<string> => {
  
    const salt = Math.random().toString(36).substring(2, 15);
   
    const saltedPassword = password + salt;

    const hashedPassword = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      saltedPassword
    );

    return salt + ':' + hashedPassword;
  };

  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  const validateForm = () => {
  if (!fullName.trim()) {
      Alert.alert('Error', 'Please enter your full name');
      return false;
    }
    if (!municipality) {
      Alert.alert('Error', 'Please select your municipality');
      return false;
    }
    if (!phoneNumber.trim()) {
      Alert.alert('Error', 'Please enter your phone number');
      return false;
    }
    if (!emailAddress.trim()) {
      Alert.alert('Error', 'Please enter your email address');
      return false;
    }
    if (!password.trim()) {
      Alert.alert('Error', 'Please enter a password');
      return false;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return false;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailAddress)) {
      Alert.alert('Error', 'Please enter a valid email address');
      return false;
    }

    return true;
  };

  const handleRegister = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    
    try {
      const { data: existingUserByEmail, error: emailCheckError } = await supabase
        .from('users')
        .select('email')
        .eq('email', emailAddress.trim())
        .maybeSingle();

      if (emailCheckError) {
        Alert.alert('Registration Error', 'Failed to check existing email: ' + emailCheckError.message);
        return;
      }

      if (existingUserByEmail) {
        Alert.alert('Registration Error', 'An account with this email already exists. Please use a different email or try logging in.');
        return;
      }

      const { data: existingUserByPhone, error: phoneCheckError } = await supabase
        .from('users')
        .select('phone_number')
        .eq('phone_number', phoneNumber.trim())
        .maybeSingle();

      if (phoneCheckError) {
        Alert.alert('Registration Error', 'Failed to check existing phone number: ' + phoneCheckError.message);
        return;
      }

      if (existingUserByPhone) {
        Alert.alert('Registration Error', 'An account with this phone number already exists. Please use a different phone number.');
        return;
      }

      const hashedPassword = await hashPassword(password);

      const userId = Crypto.randomUUID();

      const { error: insertError } = await supabase
        .from('users')
        .insert([
          {
            id: userId,
            full_name: fullName.trim(),
            municipality: municipality,
            phone_number: phoneNumber.trim(),
            email: emailAddress.trim(),
            password_hash: hashedPassword,
            created_at: new Date().toISOString(),
          }
        ]);

      if (insertError) {
        Alert.alert('Registration Error', 'Failed to create account: ' + insertError.message);
        return;
      }

      setFullName('');
      setPhoneNumber('');
      setEmailAddress('');
      setPassword('');
      setConfirmPassword('');
      setMunicipality('');

      setShowSuccessModal(true);
      
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();

      setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }).start(() => {
          setShowSuccessModal(false);
          router.push('/login');
        });
      }, 2500);
        
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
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
 
      <Text style={styles.title}>Sign Up</Text>

  <View style={styles.inputContainer}>
        <View style={styles.pickerWrapper}>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={municipality}
              onValueChange={(itemValue) => setMunicipality(itemValue)}
              style={styles.picker}
              itemStyle={styles.pickerItem}
              dropdownIconColor="#4CAF50"
            >
              <Picker.Item label="Select Municipality" value="" color="#888" />
              {municipalities.map((m) => (
                <Picker.Item key={m} label={m} value={m} color="#222" />
              ))}
            </Picker>
          </View>
        </View>
        <TextInput
          style={styles.input}
          placeholder="Full Name"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
        />
        
        <TextInput
          style={styles.input}
          placeholder="Phone Number"
          value={phoneNumber}
          onChangeText={setPhoneNumber}
          keyboardType="phone-pad"
        />

        <TextInput
          style={styles.input}
          placeholder="Email Address"
          value={emailAddress}
          onChangeText={setEmailAddress}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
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

        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Confirm Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirmPassword}
          />
          <TouchableOpacity 
            style={styles.eyeButton}
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
          >
            <FontAwesome 
              name={showConfirmPassword ? "eye-slash" : "eye"} 
              size={18} 
              color="#666" 
            />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity 
        style={[styles.registerButton, isLoading && styles.registerButtonDisabled]}
        onPress={handleRegister}
        disabled={isLoading}
      >
        <Text style={styles.registerButtonText}>
          {isLoading ? 'REGISTERING...' : 'REGISTER'}
        </Text>
      </TouchableOpacity>

      <View style={styles.signInContainer}>
        <Text style={styles.signInText}>Already have an Account? </Text>
        <TouchableOpacity onPress={() => router.push('/login')}>
          <Text style={styles.signInLink}>Sign In</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={showSuccessModal}
        transparent={true}
        animationType="none"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.successModal, { opacity: fadeAnim }]}>
            <View style={styles.successIconContainer}>
              <FontAwesome name="check-circle" size={60} color="#4CAF50" />
            </View>
            <Text style={styles.successTitle}>Registration Successful!</Text>
            <Text style={styles.successMessage}>
              Your account has been created successfully.{'\n'}
              Redirecting to login...
            </Text>
            <View style={styles.loadingContainer}>
              <View style={styles.loadingBar}>
                <View style={styles.loadingProgress} />
              </View>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  pickerWrapper: {
    marginBottom: 16,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#cfcfcfff',
    borderRadius: 8,
    backgroundColor: '#f9f9f9',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  picker: {
    height: 55,
    width: '100%',
    color: '#222',
    fontSize: 16,
    backgroundColor: 'transparent',
  },
  pickerItem: {
    fontSize: 14,
    color: '#222',
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 20,
  },
  logo: {
    width: 120,
    height: 120,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 40,
    color: '#222',
  },
  inputContainer: {
    marginBottom: 32,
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
    backgroundColor: '#fff',
  },
  eyeButton: {
    position: 'absolute',
    right: 16,
    top: '50%',
    transform: [{ translateY: -9 }],
    padding: 4,
  },
  registerButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 32,
  },
  registerButtonDisabled: {
    backgroundColor: '#A5D6A7',
    opacity: 0.7,
  },
  registerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  signInContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signInText: {
    color: '#666',
    fontSize: 14,
  },
  signInLink: {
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
  successModal: {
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
  },
  successIconContainer: {
    backgroundColor: '#E8F5E8',
    borderRadius: 50,
    padding: 20,
    marginBottom: 20,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 25,
  },
  loadingContainer: {
    width: '100%',
    alignItems: 'center',
  },
  loadingBar: {
    width: 200,
    height: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    overflow: 'hidden',
  },
  loadingProgress: {
    width: '100%',
    height: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 2,
  },
});
