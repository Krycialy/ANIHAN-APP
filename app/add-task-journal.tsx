import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { encryptText } from '../lib/encryptionUtils';
import { checkStoreStatus } from '../lib/storeUtils';
import { supabase } from '../lib/supabase';

function AddTaskJournalScreen() {
  const params = useLocalSearchParams();
  const selectedDateParam = params.selectedDate as string | undefined;
  
  // Initialize dates based on the passed parameter or current date
  const initialDate = selectedDateParam ? new Date(selectedDateParam) : new Date();
  
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskStartDate, setNewTaskStartDate] = useState(initialDate);
  const [newTaskEndDate, setNewTaskEndDate] = useState(initialDate);
  const [newTaskCategory, setNewTaskCategory] = useState<'daily' | 'priority'>('daily');
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [storeOwnerId, setStoreOwnerId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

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

  const navigation = useNavigation();

  // Get store owner ID on component mount
  useEffect(() => {
    const getStoreOwnerId = async () => {
      try {
        // First, try using the storeUtils function
        const storeStatus = await checkStoreStatus();
        
        
        if (storeStatus.hasStore && storeStatus.storeData) {
          
          setStoreOwnerId(storeStatus.storeData.id);
          
          // Use the user_id from the store data since that's the current user
          setUserId(storeStatus.storeData.user_id);
          
          return;
        }

        // Fallback to manual lookup
        const userData = await AsyncStorage.getItem('user');
        
        
        if (userData) {
          const user = JSON.parse(userData);
          
          
          
          // Get store owner record using user ID
          const { data: storeOwner, error } = await supabase
            .from('store-owner')
            .select('*')
            .eq('user_id', user.id)
            .single();

          

          if (error) {
            console.error('Error getting store owner:', error);
            
            // Check if it's because no rows found vs other error
            if (error.code === 'PGRST116') {
              showAlert('Error', 'No store found for this user. Please complete store registration first.');
            } else {
              showAlert('Error', `Database error: ${error.message}`);
            }
            return;
          }

          if (storeOwner) {
            
            setStoreOwnerId(storeOwner.id);
            setUserId(user.id); // Set the user ID for tasks
          } else {
            
            showAlert('Error', 'Store owner data not found.');
          }
        } else {
          
          showAlert('Error', 'Please log in again.');
        }
      } catch (error) {
        console.error('Error getting store owner data:', error);
        showAlert('Error', 'Failed to load store owner data.');
      }
    };
    
    getStoreOwnerId();
  }, []);

  // Helper function to format date
  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  // Handle start date change
  const handleStartDateChange = (event: any, selectedDate?: Date) => {
    if (event.type === 'set' && selectedDate) {
      setNewTaskStartDate(selectedDate);
      // If start date is after end date, update end date
      if (selectedDate > newTaskEndDate) {
        setNewTaskEndDate(selectedDate);
      }
    }
    setShowStartDatePicker(false);
  };

  // Handle end date change
  const handleEndDateChange = (event: any, selectedDate?: Date) => {
    if (event.type === 'set' && selectedDate) {
      // Don't allow end date to be before start date
      if (selectedDate >= newTaskStartDate) {
        setNewTaskEndDate(selectedDate);
      }
    }
    setShowEndDatePicker(false);
  };

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  const handleBackPress = () => {
    navigation.goBack();
  };

  const createTask = async () => {
    if (!newTaskTitle.trim()) {
      showAlert('Error', 'Please enter a task title');
      return;
    }

    if (!userId) {
      showAlert('Error', 'User not found. Please log in again.');
      return;
    }

    if (!storeOwnerId) {
      showAlert('Error', 'Store owner not found. Please complete store registration.');
      return;
    }

    try {
      // Generate a unique UUID for each task to allow multiple tasks
      const taskId = Crypto.randomUUID();
      
      // Encrypt the task description before storing
      const encryptedDescription = await encryptText(newTaskDescription.trim());
      
      // Prepare task data for database insertion
      const taskData = {
        id: taskId, // Unique UUID for each task
        title: newTaskTitle.trim(),
        description: encryptedDescription,
        start: newTaskStartDate.toISOString().split('T')[0], // Format as date only
        end: newTaskEndDate.toISOString().split('T')[0], // Format as date only
        category: newTaskCategory, // 'daily' or 'priority'
        user_id: userId, // Link task to the user
        store_owner_id: storeOwnerId, // Link task to the store owner
      };

      

      // Insert the new task (each task gets a unique ID)
      const { data, error } = await supabase
        .from('add_task')
        .insert([taskData])
        .select();

      if (error) {
        console.error('Error creating task:', error);
        
        // If it's a foreign key constraint error, provide helpful message
        if (error.code === '23503') {
          showAlert(
            'Database Configuration Issue', 
            'The database schema needs to be updated to support multiple tasks. Please run the SQL commands in fix_add_task_schema.sql file.'
          );
        } else {
          showAlert('Error', 'Failed to create task. Please try again.');
        }
        return;
      }

      
      showAlert('Success', 'Task created successfully!', () => navigation.goBack());

    } catch (error) {
      console.error('Error creating task:', error);
      showAlert('Error', 'An unexpected error occurred. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Add Task" 
        showBackButton={true}
        onBackPress={handleBackPress}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>

        <View style={styles.dateRow}>
          <View style={styles.dateInputContainer}>
            <Text style={styles.inputLabel}>Start</Text>
            <TouchableOpacity 
              style={styles.dateInputWrapper}
              onPress={() => setShowStartDatePicker(true)}
            >
              <FontAwesome5 name="calendar" size={14} color="#4CAF50" style={styles.dateIcon} />
              <Text style={styles.dateInputText}>
                {formatDate(newTaskStartDate)}
              </Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.dateInputContainer}>
            <Text style={styles.inputLabel}>Ends</Text>
            <TouchableOpacity 
              style={styles.dateInputWrapper}
              onPress={() => setShowEndDatePicker(true)}
            >
              <FontAwesome5 name="calendar" size={14} color="#4CAF50" style={styles.dateIcon} />
              <Text style={styles.dateInputText}>
                {formatDate(newTaskEndDate)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Title</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Input Title"
            placeholderTextColor="#ccc"
            value={newTaskTitle}
            onChangeText={setNewTaskTitle}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Category</Text>
          <View style={styles.categoryContainer}>
            <TouchableOpacity 
              style={[styles.categoryButton, newTaskCategory === 'daily' && styles.activeCategoryButton]}
              onPress={() => setNewTaskCategory('daily')}
            >
              <Text style={[styles.categoryText, newTaskCategory === 'daily' && styles.activeCategoryText]}>
                Daily Task
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.categoryButton, newTaskCategory === 'priority' && styles.activeCategoryButton]}
              onPress={() => setNewTaskCategory('priority')}
            >
              <Text style={[styles.categoryText, newTaskCategory === 'priority' && styles.activeCategoryText]}>
                Priority Task
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Description</Text>
          <TextInput
            style={styles.textAreaInput}
            placeholder="Description"
            placeholderTextColor="#ccc"
            value={newTaskDescription}
            onChangeText={setNewTaskDescription}
            multiline
            numberOfLines={6}
          />
        </View>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.createTaskButton} onPress={createTask}>
          <Text style={styles.createTaskButtonText}>CREATE TASK</Text>
        </TouchableOpacity>
      </View>

      {showStartDatePicker && (
        <Modal
          transparent={true}
          animationType="slide"
          visible={showStartDatePicker}
          onRequestClose={() => setShowStartDatePicker(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Start Date</Text>
                <TouchableOpacity onPress={() => setShowStartDatePicker(false)}>
                  <Text style={styles.modalCloseButton}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={newTaskStartDate}
                mode="date"
                display="calendar"
                onChange={handleStartDateChange}
                minimumDate={new Date()}
                style={styles.datePicker}
              />
            </View>
          </View>
        </Modal>
      )}

      {showEndDatePicker && (
        <Modal
          transparent={true}
          animationType="slide"
          visible={showEndDatePicker}
          onRequestClose={() => setShowEndDatePicker(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select End Date</Text>
                <TouchableOpacity onPress={() => setShowEndDatePicker(false)}>
                  <Text style={styles.modalCloseButton}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={newTaskEndDate}
                mode="date"
                display="calendar"
                onChange={handleEndDateChange}
                minimumDate={newTaskStartDate}
                style={styles.datePicker}
              />
            </View>
          </View>
        </Modal>
      )}

      {/* Custom Alert Modal */}
      <Modal 
        visible={showAlertModal} 
        transparent 
        animationType="fade" 
        onRequestClose={() => {
          if (!alertAction) {
            hideAlert();
          }
        }}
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
              <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
                <Text style={styles.confirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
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
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 30,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 25,
  },
  dateInputContainer: {
    flex: 0.47,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  dateInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    paddingHorizontal: 12,
    paddingVertical: 14,
    minHeight: 48,
  },
  dateIcon: {
    marginRight: 10,
  },
  dateInputText: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  inputGroup: {
    marginBottom: 25,
  },
  textInput: {
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    paddingHorizontal: 12,
    paddingVertical: 14,
    fontSize: 14,
    color: '#333',
    minHeight: 48,
  },
  categoryContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  categoryButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    backgroundColor: '#fff',
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  activeCategoryButton: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  categoryText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  activeCategoryText: {
    color: '#fff',
    fontWeight: '600',
  },
  textAreaInput: {
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    paddingHorizontal: 12,
    paddingVertical: 14,
    fontSize: 14,
    color: '#333',
    minHeight: 120,
    textAlignVertical: 'top',
  },
  bottomSpacing: {
    height: 60,
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 25,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingBottom: 35,
  },
  createTaskButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 18,
    alignItems: 'center',
  },
  createTaskButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    width: '90%',
    maxHeight: '70%',
    minHeight: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  modalCloseButton: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: 'bold',
  },
  datePicker: {
    width: '100%',
    height: 300,
    backgroundColor: '#fff',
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

export default AddTaskJournalScreen;

