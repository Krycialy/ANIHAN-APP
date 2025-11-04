import { FontAwesome5 } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Modal, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { decryptText } from '../lib/encryptionUtils';
import { checkStoreStatus } from '../lib/storeUtils';
import { supabase } from '../lib/supabase';

interface Task {
  id: string;
  title: string;
  description: string;
  start: string;
  end: string;
  category: 'daily' | 'priority';
  created_at: string;
  completed?: boolean;
}

function TaskScreen() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showTaskDetail, setShowTaskDetail] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTab, setActiveTab] = useState<'daily' | 'priority'>('daily');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  // Fetch tasks from database
  useEffect(() => {
    fetchTasks();
  }, []);

  // Refresh tasks when screen comes into focus (e.g., after creating a new task)
  useFocusEffect(
    useCallback(() => {
      fetchTasks();
    }, [])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchTasks();
    setRefreshing(false);
  }, []);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      
      // Get store owner data
      const storeStatus = await checkStoreStatus();
      if (!storeStatus.hasStore || !storeStatus.storeData) {
        setLoading(false);
        return;
      }

      const userId = storeStatus.storeData.user_id;

      // Fetch tasks for this user (updated to work with new schema)
      const { data: tasksData, error } = await supabase
        .from('add_task')
        .select('id, title, description, start, end, category, created_at, completed')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching tasks:', error);
        showAlert('Error', 'Failed to load tasks');
        setLoading(false);
        return;
      }
      
      // Ensure all tasks have a completed property and decrypt descriptions
      const tasksWithCompleted = (tasksData || []).map(task => ({
        ...task,
        description: decryptText(task.description),
        completed: task.completed || false
      }));
      
      setTasks(tasksWithCompleted);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching tasks:', error);
      setLoading(false);
    }
  };

  // Helper function to format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const currentDate = new Date();
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const currentMonth = monthNames[currentDate.getMonth()];
  const currentYear = currentDate.getFullYear();

  const getWeekDays = (date: Date) => {
    const today = new Date(date);
    const dayOfWeek = today.getDay(); 
    
    const weekDays = [];
    
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - dayOfWeek);
    
    for (let i = 0; i < 7; i++) {
      const day = new Date(startOfWeek);
      day.setDate(startOfWeek.getDate() + i);
      weekDays.push(day);
    }
    
    return weekDays;
  };

  const weekDays = getWeekDays(currentDate);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = currentDate.getDate();

  const filteredTasks = tasks.filter(task => task.category === activeTab);

  const toggleTaskCompletion = async (taskId: string) => {
    try {
      // Find the task in local state
      const taskIndex = tasks.findIndex(task => task.id === taskId);
      if (taskIndex === -1) {
        return;
      }

      const currentTask = tasks[taskIndex];
      const newCompletedStatus = !currentTask.completed;

      // Update local state immediately for better UX
      const updatedTasks = [...tasks];
      updatedTasks[taskIndex] = { ...currentTask, completed: newCompletedStatus };
      setTasks(updatedTasks);

      // Update database with boolean value
      const { error } = await supabase
        .from('add_task')
        .update({ completed: newCompletedStatus })
        .eq('id', taskId)
        .select();

      if (error) {
        console.error('Error updating task:', error);
        
        // Revert local state if database update fails
        const revertedTasks = [...tasks];
        revertedTasks[taskIndex] = currentTask;
        setTasks(revertedTasks);
        showAlert('Error', 'Failed to update task completion status');
      }
    } catch (error) {
      console.error('Error toggling task completion:', error);
      showAlert('Error', 'An unexpected error occurred');
    }
  };

  const openAddTaskModal = () => {
    navigation.navigate('add-task-journal' as never);
  };

  const openTaskDetail = (task: Task) => {
    setSelectedTask(task);
    setShowTaskDetail(true);
  };

  const deleteTask = async (taskId: string) => {
    showAlert(
      'Delete Task',
      'Are you sure you want to delete this task? This action cannot be undone.',
      async () => {
        try {
          // Delete from database
          const { error } = await supabase
            .from('add_task')
            .delete()
            .eq('id', taskId);

          if (error) {
            console.error('Error deleting task:', error);
            showAlert('Error', 'Failed to delete task');
            return;
          }

          // Remove from local state
          setTasks(prevTasks => prevTasks.filter(task => task.id !== taskId));
          
          // Close modal if this task was open
          if (selectedTask?.id === taskId) {
            setShowTaskDetail(false);
            setSelectedTask(null);
          }
        } catch (error) {
          console.error('Error deleting task:', error);
          showAlert('Error', 'An unexpected error occurred while deleting the task');
        }
      }
    );
  };

  const closeTaskDetail = () => {
    setShowTaskDetail(false);
    setSelectedTask(null);
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Task" 
        showBackButton={true}
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
     
        <View style={styles.dateHeader}>
          <Text style={styles.dateText}>{currentMonth}, {currentYear}</Text>
          <TouchableOpacity style={styles.addButton} onPress={openAddTaskModal}>
            <FontAwesome5 name="plus" size={12} color="#fff" style={styles.addButtonIcon} />
            <Text style={styles.addButtonText}>ADD TASK</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.calendarContainer}>
          <View style={styles.weekRow}>
            {weekDays.map((day, index) => {
              const isToday = day.toDateString() === currentDate.toDateString();
              const dayNumber = day.getDate();
              const dayName = dayNames[index];
              
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.weekDay,
                    isToday && styles.todayWeekDay
                  ]}
                  onPress={() => setSelectedDate(day)}
                >
                  <Text style={[
                    styles.weekDayName,
                    isToday && styles.todayWeekDayName
                  ]}>
                    {dayName}
                  </Text>
                  <Text style={[
                    styles.weekDayNumber,
                    isToday && styles.todayWeekDayNumber
                  ]}>
                    {dayNumber}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.tabContainer}>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'daily' && styles.activeTab]}
            onPress={() => setActiveTab('daily')}
          >
            <Text style={[styles.tabText, activeTab === 'daily' && styles.activeTabText]}>
              Daily Task ({tasks.filter(t => t.category === 'daily').length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'priority' && styles.activeTab]}
            onPress={() => setActiveTab('priority')}
          >
            <Text style={[styles.tabText, activeTab === 'priority' && styles.activeTabText]}>
              Priority Task ({tasks.filter(t => t.category === 'priority').length})
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.taskList}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading tasks...</Text>
            </View>
          ) : filteredTasks.length === 0 ? (
            <View style={styles.emptyContainer}>
              <FontAwesome5 name="clipboard-list" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No {activeTab} tasks found</Text>
              <Text style={styles.emptySubText}>Create a new task to get started</Text>
            </View>
          ) : (
            filteredTasks.map((task) => (
              <View key={task.id} style={styles.taskItem}>
                <View style={styles.taskContent}>
                  <View style={styles.taskHeader}>
                    <TouchableOpacity 
                      style={styles.checkboxContainer}
                      onPress={() => toggleTaskCompletion(task.id)}
                    >
                      <View style={[styles.checkbox, task.completed && styles.checkboxCompleted]}>
                        {task.completed && (
                          <FontAwesome5 name="check" size={12} color="#FFF" />
                        )}
                      </View>
                    </TouchableOpacity>
                    
                    <TouchableOpacity 
                      style={styles.taskTextContainer}
                      onPress={() => openTaskDetail(task)}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.taskText, 
                        task.completed && styles.taskTextCompleted
                      ]}>
                        {task.title}
                      </Text>
                    </TouchableOpacity>
                    
                    <View style={[styles.categoryIndicator, task.category === 'priority' && styles.priorityIndicator]}>
                      <Text style={styles.categoryIndicatorText}>
                        {task.category === 'daily' ? 'D' : 'P'}
                      </Text>
                    </View>
                  </View>
                  {task.description && (
                    <Text style={[
                      styles.taskDescription, 
                      task.completed && styles.taskTextCompleted
                    ]} numberOfLines={1}>
                      {task.description}
                    </Text>
                  )}
                  {(task.start || task.end) && (
                    <View style={styles.taskDates}>
                      {task.start && (
                        <Text style={[
                          styles.taskDate,
                          task.completed && styles.taskTextCompleted
                        ]}>
                          <FontAwesome5 name="calendar" size={12} color="#4CAF50" /> {formatDate(task.start)}
                        </Text>
                      )}
                      {task.end && task.start !== task.end && (
                        <Text style={[
                          styles.taskDate,
                          task.completed && styles.taskTextCompleted
                        ]}>
                          to {formatDate(task.end)}
                        </Text>
                      )}
                    </View>
                  )}
                </View>
                <TouchableOpacity 
                  onPress={() => openTaskDetail(task)}
                  style={styles.chevronButton}
                >
                  <FontAwesome5 name="chevron-right" size={12} color="#bbb" />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      <Modal
        visible={showTaskDetail}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeTaskDetail}
      >
        {selectedTask && (
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={closeTaskDetail} style={styles.modalBackButton}>
                <FontAwesome5 name="chevron-left" size={20} color="#333" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Task Details</Text>
              <View style={styles.modalHeaderSpacer} />
            </View>

            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Title</Text>
                <View style={styles.detailCard}>
                  <Text style={styles.detailText}>{selectedTask.title}</Text>
                </View>
              </View>

              {(selectedTask.start || selectedTask.end) && (
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Schedule</Text>
                  <View style={styles.scheduleContainer}>
                    {selectedTask.start && (
                      <View style={styles.dateCard}>
                        <View style={styles.modalDateHeader}>
                          <FontAwesome5 name="calendar" size={14} color="#4CAF50" />
                          <Text style={styles.dateLabel}>Start</Text>
                        </View>
                        <Text style={styles.dateValue}>{formatDate(selectedTask.start)}</Text>
                      </View>
                    )}
                    {selectedTask.end && (
                      <View style={styles.dateCard}>
                        <View style={styles.modalDateHeader}>
                          <FontAwesome5 name="calendar" size={14} color="#4CAF50" />
                          <Text style={styles.dateLabel}>End</Text>
                        </View>
                        <Text style={styles.dateValue}>{formatDate(selectedTask.end)}</Text>
                      </View>
                    )}
                  </View>
                </View>
              )}

              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Category</Text>
                <View style={[styles.categoryBadge, selectedTask.category === 'priority' && styles.priorityCategoryBadge]}>
                  <Text style={styles.categoryBadgeText}>
                    {selectedTask.category === 'daily' ? 'Daily Task' : 'Priority Task'}
                  </Text>
                </View>
              </View>

              {selectedTask.description && (
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Description</Text>
                  <View style={styles.detailCard}>
                    <Text style={styles.detailDescription}>{selectedTask.description}</Text>
                  </View>
                </View>
              )}

              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Status</Text>
                <View style={[
                  styles.statusBadge, 
                  selectedTask.completed && styles.completedStatusBadge
                ]}>
                  <FontAwesome5 
                    name={selectedTask.completed ? "check-circle" : "clock"} 
                    size={16} 
                    color={selectedTask.completed ? "#4CAF50" : "#FF9800"} 
                    style={styles.statusIcon}
                  />
                  <Text style={[
                    styles.statusText,
                    selectedTask.completed && styles.completedStatusText
                  ]}>
                    {selectedTask.completed ? "Completed" : "Active"}
                  </Text>
                </View>
              </View>

              <TouchableOpacity 
                style={styles.deleteButton}
                onPress={() => deleteTask(selectedTask.id)}
              >
                <FontAwesome5 name="trash" size={16} color="#fff" />
                <Text style={styles.deleteButtonText}>Delete Task</Text>
              </TouchableOpacity>

              <View style={styles.modalBottomSpacing} />
            </ScrollView>
          </View>
        )}
      </Modal>

      <BottomNavigation />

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
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  addButtonIcon: {
    marginRight: 6,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 20,
  },
  dateText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  calendarContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  weekDay: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    marginHorizontal: 2,
    borderRadius: 20,
  },
  todayWeekDay: {
    backgroundColor: '#4CAF50',
  },
  weekDayName: {
    fontSize: 10,
    color: '#999',
    fontWeight: '500',
    marginBottom: 4,
  },
  todayWeekDayName: {
    color: '#fff',
  },
  weekDayNumber: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  },
  todayWeekDayNumber: {
    color: '#fff',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#4CAF50',
  },
  tabText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#fff',
    fontWeight: '600',
  },
  taskList: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 8,
    marginHorizontal: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
    backgroundColor: '#fff',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  checkedBox: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  taskContent: {
    flex: 1,
    marginRight: 12,
  },
  taskText: {
    fontSize: 15,
    color: '#333',
    fontWeight: '600',
    lineHeight: 20,
  },
  taskDescription: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
    fontWeight: '400',
  },
  completedTaskText: {
    textDecorationLine: 'line-through',
    color: '#999',
  },
  bottomSpacing: {
    height: 100,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 18,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
    paddingTop: 15,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
  },
  modalBackButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: '#f8f8f8',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
    letterSpacing: 0.3,
  },
  modalHeaderSpacer: {
    width: 44,
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  detailSection: {
    marginBottom: 28,
  },
  detailLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
    letterSpacing: 0.2,
  },
  detailText: {
    fontSize: 16,
    color: '#333',
    lineHeight: 24,
    fontWeight: '500',
  },
  detailCard: {
    backgroundColor: '#fff',
    padding: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8e8e8',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  scheduleContainer: {
    gap: 12,
  },
  dateCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8e8e8',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  modalDateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  dateLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4CAF50',
    marginLeft: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#4CAF50',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  priorityCategoryBadge: {
    backgroundColor: '#ff9800',
    shadowColor: '#ff9800',
  },
  categoryBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.3,
  },
  detailDescription: {
    fontSize: 15,
    color: '#333',
    lineHeight: 24,
    fontWeight: '400',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#fff3e0',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ffcc80',
    shadowColor: '#ff9800',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  completedBadge: {
    backgroundColor: '#e8f5e8',
    borderColor: '#a5d6a7',
    shadowColor: '#4CAF50',
  },
  statusIcon: {
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#e65100',
    letterSpacing: 0.2,
  },
  completedStatusText: {
    color: '#2e7d32',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f44336',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginTop: 20,
    marginHorizontal: 20,
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 8,
  },
  modalBottomSpacing: {
    height: 60,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubText: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  categoryIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },
  priorityIndicator: {
    backgroundColor: '#ff9800',
  },
  categoryIndicatorText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
  },
  taskDates: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  taskDate: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '500',
  },
  checkboxContainer: {
    marginRight: 12,
  },
  checkboxCompleted: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  taskTextContainer: {
    flex: 1,
  },
  taskTextCompleted: {
    textDecorationLine: 'line-through',
    color: '#999',
  },
  chevronButton: {
    padding: 4,
  },
  completedStatusBadge: {
    backgroundColor: '#E8F5E9',
    borderColor: '#4CAF50',
    borderWidth: 1,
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

export default TaskScreen;

