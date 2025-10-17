import * as Location from 'expo-location';

export interface WeatherCondition {
  avgTemp: number;
  rainfall: number;
  humidity: number;
  windSpeed: number;
  description: string;
  icon: string;
}

export interface WeatherData {
  temperature: number;
  description: string;
  humidity: number;
  precipitation: number;
  windSpeed: number;
  icon: string;
  location: string;
}

export interface DailyForecast {
  date: string;
  temperature: { min: number; max: number };
  description: string;
  icon: string;
  humidity: number;
  precipitation: number;
  windSpeed: number;
}

export interface WeatherForecast {
  current: WeatherData;
  forecast: DailyForecast[];
}

export const isDay = (): boolean => {
  const hour = new Date().getHours();
  return hour >= 6 && hour < 18;
};

export const getWeatherIcon = (weatherCode: string, isDayTime: boolean = true): string => {
  const weatherIcons: { [key: string]: string } = {
    'clear': isDayTime ? '☀️' : '🌙',
    'partly-cloudy': isDayTime ? '⛅' : '☁️',
    'cloudy': '☁️',
    'overcast': '☁️',
    'rain': '🌧️',
    'heavy-rain': '⛈️',
    'snow': '❄️',
    'fog': '🌫️',
    'thunderstorm': '⛈️',
    'drizzle': '🌦️'
  };
  return weatherIcons[weatherCode] || (isDayTime ? '☀️' : '🌙');
};

export const getWeatherDescription = (weatherCode: string, temp: number): string => {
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

export const getSimulatedWeather = (lat: number, lon: number): WeatherData => {
  const hour = new Date().getHours();
  const month = new Date().getMonth();
  
  const isRainySeason = month >= 5 && month <= 10; 
  const baseTemp = 28 + Math.sin((hour - 6) / 12 * Math.PI) * 4; 
  
  const temperature = Math.round(baseTemp + (Math.random() - 0.5) * 4);
  const description = isRainySeason ? 'Warm and humid with possible rain' : 'Warm and sunny tropical weather';
  const humidity = Math.round(75 + Math.random() * 15);
  const precipitation = isRainySeason ? Math.random() * 10 : Math.random() * 2;
  const windSpeed = Math.round(8 + Math.random() * 7);
  const icon = isRainySeason ? '🌦️' : (isDay() ? '☀️' : '🌙');
  
  return {
    temperature,
    description,
    humidity,
    precipitation,
    windSpeed,
    icon,
    location: 'Current location'
  };
};

export const convertToWeatherCondition = (weatherData: WeatherData): WeatherCondition => {
  return {
    avgTemp: weatherData.temperature,
    rainfall: weatherData.precipitation,
    humidity: weatherData.humidity,
    windSpeed: weatherData.windSpeed,
    description: weatherData.description,
    icon: weatherData.icon
  };
};

export const generateSevenDayForecast = (lat: number, lon: number): DailyForecast[] => {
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

export const fetchWeatherData = async (): Promise<WeatherForecast> => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    
    if (status !== 'granted') {
      // Use fallback weather data if permission denied
      const fallbackWeather = getSimulatedWeather(14.2456, 121.0317); // Batangas coordinates
      fallbackWeather.location = 'Batangas, Philippines';
      
      return {
        current: fallbackWeather,
        forecast: generateSevenDayForecast(14.2456, 121.0317)
      };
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

    const weatherData = getSimulatedWeather(latitude, longitude);
    weatherData.location = locationName;
    
    const forecastData = generateSevenDayForecast(latitude, longitude);
    
    return {
      current: weatherData,
      forecast: forecastData
    };

  } catch (error) {
    console.error('Weather fetch error:', error);
    
    // Fallback weather data for Philippines/tropical climate
    const fallbackWeather = getSimulatedWeather(14.2456, 121.0317);
    fallbackWeather.location = 'Batangas, Philippines';
    
    return {
      current: fallbackWeather,
      forecast: generateSevenDayForecast(14.2456, 121.0317)
    };
  }
};