import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import AppHeader from '../components/AppHeader';
import {
  fetchWeatherData as fetchWeatherFromService,
  WeatherForecast
} from '../lib/weatherService';

interface CropRecommendation {
  id: string;
  name: string;
  color: string;
  plantingMonths: number[];
  season: string;
  description: string;
  growthPeriod: string;
  expectedYield: string;
  soilType: string;
  waterRequirement: string;
  temperature: { min: number; max: number };
  advantages: string[];
}

export default function CropRecommendationsScreen() {
  const navigation = useNavigation();
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedSeason, setSelectedSeason] = useState<string>('all');
  const [weatherForecast, setWeatherForecast] = useState<WeatherForecast | null>(null);
  const [isLoadingWeather, setIsLoadingWeather] = useState(true);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
      });
    }
  }, [navigation]);

  useEffect(() => {
    fetchWeatherData();
  }, []);

  const fetchWeatherData = async () => {
    try {
      setIsLoadingWeather(true);
      
      const forecast = await fetchWeatherFromService();
      setWeatherForecast(forecast);

    } catch (error) {
      console.error('Weather fetch error:', error);
      
      // Fallback weather data - use the shared service fallback
      const fallbackForecast = await fetchWeatherFromService();
      setWeatherForecast(fallbackForecast);
    } finally {
      setIsLoadingWeather(false);
    }
  };

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const seasons = [
    { id: 'all', name: 'All Seasons', icon: 'calendar' },
    { id: 'dry', name: 'Dry Season', icon: 'sunny' },
    { id: 'wet', name: 'Wet Season', icon: 'rainy' },
    { id: 'cool-dry', name: 'Cool Dry', icon: 'partly-sunny' }
  ];

  const cropData: CropRecommendation[] = [
    // Fruit Crops
    {
      id: '1',
      name: 'Mango (Carabao)',
      color: '#FFB347',
      plantingMonths: [3, 4, 5], // Apr-Jun
      season: 'wet',
      description: 'Premium variety mango, highly valued for export quality',
      growthPeriod: '3-5 years to bear fruit',
      expectedYield: '50-100 fruits/tree',
      soilType: 'Well-drained, deep loamy soil',
      waterRequirement: 'Medium (800-1200mm)',
      temperature: { min: 24, max: 35 },
      advantages: ['High export value', 'Premium quality', 'Long-term income']
    },
    {
      id: '2',
      name: 'Mango (Piko)',
      color: '#FFA500',
      plantingMonths: [3, 4, 5], // Apr-Jun
      season: 'wet',
      description: 'Local mango variety, excellent for domestic market',
      growthPeriod: '3-4 years to bear fruit',
      expectedYield: '80-150 fruits/tree',
      soilType: 'Well-drained, sandy loam',
      waterRequirement: 'Medium (700-1000mm)',
      temperature: { min: 22, max: 33 },
      advantages: ['Hardy variety', 'Good local demand', 'Disease resistant']
    },
    {
      id: '3',
      name: 'Papaya',
      color: '#FF8C00',
      plantingMonths: [2, 3, 4, 8, 9, 10], // Mar-May, Sep-Nov
      season: 'all',
      description: 'Fast-growing fruit crop with year-round production',
      growthPeriod: '6-12 months',
      expectedYield: '30-50 kg/plant/year',
      soilType: 'Well-drained, fertile soil',
      waterRequirement: 'Medium (1000-1500mm)',
      temperature: { min: 20, max: 33 },
      advantages: ['Fast production', 'Year-round harvest', 'High nutrition']
    },
    {
      id: '4',
      name: 'Pineapple',
      color: '#FFD700',
      plantingMonths: [4, 5, 6, 7, 8], // May-Sep
      season: 'wet',
      description: 'High-value tropical fruit with excellent export potential',
      growthPeriod: '18-24 months',
      expectedYield: '1 fruit/plant (1-3 kg)',
      soilType: 'Well-drained, acidic soil',
      waterRequirement: 'Medium (1000-1500mm)',
      temperature: { min: 23, max: 32 },
      advantages: ['Export crop', 'Processing potential', 'Long shelf life']
    },
    {
      id: '5',
      name: 'Calamansi',
      color: '#32CD32',
      plantingMonths: [4, 5, 6, 9, 10], // May-Jul, Oct-Nov
      season: 'wet',
      description: 'Native citrus fruit with high local and export demand',
      growthPeriod: '2-3 years to bear fruit',
      expectedYield: '40-80 kg/tree/year',
      soilType: 'Well-drained, slightly acidic',
      waterRequirement: 'Medium (1200-1800mm)',
      temperature: { min: 20, max: 35 },
      advantages: ['High demand', 'Processing value', 'Vitamin C rich']
    },
    {
      id: '6',
      name: 'Watermelon',
      color: '#FF6B6B',
      plantingMonths: [0, 1, 2, 11], // Jan-Mar, Dec
      season: 'dry',
      description: 'Popular summer fruit crop with good market demand',
      growthPeriod: '90-120 days',
      expectedYield: '20-40 tons/hectare',
      soilType: 'Sandy loam, well-drained',
      waterRequirement: 'High (500-800mm)',
      temperature: { min: 18, max: 35 },
      advantages: ['Quick returns', 'High demand in summer', 'Good profit margins']
    },

    // Leafy & Lowland Vegetables
    {
      id: '7',
      name: 'Ampalaya (Bitter Gourd)',
      color: '#228B22',
      plantingMonths: [2, 3, 4, 8, 9, 10], // Mar-May, Sep-Nov
      season: 'all',
      description: 'Medicinal vegetable with high nutritional value',
      growthPeriod: '55-65 days',
      expectedYield: '8-15 tons/hectare',
      soilType: 'Well-drained, organic-rich',
      waterRequirement: 'Medium (600-800mm)',
      temperature: { min: 20, max: 35 },
      advantages: ['Health benefits', 'Good market price', 'Medicinal value']
    },
    {
      id: '8',
      name: 'Eggplant',
      color: '#8A2BE2',
      plantingMonths: [2, 3, 4, 8, 9, 10], // Mar-May, Sep-Nov
      season: 'all',
      description: 'Versatile vegetable crop with year-round production',
      growthPeriod: '80-100 days',
      expectedYield: '15-25 tons/hectare',
      soilType: 'Well-drained loamy soil',
      waterRequirement: 'Medium (500-700mm)',
      temperature: { min: 20, max: 35 },
      advantages: ['Year-round production', 'Disease resistant', 'Good market demand']
    },
    {
      id: '9',
      name: 'Okra',
      color: '#90EE90',
      plantingMonths: [2, 3, 4, 5, 8, 9], // Mar-Jun, Sep-Oct
      season: 'all',
      description: 'Heat-tolerant vegetable with continuous harvest',
      growthPeriod: '50-65 days',
      expectedYield: '8-12 tons/hectare',
      soilType: 'Well-drained fertile soil',
      waterRequirement: 'Medium (500-700mm)',
      temperature: { min: 22, max: 40 },
      advantages: ['Heat tolerant', 'Continuous harvest', 'Export potential']
    },
    {
      id: '10',
      name: 'Sitao (String Beans)',
      color: '#32CD32',
      plantingMonths: [0, 1, 2, 10, 11], // Jan-Mar, Nov-Dec
      season: 'cool-dry',
      description: 'Popular legume vegetable with good market demand',
      growthPeriod: '45-60 days',
      expectedYield: '6-10 tons/hectare',
      soilType: 'Well-drained, fertile soil',
      waterRequirement: 'Medium (400-600mm)',
      temperature: { min: 18, max: 32 },
      advantages: ['Quick harvest', 'Nitrogen-fixing', 'Good price']
    },
    {
      id: '11',
      name: 'Tomato',
      color: '#FF6347',
      plantingMonths: [10, 11, 0, 1], // Nov-Feb
      season: 'cool-dry',
      description: 'High-value vegetable crop best grown in cooler months',
      growthPeriod: '75-90 days',
      expectedYield: '20-30 tons/hectare',
      soilType: 'Well-drained, organic-rich',
      waterRequirement: 'Medium (400-600mm)',
      temperature: { min: 18, max: 30 },
      advantages: ['High market price', 'Continuous harvest', 'Processing potential']
    },
    {
      id: '12',
      name: 'Pechay',
      color: '#32CD32',
      plantingMonths: [0, 1, 2, 10, 11], // Jan-Mar, Nov-Dec
      season: 'cool-dry',
      description: 'Fast-growing leafy vegetable for cooler seasons',
      growthPeriod: '25-35 days',
      expectedYield: '8-12 tons/hectare',
      soilType: 'Fertile, well-drained soil',
      waterRequirement: 'Medium (300-500mm)',
      temperature: { min: 15, max: 28 },
      advantages: ['Very fast harvest', 'High nutrition', 'Good for succession planting']
    },
    {
      id: '13',
      name: 'Malunggay',
      color: '#228B22',
      plantingMonths: [3, 4, 5, 6, 7, 8], // Apr-Sep
      season: 'wet',
      description: 'Superfood tree crop with multiple uses and health benefits',
      growthPeriod: '6-8 months to harvest leaves',
      expectedYield: '4-6 tons leaves/hectare/year',
      soilType: 'Well-drained, any soil type',
      waterRequirement: 'Low to medium (500-800mm)',
      temperature: { min: 22, max: 40 },
      advantages: ['Superfood status', 'Drought tolerant', 'Multiple products']
    },
    {
      id: '14',
      name: 'Lettuce',
      color: '#90EE90',
      plantingMonths: [0, 1, 2, 11], // Jan-Mar, Dec
      season: 'cool-dry',
      description: 'Cool season crop for highland and controlled environments',
      growthPeriod: '45-65 days',
      expectedYield: '15-20 tons/hectare',
      soilType: 'Well-drained, organic-rich',
      waterRequirement: 'High (frequent irrigation)',
      temperature: { min: 15, max: 25 },
      advantages: ['High value crop', 'Restaurant demand', 'Hydroponic potential']
    },

    // Cucurbits & Other Vegetables  
    {
      id: '15',
      name: 'Cucumber',
      color: '#32CD32',
      plantingMonths: [0, 1, 2, 10, 11], // Jan-Mar, Nov-Dec
      season: 'dry',
      description: 'Popular salad crop with good market demand',
      growthPeriod: '50-70 days',
      expectedYield: '10-20 tons/hectare',
      soilType: 'Well-drained, fertile soil',
      waterRequirement: 'Medium (400-600mm)',
      temperature: { min: 18, max: 32 },
      advantages: ['Quick harvest', 'Good market demand', 'Succession planting possible']
    },
    {
      id: '16',
      name: 'Patola (Sponge Gourd)',
      color: '#90EE90',
      plantingMonths: [3, 4, 5, 8, 9], // Apr-Jun, Sep-Oct
      season: 'all',
      description: 'Traditional Filipino vegetable with dual use potential',
      growthPeriod: '90-120 days',
      expectedYield: '8-15 tons/hectare',
      soilType: 'Well-drained, organic matter rich',
      waterRequirement: 'Medium (600-800mm)',
      temperature: { min: 20, max: 35 },
      advantages: ['Dual purpose (food & fiber)', 'Traditional crop', 'Good local demand']
    },
    {
      id: '17',
      name: 'Sweet Potato',
      color: '#FF8C00',
      plantingMonths: [0, 1, 2, 10, 11], // Jan-Mar, Nov-Dec
      season: 'dry',
      description: 'Drought-tolerant root crop with multiple uses',
      growthPeriod: '90-120 days',
      expectedYield: '8-12 tons/hectare',
      soilType: 'Sandy loam, well-drained',
      waterRequirement: 'Low to medium (400-600mm)',
      temperature: { min: 20, max: 30 },
      advantages: ['Drought resistant', 'Nutritious', 'Value-added products']
    },
    {
      id: '18',
      name: 'Gabi (Taro)',
      color: '#8FBC8F',
      plantingMonths: [4, 5, 6, 7], // May-Aug
      season: 'wet',
      description: 'Traditional root crop that thrives in wet conditions',
      growthPeriod: '8-12 months',
      expectedYield: '15-25 tons/hectare',
      soilType: 'Clay loam, water-retentive',
      waterRequirement: 'High (1200-2000mm)',
      temperature: { min: 21, max: 35 },
      advantages: ['Flood tolerant', 'Traditional food', 'Export potential']
    },
    {
      id: '19',
      name: 'Bell Pepper',
      color: '#FF6B35',
      plantingMonths: [0, 1, 2, 11], // Jan-Mar, Dec
      season: 'cool-dry',
      description: 'High-value vegetable crop for cool season production',
      growthPeriod: '75-90 days',
      expectedYield: '12-20 tons/hectare',
      soilType: 'Well-drained, organic-rich',
      waterRequirement: 'Medium (500-700mm)',
      temperature: { min: 16, max: 28 },
      advantages: ['High market price', 'Export potential', 'Good storage life']
    },
    {
      id: '20',
      name: 'Onion',
      color: '#DDA0DD',
      plantingMonths: [0, 1, 2, 11], // Jan-Mar, Dec
      season: 'dry',
      description: 'Essential cooking ingredient with stable market demand',
      growthPeriod: '90-120 days',
      expectedYield: '15-25 tons/hectare',
      soilType: 'Well-drained, sandy loam',
      waterRequirement: 'Medium (400-600mm)',
      temperature: { min: 15, max: 30 },
      advantages: ['Stable demand', 'Good storage life', 'Essential ingredient']
    },

    // Legumes
    {
      id: '21',
      name: 'Baguio Beans',
      color: '#228B22',
      plantingMonths: [0, 1, 2, 11], // Jan-Mar, Dec
      season: 'cool-dry',
      description: 'Cool season beans with premium market value',
      growthPeriod: '60-80 days',
      expectedYield: '4-8 tons/hectare',
      soilType: 'Well-drained, cool highland soil',
      waterRequirement: 'Medium (500-700mm)',
      temperature: { min: 12, max: 25 },
      advantages: ['Premium price', 'Cool season crop', 'Nitrogen-fixing']
    },
    {
      id: '22',
      name: 'Peanut',
      color: '#DEB887',
      plantingMonths: [0, 1, 2, 11], // Jan-Mar, Dec
      season: 'dry',
      description: 'Oil-rich legume crop suitable for dry season planting',
      growthPeriod: '90-120 days',
      expectedYield: '1.5-3 tons/hectare',
      soilType: 'Sandy loam, well-drained',
      waterRequirement: 'Low to medium (400-600mm)',
      temperature: { min: 20, max: 35 },
      advantages: ['Oil content', 'Protein rich', 'Soil improvement', 'Multiple uses']
    },
    {
      id: '23',
      name: 'Snap Beans',
      color: '#32CD32',
      plantingMonths: [0, 1, 2, 10, 11], // Jan-Mar, Nov-Dec
      season: 'cool-dry',
      description: 'Premium vegetable beans for fresh market',
      growthPeriod: '50-70 days',
      expectedYield: '8-12 tons/hectare',
      soilType: 'Well-drained, fertile soil',
      waterRequirement: 'Medium (400-600mm)',
      temperature: { min: 16, max: 28 },
      advantages: ['Premium market', 'Quick harvest', 'Export potential']
    }
  ];

  const getSeasonFromMonth = (month: number): string => {
    // Philippine seasons: Dry (Dec-May), Wet (Jun-Nov)
    if (month >= 11 || month <= 4) {
      if (month >= 0 && month <= 2) return 'cool-dry'; // Jan-Mar (cooler)
      return 'dry';
    }
    return 'wet';
  };

  const getFilteredCrops = (): CropRecommendation[] => {
    return cropData.filter(crop => {
      const monthMatch = crop.plantingMonths.includes(selectedMonth);
      const seasonMatch = selectedSeason === 'all' || crop.season === selectedSeason || crop.season === 'all';
      
      // Weather forecast matching - use average temperature from forecast
      let tempMatch = true;
      if (weatherForecast && weatherForecast.forecast.length > 0) {
        const avgTemp = weatherForecast.forecast.reduce((sum, day) => 
          sum + (day.temperature.min + day.temperature.max) / 2, 0) / weatherForecast.forecast.length;
        tempMatch = avgTemp >= crop.temperature.min && avgTemp <= crop.temperature.max;
      }
      
      return monthMatch && seasonMatch && tempMatch;
    }).sort((a, b) => {
      // Prioritize crops that match forecast conditions better
      if (!weatherForecast || weatherForecast.forecast.length === 0) return 0;
      
      const avgTemp = weatherForecast.forecast.reduce((sum, day) => 
        sum + (day.temperature.min + day.temperature.max) / 2, 0) / weatherForecast.forecast.length;
      
      const aScore = Math.abs(avgTemp - ((a.temperature.min + a.temperature.max) / 2));
      const bScore = Math.abs(avgTemp - ((b.temperature.min + b.temperature.max) / 2));
      return aScore - bScore;
    });
  };

  const getCurrentSeasonInfo = () => {
    const currentSeason = getSeasonFromMonth(selectedMonth);
    const seasonInfo = {
      'dry': { name: 'Dry Season', description: 'Lower rainfall, ideal for drought-tolerant crops', color: '#FFB347' },
      'wet': { name: 'Wet Season', description: 'High rainfall, perfect for water-loving crops', color: '#87CEEB' },
      'cool-dry': { name: 'Cool Dry Season', description: 'Cooler temperatures, ideal for temperate crops', color: '#98D8E8' },
      'all': { name: 'All Seasons', description: 'Suitable for year-round cultivation', color: '#90EE90' }
    };
    return seasonInfo[currentSeason as keyof typeof seasonInfo];
  };

  const filteredCrops = getFilteredCrops();
  const currentSeasonInfo = getCurrentSeasonInfo();

  return (
    <View style={styles.container}>
      <AppHeader
        title="Crop Recommendations"
        onBackPress={() => router.back()}
        backgroundColor="#4CAF50"
        textColor="#fff"
      />
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Current Season Info */}
        <View style={[styles.seasonCard, { backgroundColor: currentSeasonInfo.color + '20' }]}>
          <View style={styles.seasonHeader}>
            <FontAwesome5 name="calendar-alt" size={20} color={currentSeasonInfo.color} />
            <Text style={[styles.seasonTitle, { color: currentSeasonInfo.color }]}>
              {currentSeasonInfo.name}
            </Text>
          </View>
          <Text style={styles.seasonDescription}>{currentSeasonInfo.description}</Text>
        </View>

        {/* Month Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.filterTitle}>Select Month</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.monthScroll}>
            {months.map((month, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.monthChip,
                  selectedMonth === index && styles.selectedMonthChip
                ]}
                onPress={() => setSelectedMonth(index)}
              >
                <Text style={[
                  styles.monthText,
                  selectedMonth === index && styles.selectedMonthText
                ]}>
                  {month}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Season Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.filterTitle}>Filter by Season</Text>
          <View style={styles.seasonFilters}>
            {seasons.map((season) => (
              <TouchableOpacity
                key={season.id}
                style={[
                  styles.seasonChip,
                  selectedSeason === season.id && styles.selectedSeasonChip
                ]}
                onPress={() => setSelectedSeason(season.id)}
              >
                <Ionicons 
                  name={season.icon as any} 
                  size={16} 
                  color={selectedSeason === season.id ? '#FFF' : '#4CAF50'} 
                />
                <Text style={[
                  styles.seasonText,
                  selectedSeason === season.id && styles.selectedSeasonText
                ]}>
                  {season.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>



        {/* Recommendations */}
        <View style={styles.recommendationsSection}>
          <Text style={styles.recommendationsTitle}>
            Recommended Crops for {months[selectedMonth]}
          </Text>
          <Text style={styles.recommendationsSubtitle}>
            {filteredCrops.length} crop{filteredCrops.length !== 1 ? 's' : ''} suitable for forecast conditions
          </Text>
          {weatherForecast && (
            <Text style={styles.forecastNote}>
              Based on 7-day weather forecast from your location
            </Text>
          )}

          {filteredCrops.length === 0 ? (
            <View style={styles.noCropsContainer}>
              <FontAwesome5 name="seedling" size={48} color="#ccc" />
              <Text style={styles.noCropsText}>No crops recommended for selected filters</Text>
              <Text style={styles.noCropsSubtext}>Try adjusting the month or season selection</Text>
            </View>
          ) : (
            <View style={styles.cropsGrid}>
              {filteredCrops.map((crop) => (
                <View key={crop.id} style={styles.cropCard}>
                  <View style={[styles.cropHeader, { backgroundColor: crop.color + '20' }]}>
                    <View style={styles.cropTitleContainer}>
                      <Text style={styles.cropName}>{crop.name}</Text>
                      <Text style={styles.cropSeason}>{crop.season.replace('-', ' ').toUpperCase()}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.cropContent}>
                    <Text style={styles.cropDescription}>{crop.description}</Text>
                    
                    <View style={styles.cropDetails}>
                      <View style={styles.detailRow}>
                        <Ionicons name="time" size={14} color="#666" />
                        <Text style={styles.detailText}>{crop.growthPeriod}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <FontAwesome5 name="chart-bar" size={14} color="#666" />
                        <Text style={styles.detailText}>{crop.expectedYield}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Ionicons name="thermometer" size={14} color="#666" />
                        <Text style={styles.detailText}>
                          {crop.temperature.min}°C - {crop.temperature.max}°C
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Ionicons name="water" size={14} color="#666" />
                        <Text style={styles.detailText}>{crop.waterRequirement}</Text>
                      </View>
                    </View>

                    <View style={styles.advantagesSection}>
                      <Text style={styles.advantagesTitle}>Key Benefits:</Text>
                      {crop.advantages.map((advantage, index) => (
                        <View key={index} style={styles.advantageItem}>
                          <FontAwesome5 name="check-circle" size={12} color="#4CAF50" />
                          <Text style={styles.advantageText}>{advantage}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    flex: 1,
  },
  seasonCard: {
    margin: 20,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  seasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  seasonTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  seasonDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  filterSection: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  filterTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  monthScroll: {
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  monthChip: {
    backgroundColor: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  selectedMonthChip: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  monthText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  selectedMonthText: {
    color: '#fff',
    fontWeight: '600',
  },
  seasonFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  seasonChip: {
    backgroundColor: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  selectedSeasonChip: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  seasonText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  selectedSeasonText: {
    color: '#fff',
    fontWeight: '600',
  },
  weatherHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  refreshButton: {
    padding: 4,
    backgroundColor: 'white',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  weatherTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  recommendationsSection: {
    marginHorizontal: 20,
  },
  recommendationsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  recommendationsSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  forecastNote: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
    marginBottom: 16,
  },
  noCropsContainer: {
    backgroundColor: '#fff',
    padding: 40,
    borderRadius: 12,
    alignItems: 'center',
  },
  noCropsText: {
    fontSize: 16,
    color: '#999',
    fontWeight: '600',
    marginTop: 12,
  },
  noCropsSubtext: {
    fontSize: 14,
    color: '#ccc',
    marginTop: 4,
  },
  cropsGrid: {
    gap: 16,
  },
  cropCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cropHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  cropTitleContainer: {
    flex: 1,
  },
  cropName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  cropSeason: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
    marginTop: 2,
  },
  cropContent: {
    padding: 16,
    paddingTop: 0,
  },
  cropDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 16,
  },
  cropDetails: {
    gap: 8,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 13,
    color: '#666',
    flex: 1,
  },
  advantagesSection: {
    gap: 6,
  },
  advantagesTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  advantageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  advantageText: {
    fontSize: 12,
    color: '#666',
    flex: 1,
  },

});
