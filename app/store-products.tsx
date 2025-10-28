import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, Image, Modal, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { decryptText } from '../lib/encryptionUtils';
import { supabase } from '../lib/supabase';

interface Product {
  id: string;
  name: string;
  price: number | string;
  quantity: string;
  category: string;
  description: string;
  discount: number | null;
  image_url: string;
  user_email: string;
  user_id: string;
}

export default function StoreProductsScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const { storeId, storeName } = useLocalSearchParams<{ storeId: string; storeName: string }>();
  
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showProductDetail, setShowProductDetail] = useState(false);
  const [quantityModalVisible, setQuantityModalVisible] = useState<false | 'addToCart' | 'buyNow'>(false);
  const [cartQuantity, setCartQuantity] = useState('1');
  const [showCartSuccessModal, setShowCartSuccessModal] = useState(false);
  const [cartSuccessFadeAnim] = useState(new Animated.Value(0));
  const [cartSuccessMessage, setCartSuccessMessage] = useState('');

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadProducts();
  }, [navigation, storeId]);

  const loadProducts = async () => {
    try {
      setLoading(true);
      
      // Get store owner details to find their user_id
      const { data: storeData, error: storeError } = await supabase
        .from('store-owner')
        .select('user_id')
        .eq('id', storeId)
        .single();

      if (storeError || !storeData) {
        console.error('Error loading store:', storeError);
        Alert.alert('Error', 'Failed to load store information');
        setProducts([]);
        setLoading(false);
        return;
      }

      // Get all products for this store owner
      const { data: productsData, error: productsError } = await supabase
        .from('my_products')
        .select('*')
        .eq('user_id', storeData.user_id);

      if (productsError) {
        console.error('Error loading products:', productsError);
        Alert.alert('Error', 'Failed to load products');
        setProducts([]);
      } else {
        // Decrypt product descriptions
        const decryptedProducts = await Promise.all(
          (productsData || []).map(async (product) => {
            try {
              const decryptedDescription = product.description 
                ? await decryptText(product.description)
                : '';
              return {
                ...product,
                description: decryptedDescription
              };
            } catch (error) {
              console.error('Error decrypting description:', error);
              return {
                ...product,
                description: 'Description unavailable'
              };
            }
          })
        );
        setProducts(decryptedProducts);
      }
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'An unexpected error occurred');
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProducts();
    setRefreshing(false);
  };

  const showCartSuccessAnimation = () => {
    Animated.sequence([
      Animated.timing(cartSuccessFadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.delay(2000),
      Animated.timing(cartSuccessFadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowCartSuccessModal(false);
    });
  };

  const getPriceUnit = (category?: string) => {
    if (!category) return '';
    if (category === 'Vegetable' || category === 'Fruits') {
      return '/kilo';
    } else if (category === 'Seeds') {
      return '/pack';
    } else if (category === 'Sapling') {
      return '/piece';
    }
    return '';
  };

  const handleProductPress = (product: Product) => {
    setSelectedProduct(product);
    setShowProductDetail(true);
  };

  const handleAddToCart = async () => {
    if (!selectedProduct) return;

    const quantity = parseInt(cartQuantity) || 1;
    const productQuantity = parseInt(selectedProduct.quantity) || 0;

    if (quantity > productQuantity) {
      Alert.alert('Insufficient Stock', `Only ${productQuantity} items available`);
      return;
    }

    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        Alert.alert('Error', 'Please login to add items to cart');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Check if item already exists in cart
      const { data: existingItem, error: checkError } = await supabase
        .from('cart')
        .select('id, quantity')
        .eq('user_email', currentUser.email)
        .eq('product_id', selectedProduct.id)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') {
        console.error('Error checking cart:', checkError);
        Alert.alert('Error', 'Failed to check cart');
        return;
      }

      if (existingItem) {
        const newQuantity = parseInt(existingItem.quantity) + quantity;
        
        if (newQuantity > productQuantity) {
          Alert.alert('Insufficient Stock', `Only ${productQuantity} items available`);
          return;
        }

        const { error: updateError } = await supabase
          .from('cart')
          .update({ quantity: newQuantity })
          .eq('id', existingItem.id);

        if (updateError) {
          console.error('Error updating cart:', updateError);
          Alert.alert('Error', 'Failed to update cart');
          return;
        }

        setCartSuccessMessage(`${selectedProduct.name} quantity updated in cart!`);
      } else {
        const { error: insertError } = await supabase
          .from('cart')
          .insert([{
            user_email: currentUser.email,
            product_id: selectedProduct.id,
            name: selectedProduct.name,
            price: selectedProduct.price,
            quantity: quantity,
            category: selectedProduct.category,
            description: selectedProduct.description,
            discount: selectedProduct.discount,
            image_url: selectedProduct.image_url
          }]);

        if (insertError) {
          console.error('Error adding to cart:', insertError);
          Alert.alert('Error', 'Failed to add to cart');
          return;
        }

        setCartSuccessMessage(`${selectedProduct.name} added to cart!`);
      }

      setShowCartSuccessModal(true);
      showCartSuccessAnimation();
      setQuantityModalVisible(false);
      setCartQuantity('1');
      
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    }
  };

  const handleBuyNow = async () => {
    if (!selectedProduct) return;

    const quantity = parseInt(cartQuantity) || 1;
    const productQuantity = parseInt(selectedProduct.quantity) || 0;

    if (quantity > productQuantity) {
      Alert.alert('Insufficient Stock', `Only ${productQuantity} items available`);
      return;
    }

    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        Alert.alert('Error', 'Please login to buy products');
        return;
      }

      const currentUser = JSON.parse(currentUserString);
      const price = parseFloat(String(selectedProduct.price)) || 0;
      const discount = parseFloat(String(selectedProduct.discount)) || 0;
      const finalPrice = discount > 0 ? price * (1 - discount / 100) : price;
      const subtotal = (finalPrice * quantity).toFixed(2);

      // Get user's full profile data
      const { data: userProfile } = await supabase
        .from('users')
        .select('address, barangay, municipality, full_name, phone_number')
        .eq('id', currentUser.id)
        .single();

      const address = userProfile?.address || userProfile?.barangay || userProfile?.municipality 
        ? `${userProfile?.address ? userProfile.address + ', ' : ''}${userProfile?.barangay ? userProfile.barangay + ', ' : ''}${userProfile?.municipality || ''}`
        : '';

      setQuantityModalVisible(false);
      setShowProductDetail(false);
      
      router.push({
        pathname: '/checkout',
        params: {
          buyNow: 'true',
          productId: selectedProduct.id,
          quantity: quantity.toString(),
          subtotal: subtotal,
          address: address,
          fullName: userProfile?.full_name || currentUser.fullName || '',
          phone: userProfile?.phone_number || currentUser.phoneNumber || ''
        }
      });
      
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    }
  };

  const renderProduct = ({ item }: { item: Product }) => {
    const price = parseFloat(String(item.price)) || 0;
    const discount = parseFloat(String(item.discount)) || 0;
    const discountedPrice = discount > 0 
      ? price - (price * discount / 100)
      : price;
    
    const stockQuantity = parseInt(item.quantity) || 0;
    const isOutOfStock = stockQuantity === 0;

    return (
      <TouchableOpacity 
        style={styles.productCard}
        onPress={() => handleProductPress(item)}
        activeOpacity={0.7}
      >
        <Image 
          source={{ uri: item.image_url }} 
          style={styles.productImage}
          resizeMode="cover"
        />
        
        {discount > 0 && (
          <View style={styles.discountBadge}>
            <Text style={styles.discountText}>{discount}% OFF</Text>
          </View>
        )}

        {isOutOfStock && (
          <View style={styles.outOfStockOverlay}>
            <Text style={styles.outOfStockText}>OUT OF STOCK</Text>
          </View>
        )}

        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={2}>{item.name}</Text>
          <Text style={styles.productCategory}>{item.category}</Text>
          
          <View style={styles.priceContainer}>
            {discount > 0 ? (
              <>
                <Text style={styles.originalPrice}>₱{price.toFixed(2)}</Text>
                <Text style={styles.discountedPrice}>₱{discountedPrice.toFixed(2)}</Text>
              </>
            ) : (
              <Text style={styles.price}>₱{price.toFixed(2)}</Text>
            )}
          </View>

          <View style={styles.stockContainer}>
            <FontAwesome5 name="box" size={12} color="#666" />
            <Text style={[
              styles.stockText,
              isOutOfStock && styles.stockTextEmpty
            ]}>
              {stockQuantity} in stock
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      <AppHeader 
        title={storeName || 'Store Products'} 
        showBackButton={true}
        onBackPress={() => router.back()}
      />

      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.loadingText}>Loading products...</Text>
        </View>
      ) : products.length === 0 ? (
        <View style={styles.emptyContainer}>
          <FontAwesome5 name="shopping-bag" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>No Products Available</Text>
          <Text style={styles.emptySubtitle}>
            This store hasn't added any products yet
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.headerInfo}>
            <FontAwesome5 name="store" size={20} color="#4CAF50" />
            <Text style={styles.headerInfoText}>
              {products.length} {products.length === 1 ? 'Product' : 'Products'} Available
            </Text>
          </View>

          <FlatList
            data={products}
            renderItem={renderProduct}
            keyExtractor={(item) => item.id}
            numColumns={2}
            contentContainerStyle={styles.listContent}
            columnWrapperStyle={styles.columnWrapper}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={['#4CAF50']}
                tintColor="#4CAF50"
              />
            }
          />
        </>
      )}

      {/* Product Detail Modal */}
      {selectedProduct && (
        <Modal
          visible={showProductDetail}
          animationType="slide"
          transparent={false}
          onRequestClose={() => setShowProductDetail(false)}
        >
          <View style={styles.modalContainer}>
            <AppHeader 
              title="Product Details" 
              showBackButton={true}
              onBackPress={() => setShowProductDetail(false)}
            />
            <ScrollView style={styles.modalContent}>
              <Image 
                source={{ uri: selectedProduct.image_url }}
                style={styles.modalImage}
                resizeMode="cover"
              />
              
              <View style={styles.modalDetailsContainer}>
                <Text style={styles.modalProductName}>{selectedProduct.name}</Text>
                
                {(() => {
                  const price = parseFloat(String(selectedProduct.price)) || 0;
                  const discount = parseFloat(String(selectedProduct.discount)) || 0;
                  const discountedPrice = discount > 0 ? price * (1 - discount / 100) : price;
                  
                  return (
                    <View style={styles.modalPriceSection}>
                      {discount > 0 ? (
                        <>
                          <Text style={styles.modalOriginalPrice}>₱{price.toFixed(2)}{getPriceUnit(selectedProduct.category)}</Text>
                          <Text style={styles.modalDiscountedPrice}>₱{discountedPrice.toFixed(2)}{getPriceUnit(selectedProduct.category)}</Text>
                        </>
                      ) : (
                        <Text style={styles.modalPrice}>₱{price.toFixed(2)}{getPriceUnit(selectedProduct.category)}</Text>
                      )}
                    </View>
                  );
                })()}

                {(() => {
                  const discount = parseFloat(String(selectedProduct.discount)) || 0;
                  if (discount > 0) {
                    return (
                      <View style={styles.modalDiscountBadge}>
                        <Text style={styles.modalDiscountText}>Discount: {discount}%</Text>
                      </View>
                    );
                  }
                  return null;
                })()}

                <View style={styles.modalInfoSection}>
                  <View style={styles.modalInfoRow}>
                    <FontAwesome5 name="box" size={16} color="#666" />
                    <Text style={styles.modalInfoText}>Stock: {selectedProduct.quantity}</Text>
                  </View>
                  <View style={styles.modalInfoRow}>
                    <FontAwesome5 name="tag" size={16} color="#666" />
                    <Text style={styles.modalInfoText}>Category: {selectedProduct.category}</Text>
                  </View>
                </View>

                <View style={styles.modalDescriptionSection}>
                  <Text style={styles.modalSectionTitle}>Description</Text>
                  <Text style={styles.modalDescription}>{selectedProduct.description}</Text>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalButtonsContainer}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.addToCartButton]}
                onPress={() => {
                  setCartQuantity('1');
                  setQuantityModalVisible('addToCart');
                }}
              >
                <FontAwesome5 name="shopping-cart" size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.modalButtonText}>Add to Cart</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.modalButton, styles.buyNowButton]}
                onPress={() => {
                  setCartQuantity('1');
                  setQuantityModalVisible('buyNow');
                }}
              >
                <FontAwesome5 name="shopping-bag" size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.modalButtonText}>Buy Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Quantity Modal */}
      <Modal
        visible={quantityModalVisible !== false}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setQuantityModalVisible(false)}
      >
        <View style={styles.quantityModalOverlay}>
          <View style={styles.quantityModalContent}>
            <Text style={styles.quantityModalTitle}>Enter Quantity</Text>
            <TextInput
              style={styles.quantityInput}
              value={cartQuantity}
              onChangeText={setCartQuantity}
              keyboardType="number-pad"
              placeholder="1"
            />
            <View style={styles.quantityModalButtons}>
              <TouchableOpacity 
                style={[styles.quantityModalButton, styles.quantityCancelButton]}
                onPress={() => setQuantityModalVisible(false)}
              >
                <Text style={styles.quantityCancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.quantityModalButton, styles.quantityConfirmButton]}
                onPress={quantityModalVisible === 'buyNow' ? handleBuyNow : handleAddToCart}
              >
                <Text style={styles.quantityConfirmButtonText}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Cart Success Modal */}
      {showCartSuccessModal && (
        <Animated.View 
          style={[
            styles.cartSuccessModal,
            { opacity: cartSuccessFadeAnim }
          ]}
        >
          <FontAwesome5 name="check-circle" size={24} color="#4CAF50" />
          <Text style={styles.cartSuccessText}>{cartSuccessMessage}</Text>
        </Animated.View>
      )}

      <BottomNavigation activeTab="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerInfoText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginLeft: 10,
  },
  listContent: {
    paddingHorizontal: 8,
    paddingTop: 12,
    paddingBottom: 100,
  },
  columnWrapper: {
    justifyContent: 'space-between',
  },
  productCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    margin: 6,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    maxWidth: '48%',
  },
  productImage: {
    width: '100%',
    height: 150,
    backgroundColor: '#f0f0f0',
  },
  discountBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#F44336',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  discountText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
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
  },
  outOfStockText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  productInfo: {
    padding: 12,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
    minHeight: 38,
  },
  productCategory: {
    fontSize: 12,
    color: '#4CAF50',
    marginBottom: 8,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  price: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  originalPrice: {
    fontSize: 12,
    color: '#999',
    textDecorationLine: 'line-through',
    marginRight: 6,
  },
  discountedPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F44336',
  },
  stockContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stockText: {
    fontSize: 11,
    color: '#666',
    marginLeft: 6,
  },
  stockTextEmpty: {
    color: '#F44336',
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalContent: {
    flex: 1,
  },
  modalImage: {
    width: '100%',
    height: 300,
    backgroundColor: '#f0f0f0',
  },
  modalDetailsContainer: {
    padding: 20,
  },
  modalProductName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  modalPriceSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalPrice: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  modalOriginalPrice: {
    fontSize: 16,
    color: '#999',
    textDecorationLine: 'line-through',
    marginRight: 10,
  },
  modalDiscountedPrice: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#F44336',
  },
  modalDiscountBadge: {
    backgroundColor: '#FFE0E0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  modalDiscountText: {
    color: '#F44336',
    fontSize: 14,
    fontWeight: 'bold',
  },
  modalInfoSection: {
    marginBottom: 20,
  },
  modalInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalInfoText: {
    fontSize: 15,
    color: '#666',
    marginLeft: 10,
  },
  modalDescriptionSection: {
    marginBottom: 20,
  },
  modalSectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  modalDescription: {
    fontSize: 15,
    color: '#666',
    lineHeight: 22,
  },
  modalButtonsContainer: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  modalButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    marginHorizontal: 6,
  },
  addToCartButton: {
    backgroundColor: '#4CAF50',
  },
  buyNowButton: {
    backgroundColor: '#FF5722',
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  quantityModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityModalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    width: '80%',
    maxWidth: 300,
  },
  quantityModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  quantityInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 20,
    textAlign: 'center',
  },
  quantityModalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quantityModalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    marginHorizontal: 6,
    alignItems: 'center',
  },
  quantityCancelButton: {
    backgroundColor: '#f0f0f0',
  },
  quantityConfirmButton: {
    backgroundColor: '#4CAF50',
  },
  quantityCancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  quantityConfirmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  cartSuccessModal: {
    position: 'absolute',
    top: 100,
    left: 20,
    right: 20,
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 1000,
  },
  cartSuccessText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 12,
    flex: 1,
  },
});
