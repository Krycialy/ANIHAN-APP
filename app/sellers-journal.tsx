import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ImageBackground, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { checkStoreStatus } from '../lib/storeUtils';
import { supabase } from '../lib/supabase';
import {
  fetchWeatherData as fetchWeatherFromService,
  WeatherForecast
} from '../lib/weatherService';



interface Field {
  id: string;
  name: string;
  crop: string;
  location: string;
  date: string | null;
  value: string | null;
  harvest: string | null;
  image: string | null;
  created_at: string;
}

interface Task {
  id: string;
  title: string;
  description: string;
  start: string;
  end: string;
  category: string;
  completed: boolean;
  created_at: string;
}

interface CropYield {
  id: string;
  crop_name: string;
  number_of_harvested: number;
  land_cultivated: number;
  land_unit: string;
  avg_weight_per_piece: number;
  total_tons: number;
  shop_sellable_tons: number;
  overproduction: number | null;
  hectares: number;
  created_at: string;
}

export default function JournalScreen() {
  const currentDate = new Date();
  const [displayedDate, setDisplayedDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(displayedDate.getDate());

  const monthNames = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  const currentMonth = monthNames[displayedDate.getMonth()] + " " + displayedDate.getFullYear();

  const [weatherForecast, setWeatherForecast] = useState<WeatherForecast>({
    current: {
      temperature: 24,
      description: 'Loading weather...',
      humidity: 0,
      precipitation: 0,
      windSpeed: 0,
      icon: '☀️',
      location: 'Getting location...'
    },
    forecast: []
  });
  const [isLoadingWeather, setIsLoadingWeather] = useState(true);
  const [fields, setFields] = useState<Field[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [cropYields, setCropYields] = useState<CropYield[]>([]);
  const [isLoadingFields, setIsLoadingFields] = useState(true);
  const [isLoadingYields, setIsLoadingYields] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  useEffect(() => {
    fetchWeatherData();
    fetchJournalEntries();
    fetchTasks();
    fetchCropYields();
  }, []);

  // Fetch journal entries from database
  const fetchJournalEntries = async () => {
    try {
      setIsLoadingFields(true);
      
      // Get store owner data
      const storeStatus = await checkStoreStatus();
      if (!storeStatus.hasStore || !storeStatus.storeData) {
        
        setIsLoadingFields(false);
        return;
      }

      // Fetch journal entries for this store owner
      const { data: journalData, error } = await supabase
        .from('journal_entry')
        .select('*')
        .eq('store_owner_id', storeStatus.storeData.id)
        .order('created_at', { ascending: false })
        .limit(10); // Limit to 10 most recent entries

      if (error) {
        console.error('Error fetching journal entries:', error);
        setIsLoadingFields(false);
        return;
      }

      
      setFields(journalData || []);
      setIsLoadingFields(false);
    } catch (error) {
      console.error('Error fetching journal entries:', error);
      setIsLoadingFields(false);
    }
  };

  // Fetch tasks from database
  const fetchTasks = async () => {
    try {
      // Get store owner data
      const storeStatus = await checkStoreStatus();
      if (!storeStatus.hasStore || !storeStatus.storeData) {
        
        return;
      }

      // Fetch tasks for this store owner
      const { data: tasksData, error } = await supabase
        .from('add_task')
        .select('*')
        .eq('user_id', storeStatus.storeData.user_id)
        .order('start', { ascending: true });

      if (error) {
        console.error('Error fetching tasks:', error);
        return;
      }

      setTasks(tasksData || []);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  // Fetch crop yields from database
  const fetchCropYields = async () => {
    try {
      setIsLoadingYields(true);
      
      // Get store owner data
      const storeStatus = await checkStoreStatus();
      if (!storeStatus.hasStore || !storeStatus.storeData) {
        setIsLoadingYields(false);
        return;
      }

      // Fetch crop yields for this store owner
      const { data: yieldsData, error } = await supabase
        .from('crop_yield_tracker')
        .select('*')
        .eq('user_id', storeStatus.storeData.user_id)
        .order('created_at', { ascending: false })
        .limit(5); // Limit to 5 most recent entries

      if (error) {
        console.error('Error fetching crop yields:', error);
        setIsLoadingYields(false);
        return;
      }

      setCropYields(yieldsData || []);
      setIsLoadingYields(false);
    } catch (error) {
      console.error('Error fetching crop yields:', error);
      setIsLoadingYields(false);
    }
  };

  // Helper function to get first image from JSON array
  const getFirstImage = (imageString: string | null): string | null => {
    if (!imageString) return null;
    try {
      const images = JSON.parse(imageString);
      return Array.isArray(images) && images.length > 0 ? images[0] : null;
    } catch {
      return null;
    }
  };

  // Helper function to get crop emoji
  const getCropEmoji = (crop: string): string => {
    const cropLower = crop.toLowerCase();
    if (cropLower.includes('tomato')) return '🍅';
    if (cropLower.includes('lettuce') || cropLower.includes('cabbage')) return '🥬';
    if (cropLower.includes('rice') || cropLower.includes('palay')) return '🌾';
    if (cropLower.includes('corn')) return '🌽';
    if (cropLower.includes('carrot')) return '🥕';
    if (cropLower.includes('potato')) return '🥔';
    if (cropLower.includes('onion')) return '🧅';
    if (cropLower.includes('pepper')) return '🌶️';
    if (cropLower.includes('cucumber')) return '🥒';
    if (cropLower.includes('eggplant')) return '🍆';
    return '🌱'; // Default plant emoji
  };

  const fetchWeatherData = async () => {
    try {
      setIsLoadingWeather(true);
      
      const weatherData = await fetchWeatherFromService();
      setWeatherForecast(weatherData);

    } catch (error) {
      console.error('Weather fetch error:', error);
      
      // The shared service already handles fallbacks
      const fallbackWeatherData = await fetchWeatherFromService();
      setWeatherForecast(fallbackWeatherData);
    } finally {
      setIsLoadingWeather(false);
    }
  };

  const showCropRecommendations = () => {
    router.push('/crop-recommendations');
  };

  // Check if a specific date has incomplete tasks
  const hasTasksOnDate = (day: number): boolean => {
    if (!day) return false;
    
    const checkDate = new Date(displayedDate.getFullYear(), displayedDate.getMonth(), day);
    const checkDateStr = checkDate.toISOString().split('T')[0];
    
    const hasIncompleteTasks = tasks.some(task => {
      // Only show dot if task is NOT completed
      if (task.completed) return false;
      
      const taskStart = new Date(task.start).toISOString().split('T')[0];
      const taskEnd = new Date(task.end).toISOString().split('T')[0];
      const isInRange = checkDateStr >= taskStart && checkDateStr <= taskEnd;
      
      return isInRange;
    });
    
    return hasIncompleteTasks;
  };

  // Check if a specific date has incomplete daily tasks
  const hasDailyTasksOnDate = (day: number): boolean => {
    if (!day) return false;
    
    const checkDate = new Date(displayedDate.getFullYear(), displayedDate.getMonth(), day);
    const checkDateStr = checkDate.toISOString().split('T')[0];
    
    return tasks.some(task => {
      if (task.completed || task.category !== 'daily') return false;
      
      const taskStart = new Date(task.start).toISOString().split('T')[0];
      const taskEnd = new Date(task.end).toISOString().split('T')[0];
      return checkDateStr >= taskStart && checkDateStr <= taskEnd;
    });
  };

  // Check if a specific date has incomplete priority tasks
  const hasPriorityTasksOnDate = (day: number): boolean => {
    if (!day) return false;
    
    const checkDate = new Date(displayedDate.getFullYear(), displayedDate.getMonth(), day);
    const checkDateStr = checkDate.toISOString().split('T')[0];
    
    return tasks.some(task => {
      if (task.completed || task.category !== 'priority') return false;
      
      const taskStart = new Date(task.start).toISOString().split('T')[0];
      const taskEnd = new Date(task.end).toISOString().split('T')[0];
      return checkDateStr >= taskStart && checkDateStr <= taskEnd;
    });
  };

  const daysOfWeek = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = (firstDay.getDay() + 6) % 7; 
    
    const weeks = [];
    let currentWeek = [];
    
    for (let i = 0; i < startingDayOfWeek; i++) {
      currentWeek.push(null);
    }
    
    for (let day = 1; day <= daysInMonth; day++) {
      currentWeek.push(day);
      
      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }
    
    while (currentWeek.length < 7 && currentWeek.length > 0) {
      currentWeek.push(null);
    }
    if (currentWeek.length > 0) {
      weeks.push(currentWeek);
    }
    
    return weeks;
  };
  
  const calendarDays = getDaysInMonth(displayedDate);
  const today = (displayedDate.getFullYear() === currentDate.getFullYear() && displayedDate.getMonth() === currentDate.getMonth()) ? currentDate.getDate() : null;

  const handleDatePress = (day: number | null) => {
    if (day) {
      setSelectedDate(day);
      // Always navigate to task screen when clicking any date
      router.push('/task');
    }
  };

  const handlePrevMonth = () => {
    setDisplayedDate(prev => {
      const prevMonth = new Date(prev.getFullYear(), prev.getMonth() - 1, 1);
      setSelectedDate(1);
      return prevMonth;
    });
  };

  const handleNextMonth = () => {
    setDisplayedDate(prev => {
      const nextMonth = new Date(prev.getFullYear(), prev.getMonth() + 1, 1);
      setSelectedDate(1);
      return nextMonth;
    });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      // Refresh weather, journal data, tasks, and crop yields
      await Promise.all([
        fetchWeatherData(),
        fetchJournalEntries(),
        fetchTasks(),
        fetchCropYields()
      ]);
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.container}>
   
      <AppHeader 
        title="Journal" 
        onBackPress={() => router.back()}
      />

      <ScrollView 
        style={styles.content} 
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
      
        <View style={styles.weatherSection}>
          <View style={styles.locationContainer}>
            <Text style={styles.locationText}>{weatherForecast.current.location}</Text>
          </View>
          
          <View style={styles.weatherIconContainer}>
            <View style={styles.sunIconBackground}>
              <View style={styles.sunIcon}>
                <Text style={styles.sunEmoji}>{weatherForecast.current.icon}</Text>
              </View>
            </View>
          </View>
          
          <Text style={styles.temperature}>{weatherForecast.current.temperature}°C</Text>
          <Text style={styles.weatherDescription}>{weatherForecast.current.description}</Text>
          
          {isLoadingWeather && (
            <Text style={styles.loadingText}>Updating weather...</Text>
          )}
          
          <View style={styles.weatherStatsContainer}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{weatherForecast.current.humidity}%</Text>
              <Text style={styles.statLabel}>Humidity</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {weatherForecast.current.precipitation < 0.1 ? '< 0.1 mm' : `${weatherForecast.current.precipitation.toFixed(1)} mm`}
              </Text>
              <Text style={styles.statLabel}>Precipitation</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{weatherForecast.current.windSpeed} mph</Text>
              <Text style={styles.statLabel}>Wind speed</Text>
            </View>
          </View>
          
          <View style={styles.weatherActionsContainer}>
            <TouchableOpacity style={styles.cropRecommendationButton} onPress={showCropRecommendations}>
              <Ionicons name="leaf" size={16} color="#FFF" />
              <Text style={styles.cropRecommendationText}>Best Crops to Plant</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.refreshButton} onPress={fetchWeatherData}>
              <Ionicons name="refresh" size={16} color="#4CAF50" />
              <Text style={styles.refreshText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 7-Day Forecast Section */}
        <View style={styles.forecastSection}>
          <Text style={styles.forecastTitle}>7-Day Forecast</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.forecastScroll}>
            {weatherForecast.forecast.map((day, index) => {
              const date = new Date(day.date);
              const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];
              const dayMonth = `${date.getDate()}/${date.getMonth() + 1}`;
              
              return (
                <View key={index} style={styles.forecastDay}>
                  <Text style={styles.forecastDayName}>{dayName}</Text>
                  <Text style={styles.forecastDayDate}>{dayMonth}</Text>
                  <Text style={styles.forecastIcon}>{day.icon}</Text>
                  <Text style={styles.forecastTemp}>{day.temperature.max}°</Text>
                  <Text style={styles.forecastTempMin}>{day.temperature.min}°</Text>
                  <View style={styles.forecastStats}>
                    <Text style={styles.forecastRain}>{day.precipitation}mm</Text>
                    <Text style={styles.forecastHumidity}>{day.humidity}%</Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.calendarSection}>
          <View style={styles.calendarHeader}>
            <TouchableOpacity onPress={handlePrevMonth}>
              <Ionicons name="chevron-back" size={20} color="#666" />
            </TouchableOpacity>
            <Text style={styles.monthYear}>{currentMonth}</Text>
            <TouchableOpacity onPress={handleNextMonth}>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          <View style={styles.calendar}>
         
            <View style={styles.daysOfWeekHeader}>
              {daysOfWeek.map((day) => (
                <Text key={day} style={styles.dayOfWeekText}>{day}</Text>
              ))}
            </View>

            {calendarDays.map((week, weekIndex) => (
              <View key={weekIndex} style={styles.calendarWeek}>
                {week.map((day, dayIndex) => {
                  const hasDailyTasks = day ? hasDailyTasksOnDate(day) : false;
                  const hasPriorityTasks = day ? hasPriorityTasksOnDate(day) : false;
                  return (
                    <TouchableOpacity
                      key={dayIndex}
                      style={[
                        styles.calendarDay,
                        day && day === today ? styles.selectedDay : null
                      ]}
                      onPress={() => handleDatePress(day)}
                      disabled={!day}
                    >
                      {day ? (
                        <View style={styles.dayContainer}>
                          <Text style={[
                            styles.calendarDayText,
                            day === today && styles.selectedDayText
                          ]}>
                            {day}
                          </Text>
                          {(hasDailyTasks || hasPriorityTasks) && (
                            <View style={styles.taskDotsContainer}>
                              {hasDailyTasks && (
                                <View style={[styles.taskDot, styles.dailyTaskDot]} />
                              )}
                              {hasPriorityTasks && (
                                <View style={[styles.taskDot, styles.priorityTaskDot]} />
                              )}
                            </View>
                          )}
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.fieldsSection}>
          <View style={styles.fieldsSectionHeader}>
            <View style={styles.topButtonsRow}>
              <TouchableOpacity 
                style={styles.myJournalButton}
                onPress={() => router.push('/my-journal')}
              >
                <Text style={styles.myJournalButtonText}>My Journal</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.newFieldButton}
                onPress={() => router.push('/new-journal')}
              >
                <Text style={styles.newFieldButtonText}>New Field +</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.cropYieldButton}
                onPress={() => router.push('/crop-yield-tracker')}
              >
                <FontAwesome5 name="calculator" size={12} color="#fff" />
                <Text style={styles.cropYieldButtonText}>Yield Tracker</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.bottomHeaderRow}>
              <TouchableOpacity style={styles.fieldsHeaderButton}>
                <Text style={styles.fieldsHeaderTitle}>My Fields</Text>
                <View style={styles.fieldsIconContainer}>
                  <FontAwesome5 name="leaf" size={12} color="#4CAF50" />
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/my-journal')}>
                <Text style={styles.seeAllText}>See All</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.fieldsScroll}>
            <View style={styles.fieldsContainer}>
              {isLoadingFields ? (
                // Loading skeleton
                <View style={styles.fieldCard}>
                  <View style={styles.fieldIconDisplay}>
                    <Text style={styles.loadingText}>Loading...</Text>
                  </View>
                  <View style={styles.fieldInfo}>
                    <Text style={styles.fieldName}>Loading fields...</Text>
                    <Text style={styles.fieldProgress}>Please wait</Text>
                  </View>
                </View>
              ) : fields.length === 0 ? (
                // Empty state
                <View style={styles.emptyFieldCard}>
                  <View style={styles.emptyFieldIconDisplay}>
                    <FontAwesome5 name="seedling" size={24} color="#ccc" />
                  </View>
                  <View style={styles.fieldInfo}>
                    <Text style={styles.emptyFieldText}>No fields yet</Text>
                    <Text style={styles.emptyFieldSubText}>Create your first journal entry</Text>
                  </View>
                </View>
              ) : (
                fields.map((field) => {
                  const firstImage = getFirstImage(field.image);
                  return (
                    <TouchableOpacity key={field.id} style={styles.fieldCard}>
                      {firstImage ? (
                        <ImageBackground 
                          source={{ uri: firstImage }} 
                          style={styles.fieldImageContainer}
                          imageStyle={styles.fieldBackgroundImage}
                        >
                          <View style={styles.fieldImageOverlay} />
                          <View style={styles.fieldIconContainer}>
                            <Text style={styles.fieldIcon}>{getCropEmoji(field.crop)}</Text>
                          </View>
                        </ImageBackground>
                      ) : (
                        <View style={styles.fieldIconDisplay}>
                          <Text style={styles.fieldMainIcon}>{getCropEmoji(field.crop)}</Text>
                        </View>
                      )}
                      <View style={styles.fieldInfo}>
                        <Text style={styles.fieldName}>{field.crop}</Text>
                        <Text style={styles.fieldProgress}>{field.location}</Text>
                        {field.value && (
                          <Text style={styles.fieldValue}>₱{field.value}</Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </ScrollView>
        </View>

        {/* Yield Tracker Section */}
        <View style={styles.yieldTrackerContainer}>
          <View style={styles.sectionHeader}>
            <View style={styles.bottomHeaderRow}>
              <TouchableOpacity style={styles.fieldsHeaderButton}>
                <Text style={styles.fieldsHeaderTitle}>Yield Tracker</Text>
                <View style={styles.fieldsIconContainer}>
                  <FontAwesome5 name="chart-line" size={12} color="#4CAF50" />
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/crop-yield-tracker')}>
                <Text style={styles.seeAllText}>Add New</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.fieldsScroll}>
            <View style={styles.fieldsContainer}>
              {isLoadingYields ? (
                // Loading skeleton
                <View style={styles.fieldCard}>
                  <View style={styles.fieldIconDisplay}>
                    <Text style={styles.loadingText}>Loading...</Text>
                  </View>
                  <View style={styles.fieldInfo}>
                    <Text style={styles.fieldName}>Loading yields...</Text>
                    <Text style={styles.fieldProgress}>Please wait</Text>
                  </View>
                </View>
              ) : cropYields.length === 0 ? (
                // Empty state
                <View style={styles.emptyFieldCard}>
                  <View style={styles.emptyFieldIconDisplay}>
                    <FontAwesome5 name="chart-line" size={24} color="#ccc" />
                  </View>
                  <View style={styles.fieldInfo}>
                    <Text style={styles.emptyFieldText}>No yield data yet</Text>
                    <Text style={styles.emptyFieldSubText}>Track your crop yields</Text>
                  </View>
                </View>
              ) : (
                cropYields.map((cropYield) => (
                  <TouchableOpacity key={cropYield.id} style={styles.fieldCard}>
                    <View style={styles.fieldIconDisplay}>
                      <Text style={styles.fieldMainIcon}>{getCropEmoji(cropYield.crop_name)}</Text>
                    </View>
                    <View style={styles.fieldInfo}>
                      <Text style={styles.fieldName}>{cropYield.crop_name}</Text>
                      <Text style={styles.fieldProgress}>{cropYield.total_tons.toFixed(2)} tons</Text>
                      <Text style={styles.fieldValue}>
                        {cropYield.land_cultivated} {cropYield.land_unit}
                      </Text>
                      {cropYield.overproduction && cropYield.overproduction > 0 && (
                        <Text style={styles.overproductionText}>
                          ⚠️ +{cropYield.overproduction.toFixed(2)}t over
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </ScrollView>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <BottomNavigation />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fcfcfcff',
  },
  header: {
    backgroundColor: '#4CAF50',
    paddingTop: 10,
    paddingBottom: 5,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
    textAlign: 'center',
  },
  headerPlaceholder: {
    width: 40,
    height: 40,
  },
  content: {
    flex: 1,
  },
  weatherSection: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  weatherIconContainer: {
    marginBottom: 20,
  },
  sunIconBackground: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  sunIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FFA726',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sunEmoji: {
    fontSize: 30,
  },
  weatherIcon: {
    marginBottom: 20,
  },
  temperature: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  weatherDescription: {
    fontSize: 16,
    color: '#333',
    marginBottom: 30,
  },
  weatherStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  weatherStatsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginHorizontal: 10,
  },
  statValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
  },
  calendarSection: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingTop: 30,
    paddingHorizontal: 20,
    minHeight: 400,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  monthYear: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  calendar: {
    backgroundColor: '#fff',
  },
  daysOfWeekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  dayOfWeekText: {
    fontSize: 14,
    color: '#999',
    fontWeight: '500',
    width: 40,
    textAlign: 'center',
  },
  calendarWeek: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  calendarDay: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  selectedDay: {
    backgroundColor: '#4CAF50',
  },
  calendarDayText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  dayContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  taskDotsContainer: {
    flexDirection: 'row',
    gap: 2,
    marginTop: 2,
    position: 'absolute',
    bottom: -8,
  },
  taskDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  dailyTaskDot: {
    backgroundColor: '#4CAF50',
  },
  priorityTaskDot: {
    backgroundColor: '#ff9800',
  },
  selectedDayText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  todayDay: {
    backgroundColor: '#2E7D32',
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  todayText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  locationContainer: {
    marginBottom: 10,
    alignItems: 'center',
  },
  locationText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  loadingText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
    marginTop: 5,
  },
  refreshButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#4CAF50',
    gap: 6,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  refreshText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
  },
  fieldsSection: {
    backgroundColor: '#fff',
    paddingVertical: 20,
    paddingHorizontal: 20,
    marginTop: 0,
  },
  fieldsSectionHeader: {
    marginBottom: 16,
  },
  topButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  bottomHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldsHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  fieldsHeaderTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginRight: 8,
  },
  fieldsIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E8F5E8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  myJournalButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    flex: 1,
  },
  myJournalButtonText: {
    fontSize: 11,
    color: '#333',
    fontWeight: '500',
  },
  newFieldButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
    flex: 1,
  },
  newFieldButtonText: {
    fontSize: 11,
    color: '#fff',
    fontWeight: '500',
  },
  cropYieldButton: {
    backgroundColor: '#FF9800',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  cropYieldButtonText: {
    fontSize: 11,
    color: '#fff',
    fontWeight: '500',
  },
  seeAllText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
  },
  sectionContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  yieldTrackerContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  fieldsScroll: {
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  fieldsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  fieldCard: {
    width: 120,
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginRight: 12,
  },
  fieldIconDisplay: {
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  fieldMainIcon: {
    fontSize: 40,
    marginBottom: 4,
    color: '#4CAF50',
  },
  fieldImageContainer: {
    position: 'relative',
    height: 80,
  },
  fieldBackgroundImage: {
    width: '100%',
    height: '100%',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  fieldImage: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  fieldIcon: {
    fontSize: 20,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  fieldIconContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fieldImageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 30,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  fieldInfo: {
    padding: 12,
    backgroundColor: '#fff',
  },
  fieldName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  fieldProgress: {
    fontSize: 12,
    color: '#666',
  },
  emptyFieldCard: {
    width: 120,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
    marginRight: 12,
  },
  emptyFieldIconDisplay: {
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  emptyFieldText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
    marginBottom: 2,
  },
  emptyFieldSubText: {
    fontSize: 11,
    color: '#ccc',
  },
  fieldValue: {
    fontSize: 11,
    color: '#4CAF50',
    fontWeight: '600',
    marginTop: 2,
  },
  overproductionText: {
    fontSize: 10,
    color: '#FF5722',
    fontWeight: '600',
    marginTop: 2,
  },
  // Weather Actions and Forecast Styles
  weatherActionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    paddingHorizontal: 4,
  },
  cropRecommendationButton: {
    flex: 2,
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  cropRecommendationText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  forecastSection: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  forecastTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  forecastScroll: {
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  forecastDay: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 12,
    marginRight: 12,
    alignItems: 'center',
    minWidth: 80,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  forecastDayName: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 2,
  },
  forecastDayDate: {
    fontSize: 10,
    color: '#666',
    marginBottom: 8,
  },
  forecastIcon: {
    fontSize: 24,
    marginBottom: 6,
  },
  forecastTemp: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  forecastTempMin: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  forecastStats: {
    alignItems: 'center',
    gap: 2,
  },
  forecastRain: {
    fontSize: 10,
    color: '#4CAF50',
    fontWeight: '600',
  },
  forecastHumidity: {
    fontSize: 10,
    color: '#666',
  },
});
