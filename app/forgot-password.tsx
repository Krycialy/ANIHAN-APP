import { emailService, generateSecureCode } from '@/lib/emailService';
import { encryptText } from '@/lib/encryptionUtils';
import { supabase } from '@/lib/supabase';
import { FontAwesome, MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Clipboard, Image, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

type Step = 'email' | 'verify' | 'reset' | 'success';

export default function ForgotPasswordScreen() {
  const navigation = useNavigation();
  const [currentStep, setCurrentStep] = useState<Step>('email');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [userEmail, setUserEmail] = useState(''); // Store actual email for sending codes
  const [verificationCode, setVerificationCode] = useState('');
  const [enteredCode, setEnteredCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorTitle, setErrorTitle] = useState('');
  const [fadeAnim] = useState(new Animated.Value(0));
  const [userId, setUserId] = useState('');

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
    navigation.setOptions({ headerShown: false });
    
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start();
  }, [navigation, fadeAnim]);

  const showError = (title: string, message: string) => {
    setErrorTitle(title);
    setErrorMessage(message);
    setShowErrorModal(true);
    setIsLoading(false);
  };

  const showSuccess = () => {
    setShowSuccessModal(true);
    setIsLoading(false);
  };

  const generateVerificationCode = (): string => {
    return generateSecureCode();
  };

  const copyCodeToClipboard = async () => {
    try {
      // Copy the verification code to clipboard
      await Clipboard.setString(verificationCode);
      
      // Show success alert
      showAlert(
        'Code Copied!',
        `Verification code "${verificationCode}" has been copied to your clipboard.\n\nYou can now paste it in the verification field.`
      );
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      
      // Fallback: Show the code in an alert if clipboard fails
      showAlert(
        'Verification Code',
        `Copy this code manually: ${verificationCode}`
      );
    }
  };

  const sendVerificationEmail = async (email: string, code: string): Promise<boolean> => {
    try {
      
      
      const success = await emailService.sendPasswordResetEmail(email, code);
      
      
      
      if (success) {
        
        
      } else {
        
      }
      
      return success;
    } catch (error) {
      console.error('?? Error sending email:', error);
      return false;
    }
  };

  const handleEmailSubmit = async () => {
    if (!emailOrPhone.trim()) {
      showError('Error', 'Please enter your email address or phone number');
      return;
    }

    // Check if input is phone number or email
    const phoneRegex09 = /^09\d{9}$/; // 09XXXXXXXXX format
    const phoneRegex63 = /^\+639\d{9}$/; // +639XXXXXXXXX format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    const isPhoneNumber09 = phoneRegex09.test(emailOrPhone.trim());
    const isPhoneNumber63 = phoneRegex63.test(emailOrPhone.trim());
    const isPhoneNumber = isPhoneNumber09 || isPhoneNumber63;
    const isEmail = emailRegex.test(emailOrPhone.trim());

    if (!isPhoneNumber && !isEmail) {
      showError('Error', 'Please enter a valid email address or phone number (09XXXXXXXXX or +639XXXXXXXXX)');
      return;
    }

    setIsLoading(true);

    try {
      // Check if email/phone exists in database
      let userData, userError;

      if (isPhoneNumber) {
        // Try to find user with either 09XXXXXXXXX or +639XXXXXXXXX format
        let phoneFormat1, phoneFormat2;
        
        if (isPhoneNumber63) {
          // User entered +639XXXXXXXXX
          phoneFormat1 = emailOrPhone.trim(); // +639XXXXXXXXX
          phoneFormat2 = '0' + emailOrPhone.trim().substring(3); // 09XXXXXXXXX
        } else {
          // User entered 09XXXXXXXXX
          phoneFormat1 = emailOrPhone.trim(); // 09XXXXXXXXX
          phoneFormat2 = '+63' + emailOrPhone.trim().substring(1); // +639XXXXXXXXX
        }
        
        console.log('Searching for phone format 1:', phoneFormat1);
        console.log('Searching for phone format 2:', phoneFormat2);
        
        // Try first format
        let { data, error } = await supabase
          .from('users')
          .select('id, email, phone_number, full_name')
          .eq('phone_number', phoneFormat1)
          .maybeSingle();
        
        // If not found, try second format
        if (!data && !error) {
          const result = await supabase
            .from('users')
            .select('id, email, phone_number, full_name')
            .eq('phone_number', phoneFormat2)
            .maybeSingle();
          data = result.data;
          error = result.error;
        }
        
        console.log('Query result:', data);
        console.log('Query error:', error);
        
        userData = data;
        userError = error;
      } else {
        const { data, error } = await supabase
          .from('users')
          .select('id, email, phone_number, full_name')
          .eq('email', emailOrPhone.trim())
          .maybeSingle();
        userData = data;
        userError = error;
      }

      if (userError) {
        showError('Error', 'Failed to verify credentials: ' + userError.message);
        return;
      }

      if (!userData) {
        const accountType = isPhoneNumber ? 'phone number' : 'email address';
        showError('Account Not Found', `No account found with this ${accountType}. Please check your information or create a new account.`);
        return;
      }

      // Generate verification code (we'll show it directly if no email)
      const code = generateVerificationCode();
      setVerificationCode(code);
      setUserId(userData.id);

      // For phone number users without email, show code directly
      const emailToUse = userData.email;
      let emailSent = false;

      if (emailToUse) {
        // If email exists, send verification email
        setUserEmail(emailToUse);
        emailSent = await sendVerificationEmail(emailToUse, code);
        
        if (!emailSent) {
          // Email sending failed, but we can still show the code modal
          console.warn('Email sending failed, showing code directly');
        }
      } else {
        // No email - we'll show the code directly in the modal
        setUserEmail(''); // No email available
        
      }

      // Store the code in database for verification
      // First, delete any existing codes for this user
      if (emailToUse) {
        await supabase
          .from('password_reset_codes')
          .delete()
          .eq('email', emailToUse);
      } else {
        // Delete by phone number if no email (try both formats)
        let phoneFormat1, phoneFormat2;
        if (emailOrPhone.trim().startsWith('+63')) {
          phoneFormat1 = emailOrPhone.trim();
          phoneFormat2 = '0' + emailOrPhone.trim().substring(3);
        } else {
          phoneFormat1 = emailOrPhone.trim();
          phoneFormat2 = '+63' + emailOrPhone.trim().substring(1);
        }
        
        // Delete from both formats
        await supabase
          .from('password_reset_codes')
          .delete()
          .or(`phone_number.eq.${phoneFormat1},phone_number.eq.${phoneFormat2}`);
      }

      // Then insert the new code (use the actual phone number from userData)
      const phoneForInsert = isPhoneNumber ? (userData?.phone_number || emailOrPhone.trim()) : null;
      
      const insertData: any = {
        email: emailToUse || null, // Allow null email for phone-only users
        phone_number: phoneForInsert,
        code: code,
        expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString() // 15 minutes
      };

      const { error: insertError } = await supabase
        .from('password_reset_codes')
        .insert(insertData);

      if (insertError) {
        console.error('Error storing verification code:', insertError);
        showError('Error', 'Failed to store verification code. Please try again.');
        return;
      }

      // Show code modal first, then move to verification step
      setIsLoading(false);
      setShowCodeModal(true);
    } catch (error) {
      showError('Error', 'An unexpected error occurred. Please try again.');
      console.error('Verification error:', error);
    }
  };

  const handleCodeVerification = async () => {
    if (!enteredCode.trim()) {
      showError('Error', 'Please enter the verification code');
      return;
    }

    setIsLoading(true);

    try {
      // Determine if we're looking up by email or phone
      const phoneRegex09 = /^09\d{9}$/;
      const phoneRegex63 = /^\+639\d{9}$/;
      const isPhoneNumber = phoneRegex09.test(emailOrPhone.trim()) || phoneRegex63.test(emailOrPhone.trim());
      
      // Verify the code from database
      let codeData, codeError;
      
      if (userEmail) {
        // If we have an email, search by email
        const { data, error } = await supabase
          .from('password_reset_codes')
          .select('*')
          .eq('email', userEmail)
          .eq('code', enteredCode.trim())
          .gt('expires_at', new Date().toISOString())
          .maybeSingle();
        codeData = data;
        codeError = error;
      } else {
        // If no email, search by phone number (try both formats)
        let phoneFormat1, phoneFormat2;
        if (emailOrPhone.trim().startsWith('+63')) {
          phoneFormat1 = emailOrPhone.trim();
          phoneFormat2 = '0' + emailOrPhone.trim().substring(3);
        } else {
          phoneFormat1 = emailOrPhone.trim();
          phoneFormat2 = '+63' + emailOrPhone.trim().substring(1);
        }
        
        const { data, error } = await supabase
          .from('password_reset_codes')
          .select('*')
          .or(`phone_number.eq.${phoneFormat1},phone_number.eq.${phoneFormat2}`)
          .eq('code', enteredCode.trim())
          .gt('expires_at', new Date().toISOString())
          .maybeSingle();
        codeData = data;
        codeError = error;
      }

      

      if (codeError) {
        console.error('? Error verifying code:', codeError);
        showError('Error', 'Failed to verify code. Please try again.');
        return;
      }

      if (!codeData) {
        
        showError('Invalid Code', 'The verification code is incorrect or has expired. Please try again.');
        return;
      }

      
      
      // Code is valid, move to reset step
      setCurrentStep('reset');
      setIsLoading(false);
    } catch (error) {
      console.error('?? Code verification error:', error);
      showError('Error', 'An unexpected error occurred. Please try again.');
    }
  };

  const handlePasswordReset = async () => {
    if (!newPassword.trim() || !confirmPassword.trim()) {
      showError('Error', 'Please enter both password fields');
      return;
    }

    if (newPassword.length < 6) {
      showError('Error', 'Password must be at least 6 characters long');
      return;
    }

    if (newPassword !== confirmPassword) {
      showError('Error', 'Passwords do not match. Please try again.');
      return;
    }

    setIsLoading(true);

    try {
      // Hash the new password
      const salt = Math.random().toString(36).substring(2, 15);
      const saltedPassword = newPassword + salt;
      const hashedPassword = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        saltedPassword
      );
      const passwordHash = `${salt}:${hashedPassword}`;

      // Encrypt password for admin viewing (as per panel requirement)
      const encryptedPassword = await encryptText(newPassword);
      console.log('Password Reset - Encrypted password:', encryptedPassword);
      console.log('Password Reset - User ID:', userId);

      // Update password in database (both hashed and encrypted)
      const { data: updateData, error: updateError } = await supabase
        .from('users')
        .update({ 
          password_hash: passwordHash,
          password_encrypted: encryptedPassword 
        })
        .eq('id', userId)
        .select();

      console.log('Password update result:', { updateData, updateError });

      if (updateError) {
        console.error('Failed to update password:', updateError);
        showError('Error', 'Failed to update password: ' + updateError.message);
        return;
      }

      console.log('Password updated successfully!');

      // Verify the update by checking the database
      const { data: verifyData } = await supabase
        .from('users')
        .select('password_encrypted, password_hash')
        .eq('id', userId)
        .single();
      
      console.log('Verification - password_encrypted in DB:', verifyData?.password_encrypted);
      console.log('Verification - password_hash in DB:', verifyData?.password_hash);

      // Clean up the verification code from database
      await supabase
        .from('password_reset_codes')
        .delete()
        .eq('email', userEmail); // Use the stored email for cleanup

      // Move to success step
      setCurrentStep('success');
      setIsLoading(false);
    } catch (error) {
      showError('Error', 'An unexpected error occurred while updating your password. Please try again.');
      console.error('Password reset error:', error);
    }
  };

  const handleBackToLogin = () => {
    router.replace('/login');
  };

  const renderEmailStep = () => (
    <>
      <View style={styles.logoContainer}>
        <Image source={require('../assets/images/anihanlogo.png')} style={styles.logo} />
      </View>
      
      <View style={styles.titleContainer}>
        <Text style={styles.title}>Forgot Password?</Text>
        <Text style={styles.subtitle}>Enter your email address or phone number and we'll generate a verification code to reset your password</Text>
      </View>

      <View style={styles.inputContainer}>
        <FontAwesome name="envelope" size={20} color="#4CAF50" style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="Enter your email or phone number"
          placeholderTextColor="#999"
          value={emailOrPhone}
          onChangeText={setEmailOrPhone}
          keyboardType="default"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <TouchableOpacity
        style={[styles.button, isLoading && styles.buttonDisabled]}
        onPress={handleEmailSubmit}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>
          {isLoading ? 'Checking...' : 'Continue'}
        </Text>
      </TouchableOpacity>
    </>
  );

  const renderVerifyStep = () => (
    <>
      <View style={styles.logoContainer}>
        <View style={styles.iconCircle}>
          <MaterialIcons name="verified-user" size={50} color="#4CAF50" />
        </View>
      </View>
      
      <View style={styles.titleContainer}>
        <Text style={styles.title}>Enter Verification Code</Text>
        <Text style={styles.verifySubtitle}>Please enter the 6-digit code</Text>
      </View>

      <View style={styles.inputContainer}>
        <FontAwesome name="key" size={20} color="#4CAF50" style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="Enter verification code"
          placeholderTextColor="#999"
          value={enteredCode}
          onChangeText={setEnteredCode}
          keyboardType="numeric"
          maxLength={6}
        />
      </View>

      <TouchableOpacity
        style={[styles.button, isLoading && styles.buttonDisabled]}
        onPress={handleCodeVerification}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>
          {isLoading ? 'Verifying...' : 'Verify Code'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.linkButton}
        onPress={() => setCurrentStep('email')}
      >
        <FontAwesome name="arrow-left" size={14} color="#4CAF50" style={{ marginRight: 8 }} />
        <Text style={styles.linkText}>Back to email</Text>
      </TouchableOpacity>
    </>
  );

  const renderResetStep = () => (
    <>
      <View style={styles.logoContainer}>
        <MaterialIcons name="lock-reset" size={80} color="#4CAF50" />
      </View>
      
      <View style={styles.titleContainer}>
        <Text style={styles.title}>Reset Password</Text>
        <Text style={styles.subtitle}>Enter your new password below</Text>
      </View>

      <View style={styles.inputContainer}>
        <FontAwesome name="lock" size={20} color="#4CAF50" style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="New password"
          placeholderTextColor="#999"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry={!showPassword}
          textContentType="password"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={styles.eyeIcon}
          onPress={() => setShowPassword(!showPassword)}
        >
          <FontAwesome name={showPassword ? "eye" : "eye-slash"} size={20} color="#999" />
        </TouchableOpacity>
      </View>

      <View style={styles.inputContainer}>
        <FontAwesome name="lock" size={20} color="#4CAF50" style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="Confirm new password"
          placeholderTextColor="#999"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showConfirmPassword}
          textContentType="password"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={styles.eyeIcon}
          onPress={() => setShowConfirmPassword(!showConfirmPassword)}
        >
          <FontAwesome name={showConfirmPassword ? "eye" : "eye-slash"} size={20} color="#999" />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.button, isLoading && styles.buttonDisabled]}
        onPress={handlePasswordReset}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>
          {isLoading ? 'Updating...' : 'Reset Password'}
        </Text>
      </TouchableOpacity>
    </>
  );

  const renderSuccessStep = () => (
    <>
      <View style={styles.logoContainer}>
        <MaterialIcons name="check-circle" size={80} color="#4CAF50" />
      </View>
      
      <View style={styles.titleContainer}>
        <Text style={styles.title}>Password Reset Successful!</Text>
        <Text style={styles.subtitle}>Your password has been successfully reset. You can now log in with your new password.</Text>
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={handleBackToLogin}
      >
        <Text style={styles.buttonText}>Back to Login</Text>
      </TouchableOpacity>
    </>
  );

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <FontAwesome name="arrow-left" size={24} color="#4CAF50" />
      </TouchableOpacity>

      <View style={styles.content}>
        {currentStep === 'email' && renderEmailStep()}
        {currentStep === 'verify' && renderVerifyStep()}
        {currentStep === 'reset' && renderResetStep()}
        {currentStep === 'success' && renderSuccessStep()}
      </View>

      {/* Verification Code Modal */}
      <Modal
        visible={showCodeModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCodeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.codeModal}>
            <View style={styles.codeIconContainer}>
              <MaterialIcons name="mark-email-read" size={40} color="#4CAF50" />
            </View>
            <Text style={styles.codeModalTitle}>Verification Code Generated</Text>
            <Text style={styles.codeModalSubtitle}>
              Your verification code is shown below. Please copy it to proceed:
            </Text>
            
            <View style={styles.codeDisplayContainer}>
              <Text style={styles.codeDisplayText}>{verificationCode}</Text>
            </View>
            
            <View style={styles.codeModalButtons}>
              <TouchableOpacity
                style={styles.copyCodeButton}
                onPress={copyCodeToClipboard}
              >
                <FontAwesome name="copy" size={16} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.copyCodeButtonText}>Copy Code</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.proceedButton}
                onPress={() => {
                  setShowCodeModal(false);
                  setCurrentStep('verify');
                }}
              >
                <Text style={styles.proceedButtonText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Error Modal */}
      <Modal
        visible={showErrorModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowErrorModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.errorModal}>
            <View style={styles.errorIconContainer}>
              <FontAwesome name="exclamation-triangle" size={30} color="#f44336" />
            </View>
            <Text style={styles.errorTitle}>{errorTitle}</Text>
            <Text style={styles.errorMessage}>{errorMessage}</Text>
            <TouchableOpacity
              style={styles.errorButton}
              onPress={() => setShowErrorModal(false)}
            >
              <Text style={styles.errorButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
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
              <TouchableOpacity 
                onPress={hideAlert} 
                style={styles.singleAlertButton}
              >
                <Text style={styles.confirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  backButton: {
    position: 'absolute',
    top: 50,
    left: 20,
    zIndex: 1,
    padding: 10,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  titleContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 10,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  inputIcon: {
    marginRight: 15,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    paddingVertical: 12,
  },
  eyeIcon: {
    padding: 5,
  },
  button: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#4CAF50',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  buttonDisabled: {
    backgroundColor: '#A5D6A7',
    shadowOpacity: 0.1,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  linkText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '500',
  },
  iconCircle: {
    backgroundColor: '#E8F5E9',
    borderRadius: 60,
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4CAF50',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  verifySubtitle: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
  },
  codeInputContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
    paddingHorizontal: 10,
  },
  codeBox: {
    width: 50,
    height: 60,
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  codeDigit: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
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
  // Code Modal Styles
  codeModal: {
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
    minWidth: 320,
    maxWidth: 380,
  },
  codeIconContainer: {
    backgroundColor: '#E8F5E8',
    borderRadius: 50,
    padding: 20,
    marginBottom: 20,
  },
  codeModalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  codeModalSubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 25,
  },
  codeDisplayContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 20,
    marginBottom: 25,
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
  },
  codeDisplayText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
    textAlign: 'center',
    letterSpacing: 4,
    fontFamily: 'monospace',
  },
  codeModalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  copyCodeButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
  },
  copyCodeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  proceedButton: {
    flex: 1,
    backgroundColor: '#2196F3',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
  },
  proceedButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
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


