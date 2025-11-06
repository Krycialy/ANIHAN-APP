import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import { BackHandler, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { supabase } from '../lib/supabase';

interface Product {
  id: string;
  name: string;
  image: string;
  category?: string;
  price?: number;
}

interface UserData {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
}

export default function FavoriteScreen() {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);
  
  const [favorites, setFavorites] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFavorites = async () => {
      setLoading(true);
      try {
        // Get current user from AsyncStorage
        const currentUserString = await AsyncStorage.getItem('currentUser');
        if (!currentUserString) {
          
          setFavorites([]);
          setLoading(false);
          return;
        }

        const currentUser: UserData = JSON.parse(currentUserString);
        const userId = currentUser.id;

        
    
        const { data: favData, error: favError } = await supabase
          .from('my_favorite')
          .select('product_id')
          .eq('user_id', userId);
        
        if (favError) {
          console.error('Error fetching favorites:', favError);
          setFavorites([]);
          setLoading(false);
          return;
        }

        if (!favData || favData.length === 0) {
          
          setFavorites([]);
          setLoading(false);
          return;
        }
        
        const productIds = favData.map((f: any) => f.product_id);
        

        const { data: prodData, error: prodError } = await supabase
          .from('my_products')
          .select('id, name, image_url, price')
          .in('id', productIds);
        
        if (prodError) {
          console.error('Error fetching products:', prodError);
          setFavorites([]);
        } else if (!prodData) {
          
          setFavorites([]);
        } else {
          
          setFavorites(
            prodData.map((item: any) => ({
              id: item.id,
              name: item.name,
              image: item.image_url,
              price: item.price !== undefined && item.price !== null ? parseFloat(item.price) : undefined,
            }))
          );
        }
      } catch (e) {
        console.error('Error in fetchFavorites:', e);
        setFavorites([]);
      } finally {
        setLoading(false);
      }
    };
    
    fetchFavorites();
  }, []);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

  const handleProductPress = async (productId: string) => {
    try {
      // Get the store ID for this product
      const { data: productData, error } = await supabase
        .from('my_products')
        .select(`
          store_id,
          store:"store-owner"!store_id(id, store_name)
        `)
        .eq('id', productId)
        .single();

      if (error || !productData) {
        console.error('Error fetching product store:', error);
        return;
      }

      // Navigate to store-products page with the product's store
      const storeData = Array.isArray(productData.store) ? productData.store[0] : productData.store;
      router.push({
        pathname: '/store-products',
        params: {
          storeId: productData.store_id,
          storeName: storeData?.store_name || 'Store',
          productId: productId, // Pass productId to auto-open the product detail
        },
      });
    } catch (error) {
      console.error('Error navigating to product:', error);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader title="Favorites" />
      <ScrollView showsVerticalScrollIndicator={false} style={styles.productsScroll}>
        {loading ? (
          <View style={styles.centerContainer}>
            <Text style={styles.loading}>Loading favorites...</Text>
          </View>
        ) : (
          <View style={styles.productsGrid}>
            {favorites.length === 0 ? (
              <View style={styles.centerContainer}>
                <Ionicons name="heart-outline" size={64} color="#ccc" />
                <Text style={styles.empty}>No favorites found.</Text>
                <Text style={styles.emptySubtext}>Products you favorite will appear here</Text>
              </View>
            ) : (
              favorites.map((product) => (
                <TouchableOpacity 
                  key={product.id} 
                  style={styles.productCard}
                  onPress={() => handleProductPress(product.id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.productImageWrap}>
                    {product.image ? (
                      <Image source={{ uri: product.image }} style={styles.productImageStyled} />
                    ) : (
                      <Ionicons name="image-outline" size={60} color="#ccc" />
                    )}
                  </View>
                  <View style={styles.productInfo}>
                    <Text style={styles.productCategory}>{product.category || 'Vegetable'}</Text>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.productPrice}>
                      ₱{typeof product.price === 'number' && !isNaN(product.price) ? product.price.toFixed(2) : '99.99'}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loading: {
    textAlign: 'center',
    marginTop: 40,
    color: '#888',
  },
  empty: {
    textAlign: 'center',
    marginTop: 40,
    color: '#888',
  },
  productsScroll: {
    paddingHorizontal: 8,
    paddingTop: 20,
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 20,
  },
  productCard: {
    width: '48%',
    minWidth: 160,
    maxWidth: 200,
    height: 260,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4CAF50',
    padding: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'stretch',
  },
  productImageWrap: {
    width: '100%',
    height: 120,
    backgroundColor: '#fff',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#eee',
    overflow: 'hidden',
  },
  productImageStyled: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
    borderRadius: 12,
  },
  productInfo: {
    paddingHorizontal: 4,
  },
  productCategory: {
    fontSize: 12,
    color: '#444',
    marginBottom: 2,
  },
  productName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#222',
    marginBottom: 2,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
    marginBottom: 4,
  },
  productStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  productStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  productStatText: {
    fontSize: 12,
    color: '#444',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    marginTop: 8,
  },
});
