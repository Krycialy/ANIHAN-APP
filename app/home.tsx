import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

interface Location {
  id: string;
  name: string;
  image: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface Product {
  id: string;
  name: string;
  image: string;
  isFavorite: boolean;
  category?: string;
}

export default function HomeScreen() {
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

  const [locations] = useState<Location[]>([
    { id: '1', name: 'Balayan', image: 'balayan' },
    { id: '2', name: 'Calaca City', image: 'calaca' },
    { id: '3', name: 'Calatagan', image: 'calatagan' },
    { id: '4', name: 'Lemery', image: 'lemery' },
    { id: '5', name: 'Lian', image: 'lian' },
    { id: '6', name: 'Nasugbu', image: 'nasugbu' },
    { id: '7', name: 'Taal', image: 'taal' },
    { id: '8', name: 'Tuy', image: 'tuy' },
    { id: '9', name: 'Bauan', image: 'bauan' },
    { id: '10', name: 'Lobo', image: 'lobo' },
    { id: '11', name: 'Mabini', image: 'mabini' },
    { id: '12', name: 'San Luis', image: 'sanluis' },
    { id: '13', name: 'San Pascual', image: 'sanpascual' },
    { id: '14', name: 'Tingloy', image: 'tingloy' },
    { id: '15', name: 'Tanauan City', image: 'tanauan-city' },
    { id: '16', name: 'Agoncillo', image: 'agoncillo' },
    { id: '17', name: 'Alitagtag', image: 'alitagtag' },
    { id: '18', name: 'Balete', image: 'balete' },
    { id: '19', name: 'Cuenca', image: 'cuenca' },
    { id: '20', name: 'Laurel', image: 'laurel' },
    { id: '21', name: 'Malvar', image: 'malvar' },
    { id: '22', name: 'Mataas na Kahoy', image: 'mataasnakahoy' },
    { id: '23', name: 'San Nicolas', image: 'sannicolas' },
    { id: '24', name: 'Sta. Teresita', image: 'staterisita' },
    { id: '25', name: 'Sto. Tomas City', image: 'santo-tomas' },
    { id: '26', name: 'Talisay', image: 'talisay' },
    { id: '27', name: 'Ibaan', image: 'ibaan' },
    { id: '28', name: 'Padre Garcia', image: 'padregarcia' },
    { id: '29', name: 'Rosario', image: 'rosario' },
    { id: '30', name: 'San Jose', image: 'sanjose' },
    { id: '31', name: 'San Juan', image: 'sanjuan' },
    { id: '32', name: 'Taysan', image: 'taysan' },
    { id: '33', name: 'Batangas City', image: 'batangas-city' },
    { id: '34', name: 'Lipa City', image: 'lipa-city' },
  ]);

  const categories: { id: string; name: string; icon: string; iconColor: string }[] = [
    { id: '1', name: 'Vegetables', icon: 'carrot', iconColor: '#FF9800' },
    { id: '2', name: 'Sapling', icon: 'seedling', iconColor: '#4CAF50' },
    { id: '3', name: 'Seeds', icon: 'lemon', iconColor: '#FFD600' },
    { id: '4', name: 'Fertilizer', icon: 'flask', iconColor: '#8BC34A' },
    { id: '5', name: 'Farming', icon: 'tools', iconColor: '#607D8B' },
    { id: '6', name: 'Fruits', icon: 'apple-alt', iconColor: '#E91E63' },
  ];

  const [products, setProducts] = useState<Product[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]); // Store all products for filtering
  const [searchText, setSearchText] = useState('');
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const fetchUserId = async () => {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) return;
      const currentUser = JSON.parse(currentUserString);
      const { data, error } = await supabase
        .from('users')
        .select('id')
        .eq('email', currentUser.email)
        .single();
      if (!error && data && data.id) {
        setUserId(data.id);
      }
    };
    fetchUserId();
  }, []);

  useEffect(() => {
    const fetchProductsAndFavorites = async () => {
      try {
        if (!userId) {
          setProducts([]);
          setAllProducts([]);
          return;
        }
        let favoriteIds: string[] = [];
        const { data: favData, error: favError } = await supabase
          .from('my_favorite')
          .select('product_id')
          .eq('user_id', userId);
        if (!favError && favData) {
          favoriteIds = favData.map((f: any) => f.product_id);
        }

        const { data, error } = await supabase
          .from('my_products')
          .select('id, name, image_url, user_id, category');
        if (error) {
          setProducts([]);
          setAllProducts([]);
        } else {
          const filtered = (data || [])
            .filter((item: any) => item.user_id && item.user_id !== userId)
            .map((item: any) => ({
              id: item.id,
              name: item.name,
              image: item.image_url,
              isFavorite: favoriteIds.includes(item.id),
              category: item.category,
            }));
          setProducts(filtered);
          setAllProducts(filtered);
        }
      } catch (e) {
        setProducts([]);
        setAllProducts([]);
      }
    };
    fetchProductsAndFavorites();
  }, [userId]);

  useEffect(() => {
    if (!searchText) {
      setProducts(allProducts);
    } else {
      setProducts(
        allProducts.filter((product) =>
          product.name.toLowerCase().includes(searchText.toLowerCase())
        )
      );
    }
  }, [searchText, allProducts]);

  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: false,
      });
    }
  }, [navigation]);

  const handleJournalPress = async () => {
    try {
      const email = await AsyncStorage.getItem('userEmail');
      if (!email) {
        router.push('/user-journal');
        return;
      }
      const { data, error } = await supabase
        .from('store-owner')
        .select('email')
        .eq('email', email)
        .single();
      if (data && data.email) {
        router.push('/sellers-journal');
      } else {
        router.push('/user-journal');
      }
    } catch (err) {
      router.push('/user-journal');
    }
  };

  return (
    <View style={styles.container}>

      <AppHeader 
        title="AniHan" 
        showBackButton={false}
        backgroundColor="#4CAF50"
        textColor="#fff"
      />

      <View style={styles.searchSection}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search products"
            placeholderTextColor="#999"
            value={searchText}
            onChangeText={setSearchText}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
        </View>
        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={async () => {
              const currentUserString = await AsyncStorage.getItem('currentUser');
              let email = '';
              if (currentUserString) {
                const currentUser = JSON.parse(currentUserString);
                email = currentUser.email;
              }
              router.push(`/favorite?email=${encodeURIComponent(email)}`);
            }}
          >
            <Ionicons name="heart-outline" size={24} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => router.push('/cart')}
          >
            <Ionicons name="cart-outline" size={24} color="#333" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Locations</Text>
            <TouchableOpacity onPress={() => router.push('/municipalities')}>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.locationsScroll}>
            <View style={styles.locationsContainer}>
              {locations.map((location) => (
                <TouchableOpacity 
                  key={location.id} 
                  style={styles.locationCard}
                  onPress={() => {
                    console.log('Location clicked:', location.name);
                    
                    router.push(`/map?municipality=${location.image}`);
                  }}
                >
                  <View style={styles.locationImageContainer}>
                    <Image 
                      source={getLocationImage(location.image)}
                      style={styles.locationImage}
                      resizeMode="contain"
                    />
                  </View>
                  <Text style={styles.locationName}>{location.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Category</Text>
            <TouchableOpacity onPress={() => router.push('/category')}>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>
          <View style={{ backgroundColor: '#4CAF50', marginHorizontal: 16, paddingVertical: 20, borderRadius: 12 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 15, gap: 20 }}
            >
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={styles.categoryCard}
                  onPress={async () => {
                
                    let currentUserId = userId;
                    if (!currentUserId) {
                      const currentUserString = await AsyncStorage.getItem('currentUser');
                      if (currentUserString) {
                        const currentUser = JSON.parse(currentUserString);
                        const { data, error } = await supabase
                          .from('users')
                          .select('id')
                          .eq('email', currentUser.email)
                          .single();
                        if (!error && data && data.id) {
                          currentUserId = data.id;
                        }
                      }
                    }
                 
                    router.push(`/category?category=${encodeURIComponent(cat.name)}&openModal=true${currentUserId ? `&excludeUserId=${currentUserId}` : ''}`);
                  }}
                >
                  <View style={{
                    width: 50,
                    height: 50,
                    borderRadius: 25,
                    backgroundColor: cat.iconColor,
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}>
                    <FontAwesome5 name={cat.icon} size={18} color="#fff" />
                  </View>
                  <Text style={styles.categoryName}>{cat.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Products</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.productsScroll}>
            <View style={styles.productsContainer}>
              {products.length === 0 ? (
                <View style={styles.noProductsContainer}>
                  <Text style={styles.noProductsText}>No products found.</Text>
                </View>
              ) : (
                products.map((product) => (
                  <TouchableOpacity
                    key={product.id}
                    style={styles.productCard}
                    onPress={() => {
                      // Redirect to category.tsx with modal open and productId for details modal
                      router.push(`/category?category=${encodeURIComponent(product.category || '')}&openModal=true&productId=${product.id}`);
                    }}
                  >
                    <View style={styles.productImageContainer}>
                      <View style={styles.productImage}>
                        {product.image ? (
                          <Image source={{ uri: product.image }} style={{ width: 50, height: 50, borderRadius: 8, resizeMode: 'cover' }} />
                        ) : (
                          <FontAwesome5 name="apple-alt" size={30} color="#FF6B6B" />
                        )}
                        <TouchableOpacity
                          style={styles.favoriteButtonFixed}
                          disabled={product.isFavorite}
                          onPress={async () => {
                            if (!userId || product.isFavorite) return;
                            setProducts((prev) => prev.map((p) =>
                              p.id === product.id ? { ...p, isFavorite: true } : p
                            ));
                            await supabase
                              .from('my_favorite')
                              .insert([
                                {
                                  user_id: userId,
                                  product_id: product.id,
                                },
                              ]);
                          }}
                        >
                          <Ionicons
                            name={product.isFavorite ? "heart" : "heart-outline"}
                            size={16}
                            color={product.isFavorite ? "#FF6B6B" : "#999"}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                    <Text style={styles.productName}>{product.name}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>

          </ScrollView>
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
  searchSection: {
    backgroundColor: '#fff',
    paddingVertical: 15,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 25,
    paddingHorizontal: 15,
    height: 40,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    paddingTop: 14.5,
    fontSize: 13,
    color: '#333',
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 8,
  },
  headerIconButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  seeAllText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
  },
  locationsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
  },
  locationCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  locationIconGreen: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 3,
    borderColor: '#388E3C',
  },
  locationIconOrange: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FF9800',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 3,
    borderColor: '#F57C00',
  },
  sealIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 2,
  },
  locationIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f0f9f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  categoriesContainer: {
    backgroundColor: '#4CAF50',
    marginHorizontal: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 12,
  },
  categoryCard: {
    flex: 1,
    alignItems: 'center',
  },
  categoryIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryIconVegetables: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryIconFruits: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FF9800',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryIconSeeds: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryIconSapling: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#795548',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  productsScroll: {
    paddingLeft: 16,
  },
  productsContainer: {
    flexDirection: 'row',
    gap: 12,
    paddingRight: 16,
  },
  productCard: {
    width: 120,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productImageContainer: {
    position: 'relative',
    marginBottom: 8,
  },
  productImage: {
    width: '100%',
    height: 80,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  favoriteButtonFixed: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 24,
    height: 24,
    backgroundColor: '#fff',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  productName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },

  locationsScroll: {
    paddingLeft: 16,
  },
  locationImageContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    overflow: 'hidden',
  },
  locationImage: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
  },
  noProductsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 100,
    width: '100%',
  },
  noProductsText: {
    textAlign: 'center',
    color: '#888',
    fontSize: 16,
    fontWeight: '500',
  },
});
