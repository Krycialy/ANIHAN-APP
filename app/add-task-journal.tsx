import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';

function AddTaskJournalScreen() {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskStartDate, setNewTaskStartDate] = useState('');
  const [newTaskEndDate, setNewTaskEndDate] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<'daily' | 'priority'>('daily');

  const navigation = useNavigation();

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

  const createTask = () => {
    if (newTaskTitle.trim()) {
      // Here you would typically save the task to your state management or database
      console.log('Creating task:', {
        title: newTaskTitle.trim(),
        description: newTaskDescription.trim(),
        startDate: newTaskStartDate,
        endDate: newTaskEndDate,
        category: newTaskCategory
      });
      
      // Navigate back after creating task
      navigation.goBack();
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
        {/* Start and End Date */}
        <View style={styles.dateRow}>
          <View style={styles.dateInputContainer}>
            <Text style={styles.inputLabel}>Start</Text>
            <TouchableOpacity style={styles.dateInputWrapper}>
              <FontAwesome5 name="calendar" size={14} color="#4CAF50" style={styles.dateIcon} />
              <Text style={styles.dateInputText}>
                {newTaskStartDate || "Feb 21, 2025"}
              </Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.dateInputContainer}>
            <Text style={styles.inputLabel}>Ends</Text>
            <TouchableOpacity style={styles.dateInputWrapper}>
              <FontAwesome5 name="calendar" size={14} color="#4CAF50" style={styles.dateIcon} />
              <Text style={styles.dateInputText}>
                {newTaskEndDate || "Mar 3, 2025"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Title */}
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

        {/* Category */}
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

        {/* Description */}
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

      {/* Create Task Button */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.createTaskButton} onPress={createTask}>
          <Text style={styles.createTaskButtonText}>CREATE TASK</Text>
        </TouchableOpacity>
      </View>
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
});

export default AddTaskJournalScreen;
