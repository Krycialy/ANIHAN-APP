import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';

interface Municipality {
  id: string;
  name: string;
  image: string;
}

export default function MunicipalitiesScreen() {
  const getLocationImage = (imageName: string) => {
    const images: { [key: string]: any } = {
      'balayan': require('../assets/images/municipalities/balayan.png'),
      'calaca': require('../assets/images/municipalities/calaca.png'),
      'calatagan': require('../assets/images/municipalities/calatagan.jpg'),
      'lemery': require('../assets/images/municipalities/lemery.png'),
      'lian': require('../assets/images/municipalities/lian.png'),
      'nasugbu': require('../assets/images/municipalities/nasugbu.png'),
      'taal': require('../assets/images/municipalities/taal.jpg'),
      'tuy': require('../assets/images/municipalities/tuy.png'),
      'bauan': require('../assets/images/municipalities/bauan.png'),
      'lobo': require('../assets/images/municipalities/lobo.png'),
      'mabini': require('../assets/images/municipalities/mabini.png'),
      'sanluis': require('../assets/images/municipalities/sanluis.png'),
      'sanpascual': require('../assets/images/municipalities/sanpascual.png'),
      'tingloy': require('../assets/images/municipalities/tingloy.png'),
      'tanauan-city': require('../assets/images/municipalities/tanauan.png'),
      'agoncillo': require('../assets/images/municipalities/agoncillo.png'),
      'alitagtag': require('../assets/images/municipalities/alitagtag.png'),
      'balete': require('../assets/images/municipalities/balete.png'),
      'cuenca': require('../assets/images/municipalities/cuenca.png'),
      'laurel': require('../assets/images/municipalities/laurel.png'),
      'malvar': require('../assets/images/municipalities/malvar.png'),
      'mataasnakahoy': require('../assets/images/municipalities/mataasnakahoy.jpg'),
      'sannicolas': require('../assets/images/municipalities/sannicolas.png'),
      'staterisita': require('../assets/images/municipalities/staterisita.png'),
      'santo-tomas': require('../assets/images/municipalities/stotomas.png'),
      'talisay': require('../assets/images/municipalities/talisay.png'),
      'ibaan': require('../assets/images/municipalities/ibaan.png'),
      'padregarcia': require('../assets/images/municipalities/padregarcia.png'),
      'rosario': require('../assets/images/municipalities/rosario.png'),
      'sanjose': require('../assets/images/municipalities/sanjose.png'),
      'sanjuan': require('../assets/images/municipalities/sanjuan.png'),
      'taysan': require('../assets/images/municipalities/taysan.jpg'),
      'batangas-city': require('../assets/images/municipalities/officeseal.jpg'),
      'lipa-city': require('../assets/images/municipalities/lipa.png'),
    };
    return images[imageName] || require('../assets/images/municipalities/agoncillo.png');
  };

  const [municipalities] = useState<Municipality[]>([
    { id: '1', name: 'Santo Tomas\nCity', image: 'santo-tomas' },
    { id: '2', name: 'Batangas City', image: 'batangas-city' },
    { id: '3', name: 'Malvar', image: 'malvar' },
    { id: '4', name: 'Tuy', image: 'tuy' },
    { id: '5', name: 'Balayan', image: 'balayan' },
    { id: '6', name: 'Calatagan', image: 'calatagan' },
    { id: '7', name: 'Lemery', image: 'lemery' },
    { id: '8', name: 'Lian', image: 'lian' },
    { id: '9', name: 'Nasugbu', image: 'nasugbu' },
    { id: '10', name: 'Taal', image: 'taal' },
    { id: '11', name: 'Bauan', image: 'bauan' },
    { id: '12', name: 'Lobo', image: 'lobo' },
    { id: '13', name: 'Mabini', image: 'mabini' },
    { id: '14', name: 'San Luis', image: 'sanluis' },
    { id: '15', name: 'San Pascual', image: 'sanpascual' },
    { id: '16', name: 'Tingloy', image: 'tingloy' },
    { id: '17', name: 'Tanauan City', image: 'tanauan-city' },
    { id: '18', name: 'Agoncillo', image: 'agoncillo' },
    { id: '19', name: 'Alitagtag', image: 'alitagtag' },
    { id: '20', name: 'Balete', image: 'balete' },
    { id: '21', name: 'Cuenca', image: 'cuenca' },
    { id: '22', name: 'Laurel', image: 'laurel' },
    { id: '23', name: 'Mataas na Kahoy', image: 'mataasnakahoy' },
    { id: '24', name: 'San Nicolas', image: 'sannicolas' },
    { id: '25', name: 'Sta. Teresita', image: 'staterisita' },
    { id: '26', name: 'Talisay', image: 'talisay' },
    { id: '27', name: 'Ibaan', image: 'ibaan' },
    { id: '28', name: 'Padre Garcia', image: 'padregarcia' },
    { id: '29', name: 'Rosario', image: 'rosario' },
    { id: '30', name: 'San Jose', image: 'sanjose' },
    { id: '31', name: 'San Juan', image: 'sanjuan' },
    { id: '32', name: 'Taysan', image: 'taysan' },
    { id: '33', name: 'Lipa City', image: 'lipa-city' },
    { id: '34', name: 'Calaca City', image: 'calaca' },
  ]);

  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const filteredMunicipalities = municipalities.filter(municipality =>
    municipality.name.toLowerCase().replace('\n', ' ').includes(searchQuery.toLowerCase())
  );

  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
  }, [navigation]);

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Municipality/City" 
        showBackButton={true}
        onBackPress={() => router.push('/home')}
        backgroundColor="#4CAF50"
        textColor="#fff"
      />
      
      <View style={styles.searchContainer}>
        <FontAwesome5 name="search" size={16} color="#999" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search"
          placeholderTextColor="#999"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.municipalitiesGrid}>
          {filteredMunicipalities.map((municipality) => (
            <TouchableOpacity 
              key={municipality.id} 
              style={styles.municipalityCard}
              onPress={() => {
                console.log('Municipality clicked:', municipality.name);
      
                router.push(`/map?municipality=${municipality.image}`);
              }}
            >
              <View style={styles.municipalityImageContainer}>
                <Image 
                  source={getLocationImage(municipality.image)}
                  style={styles.municipalityImage}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.municipalityName}>{municipality.name}</Text>
            </TouchableOpacity>
          ))}
          
          {filteredMunicipalities.length === 0 && searchQuery.length > 0 && (
            <View style={styles.noResultsContainer}>
              <Text style={styles.noResultsText}>No municipalities found matching "{searchQuery}"</Text>
            </View>
          )}
        </View>
        <View style={{ height: 100 }} />
      </ScrollView>

      <BottomNavigation activeTab="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  searchContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginVertical: 15,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  municipalitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  municipalityCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  municipalityImageContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    overflow: 'hidden',
  },
  municipalityImage: {
    width: 75,
    height: 75,
    borderRadius: 37.5,
  },
  municipalityName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    lineHeight: 18,
  },
  noResultsContainer: {
    width: '100%',
    alignItems: 'center',
    marginTop: 40,
    paddingHorizontal: 20,
  },
  noResultsText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
