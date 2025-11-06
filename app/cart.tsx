import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, FlatList, Image, Modal, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { decryptText } from '../lib/encryptionUtils';
import { supabase } from '../lib/supabase';

interface CartItem {
  id: string;
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  category: string;
  description: string;
  discount: number | null;
  image_url: string;
  user_email: string;
  store_name?: string | null;
}

interface ProductDetail {
  id: string;
  name: string;
  price: string;
  quantity: string;
  category: string;
  description: string;
  discount: string;
  image_url: string;
  store?: {
    store_name: string;
  };
}

const CartScreen: React.FC = () => {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userAddress, setUserAddress] = useState<string>('');
  const [userMunicipality, setUserMunicipality] = useState<string>('');
  const [userBarangay, setUserBarangay] = useState<string>('');
  const [userFullName, setUserFullName] = useState<string>('');
  const [userPhone, setUserPhone] = useState<string>('');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [newAddress, setNewAddress] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);
  const [showAddressDetails, setShowAddressDetails] = useState(false);
  const [selectedItems, setSelectedItems] = useState<{ [id: string]: boolean }>({});
  
  // Product detail modal states
  const [showProductDetail, setShowProductDetail] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductDetail | null>(null);
  const [productReviews, setProductReviews] = useState<any[]>([]);
  const [imageViewer, setImageViewer] = useState<{ visible: boolean; uri: string }>({ visible: false, uri: '' });
  const [selectedStoreInfo, setSelectedStoreInfo] = useState<{ id: string; name: string } | null>(null);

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

  useEffect(() => {
    const fetchCartAndAddress = async () => {
      setLoading(true);
      let email = userEmail;
      let userId = '';
      
      const userStr = await AsyncStorage.getItem('currentUser');
      if (userStr) {
        const userObj = JSON.parse(userStr);
        email = userObj.email;
        userId = userObj.id;
        setUserEmail(email || userId);
      }
      
      if (!userId) {
        setCartItems([]);
        setUserAddress('');
        setLoading(false);
        return;
      }
      
      const { data: cartData, error: cartError } = await supabase
        .from('add_to_cart')
        .select('*')
        .eq('user_id', userId);

      if (!cartError && cartData) {
        // Fetch store information for each cart item
        const cartWithStores = await Promise.all(
          cartData.map(async (item) => {
            const { data: productData } = await supabase
              .from('my_products')
              .select('store:"store-owner"!store_id(store_name)')
              .eq('id', item.product_id)
              .single();
            
            const storeData = productData as any;
            return {
              ...item,
              store_name: storeData?.store?.store_name || null
            };
          })
        );
        setCartItems(cartWithStores);
      } else {
        setCartItems([]);
      }

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('address, municipality, barangay, full_name, phone_number, email')
        .eq('id', userId)
        .single();
      if (!userError && userData) {
        setUserAddress(userData.address || '');
        setUserMunicipality(userData.municipality || '');
        setUserBarangay(userData.barangay || '');
        setUserFullName(userData.full_name || '');
        setUserPhone(userData.phone_number || '');
        setUserEmail(userData.email || '');
      } else {
        setUserAddress('');
        setUserMunicipality('');
        setUserBarangay('');
        setUserFullName('');
        setUserPhone('');
      }

      setLoading(false);
    };
    fetchCartAndAddress();
  }, []); // Run only once on mount

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });

    return () => backHandler.remove();
  }, []);

  const fetchProductDetail = async (productId: string) => {
    try {
      const { data, error } = await supabase
        .from('my_products')
        .select(`
          *,
          store:"store-owner"!store_id(store_name)
        `)
        .eq('id', productId)
        .single();
      
      if (error) {
        showAlert('Error', 'Failed to load product details');
        return;
      }
      
      // Decrypt the product description if it exists
      if (data && data.description) {
        try {
          data.description = await decryptText(data.description);
        } catch (decryptError) {
          console.error('Error decrypting product description:', decryptError);
          // Keep the original description if decryption fails
        }
      }
      
      setSelectedProduct(data);
      if (data?.store?.store_name || data?.store_id) {
        setSelectedStoreInfo({ id: String(data.store_id || ''), name: String(data.store?.store_name || '') });
      } else {
        setSelectedStoreInfo(null);
      }
      
      // Get all order items for this specific product
      const { data: orderItems, error: orderItemsError } = await supabase
        .from('order_items')
        .select('order_id, my_products!inner(id, name)')
        .eq('product_id', productId);

      if (orderItemsError || !orderItems || orderItems.length === 0) {
        setProductReviews([]);
        setShowProductDetail(true);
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
      
      setShowProductDetail(true);
    } catch (error) {
      console.error('Error in fetchProductDetail:', error);
      showAlert('Error', 'Failed to load product details');
    }
  };


  const handleIncrease = async (id: string, currentQty: number) => {
    const newQty = currentQty + 1;
    await supabase
      .from('add_to_cart')
      .update({ quantity: newQty })
      .eq('id', id);
    setCartItems(items =>
      items.map(item =>
        item.id === id ? { ...item, quantity: newQty } : item
      )
    );
  };

  const handleDecrease = async (id: string, currentQty: number) => {
    if (currentQty <= 1) return;
    const newQty = currentQty - 1;
    await supabase
      .from('add_to_cart')
      .update({ quantity: newQty })
      .eq('id', id);
    setCartItems(items =>
      items.map(item =>
        item.id === id ? { ...item, quantity: newQty } : item
      )
    );
  };

  const handleRemove = async (id: string) => {
    await supabase
      .from('add_to_cart')
      .delete()
      .eq('id', id);
    setCartItems(items => items.filter(item => item.id !== id));
    setSelectedItems(items => {
      const newSelected = { ...items };
      delete newSelected[id];
      return newSelected;
    });
  };

  // Calculate total with product discounts applied
  const total = cartItems.reduce((sum, item) => {
    if (!selectedItems[item.id]) return sum;
    
    // Apply product discount if it exists
    const discount = item.discount && item.discount > 0 ? item.discount : 0;
    const discountedPrice = item.price * (1 - discount / 100);
    const itemTotal = discountedPrice * item.quantity;
    
    return sum + itemTotal;
  }, 0);

  const handleToggleSelect = (id: string) => {
    setSelectedItems(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const renderCartItem = ({ item }: { item: CartItem }) => (
    <View style={styles.cartRow}>
      <TouchableOpacity
        onPress={() => handleToggleSelect(item.id)}
        style={styles.checkboxContainer}
        activeOpacity={0.7}
      >
        <View style={[styles.checkbox, selectedItems[item.id] && styles.checkboxChecked]}>
          {selectedItems[item.id] && (
            <FontAwesome5 name="check" size={14} color="#fff" />
          )}
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => fetchProductDetail(item.product_id)}
        style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
      >
        {item.image_url ? (
          <Image source={{ uri: item.image_url }} style={styles.cartImage} />
        ) : (
          <View style={styles.cartImagePlaceholder}>
            <FontAwesome5 name="box" size={28} color="#bbb" />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.cartName}>{item.name}</Text>
          {item.store_name && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
              <FontAwesome5 name="store" size={10} color="#4CAF50" style={{ marginRight: 4 }} />
              <Text style={{ fontSize: 11, color: '#4CAF50', fontWeight: '500' }}>{item.store_name}</Text>
            </View>
          )}
          {item.discount !== null && item.discount !== undefined && item.discount !== 0 ? (
            <>
              <Text style={styles.cartDesc}>Discount: {item.discount}%</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                <Text style={[styles.cartPrice, { textDecorationLine: 'line-through', color: '#999', fontSize: 13, marginRight: 6 }]}>
                  ₱{item.price.toFixed(2)}
                </Text>
                <Text style={styles.cartPrice}>
                  ₱{(item.price * (1 - item.discount / 100)).toFixed(2)}{getPriceUnit(item.category)}
                </Text>
              </View>
            </>
          ) : (
            <Text style={styles.cartPrice}>₱{item.price.toFixed(2)}{getPriceUnit(item.category)}</Text>
          )}
        </View>
      </TouchableOpacity>
      <View style={styles.quantityContainer}>
        <TouchableOpacity 
          onPress={() => handleDecrease(item.id, item.quantity)} 
          style={styles.qtyBtn}
          disabled={item.quantity <= 1}
        >
          <FontAwesome5 name="minus" size={12} color={item.quantity <= 1 ? "#ccc" : "#4CAF50"} />
        </TouchableOpacity>
        <Text style={styles.qtyText}>{item.quantity}</Text>
        <TouchableOpacity onPress={() => handleIncrease(item.id, item.quantity)} style={styles.qtyBtn}>
          <FontAwesome5 name="plus" size={12} color="#4CAF50" />
        </TouchableOpacity>
      </View>
      <TouchableOpacity onPress={() => handleRemove(item.id)} style={styles.removeBtn}>
        <FontAwesome5 name="times" size={18} color="#bbb" />
      </TouchableOpacity>
    </View>
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      let email = userEmail;
      let userId = '';
      
      const userStr = await AsyncStorage.getItem('currentUser');
      if (userStr) {
        const userObj = JSON.parse(userStr);
        email = userObj.email;
        userId = userObj.id;
        setUserEmail(email || userId);
      }
      
      if (!userId) {
        setCartItems([]);
        setUserAddress('');
        setRefreshing(false);
        return;
      }
      
      const { data: cartData, error: cartError } = await supabase
        .from('add_to_cart')
        .select('*')
        .eq('user_id', userId);

      if (!cartError && cartData) {
        const cartWithStores = await Promise.all(
          cartData.map(async (item) => {
            const { data: productData } = await supabase
              .from('my_products')
              .select('store:"store-owner"!store_id(store_name)')
              .eq('id', item.product_id)
              .single();
            
            const storeData = productData as any;
            return {
              ...item,
              store_name: storeData?.store?.store_name || null
            };
          })
        );
        setCartItems(cartWithStores);
      } else {
        setCartItems([]);
      }

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('address, municipality, barangay, full_name, phone_number, email')
        .eq('id', userId)
        .single();
      if (!userError && userData) {
        setUserAddress(userData.address || '');
        setUserMunicipality(userData.municipality || '');
        setUserBarangay(userData.barangay || '');
        setUserFullName(userData.full_name || '');
        setUserPhone(userData.phone_number || '');
        setUserEmail(userData.email || '');
      } else {
        setUserAddress('');
        setUserMunicipality('');
        setUserBarangay('');
        setUserFullName('');
        setUserPhone('');
      }
    } catch (error) {
      console.error('Error refreshing cart:', error);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader title="My Cart" showBackButton={true} />
      {loading ? (
        <ActivityIndicator size="large" color="#4CAF50" style={{ marginTop: 40 }} />
      ) : (
        <>
          <ScrollView 
            style={{ flex: 1 }} 
            contentContainerStyle={{ paddingBottom: 120 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={['#4CAF50']}
                tintColor="#4CAF50"
              />
            }
          >
          
            <View style={styles.addressContainerPro}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <FontAwesome5 name="map-marker-alt" size={22} color="#4CAF50" style={{ marginRight: 10 }} />
                <TouchableOpacity onPress={() => setShowAddressDetails(v => !v)} style={{ flex: 1 }}>
                  <Text style={styles.addressLabelPro}>Shipping Address</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => {
                  setNewAddress(userAddress);
                  setNewPhone(userPhone);
                  setEditModalVisible(true);
                }}>
                  <FontAwesome5 name="edit" size={18} color="#4CAF50" />
                </TouchableOpacity>
              </View>
                {showAddressDetails && (
                  <TouchableOpacity style={styles.addressDetailsBox} activeOpacity={0.8} onPress={() => setShowAddressDetails(false)}>
                    <View style={styles.addressDetailRow}>
                      <FontAwesome5 name="user" size={16} color="#888" style={{ marginRight: 8 }} />
                      <Text style={styles.addressValuePro}>{userFullName ? userFullName : 'No name found'}</Text>
                    </View>
                    <View style={styles.addressDetailRow}>
                      <FontAwesome5 name="home" size={16} color="#888" style={{ marginRight: 8 }} />
                      <Text style={styles.addressValuePro}>
                        {userAddress || userBarangay || userMunicipality 
                          ? `${userAddress ? userAddress + ', ' : ''}${userBarangay ? userBarangay + ', ' : ''}${userMunicipality || ''}`
                          : 'No address found'}
                      </Text>
                    </View>
                    <View style={styles.addressDetailRow}>
                      <FontAwesome5 name="phone" size={16} color="#888" style={{ marginRight: 8 }} />
                      <Text style={styles.addressValuePro}>{userPhone ? userPhone : 'No phone number found'}</Text>
                    </View>
                    <View style={styles.addressDetailRow}>
                      <FontAwesome5 name="envelope" size={16} color="#888" style={{ marginRight: 8 }} />
                      <Text style={styles.addressValuePro}>{userEmail ? userEmail : 'No email found'}</Text>
                    </View>
                  </TouchableOpacity>
                )}
              <Modal
                visible={editModalVisible}
                animationType="slide"
                transparent
                onRequestClose={() => setEditModalVisible(false)}
              >
                <TouchableOpacity 
                  style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' }}
                  activeOpacity={1}
                  onPress={() => setEditModalVisible(false)}
                >
                  <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                    <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 24, width: '85%' }}>
                    <Text style={{ fontWeight: 'bold', fontSize: 18, marginBottom: 12 }}>Edit Details</Text>
                    <TextInput
                      value={newAddress}
                      onChangeText={setNewAddress}
                      placeholder="Enter new address"
                      style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, marginBottom: 12, fontSize: 15 }}
                      editable={!savingAddress}
                    />
                    <TextInput
                      value={newPhone}
                      onChangeText={setNewPhone}
                      placeholder="Enter phone number"
                      keyboardType="phone-pad"
                      style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, marginBottom: 18, fontSize: 15 }}
                      editable={!savingAddress}
                    />
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                      <TouchableOpacity
                        onPress={() => setEditModalVisible(false)}
                        style={{ marginRight: 16 }}
                        disabled={savingAddress}
                      >
                        <Text style={{ color: '#888', fontWeight: 'bold', fontSize: 15 }}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={async () => {
                          if (!userEmail) return;
                          if (!newAddress.trim()) {
                            showAlert('Address required', 'Please enter a valid address.');
                            return;
                          }
                          if (!newPhone.trim()) {
                            showAlert('Phone number required', 'Please enter a valid phone number.');
                            return;
                          }
                          setSavingAddress(true);
                          const { error } = await supabase
                            .from('users')
                            .update({ address: newAddress.trim(), phone_number: newPhone.trim() })
                            .eq('email', userEmail);
                          setSavingAddress(false);
                          if (!error) {
                            setUserAddress(newAddress.trim());
                            setUserPhone(newPhone.trim());
                            setEditModalVisible(false);
                          } else {
                            showAlert('Error', 'Failed to update details.');
                          }
                        }}
                        style={{ backgroundColor: '#4CAF50', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 8 }}
                        disabled={savingAddress}
                      >
                        <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>{savingAddress ? 'Saving...' : 'Save'}</Text>
                      </TouchableOpacity>
                    </View>
                    </View>
                  </TouchableOpacity>
                </TouchableOpacity>
              </Modal>
            </View>

            <FlatList
              data={cartItems}
              keyExtractor={item => item.id}
              renderItem={renderCartItem}
              scrollEnabled={false}
              contentContainerStyle={{ paddingHorizontal: 0, paddingTop: 10 }}
            />
          </ScrollView>
          <View style={styles.totalContainerFixed}>
            <Text style={styles.totalLabel}>Total: <Text style={styles.totalValue}>₱{total.toFixed(2)}</Text></Text>
            <TouchableOpacity
              style={styles.checkoutBtn}
              onPress={() => {
                const selected = cartItems.filter(item => selectedItems[item.id]);
                if (selected.length === 0) {
                  showAlert('No items selected', 'Please select at least one item to checkout.');
                  return;
                }
                // @ts-expect-error: navigation params type mismatch
                navigation.navigate('checkout', {
                  items: selected,
                  total,
                  address: userAddress || userBarangay || userMunicipality 
                    ? `${userAddress ? userAddress + ', ' : ''}${userBarangay ? userBarangay + ', ' : ''}${userMunicipality || ''}`
                    : '',
                  fullName: userFullName,
                  phone: userPhone,
                });
              }}
            >
              <Text style={styles.checkoutText}>CHECKOUT</Text>
              <FontAwesome5 name="shopping-cart" size={18} color="#fff" style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          </View>
        </>
      )}
      
      {/* Product Detail Modal */}
      <Modal
        visible={showProductDetail}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowProductDetail(false)}
      >
        {selectedProduct && (
          <View style={{ flex: 1, backgroundColor: '#f8f9fa' }}>
            <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
            <AppHeader 
              title="Product Details" 
              showBackButton={true}
              onBackPress={() => setShowProductDetail(false)}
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
                      onPress={() => {
                     // @ts-expect-error: navigation params type mismatch
                      navigation.navigate('store-products', { 
                        storeId: selectedStoreInfo.id, 
                        storeName: selectedStoreInfo.name 
                      });
                    }}  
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
                    <Text style={{ fontSize: 15, color: '#666', lineHeight: 22 }}>{selectedProduct.description || 'No description available'}</Text>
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
                {/* Full-screen Image Viewer */}
                <Modal visible={imageViewer.visible} transparent animationType="fade" onRequestClose={() => setImageViewer({ visible: false, uri: '' })}>
                  <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' }} activeOpacity={1} onPress={() => setImageViewer({ visible: false, uri: '' })}>
                    {!!imageViewer.uri && (
                      <Image source={{ uri: imageViewer.uri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                    )}
                  </TouchableOpacity>
                </Modal>
                </View>
              </ScrollView>

              <View style={{ flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: '#e0e0e0', backgroundColor: '#fff' }}>
                <TouchableOpacity 
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 8, marginHorizontal: 6, backgroundColor: '#4CAF50' }}
                  onPress={() => {
                    showAlert('Already in Cart', 'This item is already in your cart!');
                  }}
                >
                  <FontAwesome5 name="check-circle" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>In Cart</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 8, marginHorizontal: 6, backgroundColor: '#FF5722' }}
                  onPress={() => {
                    setShowProductDetail(false);
                    // Navigate to checkout with buyNow pattern (same as home.tsx)
                    const selectedItem = cartItems.find(item => item.product_id === selectedProduct?.id);
                    if (selectedItem) {
                      // @ts-expect-error: navigation params type mismatch
                      navigation.navigate('checkout', {
                        productId: selectedItem.product_id,
                        quantity: selectedItem.quantity,
                        buyNow: true,
                        subtotal: (() => {
                          const discount = selectedItem.discount && selectedItem.discount > 0 ? selectedItem.discount : 0;
                          const discountedPrice = selectedItem.price * (1 - discount / 100);
                          return (discountedPrice * selectedItem.quantity).toFixed(2);
                        })()
                      });
                    }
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F8F8' },
  addressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    margin: 16,
    marginBottom: 0,
    borderRadius: 12,
    padding: 16,
    elevation: 1,
  },
  addressContainerPro: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
    margin: 10,
    marginBottom: 0,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    minHeight: 40,
    flexShrink: 0,
  },
  addressLabelPro: {
    fontWeight: 'bold',
    color: '#222',
    fontSize: 18,
    letterSpacing: 0.2,
  },
  addressDetailsBox: {
    marginTop: 8,
    backgroundColor: '#F7FAF7',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    flexShrink: 1,
  },
  addressDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
    width: '100%',
  },
  addressValuePro: {
    color: '#444',
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 1,
    flexWrap: 'wrap',
    lineHeight: 15,
    maxWidth: '90%',
  },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 12,
    elevation: 1,
  },
  checkboxContainer: {
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#4CAF50',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  cartImage: {
    width: 54,
    height: 54,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: '#eee',
  },
  cartImagePlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: '#eee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartName: {
    fontWeight: 'bold',
    fontSize: 15,
    color: '#222',
  },
  cartDesc: {
    color: '#888',
    fontSize: 12,
    marginBottom: 2,
  },
  cartPrice: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 15,
    marginBottom: 2,
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 6,
    paddingHorizontal: 2,
    paddingVertical: 1,
    marginHorizontal: 4,
  },
  qtyBtn: {
    width: 24,
    height: 24,
    borderRadius: 4,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  qtyText: {
    width: 28,
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 14,
    color: '#222',
    marginHorizontal: 4,
  },
  removeBtn: {
    marginLeft: 8,
    padding: 4,
  },
  favoriteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 0,
  },
  favoriteLabel: {
    fontWeight: 'bold',
    fontSize: 15,
    color: '#222',
  },
  favoriteSeeAll: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 13,
  },
  totalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 24,
  },
  totalContainerFixed: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderColor: '#eee',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    elevation: 10,
  },
  totalLabel: {
    fontWeight: 'bold',
    fontSize: 18,
    color: '#222',
  },
  totalValue: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 18,
  },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  checkoutText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  // Product Detail Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    margin: 20,
    maxHeight: '80%',
    width: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 8,
  },
  productDetailImageContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  productDetailImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
  },
  placeholderImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    marginTop: 8,
    color: '#ccc',
    fontSize: 14,
  },
  productDetailInfo: {
    marginBottom: 20,
  },
  productDetailName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  productDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  productDetailLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  productDetailPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  productDetailValue: {
    fontSize: 16,
    color: '#333',
  },
  productDetailDiscount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f44336',
  },
  descriptionContainer: {
    marginTop: 16,
  },
  productDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginTop: 8,
  },
  // Reviews Section Styles
  reviewsSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  reviewsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  reviewsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginRight: 8,
  },
  reviewsCount: {
    fontSize: 14,
    color: '#666',
  },
  reviewsList: {
    gap: 16,
  },
  reviewItem: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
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
    marginRight: 12,
  },
  reviewUserName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  reviewRating: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewDate: {
    fontSize: 12,
    color: '#999',
  },
  reviewComment: {
    fontSize: 14,
    color: '#666',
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
  noReviewsContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  noReviewsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#999',
    marginTop: 12,
  },
  noReviewsSubtext: {
    fontSize: 14,
    color: '#ccc',
    marginTop: 4,
  },
  // Product Detail Modal Styles (matching category.tsx)
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  detailsHeaderText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
    marginRight: 32,
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  detailsCardShopee: {
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
  },
  detailsRowShopee: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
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
});

export default CartScreen;