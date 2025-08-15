import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { supabase } from '../lib/supabase';

interface Product {
  id: string;
  name: string;
  image: string;
  category?: string;
  price?: number;
}

export default function FavoriteScreen() {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);
  const { email } = useLocalSearchParams();
  const [favorites, setFavorites] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFavorites = async () => {
      setLoading(true);
      try {
        // Get user id from email
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('id')
          .eq('email', email)
          .single();
        if (userError || !userData) {
          setFavorites([]);
          setLoading(false);
          return;
        }
        const userId = userData.id;
        // Get favorite product ids for this user only
        const { data: favData, error: favError } = await supabase
          .from('my_favorite')
          .select('product_id')
          .eq('user_id', userId);
        if (favError || !favData || favData.length === 0) {
          setFavorites([]);
          setLoading(false);
          return;
        }
        const productIds = favData.map((f: any) => f.product_id);

        // Only fetch products that are in the user's favorites
        const { data: prodData, error: prodError } = await supabase
          .from('my_products')
          .select('id, name, image_url, price')
          .in('id', productIds);
        if (prodError || !prodData) {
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
        setFavorites([]);
      } finally {
        setLoading(false);
      }
    };
    if (email) fetchFavorites();
  }, [email]);

  return (
    <View style={styles.container}>
  <AppHeader title="Favorites" />
      <ScrollView showsVerticalScrollIndicator={false} style={styles.productsScroll}>
        <View style={styles.productsGrid}>
          {favorites.length === 0 ? (
            <Text>No favorites found.</Text>
          ) : (
            favorites.map((product) => (
              <View key={product.id} style={styles.productCard}>
                <View style={styles.productImageWrap}>
                  {product.image ? (
                    <Image source={{ uri: product.image }} style={styles.productImageStyled} />
                  ) : (
                    <Ionicons name="image-outline" size={60} color="#ccc" />
                  )}
                </View>
                <View style={styles.productInfo}>
                  <Text style={styles.productCategory}>{product.category || 'Fruit'}</Text>
                  <Text style={styles.productName}>{product.name}</Text>
                  <Text style={styles.productPrice}>
                    ₱{typeof product.price === 'number' && !isNaN(product.price) ? product.price.toFixed(2) : '99.99'}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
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
});
