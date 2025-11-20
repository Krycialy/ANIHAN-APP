import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, FlatList, Image, Modal, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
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
  const { storeId, storeName, productId } = useLocalSearchParams<{ storeId: string; storeName: string; productId?: string }>();
  
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showProductDetail, setShowProductDetail] = useState(false);
  const [quantityModalVisible, setQuantityModalVisible] = useState<false | 'addToCart' | 'buyNow'>(false);
  const [cartQuantity, setCartQuantity] = useState('1');
  const [showCartSuccessModal, setShowCartSuccessModal] = useState(false);
  const [productReviews, setProductReviews] = useState<any[]>([]);
  const [cartSuccessFadeAnim] = useState(new Animated.Value(0));
  const [cartSuccessMessage, setCartSuccessMessage] = useState('');
  const [imageViewer, setImageViewer] = useState<{ visible: boolean; uri: string }>({ visible: false, uri: '' });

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

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadProducts();
  }, [navigation, storeId]);

  // Auto-open product detail if productId is provided
  useEffect(() => {
    if (productId && products.length > 0) {
      const product = products.find(p => p.id === productId);
      if (product) {
        handleProductPress(product);
      }
    }
  }, [productId, products]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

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
        showAlert('Error', 'Failed to load store information');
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
        showAlert('Error', 'Failed to load products');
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
      showAlert('Error', 'An unexpected error occurred');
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

  const fetchProductReviews = async (productId: string) => {
    try {
      // Find orders that include this product
      const { data: orderItems, error: orderItemsError } = await supabase
        .from('order_items')
        .select('order_id')
        .eq('product_id', productId);

      if (orderItemsError || !orderItems || orderItems.length === 0) {
        setProductReviews([]);
        return;
      }

      const orderIds = [...new Set(orderItems.map((item: any) => item.order_id))];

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
        setProductReviews([]);
        return;
      }

      const reviewsWithItems = (reviewsData || []).map((review: any) => {
        const relatedItems = orderItems.filter((it: any) => it.order_id === review.order_id);
        return { ...review, order_items: relatedItems };
      });
      setProductReviews(reviewsWithItems);
    } catch (e) {
      setProductReviews([]);
    }
  };

  const handleProductPress = async (product: Product) => {
    setSelectedProduct(product);
    await fetchProductReviews(product.id);
    setShowProductDetail(true);
  };

  const handleAddToCart = async () => {
    if (!selectedProduct) return;

    const quantity = parseInt(cartQuantity) || 1;
    const productQuantity = parseInt(selectedProduct.quantity) || 0;

    if (quantity > productQuantity) {
      showAlert('Insufficient Stock', `Only ${productQuantity} items available`);
      return;
    }

    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        showAlert('Error', 'Please login to add items to cart');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Check if item already exists in cart
      const { data: existingItem, error: checkError } = await supabase
        .from('add_to_cart')
        .select('id, quantity')
        .eq('product_id', selectedProduct.id)
        .eq('user_id', currentUser.id)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        showAlert('Error', 'Failed to check cart');
        return;
      }

      if (existingItem) {
        // Update quantity if item already exists
        const { error: updateError } = await supabase
          .from('add_to_cart')
          .update({ 
            quantity: existingItem.quantity + quantity
          })
          .eq('id', existingItem.id);

        if (updateError) {
          showAlert('Error', 'Failed to update cart');
          return;
        }

        setCartSuccessMessage(`${selectedProduct.name} quantity updated in cart!`);
      } else {
        // Add new item to cart
        const { error: insertError } = await supabase
          .from('add_to_cart')
          .insert({
            product_id: selectedProduct.id,
            name: selectedProduct.name,
            price: selectedProduct.price,
            category: selectedProduct.category || null,
            description: selectedProduct.description || null,
            discount: selectedProduct.discount || null,
            image_url: selectedProduct.image_url || null,
            user_email: currentUser.email || null,
            user_id: currentUser.id,
            quantity: quantity
          });

        if (insertError) {
          showAlert('Error', 'Failed to add product to cart');
          return;
        }

        setCartSuccessMessage(`${selectedProduct.name} added to cart!`);
      }

      setShowCartSuccessModal(true);
      showCartSuccessAnimation();
      setQuantityModalVisible(false);
      setCartQuantity('1');
      
    } catch (error) {
      showAlert('Error', 'An unexpected error occurred');
    }
  };

  const handleBuyNow = async () => {
    if (!selectedProduct) return;

    const quantity = parseInt(cartQuantity) || 1;
    const productQuantity = parseInt(selectedProduct.quantity) || 0;

    if (quantity > productQuantity) {
      showAlert('Insufficient Stock', `Only ${productQuantity} items available`);
      return;
    }

    try {
      // Deduct quantity from my_products
      const { data: productData, error: fetchError } = await supabase
        .from('my_products')
        .select('quantity')
        .eq('id', selectedProduct.id)
        .single();

      if (fetchError || !productData) {
        setCartSuccessMessage('Failed to check product availability');
        setShowCartSuccessModal(true);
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
      
      if (currentStock < quantity) {
        setCartSuccessMessage(`Only ${currentStock} items available in stock`);
        setShowCartSuccessModal(true);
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

      // DON'T deduct quantity here - it will be deducted in checkout after successful order

      const price = parseFloat(String(selectedProduct.price)) || 0;
      const discount = parseFloat(String(selectedProduct.discount)) || 0;
      const finalPrice = discount > 0 ? price * (1 - discount / 100) : price;
      const subtotal = (finalPrice * quantity).toFixed(2);

      setQuantityModalVisible(false);
      setShowProductDetail(false);
      setCartQuantity('1');
      
      // Navigate to checkout with buyNow pattern (same as home.tsx, category.tsx, cart.tsx)
      (navigation as any).navigate('checkout', { 
        productId: selectedProduct.id,
        quantity: quantity,
        buyNow: true,
        subtotal: subtotal
      });
      
    } catch (error) {
      setCartSuccessMessage('An unexpected error occurred');
      setShowCartSuccessModal(true);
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
                  <TouchableOpacity
                    style={styles.modalInfoRow}
                    onPress={() => router.push({ pathname: '/store-products', params: { storeId: String(storeId), storeName: String(storeName) } })}
                    activeOpacity={0.7}
                  >
                    <FontAwesome5 name="store" size={16} color="#4CAF50" />
                    <Text style={[styles.modalInfoText, { color: '#2e7d32', fontWeight: '700' }]}>Store: {storeName || 'View Store'}</Text>
                  </TouchableOpacity>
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

              {/* Reviews Section (parity with category) */}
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
                                    color={star <= review.rating ? '#FFD700' : '#E0E0E0'}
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
              {/* Full-screen Image Viewer */}
              <Modal visible={imageViewer.visible} transparent animationType="fade" onRequestClose={() => setImageViewer({ visible: false, uri: '' })}>
                <TouchableOpacity style={styles.imageModalOverlay} activeOpacity={1} onPress={() => setImageViewer({ visible: false, uri: '' })}>
                  {!!imageViewer.uri && (
                    <Image source={{ uri: imageViewer.uri }} style={styles.imageModalImage} resizeMode="contain" />
                  )}
                </TouchableOpacity>
              </Modal>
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

      {/* Quantity Modal (parity with category) */}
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
                const qty = Math.max(1, Number(cartQuantity) || 1);
                const subtotal = (finalPrice * qty).toFixed(2);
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
                onPress={quantityModalVisible === 'buyNow' ? handleBuyNow : handleAddToCart}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Confirm</Text>
              </TouchableOpacity>
            </View>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Cart Success Modal */}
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
          <Animated.View 
            style={[styles.cartSuccessModal, { opacity: cartSuccessFadeAnim }]}
            onStartShouldSetResponder={() => true}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <View style={styles.successIconContainer}>
              <FontAwesome5 
                name={cartSuccessMessage.includes('Failed') || cartSuccessMessage.includes('Error') || cartSuccessMessage.includes('Please') ? "exclamation-circle" : "check-circle"} 
                size={48} 
                color={cartSuccessMessage.includes('Failed') || cartSuccessMessage.includes('Error') || cartSuccessMessage.includes('Please') ? "#FF9800" : "#4CAF50"} 
              />
            </View>
            <Text style={styles.successTitle}>
              {cartSuccessMessage.includes('Failed') || cartSuccessMessage.includes('Error') || cartSuccessMessage.includes('Please') ? 'Notice' : 'Success!'}
            </Text>
            <Text style={styles.cartSuccessMessage}>{cartSuccessMessage}</Text>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {/* Custom Alert Modal */}
      <Modal
        visible={showAlertModal}
        transparent
        animationType="fade"
        onRequestClose={hideAlert}
      >
        <TouchableOpacity 
          style={styles.alertOverlay}
          activeOpacity={1}
          onPress={hideAlert}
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
              <TouchableOpacity 
                onPress={hideAlert} 
                style={styles.singleAlertButton}
              >
                <Text style={styles.confirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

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
  // Reviews styles (copied to match category)
  reviewsSection: {
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderColor: '#f0f0f0',
  },
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  reviewsTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#222',
  },
  reviewsCount: {
    color: '#666',
    fontSize: 13,
  },
  reviewsList: {
    marginTop: 4,
  },
  reviewItem: {
    backgroundColor: '#fafafa',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  reviewUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#8BC17C',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  reviewUserName: {
    fontWeight: '600',
    color: '#333',
  },
  reviewRating: {
    flexDirection: 'row',
    marginTop: 2,
  },
  reviewDate: {
    color: '#999',
    fontSize: 12,
  },
  reviewComment: {
    color: '#444',
    fontSize: 14,
    lineHeight: 20,
  },
  reviewImageContainer: {
    marginTop: 8,
  },
  reviewImage: {
    width: 120,
    height: 90,
    borderRadius: 8,
  },
  imageModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageModalImage: {
    width: '100%',
    height: '100%',
  },
  noReviewsContainer: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  noReviewsText: {
    marginTop: 8,
    color: '#888',
    fontWeight: '600',
  },
  noReviewsSubtext: {
    color: '#aaa',
    fontSize: 12,
    marginTop: 2,
  },
  // Alert Modal Styles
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
  // Modal and Cart Success Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartSuccessModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: 320,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  successIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  cartSuccessMessage: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
});

