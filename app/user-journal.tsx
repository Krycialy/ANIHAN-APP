import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';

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
  progress: string;
  icon: string;
  color: string;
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

  useEffect(() => {
    fetchWeatherData();
  }, []);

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
        showAlert('Permission denied', 'Location permission is required for weather data');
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

      const API_KEY = 'your_openweathermap_api_key'; 
      const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=${API_KEY}&units=metric`;

      const response = await fetch(weatherUrl);
      const data = await response.json();

      if (response.ok) {
        const weatherCode = getWeatherCodeFromOpenWeather(data.weather[0].main, data.weather[0].description);
        const temp = Math.round(data.main.temp);
        
        const currentWeatherData = {
          temperature: temp,
          description: getWeatherDescription(weatherCode, temp),
          humidity: data.main.humidity,
          precipitation: data.rain ? data.rain['1h'] || 0 : 0,
          windSpeed: Math.round(data.wind.speed * 2.237), 
          icon: getWeatherIcon(weatherCode, isDay()),
          location: locationName
        };
        
        setWeatherForecast({
          current: currentWeatherData,
          forecast: generateSevenDayForecast(currentWeatherData)
        });
      } else {
        const simulatedWeather = getSimulatedWeather(latitude, longitude);
        const currentWeatherData = {
          ...simulatedWeather,
          location: locationName
        };
        setWeatherForecast({
          current: currentWeatherData,
          forecast: generateSevenDayForecast(currentWeatherData)
        });
      }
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
        forecast: generateSevenDayForecast(fallbackWeather)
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

  const generateSevenDayForecast = (currentWeather: WeatherData): DailyForecast[] => {
    const forecast: DailyForecast[] = [];
    const today = new Date();
    
    for (let i = 1; i <= 7; i++) {
      const forecastDate = new Date(today);
      forecastDate.setDate(today.getDate() + i);
      
      // Simulate weather variations
      const tempVariation = (Math.random() - 0.5) * 8; // ±4°C variation
      const baseTemp = currentWeather.temperature + tempVariation;
      const minTemp = Math.round(baseTemp - 2 - Math.random() * 3);
      const maxTemp = Math.round(baseTemp + 2 + Math.random() * 3);
      
      // Simulate different weather conditions
      const weatherTypes = ['clear', 'partly-cloudy', 'cloudy', 'rain', 'drizzle'];
      const randomWeatherType = weatherTypes[Math.floor(Math.random() * weatherTypes.length)];
      
      forecast.push({
        date: forecastDate.toISOString().split('T')[0],
        temperature: { min: minTemp, max: maxTemp },
        description: getWeatherDescription(randomWeatherType, maxTemp).split(' and ')[0], // Remove temperature qualifier
        icon: getWeatherIcon(randomWeatherType, true),
        humidity: Math.round(currentWeather.humidity + (Math.random() - 0.5) * 20),
        precipitation: randomWeatherType.includes('rain') ? Math.random() * 10 : Math.random() * 2,
        windSpeed: Math.round(currentWeather.windSpeed + (Math.random() - 0.5) * 10)
      });
    }
    
    return forecast;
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
          
          <TouchableOpacity style={styles.refreshButton} onPress={fetchWeatherData}>
            <Ionicons name="refresh" size={16} color="#4CAF50" />
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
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
                <View key={index} style={styles.forecastCard}>
                  <Text style={styles.forecastDay}>{dayName}</Text>
                  <Text style={styles.forecastDate}>{dayMonth}</Text>
                  <Text style={styles.forecastIcon}>{day.icon}</Text>
                  <View style={styles.forecastTemps}>
                    <Text style={styles.forecastMaxTemp}>{day.temperature.max}°</Text>
                    <Text style={styles.forecastMinTemp}>{day.temperature.min}°</Text>
                  </View>
                  <Text style={styles.forecastDesc}>{day.description}</Text>
                  <View style={styles.forecastStats}>
                    <Text style={styles.forecastStat}>{day.humidity}%</Text>
                    <Text style={styles.forecastStat}>{day.precipitation.toFixed(1)}mm</Text>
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

        <View style={{ height: 100 }} />
      </ScrollView>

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
          onPress={() => {
            if (!alertAction) {
              hideAlert();
            }
          }}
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
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 15,
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: 'rgba(76, 175, 80, 0.1)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  refreshText: {
    fontSize: 14,
    color: '#4CAF50',
    marginLeft: 5,
    fontWeight: '500',
  },
  // 7-Day Forecast Styles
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
    marginBottom: 15,
  },
  forecastScroll: {
    paddingVertical: 5,
  },
  forecastCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 15,
    marginRight: 12,
    width: 120,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  forecastDay: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  forecastDate: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  forecastIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  forecastTemps: {
    alignItems: 'center',
    marginBottom: 6,
  },
  forecastMaxTemp: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  forecastMinTemp: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  forecastDesc: {
    fontSize: 10,
    color: '#888',
    textAlign: 'center',
    marginBottom: 6,
  },
  forecastStats: {
    alignItems: 'center',
  },
  forecastStat: {
    fontSize: 10,
    color: '#4CAF50',
    fontWeight: '500',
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


