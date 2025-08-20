import { FontAwesome5 } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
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

const CheckoutScreen = () => {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

  const route = useRoute<any>();

  const params = route.params || {};
  const items: CartItem[] = Array.isArray(params.items) ? params.items : [];
  const total: number = typeof params.total === 'number' ? params.total : 0;
  const address: string = params.address || '';
  const fullName: string = params.fullName || '';
  const phone: string = params.phone || '';

  const [message, setMessage] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'pickup' | 'emoney'>('cod');
  const [voucher, setVoucher] = useState('');
  const [useCoins, setUseCoins] = useState(false);

  const [allSameSeller, setAllSameSeller] = useState(false);
  const [checkingSeller, setCheckingSeller] = useState(true);

  useEffect(() => {
    const checkSameSeller = async () => {
      if (!items || items.length === 0) {
        setAllSameSeller(false);
        setCheckingSeller(false);
        return;
      }

      const productIds = items.map(item => item.product_id);

      const { data, error } = await supabase
        .from('my_products')
        .select('id, user_id')
        .in('id', productIds);
      if (error || !data || data.length !== items.length) {
        setAllSameSeller(false);
        setCheckingSeller(false);
        return;
      }
      const userIds = data.map(row => row.user_id);
      const firstUserId = userIds[0];
      const same = userIds.every(uid => uid === firstUserId);
      setAllSameSeller(same);
      setCheckingSeller(false);
    };
    setCheckingSeller(true);
    checkSameSeller();
  }, [items]);

  const subtotal = total;
  const shipping = 55.0;
  const bagTotal = subtotal + shipping;

  const renderItem = ({ item }: { item: CartItem }) => (
    <View style={styles.cartItem}>
      {item.image_url ? (
        <Image source={{ uri: item.image_url }} style={styles.itemImage} />
      ) : (
        <View style={styles.itemPlaceholder}>
          <FontAwesome5 name="box" size={24} color="#bbb" />
        </View>
      )}
      <View style={styles.itemDetails}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemQty}>Qty: {item.quantity}</Text>
      </View>
      <Text style={styles.itemPrice}>₱{item.price.toFixed(2)}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <AppHeader title="Checkout" showBackButton={true} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.itemsSection}>
          <Text style={styles.itemsTitle}>Items to Checkout</Text>
          {items.length === 0 ? (
            <Text style={styles.noItemsText}>No items selected.</Text>
          ) : (
            <FlatList
              data={items}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              scrollEnabled={false}
            />
          )}
        </View>

        <Text style={styles.sectionTitle}>Payment Method</Text>
        <View style={styles.paymentRow}>
          <FontAwesome5 name="money-bill-wave" size={20} color="#4CAF50" style={styles.iconMargin} />
          <Text style={styles.paymentLabel}>Cash on Delivery</Text>
          <TouchableOpacity style={styles.radioBtn} onPress={() => setPaymentMethod('cod')}>
            <View style={[styles.radioOuter, paymentMethod === 'cod' && styles.radioOuterActive]}>
              {paymentMethod === 'cod' && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.paymentRow}>
          <FontAwesome5 name="store" size={20} color="#4CAF50" style={styles.iconMargin} />
          <Text style={styles.paymentLabel}>Pick Up</Text>
          <TouchableOpacity style={styles.radioBtn} onPress={() => setPaymentMethod('pickup')}>
            <View style={[styles.radioOuter, paymentMethod === 'pickup' && styles.radioOuterActive]}>
              {paymentMethod === 'pickup' && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>
        </View>

        {checkingSeller ? (
          <ActivityIndicator size="small" color="#9C27B0" style={{ marginVertical: 8 }} />
        ) : allSameSeller && (
          <>
            <View style={styles.paymentRow}>
              <FontAwesome5 name="credit-card" size={20} color="#9C27B0" style={styles.iconMargin} />
              <Text style={styles.paymentLabel}>E-Money</Text>
              <TouchableOpacity style={styles.radioBtn} onPress={() => setPaymentMethod('emoney')}>
                <View style={[styles.radioOuter, paymentMethod === 'emoney' && styles.radioOuterActive, { borderColor: '#9C27B0' }]}> 
                  {paymentMethod === 'emoney' && <View style={[styles.radioInner, { backgroundColor: '#9C27B0' }]} />}
                </View>
              </TouchableOpacity>
            </View>

            {paymentMethod === 'emoney' && (
              <View style={styles.emoneyProofBox}>
                <Text style={styles.emoneyProofTitle}>Upload Payment Proof</Text>
                <Text style={styles.emoneyProofDesc}>Please upload a screenshot or photo of your payment transaction.</Text>
                <View style={styles.emoneyProofBtnRow}>
                  <TouchableOpacity style={styles.emoneyProofBtn}>
                    <FontAwesome5 name="image" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.emoneyProofBtnText}>Gallery</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.emoneyProofBtn}>
                    <FontAwesome5 name="camera" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.emoneyProofBtnText}>Camera</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </>
        )}

        <View style={styles.voucherRow}>
          <FontAwesome5 name="ticket-alt" size={18} color="#E53935" style={styles.iconMarginSmall} />
          <Text style={styles.voucherLabel}>Voucher & Code</Text>
          <TextInput
            style={styles.voucherInput}
            placeholder="Enter code voucher"
            value={voucher}
            onChangeText={setVoucher}
          />
        </View>

        <View style={styles.coinsRow}>
          <FontAwesome5 name="coins" size={18} color="#FFD600" style={styles.iconMarginSmall} />
          <Text style={styles.coinsLabel}>Coins</Text>
          <TouchableOpacity onPress={() => setUseCoins((v) => !v)}>
            <View style={[styles.toggleSwitch, useCoins && styles.toggleSwitchActive]}>
              <View style={[styles.toggleCircle, useCoins && styles.toggleCircleActive]} />
            </View>
          </TouchableOpacity>
        </View>

        <TextInput
          style={styles.messageInput}
          placeholder="Leave a Message"
          value={message}
          onChangeText={setMessage}
          multiline
        />

        <View style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>₱{subtotal.toFixed(2)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Shipping</Text>
            <Text style={styles.summaryValue}>₱{shipping.toFixed(2)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Bag Total</Text>
            <Text style={styles.summaryValue}>
              ( {items.length} items ) ₱{bagTotal.toFixed(2)}
            </Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.totalText}>
          Total: <Text style={styles.totalValue}>₱{bagTotal.toFixed(2)}</Text>
        </Text>
        <TouchableOpacity style={styles.placeOrderBtn}>
          <Text style={styles.placeOrderText}>PLACE ORDER</Text>
          <FontAwesome5 name="shopping-cart" size={18} color="#fff" style={styles.iconMarginLeft} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F8F8F8' 
  },
  scrollContent: { 
    paddingBottom: 120 
  },
  itemsSection: { 
    paddingHorizontal: 16, 
    marginVertical: 10 
  },
  itemsTitle: { 
    fontWeight: 'bold', 
    fontSize: 16, 
    marginBottom: 10,
    marginTop: 10
  },
  noItemsText: { 
    color: '#888' 
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 8,
    elevation: 1,
  },
  itemImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: '#eee',
  },
  itemPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: '#eee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemDetails: { 
    flex: 1 
  },
  itemName: { 
    fontWeight: 'bold', 
    fontSize: 15 
  },
  itemQty: { 
    color: '#888', 
    fontSize: 13 
  },
  itemPrice: { 
    color: '#4CAF50', 
    fontWeight: 'bold', 
    fontSize: 15 
  },
  sectionTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#222',
    marginLeft: 16,
    marginTop: 8,
    marginBottom: 8,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 10,
    padding: 12,
    elevation: 1,
  },
  iconMargin: { 
    marginRight: 10 
  },
  iconMarginSmall: { 
    marginRight: 8 
  },
  iconMarginLeft: { 
    marginLeft: 8 
  },
  paymentLabel: { 
    flex: 1, 
    fontSize: 15, 
    color: '#222' 
  },
  radioBtn: { 
    marginLeft: 10 
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  radioOuterActive: { 
    borderColor: '#4CAF50' 
  },
  radioInner: { 
    width: 12, 
    height: 12, 
    borderRadius: 6, 
    backgroundColor: '#4CAF50' 
  },

  voucherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    elevation: 1,
  },
  voucherLabel: { 
    fontWeight: 'bold', 
    fontSize: 15, 
    marginRight: 6 
  },
  voucherInput: {
    flex: 1,
    fontSize: 15,
    marginLeft: 8,
    backgroundColor: '#F7F7F7',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },

  coinsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    elevation: 1,
  },
  coinsLabel: { 
    flex: 1, 
    fontSize: 15, 
    color: '#222' 
  },
  toggleSwitch: {
    width: 40,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#eee',
    justifyContent: 'center',
    padding: 2,
    marginLeft: 8,
  },
  toggleSwitchActive: { 
    backgroundColor: '#FFD600' 
  },
  toggleCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ccc',
    alignSelf: 'flex-start',
  },
  toggleCircleActive: { 
    backgroundColor: '#fff', 
    alignSelf: 'flex-end' 
  },

  messageInput: {
    backgroundColor: '#fff',
    borderRadius: 10,
    margin: 16,
    padding: 12,
    fontSize: 15,
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#eee',
  },

  summaryBox: {
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 10,
    padding: 12,
    elevation: 1,
  },
  summaryRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 6 
  },
  summaryLabel: { 
    fontSize: 15, 
    color: '#222' 
  },
  summaryValue: { 
    fontWeight: 'bold', 
    fontSize: 15, 
    color: '#222' 
  },

  footer: {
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
  totalText: { 
    fontWeight: 'bold', 
    fontSize: 18, 
    color: '#222' 
},
  totalValue: { 
    color: '#4CAF50', 
    fontWeight: 'bold', 
    fontSize: 18 
  },
  placeOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  placeOrderText: { 
    color: '#fff', 
    fontWeight: 'bold', 
    fontSize: 16 
  },
  emoneyProofBox: {
    backgroundColor: '#F3D9FA',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#E1BEE7',
    alignItems: 'flex-start',
  },
  emoneyProofTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#7B1FA2',
    marginBottom: 4,
  },
  emoneyProofDesc: {
    color: '#7B1FA2',
    fontSize: 13,
    marginBottom: 12,
  },
  emoneyProofBtnRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
  emoneyProofBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#9C27B0',
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 8,
    marginRight: 10,
    flex: 1,
    justifyContent: 'center',
  },
  emoneyProofBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
});

export default CheckoutScreen;
