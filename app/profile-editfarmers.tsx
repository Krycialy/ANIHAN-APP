import { supabase } from '@/lib/supabase';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';

export default function ProfileEditFarmersScreen() {
  const municipalities = [
    'Balayan', 'Calaca City', 'Calatagan', 'Lemery', 'Lian', 'Nasugbu', 'Taal', 'Tuy',
    'Bauan', 'Lobo', 'Mabini', 'San Luis', 'San Pascual', 'Tingloy', 'Tanauan City',
    'Agoncillo', 'Alitagtag', 'Balete', 'Cuenca', 'Laurel', 'Malvar', 'Mataas na Kahoy',
    'San Nicolas', 'Sta. Teresita', 'Sto. Tomas City', 'Talisay', 'Ibaan', 'Padre Garcia',
    'Rosario', 'San Jose', 'San Juan', 'Tysan', 'Batangas City', 'Lipa City'
  ];

  const navigation = useNavigation();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [showMunicipalityModal, setShowMunicipalityModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    fullName: '',
    phoneNumber: '',
    municipality: '',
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
    if (alertAction) {
      alertAction();
      setAlertAction(null);
    }
  };

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadCurrentUser();
  }, [navigation]);

  const loadCurrentUser = async () => {
    try {
      const userData = await AsyncStorage.getItem('currentUser');
      if (userData) {
        const user = JSON.parse(userData);
       
        // Fetch fresh data from database
        // Query by user ID (preferred), or phone number, or email
        let query = supabase
          .from('users')
          .select('full_name, phone_number, municipality, email');
        
        if (user.id) {
          query = query.eq('id', user.id);
        } else if (user.phoneNumber) {
          query = query.eq('phone_number', user.phoneNumber);
        } else if (user.email) {
          query = query.eq('email', user.email);
        }
        
        const { data, error } = await query.maybeSingle();
        
        if (error) {
          console.error('Error fetching user data:', error);
        }

        // Use database data if available, otherwise fall back to AsyncStorage
        const userWithData = {
          ...user,
          fullName: data?.full_name || user.fullName || '',
          phoneNumber: data?.phone_number || user.phoneNumber || '',
          municipality: data?.municipality || user.municipality || '',
          email: data?.email || user.email || '',
        };
        
        setCurrentUser(userWithData);
        setEditFormData({
          fullName: userWithData.fullName,
          phoneNumber: userWithData.phoneNumber,
          municipality: userWithData.municipality,
        });
      }
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const handleSavePersonalDetails = async () => {
    Keyboard.dismiss();
    
    try {
      if (!editFormData.fullName.trim()) {
        showAlert('Error', 'Full name is required');
        return;
      }

      if (!editFormData.phoneNumber.trim()) {
        showAlert('Error', 'Phone number is required');
        return;
      }

      if (!editFormData.municipality.trim()) {
        showAlert('Error', 'Municipality is required');
        return;
      }

      
      
      

      // Update in Supabase database
      // Query by user ID (preferred), or phone number, or email
      let updateQuery = supabase
        .from('users')
        .update({
          full_name: editFormData.fullName,
          phone_number: editFormData.phoneNumber,
          municipality: editFormData.municipality,
        });
      
      if (currentUser.id) {
        updateQuery = updateQuery.eq('id', currentUser.id);
      } else if (currentUser.phoneNumber) {
        updateQuery = updateQuery.eq('phone_number', currentUser.phoneNumber);
      } else if (currentUser.email) {
        updateQuery = updateQuery.eq('email', currentUser.email);
      }
      
      const { data, error } = await updateQuery.select();

      if (error) {
        console.error('Supabase error updating farmer:', error);
        showAlert('Error', `Failed to update personal details: ${error.message}`);
        return;
      }

      

      // Update local storage
      const updatedUser = {
        ...currentUser,
        fullName: editFormData.fullName,
        phoneNumber: editFormData.phoneNumber,
        municipality: editFormData.municipality,
      };
      await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));
      setCurrentUser(updatedUser);

      

      showAlert('Success', 'Personal details updated successfully!', () => router.back());
    } catch (error) {
      console.error('Error saving personal details:', error);
      showAlert('Error', 'An unexpected error occurred');
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Edit Personal Details" 
        showBackButton={true}
        onBackPress={() => router.back()}
      />

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          <Text style={styles.sectionSubtitle}>Update your personal details below</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Full Name *</Text>
            <TextInput
              style={styles.textInput}
              value={editFormData.fullName}
              onChangeText={(text) => setEditFormData({ ...editFormData, fullName: text })}
              placeholder="Enter your full name"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Phone Number *</Text>
            <TextInput
              style={styles.textInput}
              value={editFormData.phoneNumber}
              onChangeText={(text) => setEditFormData({ ...editFormData, phoneNumber: text })}
              placeholder="Enter your phone number"
              placeholderTextColor="#999"
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Municipality *</Text>
            <TouchableOpacity 
              style={styles.municipalityPicker}
              onPress={() => setShowMunicipalityModal(true)}
            >
              <Text style={[styles.municipalityPickerText, !editFormData.municipality && styles.placeholderText]}>
                {editFormData.municipality || "Select Municipality"}
              </Text>
              <FontAwesome name="chevron-down" size={16} color="#4CAF50" />
            </TouchableOpacity>
          </View>

          <Text style={styles.requiredNote}>* Required fields</Text>
        </View>

        <View style={styles.buttonSection}>
          <TouchableOpacity 
            style={styles.cancelButton} 
            onPress={() => router.back()}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.saveButton} 
            onPress={handleSavePersonalDetails}
          >
            <Ionicons name="checkmark" size={20} color="#fff" />
            <Text style={styles.saveButtonText}>Save Changes</Text>
          </TouchableOpacity>
        </View>
        
        <View style={{ height: 40 }} />
      </ScrollView>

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
                    setEditFormData({ ...editFormData, municipality: m });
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

      {/* Custom Alert Modal */}
      <Modal visible={showAlertModal} transparent animationType="fade" onRequestClose={hideAlert}>
        <TouchableOpacity style={styles.alertOverlay} activeOpacity={1} onPress={hideAlert}>
          <View style={styles.alertBox}>
            <Text style={styles.alertTitle}>{alertTitle}</Text>
            <Text style={styles.alertMessage}>{alertMessage}</Text>
            <TouchableOpacity onPress={hideAlert} style={{ marginTop: 20, alignSelf: 'flex-end' }}>
              <Text style={{ color: '#4CAF50', fontWeight: 'bold', fontSize: 16 }}>OK</Text>
            </TouchableOpacity>
          </View>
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
  content: {
    flex: 1,
  },
  formSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 20,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#333',
  },
  requiredNote: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 8,
  },
  buttonSection: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    marginTop: 24,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  municipalityPicker: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  municipalityPickerText: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  placeholderText: {
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  municipalityModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '90%',
    maxHeight: '60%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  municipalityHeader: {
    padding: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  municipalityHeaderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2E3A59',
    textAlign: 'center',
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
});

