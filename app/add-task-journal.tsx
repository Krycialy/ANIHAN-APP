import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { checkStoreStatus } from '../lib/storeUtils';
import { supabase } from '../lib/supabase';

function AddTaskJournalScreen() {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskStartDate, setNewTaskStartDate] = useState(new Date());
  const [newTaskEndDate, setNewTaskEndDate] = useState(new Date());
  const [newTaskCategory, setNewTaskCategory] = useState<'daily' | 'priority'>('daily');
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [storeOwnerId, setStoreOwnerId] = useState<string | null>(null);

  const navigation = useNavigation();

  // Get store owner ID on component mount
  useEffect(() => {
    const getStoreOwnerId = async () => {
      try {
        // First, try using the storeUtils function
        const storeStatus = await checkStoreStatus();
        console.log('Store status:', storeStatus);
        
        if (storeStatus.hasStore && storeStatus.storeData) {
          console.log('Store data from storeUtils:', storeStatus.storeData);
          setStoreOwnerId(storeStatus.storeData.id);
          return;
        }

        // Fallback to manual lookup
        const userData = await AsyncStorage.getItem('user');
        console.log('User data from storage:', userData);
        
        if (userData) {
          const user = JSON.parse(userData);
          console.log('Parsed user:', user);
          console.log('Looking for store owner with user_id:', user.id);
          
          // Get store owner record using user ID
          const { data: storeOwner, error } = await supabase
            .from('store-owner')
            .select('*')
            .eq('user_id', user.id)
            .single();

          console.log('Store owner query result:', { storeOwner, error });

          if (error) {
            console.error('Error getting store owner:', error);
            
            // Check if it's because no rows found vs other error
            if (error.code === 'PGRST116') {
              Alert.alert('Error', 'No store found for this user. Please complete store registration first.');
            } else {
              Alert.alert('Error', `Database error: ${error.message}`);
            }
            return;
          }

          if (storeOwner) {
            console.log('Store owner found:', storeOwner);
            setStoreOwnerId(storeOwner.id);
          } else {
            console.log('No store owner data returned');
            Alert.alert('Error', 'Store owner data not found.');
          }
        } else {
          console.log('No user data in storage');
          Alert.alert('Error', 'Please log in again.');
        }
      } catch (error) {
        console.error('Error getting store owner data:', error);
        Alert.alert('Error', 'Failed to load store owner data.');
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
      Alert.alert('Error', 'Please enter a task title');
      return;
    }

    if (!storeOwnerId) {
      Alert.alert('Error', 'Store owner not found. Please complete store registration.');
      return;
    }

    try {
      // Prepare task data for database insertion
      const taskData = {
        title: newTaskTitle.trim(),
        description: newTaskDescription.trim(),
        start: newTaskStartDate.toISOString(),
        end: newTaskEndDate.toISOString(),
        category: newTaskCategory,
        id: storeOwnerId, // Foreign key to store-owner table
        created_at: new Date().toISOString()
      };

      console.log('Creating task:', taskData);

      // Insert task into add_task table
      const { data, error } = await supabase
        .from('add_task')
        .insert([taskData])
        .select();

      if (error) {
        console.error('Error creating task:', error);
        Alert.alert('Error', 'Failed to create task. Please try again.');
        return;
      }

      console.log('Task created successfully:', data);
      Alert.alert('Success', 'Task created successfully!', [
        {
          text: 'OK',
          onPress: () => navigation.goBack()
        }
      ]);

    } catch (error) {
      console.error('Error creating task:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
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
});

export default AddTaskJournalScreen;
