import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Animated, Dimensions, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function RegisterScreen() {
  const municipalities = [
    'Balayan', 'Calaca City', 'Calatagan', 'Lemery', 'Lian', 'Nasugbu', 'Taal', 'Tuy',
    'Bauan', 'Lobo', 'Mabini', 'San Luis', 'San Pascual', 'Tingloy', 'Tanauan City',
    'Agoncillo', 'Alitagtag', 'Balete', 'Cuenca', 'Laurel', 'Malvar', 'Mataas na Kahoy',
    'San Nicolas', 'Sta. Teresita', 'Sto. Tomas City', 'Talisay', 'Ibaan', 'Padre Garcia',
    'Rosario', 'San Jose', 'San Juan', 'Tysan', 'Batangas City', 'Lipa City'
  ];
  const [fullName, setFullName] = useState('');
  const [address, setAddress] = useState('');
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
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showMunicipalityModal, setShowMunicipalityModal] = useState(false);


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
    if (!address.trim()) {
      Alert.alert('Error', 'Please enter your address');
      return false;
    }
    if (!phoneNumber.trim()) {
      Alert.alert('Error', 'Please enter your phone number');
      return false;
    }
    // Email is now optional - skip validation if empty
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

    // Only validate email format if email is provided and not empty
    if (emailAddress.trim() !== '') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(emailAddress.trim())) {
        Alert.alert('Error', 'Please enter a valid email address');
        return false;
      }
    }

    if (!termsAccepted || !privacyAccepted) {
      Alert.alert('Terms Required', 'Please accept both Terms of Conditions and Privacy Policy to continue.');
      return false;
    }

    return true;
  };

  const handleRegister = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    
    try {
      // Only check for existing email if email is provided and not empty
      if (emailAddress.trim() !== '') {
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
            address: address.trim(),
            phone_number: phoneNumber.trim(),
            email: emailAddress.trim() === '' ? null : emailAddress.trim(),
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
  setAddress('');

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
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      enabled={Platform.OS === 'ios'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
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
          <TouchableOpacity 
            style={styles.customPickerContainer} 
            onPress={() => setShowMunicipalityModal(true)}
          >
            <Text style={styles.customPickerText}>
              {municipality || "Select Municipality"}
            </Text>
            <FontAwesome name="chevron-down" size={16} color="#4CAF50" />
          </TouchableOpacity>
        </View>
        <TextInput
          style={styles.input}
          placeholder="Full Name"
          placeholderTextColor="#000"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
        />

        <TextInput
          style={styles.input}
          placeholder="Address"
          placeholderTextColor="#000"
          value={address}
          onChangeText={setAddress}
          autoCapitalize="sentences"
        />
        
        <TextInput
          style={styles.input}
          placeholder="Phone Number"
          placeholderTextColor="#000"
          value={phoneNumber}
          onChangeText={setPhoneNumber}
          keyboardType="phone-pad"
        />

        <TextInput
          style={styles.input}
          placeholder="Email Address (Optional)"
          placeholderTextColor="#000"
          value={emailAddress}
          onChangeText={setEmailAddress}
          keyboardType="email-address"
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
            placeholderTextColor="#000"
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

      {/* Terms and Privacy Checkboxes */}
      <View style={styles.termsContainer}>
        <TouchableOpacity 
          style={styles.checkboxContainer}
          onPress={() => setTermsAccepted(!termsAccepted)}
        >
          <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
            {termsAccepted && <FontAwesome name="check" size={12} color="#FFF" />}
          </View>
          <Text style={styles.checkboxText}>
            I agree to the{' '}
            <Text 
              style={styles.linkText}
              onPress={() => setShowTermsModal(true)}
            >
              Terms of Conditions
            </Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.checkboxContainer}
          onPress={() => setPrivacyAccepted(!privacyAccepted)}
        >
          <View style={[styles.checkbox, privacyAccepted && styles.checkboxChecked]}>
            {privacyAccepted && <FontAwesome name="check" size={12} color="#FFF" />}
          </View>
          <Text style={styles.checkboxText}>
            I agree to the{' '}
            <Text 
              style={styles.linkText}
              onPress={() => setShowPrivacyModal(true)}
            >
              Data Privacy Policy
            </Text>
          </Text>
        </TouchableOpacity>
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

      {/* Terms of Conditions Modal */}
      <Modal
        visible={showTermsModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.termsModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Terms of Conditions</Text>
              <TouchableOpacity 
                onPress={() => setShowTermsModal(false)}
                style={styles.closeButton}
              >
                <FontAwesome name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
              <Text style={styles.termsText}>
                Welcome to Anihan App!{'\n\n'}
                
                By using this application, you agree to the following terms and conditions:{'\n\n'}
                
                1. <Text style={styles.boldText}>Account Responsibility:</Text> You are responsible for maintaining the confidentiality of your account and password.{'\n\n'}
                
                2. <Text style={styles.boldText}>Acceptable Use:</Text> You agree to use the app only for lawful purposes and in accordance with these terms.{'\n\n'}
                
                3. <Text style={styles.boldText}>Product Listings:</Text> Sellers are responsible for accurate product descriptions and availability.{'\n\n'}
                
                4. <Text style={styles.boldText}>Transactions:</Text> All transactions are between buyers and sellers. Anihan App facilitates the platform.{'\n\n'}
                
                5. <Text style={styles.boldText}>Prohibited Activities:</Text> No fraudulent, harmful, or illegal activities are allowed.{'\n\n'}
                
                6. <Text style={styles.boldText}>Termination:</Text> We reserve the right to terminate accounts that violate these terms.{'\n\n'}
                
                7. <Text style={styles.boldText}>Updates:</Text> These terms may be updated periodically. Continued use constitutes acceptance.{'\n\n'}
                
                By registering, you acknowledge that you have read and agree to these terms.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Privacy Policy Modal */}
      <Modal
        visible={showPrivacyModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.termsModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Data Privacy Policy</Text>
              <TouchableOpacity 
                onPress={() => setShowPrivacyModal(false)}
                style={styles.closeButton}
              >
                <FontAwesome name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
              <Text style={styles.termsText}>
                Your Privacy Matters to Us{'\n\n'}
                
                This Privacy Policy explains how Anihan App collects, uses, and protects your information:{'\n\n'}
                
                <Text style={styles.boldText}>Information We Collect:</Text>{'\n'}
                • Personal information (name, email, phone number, address){'\n'}
                • Location data for delivery services{'\n'}
                • Transaction history and preferences{'\n'}
                • Device information for app functionality{'\n\n'}
                
                <Text style={styles.boldText}>How We Use Your Information:</Text>{'\n'}
                • To provide and improve our services{'\n'}
                • To facilitate transactions between buyers and sellers{'\n'}
                • To send important notifications about your orders{'\n'}
                • To ensure platform security and prevent fraud{'\n\n'}
                
                <Text style={styles.boldText}>Information Security:</Text>{'\n'}
                • Your data is encrypted and stored securely{'\n'}
                • We use industry-standard security measures{'\n'}
                • Access to your information is strictly limited{'\n'}
                • We never sell your personal information{'\n\n'}
                
                <Text style={styles.boldText}>Your Rights:</Text>{'\n'}
                • You can update your information anytime{'\n'}
                • You can request data deletion{'\n'}
                • You can opt-out of non-essential communications{'\n\n'}
                
                By using Anihan App, you consent to this privacy policy.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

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

      {/* Municipality Selection Modal */}
      <Modal
        visible={showMunicipalityModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.municipalityModal}>
            <View style={styles.municipalityHeader}>
              <Text style={styles.municipalityHeaderText}>Select Municipality</Text>
            </View>
            <ScrollView style={{ backgroundColor: '#fff' }}>
              {municipalities.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.municipalityItem}
                  onPress={() => {
                    setMunicipality(m);
                    setShowMunicipalityModal(false);
                  }}
                >
                  <Text style={styles.municipalityItemText}>{m}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={[styles.municipalityItem, { borderBottomWidth: 0, backgroundColor: '#f8f9fa' }]}
              onPress={() => setShowMunicipalityModal(false)}
            >
              <Text style={[styles.municipalityItemText, { textAlign: 'center', color: '#666' }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: Math.max(16, screenWidth * 0.05),
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: Math.max(30, screenHeight * 0.05),
    backgroundColor: '#F5F7FA',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logo: {
    width: Math.min(150, screenWidth * 0.4),
    height: Math.min(110, screenWidth * 0.29),
  },
  title: {
    fontSize: Math.min(30, screenWidth * 0.08),
    fontWeight: '700',
    textAlign: 'center',
    marginVertical: 10,
    color: '#2E3A59',
    letterSpacing: 0.5,
    marginBottom: screenHeight * 0.03,
  },
  inputContainer: {
    marginBottom: screenHeight * 0.015,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#555',
    marginBottom: 10,
    marginLeft: 2,
  },
  pickerWrapper: {
    marginBottom: screenHeight * 0.015,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    backgroundColor: '#fff',
    overflow: 'hidden',
    elevation: 1,
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  picker: {
    height: Math.max(48, screenHeight * 0.06),
    width: '100%',
    color: '#000',
    fontSize: Math.min(15, screenWidth * 0.04),
    backgroundColor: '#ffffff',
    ...Platform.select({
      android: {
        backgroundColor: '#ffffff',
        color: '#000000',
      },
      ios: {
        backgroundColor: '#ffffff',
        color: '#000000',
      },
    }),
  },
  pickerItem: {
    fontSize: Math.min(14, screenWidth * 0.035),
    backgroundColor: '#ffffff',
    color: '#000000',
    ...Platform.select({
      android: {
        backgroundColor: '#ffffff',
        color: '#000000',
      },
      ios: {
        backgroundColor: '#ffffff',
        color: '#000000',
      },
    }),
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: screenWidth * 0.035,
    paddingVertical: screenHeight * 0.015,
    fontSize: Math.min(15, screenWidth * 0.04),
    marginBottom: screenHeight * 0.015,
    backgroundColor: '#fff',
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  passwordContainer: {
    position: 'relative',
    marginBottom: screenHeight * 0.015,
  },
  passwordInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: screenWidth * 0.035,
    paddingVertical: screenHeight * 0.015,
    paddingRight: screenWidth * 0.12,
    fontSize: Math.min(15, screenWidth * 0.04),
    backgroundColor: '#fff',
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  eyeButton: {
    position: 'absolute',
    right: screenWidth * 0.035,
    top: '50%',
    transform: [{ translateY: -12 }],
    padding: 6,
  },
  registerButton: {
    backgroundColor: '#2E7D32',
    paddingVertical: screenHeight * 0.02,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: screenHeight * 0.035,
    marginTop: screenHeight * 0.02,
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  registerButtonDisabled: {
    backgroundColor: '#A5D6A7',
    opacity: 0.7,
  },
  registerButtonText: {
    color: '#fff',
    fontSize: Math.min(16, screenWidth * 0.042),
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  signInContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: screenHeight * 0.02,
  },
  signInText: {
    color: '#555',
    fontSize: Math.min(14, screenWidth * 0.035),
  },
  signInLink: {
    color: '#2E7D32',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  successModal: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
    width: 320,
  },
  successIconContainer: {
    backgroundColor: '#E8F5E9',
    borderRadius: 60,
    padding: 22,
    marginBottom: 20,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2E3A59',
    marginBottom: 10,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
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
    backgroundColor: '#2E7D32',
  },
  termsContainer: {
    marginBottom: screenHeight * 0.025,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: screenHeight * 0.015,
    paddingHorizontal: 4,
  },
  checkbox: {
    width: Math.max(18, screenWidth * 0.05),
    height: Math.max(18, screenWidth * 0.05),
    borderWidth: 2,
    borderColor: '#DDD',
    borderRadius: 4,
    marginRight: screenWidth * 0.03,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  checkboxChecked: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  checkboxText: {
    fontSize: Math.min(14, screenWidth * 0.035),
    color: '#555',
    flex: 1,
    lineHeight: Math.min(20, screenWidth * 0.05),
  },
  linkText: {
    color: '#2E7D32',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  termsModal: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    width: screenWidth * 0.95,
    height: screenHeight * 0.85,
    maxWidth: 500,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: screenWidth * 0.05,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  modalTitle: {
    fontSize: Math.min(18, screenWidth * 0.045),
    fontWeight: '700',
    color: '#2E3A59',
  },
  closeButton: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
    padding: screenWidth * 0.05,
    paddingBottom: screenHeight * 0.03,
  },
  termsText: {
    fontSize: Math.min(16, screenWidth * 0.04),
    color: '#555',
    lineHeight: Math.min(24, screenWidth * 0.06),
    marginBottom: 8,
  },
  boldText: {
    fontWeight: '600',
    color: '#2E3A59',
  },
  customPickerContainer: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: screenWidth * 0.035,
    paddingVertical: screenHeight * 0.015,
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  customPickerText: {
    fontSize: Math.min(15, screenWidth * 0.04),
    color: '#111',
    flex: 1,
  },
  municipalityModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: screenWidth * 0.9,
    maxHeight: screenHeight * 0.6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  municipalityItem: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  municipalityItemText: {
    fontSize: 16,
    color: '#111',
  },
  municipalityHeader: {
    padding: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  municipalityHeaderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2E3A59',
    textAlign: 'center',
  },
});
