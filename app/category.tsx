import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import React, { useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { decryptText } from '../lib/encryptionUtils';
import { supabase } from '../lib/supabase';

interface DBProduct {
  id: string;
  name: string;
  price: string;
  quantity: string;
  category: string;
  description: string;
  discount: string;
  user_id?: string;
  image_url: string;
  ratings?: number; 
  store?: {
    id: string;
    store_name: string;
  };
  store_id?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
}

const categories: CategoryItem[] = [
  { id: '1', name: 'Vegetable', icon: 'carrot', iconColor: '#FF9800' },
  { id: '2', name: 'Sapling', icon: 'seedling', iconColor: '#4CAF50' },
  { id: '3', name: 'Seeds', icon: 'lemon', iconColor: '#FFD600' },
  { id: '4', name: 'Fertilizer', icon: 'flask', iconColor: '#8BC34A' },
  { id: '5', name: 'Farming Tools', icon: 'tools', iconColor: '#607D8B' },
  { id: '6', name: 'Fruits', icon: 'apple-alt', iconColor: '#E91E63' },
];

const CategoryScreen: React.FC = () => {
  const navigation = useNavigation();
  const router = useRouter();
  const route = useRoute();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [products, setProducts] = useState<DBProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<DBProduct | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [quantityModalVisible, setQuantityModalVisible] = useState<false | 'addToCart' | 'buyNow'>(false);
  const [cartQuantity, setCartQuantity] = useState('1');
  const [showCartSuccessModal, setShowCartSuccessModal] = useState(false);
  const [cartSuccessFadeAnim] = useState(new Animated.Value(0));
  const [cartSuccessMessage, setCartSuccessMessage] = useState('');
  const [productReviews, setProductReviews] = useState<any[]>([]);
  const [imageViewer, setImageViewer] = useState<{ visible: boolean; uri: string }>({ visible: false, uri: '' });
  const [selectedStoreInfo, setSelectedStoreInfo] = useState<{ id: string; name: string } | null>(null);

  // Helper function to get price unit based on category
  const getPriceUnit = (category?: string) => {
    if (!category) return '';
    if (category === 'Vegetable' || category === 'Fruits') {
      return '/kilo';
    } else if (category === 'Sapling' || category === 'Farming tools') {
      return '/piece';
    } else if (category === 'Seeds') {
      return '/pack';
    } else if (category === 'Fertilizer') {
      return '/sack';
    }
    return '';
  };


  React.useEffect(() => {
    const fetchUserInfo = async () => {
      try {
        const userStr = await AsyncStorage.getItem('currentUser');
        if (userStr) {
          const userObj = JSON.parse(userStr);
          if (userObj && userObj.email) {
            setUserEmail(userObj.email);
          } else {
            setUserEmail(null);
          }
          if (userObj && userObj.id) {
            setUserId(userObj.id);
          } else {
            setUserId(null);
          }
        } else {
          setUserEmail(null);
          setUserId(null);
        }
      } catch (e) {
        setUserEmail(null);
        setUserId(null);
      }
    };
    fetchUserInfo();

    const params = (route?.params || {}) as any;
    const categoryFromQuery = params.category;
    const openModal = params.openModal === 'true' || params.openModal === true;
    if (categoryFromQuery && openModal) {
      setSelectedCategory(categoryFromQuery);
      setModalVisible(true);
      fetchProducts(categoryFromQuery);
    }
  }, []);

  React.useEffect(() => {
    const params = (route?.params || {}) as any;
    const productId = params.productId;
    if (productId && products.length > 0) {
      const found = products.find((p) => p.id === productId);
      if (found) {
        setSelectedProduct(found);
      }
    }
  }, [products, route?.params]);

  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

  const fetchProducts = async (category: string) => {
    setLoading(true);
    setSelectedCategory(category);
    setModalVisible(true);
    let query = supabase.from('my_products').select(`
      *,
      store:"store-owner"!store_id(id, store_name)
    `);

    // Handle "All" category to fetch all products
    if (category !== 'All') {
      // Use case-insensitive search for farming tools to catch variations
      if (category.toLowerCase().includes('farming')) {
        query = query.ilike('category', '%farming%tools%');
      } else {
        query = query.eq('category', category);
      }
    }

    const params = (route?.params || {}) as any;
    const excludeUserId = params.excludeUserId || userId;
    if (excludeUserId) {
      query = query.neq('user_id', excludeUserId);
    }

    const { data, error } = await query;

    if (!error && data) {
      const productsWithRatings = await Promise.all(
        data.map(async (product: DBProduct) => {
          try {
            // Decrypt description if it exists
            if (product.description) {
              try {
                product.description = await decryptText(product.description);
              } catch (decryptError) {
                console.error('Error decrypting product description:', decryptError);
                // Keep original description if decryption fails
              }
            }
            
            const { data: ratingsData, error: ratingsError } = await supabase
              .from('order_items')
              .select('ratings')
              .eq('product_id', product.id)
              .not('ratings', 'is', null);
            if (!ratingsError && ratingsData && ratingsData.length > 0) {
              const ratingsArr = ratingsData
                .map((r: any) => Number(r.ratings))
                .filter((r: number) => !isNaN(r));
              const avgRating = ratingsArr.length > 0 ? ratingsArr.reduce((a, b) => a + b, 0) / ratingsArr.length : undefined;
              return { ...product, ratings: avgRating };
            } else {
              return { ...product, ratings: undefined };
            }
          } catch (e) {
            return { ...product, ratings: undefined };
          }
        })
      );
      setProducts(productsWithRatings);
    } else {
      setProducts([]);
    }
    setLoading(false);
  };

  const fetchProductReviews = async (productId: string) => {
    try {
      // Get all order items for this specific product
      const { data: orderItems, error: orderItemsError } = await supabase
        .from('order_items')
        .select('order_id, my_products!inner(id, name)')
        .eq('product_id', productId);

      if (orderItemsError || !orderItems || orderItems.length === 0) {
        setProductReviews([]);
        return;
      }

      // Get unique order IDs
      const orderIds = [...new Set(orderItems.map((item: any) => item.order_id))];

      // Get reviews for these orders
      const { data: reviewsData, error: reviewsError } = await supabase
        .from('reviews')
        .select(`
          *,
          users!reviews_user_id_fkey (
            full_name,
            email
          ),
          orders!reviews_order_id_fkey (
            id,
            created_at
          )
        `)
        .in('order_id', orderIds)
        .order('created_at', { ascending: false });
      
      if (reviewsError) {
        console.error('Error loading reviews:', reviewsError);
        setProductReviews([]);
      } else {
        // Add product information to reviews
        const reviewsWithProducts = (reviewsData || []).map((review: any) => {
          const relatedOrderItems = orderItems.filter((item: any) => item.order_id === review.order_id);
          return {
            ...review,
            order_items: relatedOrderItems
          };
        });
        setProductReviews(reviewsWithProducts);
      }
    } catch (error) {
      console.error('Error in fetchProductReviews:', error);
      setProductReviews([]);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Category"
        showBackButton={true}
        onBackPress={() => navigation.goBack()}
      />

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search"
          placeholderTextColor="#8BC17C"
        />
      </View>

      <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
        {categories.map((cat) => (
          <TouchableOpacity
            style={styles.card}
            key={cat.id}
            onPress={() => fetchProducts(cat.name)}
          >
            <View style={styles.imageCircle}>
              <FontAwesome5 name={cat.icon} size={36} color={cat.iconColor} />
            </View>
            <Text style={styles.cardText}>{cat.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Modal 
        visible={modalVisible} 
        animationType="slide" 
        transparent={false}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
          <AppHeader 
            title={selectedCategory || 'Category'}
            showBackButton={true}
            onBackPress={() => setModalVisible(false)}
          />

          <View style={styles.modalContent}>
            {loading ? (
              <ActivityIndicator size="large" color="#4CAF50" style={styles.loader} />
            ) : products.length === 0 ? (
              <Text style={styles.noProducts}>No products found.</Text>
            ) : (
              <FlatList
                data={products}
                keyExtractor={(item) => item.id}
                numColumns={2}
                columnWrapperStyle={styles.productRow}
                renderItem={({ item: product }) => (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedProduct(product);
                      // Try to resolve store by user_id -> store-owner
                      if (product.user_id) {
                        supabase
                          .from('store-owner')
                          .select('id, store_name')
                          .eq('user_id', product.user_id)
                          .maybeSingle()
                          .then(({ data }) => {
                            if (data) setSelectedStoreInfo({ id: String(data.id), name: String(data.store_name) });
                          });
                      } else {
                        setSelectedStoreInfo(null);
                      }
                      fetchProductReviews(product.id);
                    }}
                    style={styles.productCard}
                  >
                    {product.image_url ? (
                      <Image
                        source={{ uri: product.image_url }}
                        style={styles.productImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.productPlaceholder}>
                        <FontAwesome5 name="box" size={36} color="#bbb" />
                      </View>
                    )}
                    
                    {parseInt(product.quantity) === 0 && (
                      <View style={styles.outOfStockOverlay}>
                        <Text style={styles.outOfStockText}>OUT OF STOCK</Text>
                      </View>
                    )}
                    
                    <View style={styles.productInfo}>
                      <Text numberOfLines={1} style={styles.productName}>
                        {product.name}
                      </Text>
                      <Text style={styles.productPrice}>₱{product.price}{getPriceUnit(product.category)}</Text>
                      
                      <Text style={styles.productMeta}>
                        Qty: <Text style={styles.boldText}>{product.quantity}</Text>
                      </Text>
                      <Text style={styles.productMeta}>
                        Cat: <Text style={styles.boldText}>{product.category}</Text>
                      </Text>
                      {product.discount && product.discount !== '0' && (
                        <View style={styles.discountBadge}>
                          <Text style={styles.discountText}>-{product.discount}%</Text>
                        </View>
                      )}
                      {typeof product.ratings === 'number' && !isNaN(product.ratings) && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                          {[1,2,3,4,5].map((star) => (
                            <FontAwesome5
                              key={star}
                              name="star"
                              size={13}
                              color={star <= Math.round(product.ratings!) ? '#FFD700' : '#E0E0E0'}
                              solid
                              style={{ marginRight: 1 }}
                            />
                          ))}
                          <Text style={{ marginLeft: 6, fontSize: 13, color: '#FF9800', fontWeight: 'bold' }}>
                            {product.ratings.toFixed(1)}
                          </Text>
                        </View>
                      )}
                    </View>
                    
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>

      <Modal 
        visible={!!selectedProduct} 
        animationType="slide" 
        transparent={false}
        onRequestClose={() => setSelectedProduct(null)}
      >
        {selectedProduct && (
          <View style={{ flex: 1, backgroundColor: '#f8f9fa' }}>
            <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
            <AppHeader 
              title="Product Details" 
              showBackButton={true}
              onBackPress={() => setSelectedProduct(null)}
            />
            <View style={{ flex: 1 }}>
              <ScrollView showsVerticalScrollIndicator={false}>
                <Image 
                  source={{ uri: selectedProduct.image_url }} 
                  style={{ width: '100%', height: 300, backgroundColor: '#f0f0f0' }} 
                  resizeMode="cover" 
                />

                <View style={{ padding: 20 }}>
                  <Text style={{ fontSize: 22, fontWeight: 'bold', color: '#333', marginBottom: 12 }}>
                    {selectedProduct.name}
                  </Text>

                  {(() => {
                    const price = parseFloat(String(selectedProduct.price)) || 0;
                    const discount = parseFloat(String(selectedProduct.discount)) || 0;
                    const discountedPrice = discount > 0 ? price * (1 - discount / 100) : price;
                    return (
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                        {discount > 0 ? (
                          <>
                            <Text style={{ fontSize: 16, color: '#999', textDecorationLine: 'line-through', marginRight: 10 }}>
                              ₱{price.toFixed(2)}{getPriceUnit(selectedProduct.category)}
                            </Text>
                            <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#F44336' }}>
                              ₱{discountedPrice.toFixed(2)}{getPriceUnit(selectedProduct.category)}
                            </Text>
                          </>
                        ) : (
                          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#4CAF50' }}>
                            ₱{price.toFixed(2)}{getPriceUnit(selectedProduct.category)}
                          </Text>
                        )}
                      </View>
                    );
                  })()}

                  {(() => {
                    const discount = parseFloat(String(selectedProduct.discount)) || 0;
                    if (discount > 0) {
                      return (
                        <View style={{ backgroundColor: '#FFE0E0', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, alignSelf: 'flex-start', marginBottom: 16 }}>
                          <Text style={{ color: '#F44336', fontSize: 14, fontWeight: 'bold' }}>Discount: {discount}%</Text>
                        </View>
                      );
                    }
                    return null;
                  })()}

                  {selectedStoreInfo && (
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}
                      onPress={() => router.push({ pathname: '/store-products', params: { storeId: selectedStoreInfo.id, storeName: selectedStoreInfo.name } })}
                    >
                      <FontAwesome5 name="store" size={16} color="#4CAF50" />
                      <Text style={{ fontSize: 15, color: '#2e7d32', marginLeft: 10, fontWeight: '700' }}>
                        Store: {selectedStoreInfo.name || 'View Store'}
                      </Text>
                    </TouchableOpacity>
                  )}

                  <View style={{ marginBottom: 20 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                      <FontAwesome5 name="box" size={16} color="#666" />
                      <Text style={{ fontSize: 15, color: '#666', marginLeft: 10 }}>Stock: {selectedProduct.quantity}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                      <FontAwesome5 name="tag" size={16} color="#666" />
                      <Text style={{ fontSize: 15, color: '#666', marginLeft: 10 }}>Category: {selectedProduct.category}</Text>
                    </View>
                  </View>

                  <View style={{ marginBottom: 20 }}>
                    <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 10 }}>Description</Text>
                    <Text style={{ fontSize: 15, color: '#666', lineHeight: 22 }}>{selectedProduct.description}</Text>
                  </View>

                  {/* Reviews Section (unchanged logic, same UI as store-products) */}
                  <View style={styles.reviewsSection}>
                    <View style={styles.reviewsHeader}>
                      <Text style={styles.reviewsTitle}>Customer Reviews</Text>
                      <Text style={styles.reviewsCount}>
                        ({productReviews.length} {productReviews.length === 1 ? 'review' : 'reviews'})
                      </Text>
                    </View>

                    {productReviews.length > 0 ? (
                      <View style={styles.reviewsList}>
                        {productReviews.map((review, index) => (
                          <View key={review.id || index} style={styles.reviewItem}>
                            <View style={styles.reviewHeader}>
                              <View style={styles.reviewUserInfo}>
                                <View style={styles.reviewAvatar}>
                                  <FontAwesome5 name="user" size={16} color="#fff" />
                                </View>
                                <View>
                                  <Text style={styles.reviewUserName}>
                                    {review.users?.full_name || 'Anonymous User'}
                                  </Text>
                                  <View style={styles.reviewRating}>
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <FontAwesome5
                                        key={star}
                                        name="star"
                                        size={12}
                                        color={star <= review.rating ? "#FFD700" : "#E0E0E0"}
                                        solid
                                        style={{ marginRight: 2 }}
                                      />
                                    ))}
                                  </View>
                                </View>
                              </View>
                              <Text style={styles.reviewDate}>
                                {new Date(review.created_at).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric'
                                })}
                              </Text>
                            </View>
                            {review.comment && (
                              <Text style={styles.reviewComment}>{review.comment}</Text>
                            )}
                            {review.img_url && (
                              <TouchableOpacity 
                                style={styles.reviewImageContainer}
                                onPress={() => setImageViewer({ visible: true, uri: `data:image/jpeg;base64,${review.img_url}` })}
                              >
                                <Image 
                                  source={{ uri: `data:image/jpeg;base64,${review.img_url}` }} 
                                  style={styles.reviewImage}
                                  resizeMode="cover"
                                />
                              </TouchableOpacity>
                            )}
                          </View>
                        ))}
                      </View>
                    ) : (
                      <View style={styles.noReviewsContainer}>
                        <FontAwesome5 name="star-half-alt" size={40} color="#E0E0E0" />
                        <Text style={styles.noReviewsText}>No reviews yet</Text>
                        <Text style={styles.noReviewsSubtext}>Be the first to review this product!</Text>
                      </View>
                    )}
                  </View>
                </View>
              </ScrollView>

              <View style={{ flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: '#e0e0e0', backgroundColor: '#fff' }}>
                <TouchableOpacity 
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 8, marginHorizontal: 6, backgroundColor: '#4CAF50' }}
                  onPress={() => {
                    setCartQuantity('1');
                    setQuantityModalVisible('addToCart');
                  }}
                >
                  <FontAwesome5 name="shopping-cart" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>Add to Cart</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 8, marginHorizontal: 6, backgroundColor: '#FF5722' }}
                  onPress={() => {
                    setCartQuantity('1');
                    setQuantityModalVisible('buyNow');
                  }}
                >
                  <FontAwesome5 name="shopping-bag" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>Buy Now</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </Modal>

      {/* Quantity Modal */}
      <Modal 
        visible={!!quantityModalVisible} 
        transparent 
        animationType="fade"
        onRequestClose={() => setQuantityModalVisible(false)}
      >
        <TouchableOpacity 
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' }}
          activeOpacity={1}
          onPress={() => setQuantityModalVisible(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 24, width: 300, alignItems: 'center' }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 12 }}>Enter Quantity</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <TouchableOpacity
                style={{ backgroundColor: '#eee', borderRadius: 8, padding: 8, marginRight: 8, width: 36, alignItems: 'center' }}
                onPress={() => {
                  const newQty = Math.max(1, Number(cartQuantity) - 1);
                  setCartQuantity(String(newQty));
                }}
              >
                <Text style={{ fontSize: 22, color: '#4CAF50', fontWeight: 'bold' }}>-</Text>
              </TouchableOpacity>
              <TextInput
                style={{ borderWidth: 1, borderColor: '#8BC17C', borderRadius: 8, width: 60, textAlign: 'center', fontSize: 18, color: '#222' }}
                keyboardType="numeric"
                value={cartQuantity}
                onChangeText={text => {
                  const cleaned = text.replace(/[^0-9]/g, '').replace(/^0+/, '');
                  setCartQuantity(cleaned === '' ? '1' : cleaned);
                }}
                maxLength={5}
              />
              <TouchableOpacity
                style={{ backgroundColor: '#eee', borderRadius: 8, padding: 8, marginLeft: 8, width: 36, alignItems: 'center' }}
                onPress={() => {
                  const newQty = Number(cartQuantity) + 1;
                  setCartQuantity(String(newQty));
                }}
              >
                <Text style={{ fontSize: 22, color: '#4CAF50', fontWeight: 'bold' }}>+</Text>
              </TouchableOpacity>
            </View>
            {selectedProduct && (
              (() => {
                const basePrice = parseFloat(String(selectedProduct.price)) || 0;
                const discount = parseFloat(String(selectedProduct.discount)) || 0;
                const finalPrice = discount > 0 ? basePrice * (1 - discount / 100) : basePrice;
                const subtotal = (finalPrice * (parseInt(cartQuantity) || 1)).toFixed(2);
                return (
                  <View style={{ width: '100%', marginBottom: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#666', fontSize: 14 }}>Subtotal</Text>
                    <Text style={{ color: '#222', fontSize: 16, fontWeight: '700' }}>₱{subtotal}</Text>
                  </View>
                );
              })()
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%' }}>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#eee', borderRadius: 8, padding: 10, marginRight: 8, alignItems: 'center' }}
                onPress={() => setQuantityModalVisible(false)}
              >
                <Text style={{ color: '#888', fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#4CAF50', borderRadius: 8, padding: 10, marginLeft: 8, alignItems: 'center' }}
                onPress={async () => {
                  if (!cartQuantity || isNaN(Number(cartQuantity)) || Number(cartQuantity) <= 0) {
                    alert('Please enter a valid quantity.');
                    return;
                  }
                  if (quantityModalVisible === 'buyNow') {
                    // Buy Now - Deduct quantity from my_products
                    if (!selectedProduct) return;
                    
                    try {
                      // Get current product quantity
                      const { data: productData, error: fetchError } = await supabase
                        .from('my_products')
                        .select('quantity')
                        .eq('id', selectedProduct.id)
                        .single();

                      if (fetchError || !productData) {
                        setQuantityModalVisible(false);
                        setCartSuccessMessage('Failed to check product availability');
                        setShowCartSuccessModal(true);
                        cartSuccessFadeAnim.setValue(0);
                        Animated.timing(cartSuccessFadeAnim, {
                          toValue: 1,
                          duration: 300,
                          useNativeDriver: true,
                        }).start();
                        setTimeout(() => {
                          Animated.timing(cartSuccessFadeAnim, {
                            toValue: 0,
                            duration: 200,
                            useNativeDriver: true,
                          }).start(() => setShowCartSuccessModal(false));
                        }, 2000);
                        return;
                      }

                      const currentStock = parseInt(productData.quantity);
                      const requestedQty = Number(cartQuantity);
                      
                      // Check if enough stock
                      if (currentStock < requestedQty) {
                        setQuantityModalVisible(false);
                        setCartSuccessMessage(`Only ${currentStock} items available in stock`);
                        setShowCartSuccessModal(true);
                        cartSuccessFadeAnim.setValue(0);
                        Animated.timing(cartSuccessFadeAnim, {
                          toValue: 1,
                          duration: 300,
                          useNativeDriver: true,
                        }).start();
                        setTimeout(() => {
                          Animated.timing(cartSuccessFadeAnim, {
                            toValue: 0,
                            duration: 200,
                            useNativeDriver: true,
                          }).start(() => setShowCartSuccessModal(false));
                        }, 2000);
                        return;
                      }

                      // Deduct the quantity
                      const newQuantity = currentStock - requestedQty;
                      const { error: updateError } = await supabase
                        .from('my_products')
                        .update({ quantity: newQuantity.toString() })
                        .eq('id', selectedProduct.id);

                      if (updateError) {
                        console.error('Error updating product quantity:', updateError);
                        setQuantityModalVisible(false);
                        setCartSuccessMessage('Failed to update product quantity');
                        setShowCartSuccessModal(true);
                        cartSuccessFadeAnim.setValue(0);
                        Animated.timing(cartSuccessFadeAnim, {
                          toValue: 1,
                          duration: 300,
                          useNativeDriver: true,
                        }).start();
                        setTimeout(() => {
                          Animated.timing(cartSuccessFadeAnim, {
                            toValue: 0,
                            duration: 200,
                            useNativeDriver: true,
                          }).start(() => setShowCartSuccessModal(false));
                        }, 2000);
                        return;
                      }
                    } catch (error) {
                      console.error('Error in buy now:', error);
                      setQuantityModalVisible(false);
                      setCartSuccessMessage('An unexpected error occurred');
                      setShowCartSuccessModal(true);
                      cartSuccessFadeAnim.setValue(0);
                      Animated.timing(cartSuccessFadeAnim, {
                        toValue: 1,
                        duration: 300,
                        useNativeDriver: true,
                      }).start();
                      setTimeout(() => {
                        Animated.timing(cartSuccessFadeAnim, {
                          toValue: 0,
                          duration: 200,
                          useNativeDriver: true,
                        }).start(() => setShowCartSuccessModal(false));
                      }, 2000);
                      return;
                    }
                    
                    setQuantityModalVisible(false);
                   
                    let address = '';
                    let fullName = '';
                    let phone = '';
                    try {
                      if (userEmail) {
                        const { data: userData, error } = await supabase
                          .from('users')
                          .select('address, municipality, barangay, full_name, phone_number')
                          .eq('email', userEmail)
                          .maybeSingle();
                        if (!error && userData) {
                          const street = userData.address || '';
                          const barangay = userData.barangay || '';
                          const municipality = userData.municipality || '';
                          const addressParts = [street, barangay, municipality].filter(Boolean);
                          address = addressParts.join(', ');
                          fullName = userData.full_name || '';
                          phone = userData.phone_number || '';
                        }
                      }
                    } catch (e) {}
                    // @ts-expect-error: navigation params type mismatch
                    navigation.navigate('checkout', {
                      items: [{
                        id: selectedProduct!.id, 
                        product_id: selectedProduct!.id, 
                        name: selectedProduct!.name,
                        price: (() => {
                          const basePrice = Number(selectedProduct!.price);
                          const discount = selectedProduct!.discount ? Number(selectedProduct!.discount) : 0;
                          return discount > 0 ? basePrice * (1 - discount / 100) : basePrice;
                        })(),
                        quantity: Number(cartQuantity),
                        description: selectedProduct!.description,
                        discount: selectedProduct!.discount ? Number(selectedProduct!.discount) : null,
                        image_url: selectedProduct!.image_url,
                      }],
                      total: (() => {
                        const basePrice = Number(selectedProduct!.price);
                        const discount = selectedProduct!.discount ? Number(selectedProduct!.discount) : 0;
                        const discountedPrice = discount > 0 ? basePrice * (1 - discount / 100) : basePrice;
                        return discountedPrice * Number(cartQuantity);
                      })(),
                      address,
                      fullName,
                      phone,
                    });
                    return;
                  }
                  let currentUserId = '';
                  let currentUserEmail = '';
                  try {
                    const userStr = await AsyncStorage.getItem('currentUser');
                    if (userStr) {
                      const userObj = JSON.parse(userStr);
                      currentUserId = userObj.id;
                      currentUserEmail = userObj.email;
                    }
                  } catch (e) {}
                  
                  if (!currentUserId) {
                    setCartSuccessMessage('User not logged in.');
                    setShowCartSuccessModal(true);
                    cartSuccessFadeAnim.setValue(0);
                    Animated.timing(cartSuccessFadeAnim, {
                      toValue: 1,
                      duration: 300,
                      useNativeDriver: true,
                    }).start();
                    setTimeout(() => {
                      Animated.timing(cartSuccessFadeAnim, {
                        toValue: 0,
                        duration: 200,
                        useNativeDriver: true,
                      }).start(() => setShowCartSuccessModal(false));
                    }, 2000);
                    return;
                  }
                  const { error: insertError } = await supabase
                    .from('add_to_cart')
                    .insert([
                      {
                        product_id: selectedProduct!.id,
                        name: selectedProduct!.name,
                        price: Number(selectedProduct!.price),
                        quantity: Number(cartQuantity),
                        category: selectedProduct!.category,
                        description: selectedProduct!.description,
                        discount: selectedProduct!.discount ? Number(selectedProduct!.discount) : null,
                        image_url: selectedProduct!.image_url,
                        user_email: currentUserEmail || null,
                        user_id: currentUserId,
                      },
                    ]);
                  setQuantityModalVisible(false);
                  if (insertError) {
                    setCartSuccessMessage('Failed to add to cart.');
                  } else {
                    setCartSuccessMessage('Added to cart!');
                  }
                  setShowCartSuccessModal(true);
                  cartSuccessFadeAnim.setValue(0);
                  Animated.timing(cartSuccessFadeAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: true,
                  }).start();
                  setTimeout(() => {
                    Animated.timing(cartSuccessFadeAnim, {
                      toValue: 0,
                      duration: 200,
                      useNativeDriver: true,
                    }).start(() => setShowCartSuccessModal(false));
                  }, 2000);
                }}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', textAlign: 'center' }}>Confirm</Text>
              </TouchableOpacity>
            </View>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Full-screen Image Viewer */}
      <Modal visible={imageViewer.visible} transparent animationType="fade" onRequestClose={() => setImageViewer({ visible: false, uri: '' })}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' }} activeOpacity={1} onPress={() => setImageViewer({ visible: false, uri: '' })}>
          {!!imageViewer.uri && (
            <Image source={{ uri: imageViewer.uri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
          )}
        </TouchableOpacity>
      </Modal>

      <BottomNavigation activeTab="home" />

      <Modal
        visible={showCartSuccessModal}
        transparent={true}
        animationType="none"
        statusBarTranslucent={true}
        onRequestClose={() => setShowCartSuccessModal(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => {
            setShowCartSuccessModal(false);
            cartSuccessFadeAnim.setValue(0);
          }}
        >
          <Animated.View style={[styles.successModal, { opacity: cartSuccessFadeAnim }]}> 
            <View style={styles.successIconContainer}>
              <FontAwesome5
                name={cartSuccessMessage === 'Added to cart!' ? 'check-circle' : 'exclamation-circle'}
                size={60}
                color={cartSuccessMessage === 'Added to cart!' ? '#4CAF50' : '#FF9800'}
              />
            </View>
            <Text style={styles.successTitle}>
              {cartSuccessMessage === 'Added to cart!' ? 'Success!' : 'Error'}
            </Text>
            <Text style={styles.successMessage}>{cartSuccessMessage}</Text>
          </Animated.View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
    detailsActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 65,
    backgroundColor: '#fff',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderColor: '#eee',
    paddingHorizontal: 10,
    paddingVertical: 0,
    justifyContent: 'space-between',
    gap: 10,
  },
  addCartButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    marginRight: 6,
    flexDirection: 'row',
  },
  buyNowButton: {
    flex: 1,
    backgroundColor: '#FF5722',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    marginLeft: 6,
    flexDirection: 'row',
  },
  container: { 
    flex: 1, 
    backgroundColor: '#E6F6E6' 
  },

  searchContainer: { 
    backgroundColor: '#E6F6E6', 
    padding: 16 
  },
  searchInput: {
    backgroundColor: '#fff',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 8,
    fontSize: 16,
    borderColor: '#8BC17C',
    borderWidth: 1,
    color: '#8BC17C',
  },

  grid: { 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    justifyContent: 'space-between', 
    paddingHorizontal: 16, 
    paddingBottom: 80 
  },
  card: { 
    width: '46%', 
    backgroundColor: '#fff', 
    borderRadius: 12, 
    alignItems: 'center', 
    marginBottom: 18, 
    borderWidth: 2, 
    borderColor: '#8BC17C', 
    paddingVertical: 16 
  },
  imageCircle: { 
    width: 70, 
    height: 70, 
    borderRadius: 35, 
    borderWidth: 2, 
    borderColor: '#8BC17C', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginBottom: 8 
  },
  cardText: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    color: '#222' 
  },
  modalContainer: { 
    flex: 1, 
    backgroundColor: '#E6F6E6' 
  },
  modalHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#4CAF50', 
    paddingTop: 8, 
    paddingBottom: 16, 
    paddingHorizontal: 16, 
  },
  modalHeaderText: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#fff', 
    flex: 1, 
    textAlign: 'center', 
    marginRight: 32 
  },
  backButton: { 
    padding: 8, 
    marginRight: 8 
  },
  modalContent: { 
    flex: 1, 
    padding: 20 
  },
  loader: { 
    marginTop: 40 
  },
  noProducts: { 
    color: '#888', 
    textAlign: 'center', 
    marginVertical: 40, 
    fontSize: 18 
  },
  productRow: { 
    justifyContent: 'space-between', 
    marginBottom: 16 
  },
  productCard: {
    width: (Dimensions.get('window').width - 56) / 2,
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  productImage: { 
    width: '100%', 
    height: 110, 
    borderTopLeftRadius: 12, 
    borderTopRightRadius: 12 
  },
  productPlaceholder: { 
    width: '100%', 
    height: 110, 
    backgroundColor: '#eee', 
    alignItems: 'center',
    borderTopLeftRadius: 12, 
    borderTopRightRadius: 12 
  },
  productInfo: { 
    padding: 10 
  },
  productName: { 
    fontWeight: 'bold', 
    fontSize: 15, 
    color: '#222', 
    marginBottom: 2 
  },
  productPrice: { 
    color: '#FF5722', 
    fontWeight: 'bold', 
    fontSize: 16, 
    marginBottom: 2 
  },
  productMeta: { 
    fontSize: 13, 
    color: '#888', 
    marginBottom: 2 
  },
  boldText: { 
    color: '#222', 
    fontWeight: 'bold' 
  },
  discountBadge: { 
    backgroundColor: '#FFF3E0', 
    borderRadius: 5, 
    alignSelf: 'flex-start', 
    paddingHorizontal: 7, 
    paddingVertical: 1, 
    marginTop: 2 
  },
  discountText: { 
    color: '#FF9800', 
    fontWeight: 'bold', 
    fontSize: 12 
  },

  detailsContainer: { 
    flex: 1, 
    backgroundColor: '#f7f7f7' 
  },
  detailsHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#4CAF50', 
    paddingTop: 8, 
    paddingBottom: 12, 
    paddingHorizontal: 12, 
    elevation: 4, 
    shadowColor: '#000', 
    shadowOpacity: 0.1, 
    shadowRadius: 6, 
    shadowOffset: { width: 0, height: 2 } 
  },
  detailsHeaderText: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#fff', 
    flex: 1, 
    textAlign: 'center', 
    marginRight: 32 
  },
  detailsScroll: { 
    alignItems: 'center', 
    padding: 0, 
    flexGrow: 1 
  },
  detailsImageWrapper: { 
    width: '100%', 
    backgroundColor: '#fff', 
    elevation: 2, 
    shadowColor: '#000', 
    shadowOpacity: 0.08, 
    shadowRadius: 8, 
    shadowOffset: { width: 0, height: 2 }, 
    marginBottom: 8 
  },
  detailsImage: { 
    width: '100%', 
    height: 260 
  },
  detailsCard: { 
    width: '92%', 
    backgroundColor: '#fff', 
    borderRadius: 18, 
    marginTop: -24, 
    padding: 18, 
    elevation: 2, 
    shadowColor: '#000', 
    shadowOpacity: 0.08, 
    shadowRadius: 8, 
    shadowOffset: { width: 0, height: 2 } 
  },
  detailsName: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#222', 
    marginBottom: 4 
  },
  detailsPrice: { 
    fontSize: 24, 
    color: '#FF5722', 
    fontWeight: 'bold', 
    marginBottom: 10 
  },
  detailsRow: { 
    flexDirection: 'row', 
    marginBottom: 8 
  },
  detailsDiscount: { 
    backgroundColor: '#FFF3E0', 
    borderRadius: 6, 
    alignSelf: 'flex-start', 
    paddingHorizontal: 10, 
    paddingVertical: 2, 
    marginBottom: 8 
  },
  detailsDiscountText: { 
    color: '#FF9800', 
    fontWeight: 'bold', 
    fontSize: 14 
  },
  detailsDescription: { 
    fontSize: 15, 
    color: '#444', 
    marginBottom: 12 
  },

  actionRow: { 
    flexDirection: 'row', 
    marginTop: 18, 
    justifyContent: 'space-between', 
    alignItems: 'center' 
  },
 
  detailsCardShopee: {
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
  },
  detailsRowShopee: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  detailsNameShopee: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#222',
    flex: 1,
    marginRight: 8,
  },
  detailsPriceShopee: {
    color: '#FF5722',
    fontWeight: 'bold',
    fontSize: 22,
    marginLeft: 4,
    marginTop: 2,
  },
  detailsMetaRowShopee: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  detailsRatingShopee: {
    fontSize: 13,
    color: '#222',
    fontWeight: 'bold',
    marginLeft: 2,
  },
  detailsSoldShopee: {
    fontSize: 13,
    color: '#888',
    marginLeft: 4,
  },
  detailsDescSection: {
    backgroundColor: '#fff',
    marginTop: 10,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderColor: '#f0f0f0',
  },
  detailsDescLabel: {
    fontWeight: 'bold',
    fontSize: 15,
    color: '#222',
    marginBottom: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  successModal: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
    minWidth: 300,
  },
  successIconContainer: {
    backgroundColor: '#E8F5E8',
    borderRadius: 50,
    padding: 20,
    marginBottom: 20,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 5,
  },
  reviewsSection: {
    backgroundColor: '#fff',
    marginTop: 10,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderColor: '#f0f0f0',
    marginBottom: 80,
  },
  reviewsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  reviewsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#222',
  },
  reviewsCount: {
    fontSize: 14,
    color: '#888',
  },
  reviewsList: {
    gap: 16,
  },
  reviewItem: {
    backgroundColor: '#F8F8F8',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  reviewUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  reviewAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  reviewUserName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#222',
    marginBottom: 4,
  },
  reviewRating: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewDate: {
    fontSize: 12,
    color: '#999',
    marginLeft: 8,
  },
  reviewComment: {
    fontSize: 14,
    color: '#444',
    lineHeight: 20,
    marginTop: 4,
  },
  reviewImageContainer: {
    marginTop: 8,
  },
  reviewImage: {
    width: 120,
    height: 90,
    borderRadius: 8,
  },
  noReviewsContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  noReviewsText: {
    fontSize: 16,
    color: '#999',
    marginTop: 12,
    fontWeight: '600',
  },
  noReviewsSubtext: {
    fontSize: 14,
    color: '#BBB',
    marginTop: 4,
  },
  outOfStockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  outOfStockText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});

export default CategoryScreen;
