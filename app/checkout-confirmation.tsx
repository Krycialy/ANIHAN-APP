import AppHeader from '@/components/AppHeader';
import { FontAwesome5 } from '@expo/vector-icons';
import * as Print from 'expo-print';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Linking, Modal, Platform, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';

const CheckoutConfirmation = () => {
    const navigation = useNavigation();
    useLayoutEffect(() => {
        navigation.setOptions?.({ headerShown: false });
    }, [navigation]);
  const router = useRouter();
  const { orderId, subtotal, shipping, total, voucherType, voucherDiscount } = useLocalSearchParams() as {
    orderId: string;
    subtotal?: string;
    shipping?: string;
    total?: string;
    voucherType?: string;
    voucherDiscount?: string;
  };

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [orderItems, setOrderItems] = useState<any[]>([]);
  const [showReceipt, setShowReceipt] = useState(false);

  // Calculate shipping fee considering free shipping vouchers
  const calculateShippingFee = () => {
    const baseShippingFee = shipping ? Number(shipping) : (order?.shipping_fee || 0);
    
    // Check if voucher is free shipping type
    if (voucherType && voucherType.toLowerCase().includes('free shipping')) {
      return 0; // Free shipping
    }
    
    return baseShippingFee;
  };

  // Calculate final total with proper voucher discounts
  const calculateFinalTotal = () => {
    const baseSubtotal = subtotal ? Number(subtotal) : (order?.total_amount || 0);
    const finalShippingFee = calculateShippingFee();
    const discount = voucherDiscount ? Number(voucherDiscount) : 0;
    
    return baseSubtotal + finalShippingFee - discount;
  };

  useEffect(() => {
    const fetchOrder = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single();
      if (error) {
        setLoading(false);
        return;
      }
      setOrder(data);
      const { data: items, error: itemsError } = await supabase
        .from('order_items')
        .select('*')
        .eq('order_id', orderId);
      if (!itemsError) setOrderItems(items || []);
      setLoading(false);
    };
    if (orderId) fetchOrder();
  }, [orderId]);

  // Handle hardware back button on Android
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.replace('/home');
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, [router]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.centered}>
        <Text>Order not found.</Text>
      </View>
    );
  }

  return (
    <>
      <View style={styles.confirmContainer}>
        <AppHeader 
          title="Order Confirmation" 
          showBackButton={true} 
          onBackPress={() => router.replace('/home')}
        />
        <View style={styles.confirmContent}>
          <View style={styles.confirmIconCircle}> 
            <FontAwesome5 name="check" size={32} color="#4CAF50" />
          </View>
          <Text style={styles.confirmTitle}>Thank you for your Order</Text>
          <Text style={styles.confirmMessage}>
            We are grateful for your order and it is being processed at the moment.
          </Text>
          <TouchableOpacity style={styles.confirmViewOrderBtn} onPress={() => setShowReceipt(true)}>
            <Text style={styles.confirmViewOrderText}>VIEW ORDER DETAILS</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.confirmContinueBtn} onPress={() => router.replace('/home')}>
            <Text style={styles.confirmContinueText}>CONTINUE SHOPPING</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Modal
        visible={showReceipt}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowReceipt(false)}
      >
        <View style={styles.receiptModalContainer}>
          <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
          <AppHeader 
            title="Order Receipt" 
            showBackButton={true}
            onBackPress={() => setShowReceipt(false)}
          />
          <ScrollView contentContainerStyle={styles.receiptScrollContent}>
            <View style={styles.receiptIconCircle}>
              <FontAwesome5 name="check" size={36} color="#4CAF50" />
            </View>
            <Text style={styles.paymentTotalText}>Payment Total</Text>
            <View style={styles.receiptCard}>
              <View style={styles.receiptRowBetween}>
                <Text style={styles.receiptLabel}>Amount</Text>
                <Text style={styles.receiptValueAmount}>
                  ₱{subtotal ? Number(subtotal).toFixed(2) : order.total_amount?.toFixed(2)}
                </Text>
              </View>
              <View style={styles.receiptRowBetween}>
                <Text style={styles.receiptLabel}>Payment Method</Text>
                <View style={styles.receiptMethodBadge}>
                  <Text style={styles.receiptMethodBadgeText}>{order.payment_method}</Text>
                </View>
              </View>
              <View style={styles.receiptDivider} />
              <View style={styles.receiptRowBetween}>
                <Text style={styles.receiptLabel}>Ref Number</Text>
                <Text style={styles.receiptValue}>{order.id}</Text>
              </View>
              <View style={styles.receiptRowBetween}>
                <Text style={styles.receiptLabel}>Date</Text>
                <Text style={styles.receiptValues}>{order.created_at ? new Date(order.created_at).toLocaleDateString() : ''}</Text>
              </View>
              {/*
              <View style={styles.receiptRowBetween}>
                <Text style={styles.receiptLabel}>Store Name</Text>
                <Text style={styles.receiptValue}>{order.store_name || 'N/A'}</Text>
              </View>
              */}
              <View style={styles.receiptRowBetween}>
                <Text style={styles.receiptLabel}>Address</Text>
                <Text style={styles.receiptValues}>{order.address || 'N/A'}</Text>
              </View>
              <View style={styles.receiptRowBetween}>
                <Text style={styles.receiptLabel}>Quantity</Text>
                <Text style={styles.receiptValues}>{orderItems.reduce((sum, item) => sum + (item.quantity || 0), 0)}</Text>
              </View>
              <View style={styles.receiptDivider} />
            {voucherType && (
              <View style={styles.receiptRowBetween}>
                <Text style={styles.receiptLabel}>Voucher Applied</Text>
                <View style={styles.voucherBadge}>
                  <Text style={styles.voucherBadgeText}>{voucherType}</Text>
                </View>
              </View>
            )}
            <View style={styles.receiptRowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.receiptLabel}>Shipping Fee</Text>
                {voucherType && voucherType.toLowerCase().includes('free shipping') && (
                  <View style={styles.freeShippingBadge}>
                    <Text style={styles.freeShippingText}>FREE</Text>
                  </View>
                )}
              </View>
              <Text style={[
                styles.receiptValueBold,
                calculateShippingFee() === 0 && styles.freeShippingValue
              ]}>
                ₱{calculateShippingFee().toFixed(2)}
              </Text>
            </View>
            <View style={styles.receiptRowBetween}>
              <Text style={styles.receiptLabelTotal}>Total</Text>
              <Text style={styles.receiptValueTotal}>
                ₱{calculateFinalTotal().toFixed(2)}
              </Text>
            </View>
            </View>
            <TouchableOpacity
              style={styles.pdfBtn}
              onPress={async () => {
                const html = `
                  <html>
                    <head>
                      <meta name="viewport" content="width=device-width, initial-scale=1.0">
                      <style>
                        body { font-family: Arial, sans-serif; padding: 24px; }
                        h2 { color: #4CAF50; }
                        .row { display: flex; justify-content: space-between; margin-bottom: 8px; }
                        .label { color: #222; font-size: 15px; }
                        .value { color: #222; font-weight: bold; font-size: 15px; }
                        .divider { border-bottom: 1px solid #E0E0E0; margin: 12px 0; }
                      </style>
                    </head>
                    <body>
                      <h2>Order Receipt</h2>
                      <div class="row"><span class="label">Amount</span><span class="value">₱${subtotal ? Number(subtotal).toFixed(2) : order.total_amount?.toFixed(2)}</span></div>
                      <div class="row"><span class="label">Payment Method</span><span class="value">${order.payment_method}</span></div>
                      <div class="divider"></div>
                      <div class="row"><span class="label">Ref Number</span><span class="value">${order.id}</span></div>
                      <div class="row"><span class="label">Date</span><span class="value">${order.created_at ? new Date(order.created_at).toLocaleDateString() : ''}</span></div>
                      <div class="row"><span class="label">Address</span><span class="value">${order.address || 'N/A'}</span></div>
                      <div class="row"><span class="label">Quantity</span><span class="value">${orderItems.reduce((sum, item) => sum + (item.quantity || 0), 0)}</span></div>
                      <div class="divider"></div>
                      ${voucherType ? `<div class="row"><span class="label">Voucher Applied</span><span class="value">${voucherType}</span></div>` : ''}
                      <div class="row"><span class="label">Shipping Fee${voucherType && voucherType.toLowerCase().includes('free shipping') ? ' (FREE)' : ''}</span><span class="value">₱${calculateShippingFee().toFixed(2)}</span></div>
                      <div class="row"><span class="label">Total</span><span class="value">₱${calculateFinalTotal().toFixed(2)}</span></div>
                    </body>
                  </html>
                `;
                try {
                  const { uri } = await Print.printToFileAsync({ html, base64: false });
                  if (Platform.OS === 'ios' || Platform.OS === 'android') {
                    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Share PDF Receipt' });
                  } else {
                    await Linking.openURL(uri);
                  }
                } catch (err) {
                  Alert.alert('Error', 'Failed to generate PDF receipt.');
                }
              }}
            >
              <FontAwesome5 name="download" size={18} color="#4CAF50" style={{ marginRight: 8 }} />
              <Text style={styles.pdfBtnText}>Get PDF Receipt</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.homepageBtn} onPress={() => router.replace('/home')}>
              <Text style={styles.homepageBtnText}>Back to Homepage</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  confirmContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  confirmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#04ec23ff',
    paddingTop: 40,
    paddingBottom: 16,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    elevation: 2,
  },
  confirmHeaderText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#222',
    flex: 1,
    textAlign: 'center',
    marginRight: 32,
  },
  confirmContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  confirmIconCircle: {
    backgroundColor: '#E8F5E9',
    borderRadius: 50,
    width: 70,
    height: 70,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  confirmTitle: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 18,
    marginBottom: 12,
    textAlign: 'center',
  },
  confirmMessage: {
    color: '#222',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 32,
  },
  confirmViewOrderBtn: {
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    width: '100%',
    marginBottom: 16,
  },
  confirmViewOrderText: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 15,
    textAlign: 'center',
    letterSpacing: 1,
  },
  confirmContinueBtn: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    width: '100%',
    marginBottom: 8,
  },
  confirmContinueText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
    textAlign: 'center',
    letterSpacing: 1,
  },
  receiptModalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#67bd6aff',
    paddingTop: 15,
    paddingBottom: 16,
    paddingHorizontal: 16,
    elevation: 2,
  },
  backBtn: {
    marginRight: 16,
    padding: 4,
  },
  receiptHeaderText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#222',
    flex: 1,
    textAlign: 'center',
    marginRight: 32,
  },
  receiptScrollContent: {
    alignItems: 'center',
    padding: 0,
    paddingBottom: 32,
  },
  receiptIconCircle: {
    backgroundColor: '#E8F5E9',
    borderRadius: 50,
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 32,
    marginBottom: 16,
  },
  paymentTotalText: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 20,
    marginBottom: 18,
    textAlign: 'center',
  },
  receiptCard: {
    backgroundColor: '#F8F8F8',
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 18,
    width: '92%',
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 1,
  },
  receiptRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  receiptLabel: {
    color: '#222',
    fontSize: 15,
  },
  receiptValue: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 10,
  },
    receiptValues: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 13,
  },
  receiptValueAmount: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 17,
  },
  receiptLabelTotal: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 16,
  },
  receiptValueTotal: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 20,
  },
  receiptValueBold: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 15,
  },
  receiptMethodBadge: {
    backgroundColor: '#E8F5E9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 2,
    minWidth: 40,
    alignItems: 'center',
  },
  receiptMethodBadgeText: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 13,
  },
  receiptDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    marginVertical: 8,
  },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginTop: 8,
    marginBottom: 10,
    alignSelf: 'center',
    width: '92%',
    justifyContent: 'center',
  },
  pdfBtnText: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 15,
  },
  homepageBtn: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    alignSelf: 'center',
    width: '92%',
    marginTop: 4,
  },
  homepageBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 17,
    textAlign: 'center',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  container: {
    flexGrow: 1,
    backgroundColor: '#F8F8F8',
    alignItems: 'center',
    padding: 0,
    paddingBottom: 32,
  },
  viewOrderBtn: {
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 24,
    marginBottom: 10,
    alignItems: 'center',
    width: '90%',
    alignSelf: 'center',
  },
  viewOrderText: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 15,
    textAlign: 'center',
  },
  freeShippingBadge: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 8,
  },
  freeShippingText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  freeShippingValue: {
    textDecorationLine: 'line-through',
    color: '#4CAF50',
  },
  voucherBadge: {
    backgroundColor: '#E53935',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  voucherBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
});

export default CheckoutConfirmation;
