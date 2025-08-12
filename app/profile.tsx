import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';

export default function ProfileScreen() {
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [formData, setFormData] = useState({
    email: '',
    password: '••••••••',
    houseNo: '',
    address: ''
  });

  // Get route parameters
  const { tab } = useLocalSearchParams();

  // Hide navigation header
  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: false,
      });
    }
  }, [navigation]);

  // Handle route parameters
  useEffect(() => {
    if (tab === 'manage-account') {
      setShowProfileForm(true);
    }
  }, [tab]);

  // Load current user data
  useEffect(() => {
    loadCurrentUser();
  }, []);

  const loadCurrentUser = async () => {
    try {
      const userData = await AsyncStorage.getItem('currentUser');
      if (userData) {
        const user = JSON.parse(userData);
        setCurrentUser(user);
        setFormData(prev => ({
          ...prev,
          email: user.email || '',
        }));
      }
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              // Clear user data from AsyncStorage
              await AsyncStorage.removeItem('currentUser');
              
              // Reset state
              setCurrentUser(null);
              setFormData({
                email: '',
                password: '••••••••',
                houseNo: '',
                address: ''
              });
              setShowProfileForm(false);
              
              // Redirect to login
              router.replace('/login');
            } catch (error) {
              console.error('Error during logout:', error);
              Alert.alert('Error', 'Failed to logout. Please try again.');
            }
          },
        },
      ]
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
        router.push('/manage-products');
        break;
      case 'report-problem':
        Alert.alert('Report a Problem', 'Report problem functionality coming soon!');
        break;
      case 'help-center':
        Alert.alert('Help Center', 'Help center functionality coming soon!');
        break;
      case 'about-us':
        Alert.alert('About Us', 'About us functionality coming soon!');
        break;
      case 'terms-service':
        Alert.alert('Terms of Service', 'Terms of service functionality coming soon!');
        break;
      case 'privacy-policy':
        Alert.alert('Privacy Policy', 'Privacy policy functionality coming soon!');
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
      {/* Header */}
      <AppHeader 
        title="Manage Account" 
        onBackPress={() => setShowProfileForm(false)}
      />

      {/* Profile Form Content - Scrollable */}
      <ScrollView style={styles.profileContent} showsVerticalScrollIndicator={false}>
        {/* Profile Picture */}
        <View style={styles.profilePictureSection}>
          <View style={styles.profileImageContainer}>
            <View style={styles.profileImage}>
              <FontAwesome5 name="user" size={40} color="#fff" />
            </View>
            <TouchableOpacity style={styles.editIconContainer}>
              <Ionicons name="pencil" size={16} color="#4CAF50" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Personal Details Section */}
        <View style={styles.formSection}>
          <Text style={styles.sectionLabel}>Personal Details</Text>
          
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={[styles.textInput, styles.disabledInput]}
              value={currentUser?.fullName || ''}
              editable={false}
              placeholder="Full name will appear here"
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
              pointerEvents="none"
            />
          </View>
        </View>

        {/* Address Details Section */}
        <View style={styles.formSection}>
          <Text style={styles.sectionLabel}>Address Details</Text>
          
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>House No.</Text>
            <TextInput
              style={styles.textInput}
              value={formData.houseNo}
              onChangeText={(text) => setFormData({...formData, houseNo: text})}
              placeholder="Enter house number"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Address</Text>
            <TextInput
              style={styles.textInput}
              value={formData.address}
              onChangeText={(text) => setFormData({...formData, address: text})}
              placeholder="Enter your address"
              multiline
            />
          </View>
        </View>

        {/* Logout Button */}
        <View style={styles.logoutSection}>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <FontAwesome5 name="sign-out-alt" size={16} color="#fff" />
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>
        
        {/* Extra padding for bottom navigation */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bottom Navigation - Fixed */}
      <BottomNavigation activeTab="profile" />
    </View>
  );

  if (showProfileForm) {
    return <ProfileForm />;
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

      {/* Bottom Navigation */}
      <BottomNavigation activeTab="profile" />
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
  // Profile Form Styles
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
});
