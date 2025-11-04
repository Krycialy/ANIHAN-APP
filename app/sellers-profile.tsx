import { supabase } from '@/lib/supabase';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import AboutUs from '../components/settings-components/AboutUs';
import HelpCenter from '../components/settings-components/HelpCenter';
import PrivacyPolicy from '../components/settings-components/PrivacyPolicy';
import ReportProblem from '../components/settings-components/ReportProblem';
import TermsOfService from '../components/settings-components/TermsOfService';

export default function ProfileScreen() {
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentView, setCurrentView] = useState<string>('main');
  const [refreshing, setRefreshing] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '••••••••',
    houseNo: '',
    address: ''
  });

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

  const { tab } = useLocalSearchParams();

  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: false,
      });
    }
  }, [navigation]);

  // Prevent back navigation to login screen
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      // Don't allow back to login - stay on current screen
      return true;
    });

    return () => backHandler.remove();
  }, []);

  useEffect(() => {
    if (tab === 'manage-account') {
      setShowProfileForm(true);
    }
  }, [tab]);

  useEffect(() => {
    loadCurrentUser();
  }, []);

  const loadCurrentUser = async () => {
    try {
      const userData = await AsyncStorage.getItem('currentUser');
      if (userData) {
        const user = JSON.parse(userData);
   
        // Query by user ID (preferred), or phone number, or email
        let query = supabase.from('users').select('municipality');
        
        if (user.id) {
          // Use ID if available (most reliable)
          query = query.eq('id', user.id);
        } else if (user.phoneNumber) {
          // Use phone number if no ID (for phone-only users)
          query = query.eq('phone_number', user.phoneNumber);
        } else if (user.email) {
          // Fallback to email
          query = query.eq('email', user.email);
        }
        
        const { data, error } = await query.maybeSingle();
        
        if (error) {
          console.error('Error fetching municipality:', error);
        }
        
        setCurrentUser({ ...user, municipality: data?.municipality || '' });
        setFormData(prev => ({
          ...prev,
          email: user.email || '',
        }));
      }
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCurrentUser();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    showAlert(
      'Logout',
      'Are you sure you want to logout?',
      async () => {
        try {
          await AsyncStorage.removeItem('currentUser');
          
          setCurrentUser(null);
          setFormData({
            email: '',
            password: '••••••••',
            houseNo: '',
            address: ''
          });
          setShowProfileForm(false);
          
          router.replace('/login');
        } catch (error) {
          console.error('Error during logout:', error);
          showAlert('Error', 'Failed to logout. Please try again.');
        }
      }
    );
  };

  const handleBackPress = () => {
    router.back();
  };

  const handleMenuPress = (item: string) => {
    switch(item) {
      case 'manage-account':
        setShowProfileForm(true);
        break;
      case 'manage-products':
        router.push({ pathname: '/my-store', params: { tab: 'Manage Product' } });
        break;
      case 'report-problem':
        setCurrentView('report-problem');
        break;
      case 'help-center':
        setCurrentView('help-center');
        break;
      case 'about-us':
        setCurrentView('about-us');
        break;
      case 'terms-service':
        setCurrentView('terms-service');
        break;
      case 'privacy-policy':
        setCurrentView('privacy-policy');
        break;
      default:
        break;
    }
  };

  const MenuItem = ({ icon, title, onPress }: { icon: string; title: string; onPress: () => void }) => (
    <TouchableOpacity style={styles.menuItem} onPress={onPress}>
      <View style={styles.menuContent}>
        <FontAwesome5 name={icon} size={18} color="#333" style={styles.menuIcon} />
        <Text style={styles.menuTitle}>{title}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#999" />
    </TouchableOpacity>
  );

  const ProfileForm = () => (
    <View style={styles.profileFormContainer}>
      <AppHeader 
        title="Manage Account" 
        onBackPress={() => setShowProfileForm(false)}
      />

      <ScrollView 
        style={styles.profileContent} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#4CAF50']}
            tintColor="#4CAF50"
          />
        }
      >
        <View style={styles.profilePictureSection}>
          <View style={styles.profileImageContainer}>
            <View style={styles.profileImage}>
              <FontAwesome5 name="user" size={40} color="#fff" />
            </View>
            <TouchableOpacity 
              style={styles.editIconContainer}
              onPress={() => router.push('/profile-editfarmers')}
            >
              <Ionicons name="pencil" size={16} color="#4CAF50" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.formSection}>
          <Text style={styles.sectionLabel}>Personal Details</Text>
          

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={[styles.textInput, styles.disabledInput]}
              value={currentUser?.fullName || ''}
              editable={false}
              placeholder="Full name will appear here"
              placeholderTextColor="#999"
              pointerEvents="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Municipality</Text>
            <TextInput
              style={[styles.textInput, styles.disabledInput]}
              value={currentUser?.municipality || ''}
              editable={false}
              placeholder="Municipality will appear here"
              placeholderTextColor="#999"
              pointerEvents="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Email Address</Text>
            <TextInput
              style={[styles.textInput, styles.disabledInput]}
              value={formData.email}
              editable={false}
              placeholder="Email will appear here"
              placeholderTextColor="#999"
              pointerEvents="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Phone Number</Text>
            <TextInput
              style={[styles.textInput, styles.disabledInput]}
              value={currentUser?.phoneNumber || ''}
              editable={false}
              placeholder="Phone number will appear here"
              placeholderTextColor="#999"
              pointerEvents="none"
            />
          </View>
        </View>

        <View style={styles.logoutSection}>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <FontAwesome5 name="sign-out-alt" size={16} color="#fff" />
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>
        
        <View style={{ height: 100 }} />
      </ScrollView>

      <BottomNavigation activeTab="profile" />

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
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            <View style={styles.alertBox}>
              <Text style={styles.alertTitle}>{alertTitle}</Text>
              <Text style={styles.alertMessage}>{alertMessage}</Text>
              
              {alertAction ? (
                // Show Cancel and Confirm buttons for confirmation dialogs
                <View style={styles.alertButtonContainer}>
                  <TouchableOpacity 
                    onPress={() => {
                      setShowAlertModal(false);
                      setAlertAction(null);
                    }} 
                    style={[styles.alertButton, styles.cancelButton]}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => {
                      setShowAlertModal(false);
                      if (alertAction) {
                        alertAction();
                        setAlertAction(null);
                      }
                    }} 
                    style={[styles.alertButton, alertTitle === 'Logout' ? styles.logoutConfirmButton : styles.confirmButton]}
                  >
                    <Text style={styles.confirmButtonText}>
                      {alertTitle === 'Logout' ? 'Logout' : 'OK'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                // Show single OK button for informational alerts
                <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
                  <Text style={styles.confirmButtonText}>OK</Text>
                </TouchableOpacity>
              )}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );

  if (showProfileForm) {
    return <ProfileForm />;
  }

  if (currentView === 'report-problem') {
    return <ReportProblem onBack={() => setCurrentView('main')} />;
  }

  if (currentView === 'help-center') {
    return <HelpCenter onBack={() => setCurrentView('main')} />;
  }

  if (currentView === 'about-us') {
    return <AboutUs onBack={() => setCurrentView('main')} />;
  }

  if (currentView === 'terms-service') {
    return <TermsOfService onBack={() => setCurrentView('main')} />;
  }

  if (currentView === 'privacy-policy') {
    return <PrivacyPolicy onBack={() => setCurrentView('main')} />;
  }

  return (
    <View style={styles.container}>
      <AppHeader title="My Profile" />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ACCOUNT</Text>
          <View style={styles.sectionContent}>
            <MenuItem 
              icon="user" 
              title="Manage Account" 
              onPress={() => handleMenuPress('manage-account')} 
            />
            <View style={styles.separator} />
            <MenuItem 
              icon="box" 
              title="Manage Products" 
              onPress={() => handleMenuPress('manage-products')} 
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>SUPPORT</Text>
          <View style={styles.sectionContent}>
            <MenuItem 
              icon="exclamation-triangle" 
              title="Report a Problem" 
              onPress={() => handleMenuPress('report-problem')} 
            />
            <View style={styles.separator} />
            <MenuItem 
              icon="question-circle" 
              title="Help Center" 
              onPress={() => handleMenuPress('help-center')} 
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ABOUT</Text>
          <View style={styles.sectionContent}>
            <MenuItem 
              icon="info-circle" 
              title="About Us" 
              onPress={() => handleMenuPress('about-us')} 
            />
            <View style={styles.separator} />
            <MenuItem 
              icon="file-contract" 
              title="Terms of Service" 
              onPress={() => handleMenuPress('terms-service')} 
            />
            <View style={styles.separator} />
            <MenuItem 
              icon="shield-alt" 
              title="Privacy Policy" 
              onPress={() => handleMenuPress('privacy-policy')} 
            />
          </View>
        </View>
      </ScrollView>

      <BottomNavigation activeTab="profile" />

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
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            <View style={styles.alertBox}>
              <Text style={styles.alertTitle}>{alertTitle}</Text>
              <Text style={styles.alertMessage}>{alertMessage}</Text>
              
              {alertAction ? (
                // Show Cancel and Confirm buttons for confirmation dialogs
                <View style={styles.alertButtonContainer}>
                  <TouchableOpacity 
                    onPress={() => {
                      setShowAlertModal(false);
                      setAlertAction(null);
                    }} 
                    style={[styles.alertButton, styles.cancelButton]}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => {
                      setShowAlertModal(false);
                      if (alertAction) {
                        alertAction();
                        setAlertAction(null);
                      }
                    }} 
                    style={[styles.alertButton, alertTitle === 'Logout' ? styles.logoutConfirmButton : styles.confirmButton]}
                  >
                    <Text style={styles.confirmButtonText}>
                      {alertTitle === 'Logout' ? 'Logout' : 'OK'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                // Show single OK button for informational alerts
                <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
                  <Text style={styles.confirmButtonText}>OK</Text>
                </TouchableOpacity>
              )}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: '#4CAF50',
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
    paddingTop: 20,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
    letterSpacing: 0.5,
    marginBottom: 12,
    marginLeft: 16,
  },
  sectionContent: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  menuContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIcon: {
    marginRight: 16,
    width: 20,
  },
  menuTitle: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  separator: {
    height: 1,
    backgroundColor: '#f0f0f0',
    marginLeft: 52,
  },
  profileFormContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  profileContent: {
    flex: 1,
    paddingTop: 20,
  },
  profilePictureSection: {
    alignItems: 'center',
    paddingVertical: 30,
    backgroundColor: '#fff',
    marginBottom: 20,
    marginHorizontal: 16,
    borderRadius: 12,
  },
  profileImageContainer: {
    position: 'relative',
  },
  profileImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#8B4513',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editIconContainer: {
    position: 'absolute',
    bottom: -5,
    right: -5,
    backgroundColor: '#fff',
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  formSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 20,
    borderRadius: 12,
    padding: 16,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#333',
  },
  disabledInput: {
    backgroundColor: '#f5f5f5',
    color: '#999',
    opacity: 0.7,
  },
  changePasswordLink: {
    marginTop: 8,
  },
  changePasswordText: {
    color: '#ff6b6b',
    fontSize: 14,
    fontWeight: '500',
  },
  logoutSection: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  logoutButton: {
    backgroundColor: '#f44336',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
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
    marginBottom: 20,
  },
  alertButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  alertButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
  },
  confirmButton: {
    backgroundColor: '#4CAF50',
  },
  logoutConfirmButton: {
    backgroundColor: '#f44336',
  },
  cancelButtonText: {
    color: '#666',
    fontWeight: '600',
    fontSize: 16,
  },
  confirmButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  singleAlertButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
});



