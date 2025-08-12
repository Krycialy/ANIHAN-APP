import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';

interface Task {
  id: string;
  title: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  completed: boolean;
  priority: 'daily' | 'priority';
}

function TaskScreen() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showTaskDetail, setShowTaskDetail] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [tasks, setTasks] = useState<Task[]>([
    {
      id: '1',
      title: 'Harvest Crops and cleaner',
      description: 'Harvest the ready crops from field A and clean the harvesting equipment after use.',
      startDate: 'Feb 21, 2025',
      endDate: 'Feb 22, 2025',
      completed: false,
      priority: 'daily'
    },
    {
      id: '2',
      title: 'Irrigation Task',
      description: 'Check and maintain the irrigation system in the vegetable garden. Ensure all sprinklers are working properly.',
      startDate: 'Feb 21, 2025',
      endDate: 'Feb 21, 2025',
      completed: false,
      priority: 'daily'
    },
    {
      id: '3',
      title: 'Second Weekly Check',
      description: 'Perform weekly inspection of crop health and pest monitoring across all planted areas.',
      startDate: 'Feb 22, 2025',
      endDate: 'Feb 23, 2025',
      completed: false,
      priority: 'daily'
    },
    {
      id: '4',
      title: 'Feed Livestock',
      description: 'Feed all livestock including chickens, pigs, and cattle. Check water supply and clean feeding areas.',
      startDate: 'Feb 21, 2025',
      endDate: 'Feb 21, 2025',
      completed: false,
      priority: 'priority'
    }
  ]);
  const [activeTab, setActiveTab] = useState<'daily' | 'priority'>('daily');

  const navigation = useNavigation();

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  // Get current date info
  const currentDate = new Date();
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const currentMonth = monthNames[currentDate.getMonth()];
  const currentYear = currentDate.getFullYear();

  // Generate week view around current date
  const getWeekDays = (date: Date) => {
    const today = new Date(date);
    const dayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
    
    const weekDays = [];
    
    // Calculate the start of the week (Sunday)
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - dayOfWeek);
    
    // Generate 7 days for the week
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

  const filteredTasks = tasks.filter(task => task.priority === activeTab);

  const toggleTask = (taskId: string) => { 
    setTasks(tasks.map(task => 
      task.id === taskId ? { ...task, completed: !task.completed } : task
    ));
  };

  const openAddTaskModal = () => {
    navigation.navigate('add-task-journal' as never);
  };

  const openTaskDetail = (task: Task) => {
    setSelectedTask(task);
    setShowTaskDetail(true);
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

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Date Header */}
        <View style={styles.dateHeader}>
          <Text style={styles.dateText}>{currentMonth}, {currentYear}</Text>
          <TouchableOpacity style={styles.addButton} onPress={openAddTaskModal}>
            <FontAwesome5 name="plus" size={12} color="#fff" style={styles.addButtonIcon} />
            <Text style={styles.addButtonText}>ADD TASK</Text>
          </TouchableOpacity>
        </View>

        {/* Calendar */}
        <View style={styles.calendarContainer}>
          {/* Week view */}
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

        {/* Task Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'daily' && styles.activeTab]}
            onPress={() => setActiveTab('daily')}
          >
            <Text style={[styles.tabText, activeTab === 'daily' && styles.activeTabText]}>
              Daily Task
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'priority' && styles.activeTab]}
            onPress={() => setActiveTab('priority')}
          >
            <Text style={[styles.tabText, activeTab === 'priority' && styles.activeTabText]}>
              Priority Task
            </Text>
          </TouchableOpacity>
        </View>

        {/* Task List */}
        <View style={styles.taskList}>
          {filteredTasks.map((task) => (
            <TouchableOpacity 
              key={task.id} 
              style={styles.taskItem}
              onPress={() => openTaskDetail(task)}
              activeOpacity={0.7}
            >
              <TouchableOpacity 
                style={[styles.checkbox, task.completed && styles.checkedBox]}
                onPress={() => toggleTask(task.id)}
              >
                {task.completed && <FontAwesome5 name="check" size={12} color="#fff" />}
              </TouchableOpacity>
              <View style={styles.taskContent}>
                <Text style={[styles.taskText, task.completed && styles.completedTaskText]}>
                  {task.title}
                </Text>
              </View>
              <FontAwesome5 name="chevron-right" size={12} color="#bbb" />
            </TouchableOpacity>
          ))}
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
              {/* Task Title */}
              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Title</Text>
                <View style={styles.detailCard}>
                  <Text style={styles.detailText}>{selectedTask.title}</Text>
                </View>
              </View>

              {/* Date Range */}
              {(selectedTask.startDate || selectedTask.endDate) && (
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Schedule</Text>
                  <View style={styles.scheduleContainer}>
                    {selectedTask.startDate && (
                      <View style={styles.dateCard}>
                        <View style={styles.modalDateHeader}>
                          <FontAwesome5 name="calendar" size={14} color="#4CAF50" />
                          <Text style={styles.dateLabel}>Start</Text>
                        </View>
                        <Text style={styles.dateValue}>{selectedTask.startDate}</Text>
                      </View>
                    )}
                    {selectedTask.endDate && (
                      <View style={styles.dateCard}>
                        <View style={styles.modalDateHeader}>
                          <FontAwesome5 name="calendar" size={14} color="#4CAF50" />
                          <Text style={styles.dateLabel}>End</Text>
                        </View>
                        <Text style={styles.dateValue}>{selectedTask.endDate}</Text>
                      </View>
                    )}
                  </View>
                </View>
              )}

              {/* Category */}
              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Category</Text>
                <View style={[styles.categoryBadge, selectedTask.priority === 'priority' && styles.priorityCategoryBadge]}>
                  <Text style={styles.categoryBadgeText}>
                    {selectedTask.priority === 'daily' ? 'Daily Task' : 'Priority Task'}
                  </Text>
                </View>
              </View>

              {/* Description */}
              {selectedTask.description && (
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Description</Text>
                  <View style={styles.detailCard}>
                    <Text style={styles.detailDescription}>{selectedTask.description}</Text>
                  </View>
                </View>
              )}

              {/* Status */}
              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Status</Text>
                <View style={[styles.statusBadge, selectedTask.completed && styles.completedBadge]}>
                  <FontAwesome5 
                    name={selectedTask.completed ? "check-circle" : "clock"} 
                    size={16} 
                    color={selectedTask.completed ? "#4CAF50" : "#ff9800"} 
                    style={styles.statusIcon}
                  />
                  <Text style={[styles.statusText, selectedTask.completed && styles.completedStatusText]}>
                    {selectedTask.completed ? 'Completed' : 'Pending'}
                  </Text>
                </View>
              </View>

              <View style={styles.modalBottomSpacing} />
            </ScrollView>
          </View>
        )}
      </Modal>

      <BottomNavigation />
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
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    marginRight: 14,
    justifyContent: 'center',
    alignItems: 'center',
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
  // Modal Styles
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
  modalBottomSpacing: {
    height: 60,
  },
});

export default TaskScreen;
