import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

interface DBProduct {
  id: string;
  name: string;
  price: string;
  quantity: string;
  category: string;
  description: string;
  discount: string;
  image_url: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
}

const categories: CategoryItem[] = [
  { id: '1', name: 'Vegetables', icon: 'carrot', iconColor: '#FF9800' },
  { id: '2', name: 'Sapling', icon: 'seedling', iconColor: '#4CAF50' },
  { id: '3', name: 'Seeds', icon: 'lemon', iconColor: '#FFD600' },
  { id: '4', name: 'Fertilizer', icon: 'flask', iconColor: '#8BC34A' },
  { id: '5', name: 'Farming', icon: 'tools', iconColor: '#607D8B' },
  { id: '6', name: 'Fruits', icon: 'apple-alt', iconColor: '#E91E63' },
];

const CategoryScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [products, setProducts] = useState<DBProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<DBProduct | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [quantityModalVisible, setQuantityModalVisible] = useState(false);
  const [cartQuantity, setCartQuantity] = useState('1');
  const [showCartSuccessModal, setShowCartSuccessModal] = useState(false);
  const [cartSuccessFadeAnim] = useState(new Animated.Value(0));
  const [cartSuccessMessage, setCartSuccessMessage] = useState('');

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

  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

  const fetchProducts = async (category: string) => {
    setLoading(true);
    setSelectedCategory(category);
    setModalVisible(true);
    let query = supabase.from('my_products').select('*');

    if (category.toLowerCase().startsWith('vegetable')) {
      query = query.ilike('category', '%vegetable%');
    } else {
      query = query.eq('category', category);
    }

    if (userId) {
      query = query.neq('user_id', userId);
    }

    const { data, error } = await query;

    if (!error && data) {
      setProducts(data);
    } else {
      setProducts([]);
    }
    setLoading(false);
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

      <Modal visible={modalVisible} animationType="slide" transparent={false}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => setModalVisible(false)}
              style={styles.backButton}
            >
              <FontAwesome5 name="arrow-left" size={22} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.modalHeaderText}>{selectedCategory} Products</Text>
          </View>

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
                    onPress={() => setSelectedProduct(product)}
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
                    <View style={styles.productInfo}>
                      <Text numberOfLines={1} style={styles.productName}>
                        {product.name}
                      </Text>
                      <Text style={styles.productPrice}>₱{product.price}</Text>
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
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={!!selectedProduct} animationType="slide" transparent={false}>
        {selectedProduct && (
          <View style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.detailsHeader}>
              <TouchableOpacity
                onPress={() => setSelectedProduct(null)}
                style={styles.backButton}
              >
                <FontAwesome5 name="arrow-left" size={22} color="#fff" />
              </TouchableOpacity>
              <Text style={styles.detailsHeaderText}>Product Details</Text>
            </View>
            <View style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
                <View style={{ backgroundColor: '#fff', alignItems: 'center', paddingBottom: 8 }}>
                  <Image
                    source={{ uri: selectedProduct.image_url }}
                    style={{ width: 400, height: 300, backgroundColor: '#fff' }}
                    resizeMode="contain"
                  />
                </View>
                <View
                  style={{
                    backgroundColor: '#fff',
                    paddingHorizontal: 18,
                    paddingTop: 10,
                    paddingBottom: 8,
                    borderBottomWidth: 1,
                    borderColor: '#f0f0f0',
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      marginBottom: 6,
                    }}
                  >
                    <Text
                      numberOfLines={2}
                      style={{ fontSize: 20, fontWeight: 'bold', color: '#222', flex: 1, marginRight: 8 }}
                    >
                      {selectedProduct.name}
                    </Text>
                    <Text
                      style={{ color: '#FF5722', fontWeight: 'bold', fontSize: 22, marginLeft: 4, marginTop: 2 }}
                    >
                      ₱{selectedProduct.price}
                    </Text>
                  </View>

                  {selectedProduct.discount && selectedProduct.discount !== '0' && (
                    <View style={styles.detailsDiscount}>
                      <Text style={styles.detailsDiscountText}>Discount: {selectedProduct.discount}%</Text>
                    </View>
                  )}
                </View>
                <View
                  style={{
                    backgroundColor: '#fff',
                    marginTop: 10,
                    paddingHorizontal: 18,
                    paddingVertical: 10,
                    borderTopWidth: 1,
                    borderColor: '#f0f0f0',
                  }}
                >
                  <Text style={{ fontWeight: 'bold', fontSize: 15, color: '#222', marginBottom: 6 }}>
                    Product Description
                  </Text>
                  <Text style={{ fontSize: 15, color: '#444' }}>{selectedProduct.description}</Text>
                </View>
              </ScrollView>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  height: 60,
                  backgroundColor: '#fff',
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  borderTopWidth: 1,
                  borderColor: '#eee',
                  padding: 0,
                }}
              >
                <TouchableOpacity
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', height: 60 }}
                  activeOpacity={0.7}
                >
                  <FontAwesome5 name="store" size={20} color="#888" />
                  <Text style={{ fontSize: 11, color: '#888', marginTop: 2, fontWeight: 'bold' }}>Store</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', height: 60 }}
                  activeOpacity={0.8}
                  onPress={() => {
                    setCartQuantity('1');
                    setQuantityModalVisible(true);
                  }}
                >
                  <FontAwesome5 name="shopping-cart" size={20} color="#4CAF50" />
                  <Text style={{ color: '#4CAF50', fontWeight: 'bold', fontSize: 11, marginTop: 2 }}>Add to Cart</Text>
                </TouchableOpacity>
                <Modal visible={quantityModalVisible} transparent animationType="fade">
                  <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' }}>
                    <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 24, width: 300, alignItems: 'center' }}>
                      <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 12 }}>Enter Quantity</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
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
                            let emailToUse = userEmail;
                            if (!emailToUse) {
                              try {
                                const userStr = await AsyncStorage.getItem('currentUser');
                                if (userStr) {
                                  const userObj = JSON.parse(userStr);
                                  if (userObj && userObj.email) {
                                    emailToUse = userObj.email;
                                    setUserEmail(userObj.email);
                                  }
                                }
                              } catch (e) {}
                            }
                            if (!emailToUse) {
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
                                  product_id: selectedProduct.id,
                                  name: selectedProduct.name,
                                  price: Number(selectedProduct.price),
                                  quantity: Number(cartQuantity),
                                  category: selectedProduct.category,
                                  description: selectedProduct.description,
                                  discount: selectedProduct.discount ? Number(selectedProduct.discount) : null,
                                  image_url: selectedProduct.image_url,
                                  user_email: emailToUse,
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
                          <Text style={{ color: '#fff', fontWeight: 'bold' }}>Confirm</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </Modal>
                <TouchableOpacity
                  style={{ flex: 2, backgroundColor: '#FF5722', borderRadius: 6, alignItems: 'center', justifyContent: 'center', height: 48, marginHorizontal: 8 }}
                  activeOpacity={0.8}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16, letterSpacing: 1 }}>Buy Now</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </Modal>

      <BottomNavigation activeTab="home" />

      <Modal
        visible={showCartSuccessModal}
        transparent={true}
        animationType="none"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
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
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#E6F6E6' },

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
  storeButton: {
    width: 50,
    height: 50,
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#8BC17C',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    marginRight: 10,
  },
  addCartButton: {
    flex: 1,
    marginRight: 10,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#4CAF50',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    flexDirection: 'row',
    justifyContent: 'center',
  },
  addCartText: { 
    color: '#4CAF50', 
    fontWeight: 'bold', 
    fontSize: 16 
  },
  buyNowButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    flexDirection: 'row',
    justifyContent: 'center',
  },
  buyNowText: { 
    color: '#fff', 
    fontWeight: 'bold', 
    fontSize: 16 
  },
  detailsCardShopee: {
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 10,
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
  shopeeChatButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    paddingVertical: 0,
    backgroundColor: 'transparent',
    height: 60,
  },
  shopeeChatText: {
    fontSize: 11,
    color: '#888',
    marginTop: 2,
    fontWeight: 'bold',
  },
  shopeeAddCartButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    paddingVertical: 0,
    backgroundColor: 'transparent',
    height: 60,
  },
  shopeeAddCartText: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 11,
    marginTop: 2,
  },
  shopeeBuyNowButton: {
    flex: 2,
    backgroundColor: '#FF5722',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    height: 60,
    marginLeft: 0,
    marginRight: 0,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  shopeeBuyNowText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 1,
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
});

export default CategoryScreen;
