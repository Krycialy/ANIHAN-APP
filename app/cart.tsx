import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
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
}


const CartScreen: React.FC = () => {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userAddress, setUserAddress] = useState<string>('');
  const [userFullName, setUserFullName] = useState<string>('');
  const [userPhone, setUserPhone] = useState<string>('');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [newAddress, setNewAddress] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);
  const [showAddressDetails, setShowAddressDetails] = useState(false);
  const [selectedItems, setSelectedItems] = useState<{ [id: string]: boolean }>({});

  useEffect(() => {
    const fetchCartAndAddress = async () => {
      setLoading(true);
      let email = userEmail;
      if (!email) {
        const userStr = await AsyncStorage.getItem('currentUser');
        if (userStr) {
          const userObj = JSON.parse(userStr);
          email = userObj.email;
          setUserEmail(email);
        }
      }
      if (!email) {
        setCartItems([]);
        setUserAddress('');
        setLoading(false);
        return;
      }
      const { data: cartData, error: cartError } = await supabase
        .from('add_to_cart')
        .select('*')
        .eq('user_email', email);

      if (!cartError && cartData) {
        setCartItems(cartData);
      } else {
        setCartItems([]);
      }

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('address, full_name, phone_number, email')
        .eq('email', email)
        .single();
      if (!userError && userData) {
        setUserAddress(userData.address || '');
        setUserFullName(userData.full_name || '');
        setUserPhone(userData.phone_number || '');
      } else {
        setUserAddress('');
        setUserFullName('');
        setUserPhone('');
      }

      setLoading(false);
    };
    fetchCartAndAddress();
  }, [userEmail]);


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

  const total = cartItems.reduce((sum, item) =>
    selectedItems[item.id] ? sum + (item.price * item.quantity) : sum
  , 0);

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
      {item.image_url ? (
        <Image source={{ uri: item.image_url }} style={styles.cartImage} />
      ) : (
        <View style={styles.cartImagePlaceholder}>
          <FontAwesome5 name="box" size={28} color="#bbb" />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.cartName}>{item.name}</Text>
        {item.discount !== null && item.discount !== undefined && item.discount !== 0 ? (
          <Text style={styles.cartDesc}>Discount: {item.discount}%</Text>
        ) : null}
        <Text style={styles.cartPrice}>₱{item.price.toFixed(2)}</Text>
      </View>
      <TouchableOpacity onPress={() => handleDecrease(item.id, item.quantity)} style={styles.qtyBtn}>
        <FontAwesome5 name="minus" size={16} color="#4CAF50" />
      </TouchableOpacity>
      <Text style={styles.qtyText}>{item.quantity}</Text>
      <TouchableOpacity onPress={() => handleIncrease(item.id, item.quantity)} style={styles.qtyBtn}>
        <FontAwesome5 name="plus" size={16} color="#4CAF50" />
      </TouchableOpacity>
      <TouchableOpacity onPress={() => handleRemove(item.id)} style={styles.removeBtn}>
        <FontAwesome5 name="times" size={18} color="#bbb" />
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <AppHeader title="My Cart" showBackButton={true} />
      {loading ? (
        <ActivityIndicator size="large" color="#4CAF50" style={{ marginTop: 40 }} />
      ) : (
        <>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 120 }}>
          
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
                      <Text style={styles.addressValuePro}>{userAddress ? userAddress : 'No address found'}</Text>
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
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' }}>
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
                            Alert.alert('Address required', 'Please enter a valid address.');
                            return;
                          }
                          if (!newPhone.trim()) {
                            Alert.alert('Phone number required', 'Please enter a valid phone number.');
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
                            Alert.alert('Error', 'Failed to update details.');
                          }
                        }}
                        style={{ backgroundColor: '#4CAF50', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 8 }}
                        disabled={savingAddress}
                      >
                        <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>{savingAddress ? 'Saving...' : 'Save'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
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
                  Alert.alert('No items selected', 'Please select at least one item to checkout.');
                  return;
                }
                // @ts-expect-error: navigation params type mismatch
                navigation.navigate('checkout', {
                  items: selected,
                  total,
                  address: userAddress,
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
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F0F9F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 2,
  },
  qtyText: {
    width: 22,
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 15,
    color: '#222',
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
});

export default CartScreen;