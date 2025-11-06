import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, FlatList, Image, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import { decryptText, encryptText } from '../lib/encryptionUtils';
import { supabase } from '../lib/supabase';
interface StoreData {
  id: string;
  store_name: string;
  operation_time: string;
  latitude: number;
  longitude: number;
  crops_type: string;
  land_size?: number;
  soil_type?: string;
  created_at: string;
}


interface Product {
  id: string;
  name: string;
  price: string;
  icon: string;
  iconColor: string;
  quantity: string;
  rating: string;
}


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

const PRODUCT_ICONS = [
  { icon: 'apple-alt', color: '#FF69B4' },
  { icon: 'lemon', color: '#FFA500' },
  { icon: 'lemon', color: '#FFD700' },
  { icon: 'seedling', color: '#90EE90' },
  { icon: 'carrot', color: '#FFA07A' },
  { icon: 'pepper-hot', color: '#FF6347' },
  { icon: 'leaf', color: '#228B22' },
];

import { Picker } from '@react-native-picker/picker';
import { useLocalSearchParams } from 'expo-router';

export default function MyStoreScreen() {
  const navigation = useNavigation();
  const params = useLocalSearchParams();
  const initialTab = params.tab === 'Manage Product' ? 'Manage Product' : 'My Store';
  const [storeData, setStoreData] = useState<StoreData | null>(null);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showEditProduct, setShowEditProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<DBProduct | null>(null);
  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [productDiscount, setProductDiscount] = useState('');
  const [productQuantity, setProductQuantity] = useState('');
  const [productCategory, setProductCategory] = useState('');
  const [products, setProducts] = useState<DBProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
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
  
  // Helper function to convert image to base64
  const convertImageToBase64 = async (imageUri: string): Promise<string> => {
    try {
      // Use expo-file-system legacy API to read local files
      const base64 = await FileSystem.readAsStringAsync(imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      // Return as data URI
      return `data:image/jpeg;base64,${base64}`;
    } catch (error) {
      console.error('Error converting image to base64:', error);
      throw error;
    }
  };

  const loadProducts = async () => {
    setProductsLoading(true);
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        setProducts([]);
        setProductsLoading(false);
        return;
      }
      const currentUser = JSON.parse(currentUserString);
      const { data, error } = await supabase
        .from('my_products')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('id', { ascending: false });
      if (error) {
        setProducts([]);
      } else {
        setProducts(data || []);
      }
    } catch (e) {
      setProducts([]);
    } finally {
      setProductsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProducts();
    setRefreshing(false);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadStoreData();
  }, [navigation]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

  const loadStoreData = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        showAlert('Error', 'You must be logged in to view your store');
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      const { data, error } = await supabase
        .from('store-owner')
        .select('*')
        .eq('user_id', currentUser.id);

      if (error) {
        console.error('Error loading store data:', error);
        showAlert('Error', 'Failed to load store information');
        return;
      }

      if (Array.isArray(data) && data.length > 0) {
        setStoreData(data[0]);
      } else {
        setStoreData(null);
      }
    } catch (error) {
      console.error('Error in loadStoreData:', error);
      showAlert('Error', 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteProduct = async (productId: string, productName: string) => {
    showAlert(
      'Delete Product',
      `Are you sure you want to delete "${productName}"? Tap OK to proceed or close this to cancel.`,
      async () => {
        try {
              console.log('Attempting to delete product ID:', productId);
              
              // First try to actually delete the product
              const { data, error } = await supabase
                .from('my_products')
                .delete()
                .eq('id', productId)
                .select();

              if (error) {
                console.error('Supabase delete error:', JSON.stringify(error, null, 2));
                
                // Check if it's a foreign key constraint error
                if (error.message.includes('foreign key constraint') || error.message.includes('order_items')) {
                  showAlert(
                    'Cannot Delete', 
                    `This product has existing orders and cannot be deleted.\n\nIt will be marked as unavailable (quantity set to 0).`,
                    async () => {
                      // Soft delete: set quantity to 0
                      const { error: updateError } = await supabase
                        .from('my_products')
                        .update({ quantity: '0' })
                        .eq('id', productId);
                      
                      if (updateError) {
                        showAlert('Error', 'Failed to update product.');
                      } else {
                        showAlert('Success', 'Product marked as unavailable (quantity set to 0).');
                        await loadProducts();
                      }
                    }
                  );
                } else {
                  showAlert(
                    'Delete Failed', 
                    `Error: ${error.message}`
                  );
                }
                return;
              }

              console.log('Delete successful, data:', data);
              showAlert('Success', 'Product deleted successfully!');
              await loadProducts(); // Refresh the products list
            } catch (error) {
              console.error('Unexpected error deleting product:', error);
              showAlert('Error', `An unexpected error occurred: ${error}`);
            }
          }
    );
  };

  const renderProduct = ({ item, index }: { item: DBProduct, index: number }) => {
    const iconData = PRODUCT_ICONS[index % PRODUCT_ICONS.length];
    return (
      <TouchableOpacity style={styles.productCard}>
        <View style={styles.productActions}>
          <TouchableOpacity 
            style={styles.editButton}
            onPress={async () => {
              setEditingProduct(item);
              setProductName(item.name);
              setProductPrice(item.price);
              setProductQuantity(item.quantity);
              setProductCategory(item.category);
              // Decrypt the description before showing it
              const decryptedDescription = item.description ? await decryptText(item.description) : '';
              setProductDescription(decryptedDescription);
              setProductDiscount(item.discount || '');
              setSelectedImage(item.image_url || null);
              setShowEditProduct(true);
            }}
          >
            <FontAwesome5 name="edit" size={14} color="#4CAF50" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.deleteButton}
            onPress={() => handleDeleteProduct(item.id, item.name)}
          >
            <FontAwesome5 name="trash" size={14} color="#FF4444" />
          </TouchableOpacity>
        </View>
        <View style={styles.productImageContainer}>
          {item.image_url ? (
            <Image source={{ uri: item.image_url }} style={{ width: 80, height: 80, borderRadius: 8, resizeMode: 'cover' }} />
          ) : (
            <FontAwesome5 name={iconData.icon} size={40} color={iconData.color} />
          )}
        </View>
        <View style={styles.productInfo}>
          <Text style={styles.productName}>{item.name}</Text>
          <Text style={styles.productPrice}>₱{item.price}</Text>
          <View style={styles.productDetails}>
            <View style={styles.quantityContainer}>
              <FontAwesome5 name="weight-hanging" size={12} color="#666" />
              <Text style={styles.quantityText}>{item.quantity}</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const handleAddProduct = async () => {
    setShowAddProduct(true);
  };

  const pickImage = async () => {
    try {
      // Request permission first
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Permission Required', 'Please allow access to your photo library to upload images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        
        setSelectedImage(result.assets[0].uri);
        showAlert('Success', 'Image uploaded successfully!');
      }
    } catch (error) {
      console.error('Image picker error:', error);
      showAlert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const getPriceLabel = () => {
    if (productCategory === 'Vegetable' || productCategory === 'Fruits') {
      return 'Price per Kilo';
    } else if (productCategory === 'Sapling' || productCategory === 'Farming tools') {
      return 'Price per Piece';
    } else if (productCategory === 'Seeds') {
      return 'Price per Pack';
    } else if (productCategory === 'Fertilizer') {
      return 'Price per Sack';
    }
    return 'Price';
  };

  const getQuantityLabel = () => {
    // Always show as Stock regardless of category
    return 'Stock';
  };

  const handleSaveProduct = async () => {
    if (!productName || !productPrice || !productQuantity || !productCategory) {
      showAlert('Error', 'Please fill in all required fields.');
      return;
    }

    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      if (!currentUserString) {
        showAlert('Error', 'User not found.');
        return;
      }
      const currentUser = JSON.parse(currentUserString);
      
      // Use the user ID directly from the stored session
      const userId = currentUser.id;
      
      if (!userId) {
        showAlert('Error', 'Could not find user id.');
        return;
      }

      let storeId = '';
      if (storeData && storeData.id) {
        storeId = storeData.id;
      } else {
    
        const { data: storeRows, error: storeError } = await supabase
          .from('store-owner')
          .select('id')
          .eq('user_id', userId)
          .single();
        if (!storeError && storeRows && storeRows.id) {
          storeId = storeRows.id;
        }
      }
      if (!storeId) {
        showAlert('Error', 'Could not find your store.');
        return;
      }

      let imageUrl = selectedImage;

      // Convert image to base64 if it's a local file
      if (selectedImage && (selectedImage.startsWith('file://') || selectedImage.startsWith('content://'))) {
        try {
          console.log('Converting image to base64...');
          imageUrl = await convertImageToBase64(selectedImage);
          console.log('Image converted to base64 successfully');
        } catch (error) {
          console.error('Error converting image:', error);
          showAlert('Warning', 'Failed to process image. Product will be saved without image.');
          imageUrl = null;
        }
      }

      // Encrypt the product description before storing
      const encryptedDescription = productDescription ? await encryptText(productDescription) : '';

      const { error } = await supabase
        .from('my_products')
        .insert([
          {
            user_id: userId,
            name: productName,
            price: productPrice,
            quantity: productQuantity,
            category: productCategory,
            description: encryptedDescription,
            discount: productDiscount,
            image_url: imageUrl,
            store_id: storeId,
          },
        ]);

      if (error) {
        showAlert('Error', 'Failed to save product.');
      } else {
        showAlert('Success', 'Product saved!');
        setShowAddProduct(false);
        setProductName('');
        setProductPrice('');
        setProductQuantity('');
        setProductCategory('');
        setProductDescription('');
        setProductDiscount('');
        setSelectedImage(null);
        loadProducts();
      }
    } catch (e) {
      showAlert('Error', 'An unexpected error occurred.');
    }
  };

  const handleUpdateProduct = async () => {
    if (!productName || !productPrice || !productQuantity || !productCategory) {
      showAlert('Error', 'Please fill in all required fields.');
      return;
    }

    if (!editingProduct) {
      showAlert('Error', 'No product selected for editing.');
      return;
    }

    try {
      let imageUrl = selectedImage;

      // Convert image to base64 if it's a new local file
      if (selectedImage && (selectedImage.startsWith('file://') || selectedImage.startsWith('content://'))) {
        try {
          console.log('Converting image to base64...');
          imageUrl = await convertImageToBase64(selectedImage);
          console.log('Image converted to base64 successfully');
        } catch (error) {
          console.error('Error converting image:', error);
          showAlert('Warning', 'Failed to process image. Product will be updated without changing the image.');
          imageUrl = editingProduct.image_url; // Keep existing image
        }
      }

      // Encrypt the product description before storing
      const encryptedDescription = productDescription ? await encryptText(productDescription) : '';

      const { error } = await supabase
        .from('my_products')
        .update({
          name: productName,
          price: productPrice,
          quantity: productQuantity,
          category: productCategory,
          description: encryptedDescription,
          discount: productDiscount,
          image_url: imageUrl,
        })
        .eq('id', editingProduct.id);

      if (error) {
        console.error('Update error:', error);
        showAlert('Error', 'Failed to update product.');
      } else {
        showAlert('Success', 'Product updated successfully!');
        setShowEditProduct(false);
        setEditingProduct(null);
        setProductName('');
        setProductPrice('');
        setProductQuantity('');
        setProductCategory('');
        setProductDescription('');
        setProductDiscount('');
        setSelectedImage(null);
        loadProducts();
      }
    } catch (e) {
      console.error('Unexpected error:', e);
      showAlert('Error', 'An unexpected error occurred.');
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="My Store" 
        showBackButton={true}
        onBackPress={() => navigation.goBack()}
      />

      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'My Store' && styles.activeTab]}
          onPress={() => setActiveTab('My Store')}
        >
          <Text style={[styles.tabText, activeTab === 'My Store' && styles.activeTabText]}>
            My Store
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'Manage Product' && styles.activeTab]}
          onPress={() => setActiveTab('Manage Product')}
        >
          <Text style={[styles.tabText, activeTab === 'Manage Product' && styles.activeTabText]}>
            Manage Product
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'My Store' ? (
        <ScrollView style={styles.content}>
          
          <View style={styles.storeInfoCard}>
            <View style={styles.storeHeader}>
              <View style={styles.storeIcon}>
                <FontAwesome5 name="store" size={24} color="#4CAF50" />
              </View>
              <View style={styles.storeDetails}>
                <Text style={styles.storeName}>{storeData?.store_name || 'My Store'}</Text>
                <Text style={styles.storeLocation}>
                  {storeData?.latitude.toFixed(6)}, {storeData?.longitude.toFixed(6)}
                </Text>
                <Text style={styles.operationTime}>
                  Operating Hours: {storeData?.operation_time}
                </Text>
              </View>
            </View>
            
            <View style={styles.storeStats}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{storeData?.crops_type}</Text>
                <Text style={styles.statLabel}>Crops Type</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{storeData?.land_size ? `${storeData.land_size} sqm` : '-'}</Text>
                <Text style={styles.statLabel}>Land Size</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{storeData?.soil_type || '-'}</Text>
                <Text style={styles.statLabel}>Soil Type</Text>
              </View>
            </View>
          </View>

        </ScrollView>
      ) : (
        <View style={styles.content}>
          <TouchableOpacity style={styles.addProductButton} onPress={handleAddProduct}>
            <FontAwesome5 name="plus" size={18} color="#fff" />
            <Text style={styles.addProductText}>ADD NEW PRODUCT</Text>
          </TouchableOpacity>

          <Modal
            visible={showAddProduct}
            animationType="slide"
            transparent
            onRequestClose={() => setShowAddProduct(false)}
          >
            <Pressable style={styles.modalOverlay} onPress={() => setShowAddProduct(false)} />
            <View style={styles.modalContainer}>
              <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
                <TouchableOpacity
                  style={styles.imageUploadBox}
                  onPress={pickImage}
                  activeOpacity={0.7}
                >
                  {selectedImage ? (
                    <Image
                      source={{ uri: selectedImage }}
                      style={{ width: 80, height: 80, borderRadius: 8, resizeMode: 'cover' }}
                    />
                  ) : (
                    <View style={{ alignItems: 'center' }}>
                      <FontAwesome5 name="image" size={24} color="#bbb" />
                      <Text style={{ color: '#4CAF50', marginTop: 8 }}>
                        Click here to upload or drop image here
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
                <Text style={styles.inputLabel}>Name</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="Product Name"
                  placeholderTextColor="#999"
                  value={productName}
                  onChangeText={setProductName}
                />
                
                <Text style={styles.inputLabel}>Category</Text>
                <View style={styles.pickerContainer}> 
                  <Picker
                    selectedValue={productCategory}
                    onValueChange={setProductCategory}
                    style={styles.pickerStyle}
                  >
                    <Picker.Item label="Select Category" value="" />
                    <Picker.Item label="Vegetable" value="Vegetable" />
                    <Picker.Item label="Sapling" value="Sapling" />
                    <Picker.Item label="Seeds" value="Seeds" />
                    <Picker.Item label="Fertilizer" value="Fertilizer" />
                    <Picker.Item label="Farming tools" value="Farming tools" />
                    <Picker.Item label="Fruits" value="Fruits" />
                  </Picker>
                </View>

                <Text style={styles.inputLabel}>{getPriceLabel()}</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder={getPriceLabel()}
                  placeholderTextColor="#999"
                  value={productPrice}
                  onChangeText={setProductPrice}
                  keyboardType="numeric"
                />
                <Text style={styles.inputLabel}>{getQuantityLabel()}</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder={getQuantityLabel()}
                  placeholderTextColor="#999"
                  value={productQuantity}
                  onChangeText={setProductQuantity}
                  keyboardType="numeric"
                />
                
                <Text style={styles.inputLabel}>Description</Text>
                <TextInput
                  style={[styles.inputField, styles.descriptionField]}
                  placeholder="Description"
                  placeholderTextColor="#999"
                  value={productDescription}
                  onChangeText={setProductDescription}
                  multiline={true}
                  numberOfLines={4}
                  textAlignVertical="top"
                />
                <Text style={styles.inputLabel}>Discount (%)</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="Enter discount percentage (e.g., 10 for 10%)"
                  placeholderTextColor="#999"
                  value={productDiscount}
                  onChangeText={setProductDiscount}
                  keyboardType="numeric"
                />
                
                <TouchableOpacity style={styles.saveButton} onPress={handleSaveProduct}>
                  <Text style={styles.saveButtonText}>SAVE</Text>
                </TouchableOpacity>

              </ScrollView>
            </View>
          </Modal>

          {/* Edit Product Modal */}
          <Modal
            visible={showEditProduct}
            animationType="slide"
            transparent
            onRequestClose={() => {
              setShowEditProduct(false);
              setEditingProduct(null);
              setProductName('');
              setProductPrice('');
              setProductQuantity('');
              setProductCategory('');
              setProductDescription('');
              setProductDiscount('');
              setSelectedImage(null);
            }}
          >
            <TouchableOpacity 
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => {
                setShowEditProduct(false);
                setEditingProduct(null);
                setProductName('');
                setProductPrice('');
                setProductQuantity('');
                setProductCategory('');
                setProductDescription('');
                setProductDiscount('');
                setSelectedImage(null);
              }}
            >
            </TouchableOpacity>
            <View style={styles.modalContainer}>
              <TouchableOpacity 
                style={{ position: 'absolute', top: 10, right: 10, zIndex: 10 }}
                onPress={() => {
                  setShowEditProduct(false);
                  setEditingProduct(null);
                  setProductName('');
                  setProductPrice('');
                  setProductQuantity('');
                  setProductCategory('');
                  setProductDescription('');
                  setProductDiscount('');
                  setSelectedImage(null);
                }}
              >
                <FontAwesome5 name="times" size={24} color="#666" />
              </TouchableOpacity>
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={{ fontSize: 20, fontWeight: 'bold', marginBottom: 12, color: '#333', textAlign: 'center', marginTop: 10 }}>
                  Edit Product
                </Text>

                <TouchableOpacity style={styles.imageUploadBox} onPress={pickImage}>
                  {selectedImage ? (
                    <Image source={{ uri: selectedImage }} style={{ width: 100, height: 100, borderRadius: 8 }} />
                  ) : (
                    <>
                      <FontAwesome5 name="camera" size={32} color="#4CAF50" />
                      <Text style={{ marginTop: 8, color: '#4CAF50', fontSize: 14 }}>Upload Image</Text>
                    </>
                  )}
                </TouchableOpacity>

                <Text style={styles.inputLabel}>Product Name</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="Product Name"
                  placeholderTextColor="#999"
                  value={productName}
                  onChangeText={setProductName}
                />
                
                <Text style={styles.inputLabel}>Category</Text>
                <View style={{ borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 6, backgroundColor: '#FAFAFA', marginBottom: 12 }}>
                  <Picker
                    selectedValue={productCategory}
                    onValueChange={(itemValue: string) => setProductCategory(itemValue)}
                    style={{ color: '#333' }}
                  >
                    <Picker.Item label="Select Category" value="" />
                    <Picker.Item label="Vegetable" value="Vegetable" />
                    <Picker.Item label="Fruits" value="Fruits" />
                    <Picker.Item label="Seeds" value="Seeds" />
                    <Picker.Item label="Fertilizer" value="Fertilizer" />
                    <Picker.Item label="Sapling" value="Sapling" />
                    <Picker.Item label="Farming tools" value="Farming tools" />
                  </Picker>
                </View>
                <Text style={styles.inputLabel}>{getPriceLabel()}</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder={getPriceLabel()}
                  placeholderTextColor="#999"
                  value={productPrice}
                  onChangeText={setProductPrice}
                  keyboardType="numeric"
                />
                <Text style={styles.inputLabel}>{getQuantityLabel()}</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder={getQuantityLabel()}
                  placeholderTextColor="#999"
                  value={productQuantity}
                  onChangeText={setProductQuantity}
                  keyboardType="numeric"
                />
                
                <Text style={styles.inputLabel}>Description</Text>
                <TextInput
                  style={[styles.inputField, styles.descriptionField]}
                  placeholder="Description"
                  placeholderTextColor="#999"
                  value={productDescription}
                  onChangeText={setProductDescription}
                  multiline={true}
                  numberOfLines={4}
                  textAlignVertical="top"
                />
                <Text style={styles.inputLabel}>Discount (%)</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="Enter discount percentage (e.g., 10 for 10%)"
                  placeholderTextColor="#999"
                  value={productDiscount}
                  onChangeText={setProductDiscount}
                  keyboardType="numeric"
                />
                
                <TouchableOpacity style={styles.saveButton} onPress={handleUpdateProduct}>
                  <Text style={styles.saveButtonText}>UPDATE</Text>
                </TouchableOpacity>

              </ScrollView>
            </View>
          </Modal>

          <FlatList
            data={products}
            renderItem={renderProduct}
            keyExtractor={(item) => item.id}
            numColumns={2}
            contentContainerStyle={styles.productsContainer}
            columnWrapperStyle={styles.productRow}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={['#4CAF50']}
                tintColor="#4CAF50"
              />
            }
            ListEmptyComponent={productsLoading ? <Text>Loading products...</Text> : <Text>No products found.</Text>}
          />
        </View>
      )}

      {/* Custom Alert Modal */}
      <Modal
        visible={showAlertModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!alertAction) {
            hideAlert();
          }
        }}
      >
        <TouchableOpacity 
          style={styles.alertOverlay}
          activeOpacity={1}
          onPress={hideAlert}
        >
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            <View style={styles.alertBox}>
              <Text style={styles.alertTitle}>{alertTitle}</Text>
              <Text style={styles.alertMessage}>{alertMessage}</Text>
              
              {alertAction ? (
                // Show Cancel and Delete buttons for confirmation dialogs
                <View style={styles.alertButtonContainer}>
                  <TouchableOpacity 
                    onPress={() => {
                      setShowAlertModal(false);
                      setAlertAction(null);
                    }} 
                    style={[styles.alertButton, styles.cancelButton]}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => {
                      setShowAlertModal(false);
                      if (alertAction) {
                        alertAction();
                        setAlertAction(null);
                      }
                    }} 
                    style={[styles.alertButton, styles.confirmButton]}
                  >
                    <Text style={styles.confirmButtonText}>
                      {alertTitle === 'Delete Product' || alertTitle === 'Cannot Delete' ? 'OK' : 'OK'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                // Show single OK button for informational alerts
                <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
                  <Text style={styles.confirmButtonText}>OK</Text>
                </TouchableOpacity>
              )}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  modalContainer: {
    position: 'absolute',
    top: '4%',
    left: 0,
    right: 0,
    bottom: '4%',
    marginHorizontal: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 20,
    zIndex: 2,
    margin: 5,
    elevation: 10,
  },
  saveButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 6,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabContainer: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    paddingHorizontal: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#4CAF50',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  activeTabText: {
    color: '#4CAF50',
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  storeInfoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  storeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  storeIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E8F5E8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  storeDetails: {
    flex: 1,
  },
  storeName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  storeLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  operationTime: {
    fontSize: 14,
    color: '#666',
  },
  storeStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 16,
    flexWrap: 'wrap',
    gap: 12,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
    minWidth: 80,
    paddingHorizontal: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: 4,
    textAlign: 'center',
    flexWrap: 'wrap',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  quickActions: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionButton: {
    alignItems: 'center',
    padding: 16,
  },
  quickActionText: {
    fontSize: 12,
    color: '#4CAF50',
    marginTop: 8,
    fontWeight: '500',
  },
  addProductButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 8,
    marginBottom: 20,
  },
  addProductText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  productsContainer: {
    paddingBottom: 20,
  },
  productRow: {
    justifyContent: 'space-between',
  },
  productCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 16,
    width: '48%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    position: 'relative',
  },
  productActions: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    gap: 8,
    zIndex: 1,
  },
  editButton: {
    backgroundColor: '#fff',
    borderRadius: 15,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  deleteButton: {
    backgroundColor: '#fff',
    borderRadius: 15,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  productImageContainer: {
    width: '100%',
    height: 120,
    backgroundColor: '#f8f9fa',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  productInfo: {
    padding: 12,
  },
  productName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: 8,
  },
  productDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  addProductFormContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  imageUploadBox: {
    borderWidth: 1,
    borderColor: '#bbb',
    borderStyle: 'dashed',
    borderRadius: 8,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: '#fafafa',
  },
  inputLabel: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: 'bold',
    marginBottom: 4,
    marginTop: 8,
  },
  inputField: {
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 6,
    padding: 10,
    marginBottom: 8,
    backgroundColor: '#fff',
    color: '#000',
  },
  descriptionField: {
    height: 100,
    paddingTop: 10,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 6,
    marginBottom: 8,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  pickerStyle: {
    height: 50,
    width: '100%',
    color: '#333',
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
    marginBottom: 20,
  },
  alertButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  alertButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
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
    fontWeight: '600',
    fontSize: 16,
  },
  confirmButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  singleAlertButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
});





