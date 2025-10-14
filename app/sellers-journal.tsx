import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { checkStoreStatus } from '../lib/storeUtils';
import { supabase } from '../lib/supabase';

interface WeatherData {
  temperature: number;
  description: string;
  humidity: number;
  precipitation: number;
  windSpeed: number;
  icon: string;
  location: string;
}

interface DailyForecast {
  date: string;
  temperature: { min: number; max: number };
  description: string;
  icon: string;
  humidity: number;
  precipitation: number;
  windSpeed: number;
}

interface WeatherForecast {
  current: WeatherData;
  forecast: DailyForecast[];
}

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
  const [isLoadingFields, setIsLoadingFields] = useState(true);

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
  }, []);

  // Fetch journal entries from database
  const fetchJournalEntries = async () => {
    try {
      setIsLoadingFields(true);
      
      // Get store owner data
      const storeStatus = await checkStoreStatus();
      if (!storeStatus.hasStore || !storeStatus.storeData) {
        console.log('No store found');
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

      console.log('Fetched journal entries:', journalData);
      setFields(journalData || []);
      setIsLoadingFields(false);
    } catch (error) {
      console.error('Error fetching journal entries:', error);
      setIsLoadingFields(false);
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

  const getWeatherIcon = (weatherCode: string, isDay: boolean = true) => {
    const weatherIcons: { [key: string]: string } = {
      'clear': isDay ? '☀️' : '🌙',
      'partly-cloudy': isDay ? '⛅' : '☁️',
      'cloudy': '☁️',
      'overcast': '☁️',
      'rain': '🌧️',
      'heavy-rain': '⛈️',
      'snow': '❄️',
      'fog': '🌫️',
      'thunderstorm': '⛈️',
      'drizzle': '🌦️'
    };
    return weatherIcons[weatherCode] || '☀️';
  };

  const getWeatherDescription = (weatherCode: string, temp: number) => {
    const descriptions: { [key: string]: string } = {
      'clear': 'Clear and sunny',
      'partly-cloudy': 'Partly cloudy',
      'cloudy': 'Cloudy',
      'overcast': 'Overcast',
      'rain': 'Rainy',
      'heavy-rain': 'Heavy rain',
      'snow': 'Snowy',
      'fog': 'Foggy',
      'thunderstorm': 'Thunderstorm',
      'drizzle': 'Light drizzle'
    };
    const baseDescription = descriptions[weatherCode] || 'Partly sunny';
    
    if (temp > 30) return `${baseDescription} and hot`;
    if (temp > 25) return `${baseDescription} and warm`;
    if (temp > 15) return `${baseDescription} and pleasant`;
    if (temp > 5) return `${baseDescription} and cool`;
    return `${baseDescription} and cold`;
  };

  const fetchWeatherData = async () => {
    try {
      setIsLoadingWeather(true);
      
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required for weather data');
        setWeatherForecast(prev => ({
          current: {
            ...prev.current,
            description: 'Location permission denied',
            location: 'Unknown location'
          },
          forecast: []
        }));
        setIsLoadingWeather(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = location.coords;

      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      const locationName = reverseGeocode[0] ? 
        `${reverseGeocode[0].city || reverseGeocode[0].district || 'Unknown'}, ${reverseGeocode[0].region || reverseGeocode[0].country || ''}` 
        : 'Current location';

      // For demo purposes, we'll use simulated 7-day forecast data
      // In production, you would use a real weather API like OpenWeatherMap OneCall API
      const currentWeather = getSimulatedWeather(latitude, longitude);
      const forecastData = generateSevenDayForecast(latitude, longitude);
      
      setWeatherForecast({
        current: {
          ...currentWeather,
          location: locationName
        },
        forecast: forecastData
      });
    } catch (error) {
      console.error('Weather fetch error:', error);
    
      const fallbackWeather = {
        temperature: Math.round(26 + Math.random() * 8), 
        description: 'Tropical climate with high humidity',
        humidity: Math.round(70 + Math.random() * 20), 
        precipitation: Math.random() * 5, 
        windSpeed: Math.round(5 + Math.random() * 10), 
        icon: '🌤️',
        location: 'Batangas, Philippines'
      };
      
      setWeatherForecast({
        current: fallbackWeather,
        forecast: generateSevenDayForecast(14.2456, 121.0317) // Batangas coordinates
      });
    } finally {
      setIsLoadingWeather(false);
    }
  };

  const isDay = () => {
    const hour = new Date().getHours();
    return hour >= 6 && hour < 18;
  };

  const getWeatherCodeFromOpenWeather = (main: string, description: string) => {
    const mainLower = main.toLowerCase();
    const descLower = description.toLowerCase();
    
    if (mainLower.includes('clear')) return 'clear';
    if (mainLower.includes('cloud')) {
      if (descLower.includes('few') || descLower.includes('scattered')) return 'partly-cloudy';
      if (descLower.includes('broken') || descLower.includes('overcast')) return 'overcast';
      return 'cloudy';
    }
    if (mainLower.includes('rain')) {
      if (descLower.includes('heavy') || descLower.includes('extreme')) return 'heavy-rain';
      if (descLower.includes('light') || descLower.includes('drizzle')) return 'drizzle';
      return 'rain';
    }
    if (mainLower.includes('thunderstorm')) return 'thunderstorm';
    if (mainLower.includes('snow')) return 'snow';
    if (mainLower.includes('mist') || mainLower.includes('fog')) return 'fog';
    
    return 'clear';
  };

  const getSimulatedWeather = (lat: number, lon: number) => {
    
    const hour = new Date().getHours();
    const month = new Date().getMonth();
    
    const isRainySeason = month >= 5 && month <= 10; 
    const baseTemp = 28 + Math.sin((hour - 6) / 12 * Math.PI) * 4; 
    
    return {
      temperature: Math.round(baseTemp + (Math.random() - 0.5) * 4),
      description: isRainySeason ? 'Warm and humid with possible rain' : 'Warm and sunny tropical weather',
      humidity: Math.round(75 + Math.random() * 15),
      precipitation: isRainySeason ? Math.random() * 10 : Math.random() * 2,
      windSpeed: Math.round(8 + Math.random() * 7),
      icon: isRainySeason ? '🌦️' : (isDay() ? '☀️' : '🌙')
    };
  };

  const generateSevenDayForecast = (lat: number, lon: number): DailyForecast[] => {
    const forecast: DailyForecast[] = [];
    const today = new Date();
    const month = today.getMonth();
    const isRainySeason = month >= 5 && month <= 10;
    
    const weatherPatterns = ['clear', 'partly-cloudy', 'cloudy', 'drizzle', 'rain', 'thunderstorm'];
    const descriptions = {
      'clear': 'Sunny and clear',
      'partly-cloudy': 'Partly cloudy',
      'cloudy': 'Mostly cloudy',
      'drizzle': 'Light drizzle',
      'rain': 'Moderate rain',
      'thunderstorm': 'Thunderstorms'
    };
    
    for (let i = 1; i <= 7; i++) {
      const forecastDate = new Date(today);
      forecastDate.setDate(today.getDate() + i);
      
      // Simulate weather variation
      const baseTemp = 28 + (Math.random() - 0.5) * 8;
      const tempVariation = Math.random() * 6;
      
      let weatherPattern;
      if (isRainySeason) {
        weatherPattern = weatherPatterns[Math.floor(Math.random() * weatherPatterns.length)];
      } else {
        // Dry season - less rain
        const dryPatterns = ['clear', 'partly-cloudy', 'cloudy'];
        weatherPattern = dryPatterns[Math.floor(Math.random() * dryPatterns.length)];
      }
      
      const precipitation = weatherPattern === 'thunderstorm' ? Math.random() * 25 + 10 :
                          weatherPattern === 'rain' ? Math.random() * 15 + 5 :
                          weatherPattern === 'drizzle' ? Math.random() * 5 + 1 : 
                          Math.random() * 2;
      
      forecast.push({
        date: forecastDate.toISOString().split('T')[0],
        temperature: {
          min: Math.round(baseTemp - tempVariation),
          max: Math.round(baseTemp + tempVariation)
        },
        description: descriptions[weatherPattern as keyof typeof descriptions],
        icon: getWeatherIcon(weatherPattern),
        humidity: Math.round(60 + Math.random() * 30),
        precipitation: Math.round(precipitation * 10) / 10,
        windSpeed: Math.round(5 + Math.random() * 15)
      });
    }
    
    return forecast;
  };

  const showCropRecommendations = () => {
    router.push('/crop-recommendations');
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
      if (day === today) {
        router.push('/task');
      }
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

  return (
    <View style={styles.container}>
   
      <AppHeader 
        title="Journal" 
        onBackPress={() => router.back()}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      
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
                {week.map((day, dayIndex) => (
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
                      <Text style={[
                        styles.calendarDayText,
                        day === today && styles.selectedDayText
                      ]}>
                        {day}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                ))}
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
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    gap: 110,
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
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    
  },
  myJournalButtonText: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
    
  },
  newFieldButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  newFieldButtonText: {
    fontSize: 13,
    color: '#fff',
    fontWeight: '500',
  },
  seeAllText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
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
