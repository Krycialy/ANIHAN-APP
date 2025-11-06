import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import { supabase } from '../lib/supabase';

export default function CropYieldTrackerScreen() {
  const navigation = useNavigation();
  const [saving, setSaving] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  
  useEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (saving) {
        // Prevent back action while saving
        return true;
      }
      if (showSuccessModal) {
        // Close success modal on back press and navigate back
        setShowSuccessModal(false);
        navigation.goBack();
        return true;
      }
      return false; // Allow default back behavior
    });

    return () => backHandler.remove();
  }, [saving, showSuccessModal]);
  
  const [cropName, setCropName] = useState('');
  const [numberOfHarvested, setNumberOfHarvested] = useState('');
  const [landCultivated, setLandCultivated] = useState('');
  const [landUnit, setLandUnit] = useState<'ha' | 'm²' | 'm'>('ha');
  const [avgWeightPerPiece, setAvgWeightPerPiece] = useState('');
  const [shopSellableTons, setShopSellableTons] = useState('');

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

  // Calculate tons
  const calculateTons = (): number => {
    const harvested = parseFloat(numberOfHarvested) || 0;
    const avgWeight = parseFloat(avgWeightPerPiece) || 0;
    return (harvested * avgWeight) / 1000;
  };

  // Convert land area to hectares
  const convertToHectares = (): number => {
    const land = parseFloat(landCultivated) || 0;
    switch (landUnit) {
      case 'ha':
        return land;
      case 'm²':
        return land * 0.0001;
      case 'm':
        return land * 0.000001;
      default:
        return 0;
    }
  };

  // Calculate overproduction
  const calculateOverproduction = (): number => {
    const tons = calculateTons();
    const sellable = parseFloat(shopSellableTons) || 0;
    return tons - sellable;
  };

  const tons = calculateTons();
  const overproduction = calculateOverproduction();
  const hectares = convertToHectares();

  const handleSave = async () => {
    if (!cropName.trim()) {
      showAlert('Missing Information', 'Please enter the crop name.');
      return;
    }
    if (!numberOfHarvested || parseFloat(numberOfHarvested) <= 0) {
      showAlert('Invalid Data', 'Please enter a valid number of harvested pieces.');
      return;
    }
    if (!landCultivated || parseFloat(landCultivated) <= 0) {
      showAlert('Invalid Data', 'Please enter a valid land cultivation area.');
      return;
    }
    if (!avgWeightPerPiece || parseFloat(avgWeightPerPiece) <= 0) {
      showAlert('Invalid Data', 'Please enter a valid average weight per piece.');
      return;
    }
    if (!shopSellableTons || parseFloat(shopSellableTons) <= 0) {
      showAlert('Invalid Data', 'Please enter shop sellable tons.');
      return;
    }

    // Validate that shop sellable tons doesn't exceed total tons
    const totalTons = calculateTons();
    const sellableTons = parseFloat(shopSellableTons);
    if (sellableTons > totalTons) {
      showAlert('Invalid Data', `Shop sellable tons (${sellableTons.toFixed(2)}) cannot exceed total tons (${totalTons.toFixed(2)}).`);
      return;
    }

    try {
      setSaving(true);
      
      // Get user ID from AsyncStorage
      const userStr = await AsyncStorage.getItem('currentUser');
      if (!userStr) {
        showAlert('Error', 'Please login to save crop yield data.');
        return;
      }
      
      const userObj = JSON.parse(userStr);
      const userId = userObj.id;
      
      // Save to database
      const { error } = await supabase
        .from('crop_yield_tracker')
        .insert({
          user_id: userId,
          crop_name: cropName,
          number_of_harvested: parseInt(numberOfHarvested),
          land_cultivated: parseFloat(landCultivated),
          land_unit: landUnit,
          avg_weight_per_piece: parseFloat(avgWeightPerPiece),
          total_tons: tons,
          shop_sellable_tons: parseFloat(shopSellableTons),
          overproduction: overproduction > 0 ? overproduction : null,
          hectares: hectares,
        });

      if (error) {
        console.error('Error saving crop yield:', error);
        showAlert('Error', 'Failed to save crop yield data. Please try again.');
        setSaving(false);
        return;
      }

      setShowSuccessModal(true);
      
      // Auto close modal after 2 seconds
      setTimeout(() => {
        setShowSuccessModal(false);
        navigation.goBack();
      }, 2000);
    } catch (error) {
      console.error('Error in handleSave:', error);
      showAlert('Error', 'Failed to save crop yield data. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader title="Crop Yield Tracker" showBackButton={true} />
      
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
        style={styles.keyboardWrapper}
      >
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Enter Harvest Details</Text>

          {/* Crop Name */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Name of the Crop</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g., Rice, Corn, Vegetables"
              placeholderTextColor="#999"
              value={cropName}
              onChangeText={setCropName}
            />
          </View>

          {/* Number of Harvested */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Number of Harvested (pcs)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter number of pieces harvested"
              placeholderTextColor="#999"
              keyboardType="numeric"
              value={numberOfHarvested}
              onChangeText={setNumberOfHarvested}
            />
          </View>

          {/* Land Cultivated */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Land Cultivated</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.textInput, { flex: 1, marginRight: 8 }]}
                placeholder="Enter land area"
                placeholderTextColor="#999"
                keyboardType="numeric"
                value={landCultivated}
                onChangeText={setLandCultivated}
              />
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={landUnit}
                  onValueChange={(value) => setLandUnit(value)}
                  style={styles.picker}
                >
                  <Picker.Item label="Hectare (ha)" value="ha" />
                  <Picker.Item label="Square Meter (m²)" value="m²" />
                  <Picker.Item label="Meter (m)" value="m" />
                </Picker>
              </View>
            </View>
            {landCultivated && parseFloat(landCultivated) > 0 && (
              <Text style={styles.convertedText}>
                Converted: {hectares.toFixed(6)} hectares
              </Text>
            )}
          </View>

          {/* Average Weight per Piece */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Average Weight per Piece (kg)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter average weight in kg"
              placeholderTextColor="#999"
              keyboardType="numeric"
              value={avgWeightPerPiece}
              onChangeText={setAvgWeightPerPiece}
            />
          </View>

          {/* Computed Tons */}
          <View style={styles.resultGroup}>
            <Text style={styles.label}>Total Tons (Auto-computed)</Text>
            <View style={styles.computedBox}>
              <Text style={styles.computedValue}>{tons.toFixed(2)} tons</Text>
            </View>
          </View>

          {/* Shop Sellable Tons */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Shop Sellable Tons</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter sellable tons"
              placeholderTextColor="#999"
              keyboardType="numeric"
              value={shopSellableTons}
              onChangeText={setShopSellableTons}
            />
          </View>

          {/* Overproduction Warning */}
          {overproduction > 0 && (
            <View style={styles.warningBox}>
              <FontAwesome5 name="exclamation-triangle" size={20} color="#F44336" />
              <Text style={styles.warningText}>
                Overproduction detected: {overproduction.toFixed(2)} tons extra!
              </Text>
            </View>
          )}

          {/* Summary Info */}
          {tons > 0 && (
            <View style={styles.summaryBox}>
              <Text style={styles.summaryTitle}>Harvest Summary</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Harvested:</Text>
                <Text style={styles.summaryValue}>{numberOfHarvested} pieces</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Tons:</Text>
                <Text style={styles.summaryValue}>{tons.toFixed(2)} tons</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Sellable Tons:</Text>
                <Text style={styles.summaryValue}>{parseFloat(shopSellableTons || '0').toFixed(2)} tons</Text>
              </View>
              {overproduction > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Overproduction:</Text>
                  <Text style={[styles.summaryValue, styles.warningValue]}>
                    {overproduction.toFixed(2)} tons
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Save Button */}
          <TouchableOpacity 
            style={[styles.saveButton, saving && styles.saveButtonDisabled]} 
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <>
                <ActivityIndicator size="small" color="#fff" />
                <Text style={styles.saveButtonText}>Saving...</Text>
              </>
            ) : (
              <>
                <FontAwesome5 name="save" size={18} color="#fff" />
                <Text style={styles.saveButtonText}>Save Crop Yield</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomNavigation />

      {/* Success Modal */}
      <Modal
        visible={showSuccessModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowSuccessModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <FontAwesome5 name="check-circle" size={48} color="#4CAF50" />
            </View>
            <Text style={styles.modalTitle}>Crop Yield Saved!</Text>
            <Text style={styles.modalText}>
              Crop: {cropName}
            </Text>
            <Text style={styles.modalText}>
              Harvested: {numberOfHarvested} pieces
            </Text>
            <Text style={styles.modalText}>
              Land: {landCultivated} {landUnit}
            </Text>
            <Text style={styles.modalText}>
              Total Tons: {tons.toFixed(2)} tons
            </Text>
            <Text style={styles.modalText}>
              Sellable: {parseFloat(shopSellableTons).toFixed(2)} tons
            </Text>
          </View>
        </View>
      </Modal>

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
              <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
                <Text style={styles.confirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  keyboardWrapper: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
    fontFamily: 'Poppins',
  },
  inputGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#555',
    marginBottom: 8,
    fontFamily: 'Poppins',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#333',
    backgroundColor: '#F9F9F9',
    fontFamily: 'Poppins',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    backgroundColor: '#F9F9F9',
    overflow: 'hidden',
    flex: 1,
    height: 50,
  },
  picker: {
    height: 50,
    color: '#666',
  },
  convertedText: {
    fontSize: 12,
    color: '#4CAF50',
    marginTop: 4,
    fontFamily: 'Poppins',
    fontStyle: 'italic',
  },
  resultGroup: {
    marginBottom: 18,
  },
  computedBox: {
    backgroundColor: '#E8F5E9',
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  computedValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
    fontFamily: 'Poppins',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    borderWidth: 1,
    borderColor: '#F44336',
    borderRadius: 8,
    padding: 12,
    marginBottom: 18,
  },
  warningText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F44336',
    marginLeft: 8,
    fontFamily: 'Poppins',
  },
  summaryBox: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 16,
    marginBottom: 18,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    fontFamily: 'Poppins',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'Poppins',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    fontFamily: 'Poppins',
  },
  warningValue: {
    color: '#F44336',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    padding: 16,
    marginTop: 8,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
    fontFamily: 'Poppins',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    alignItems: 'center',
  },
  modalIconContainer: {
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    fontFamily: 'Poppins',
  },
  modalText: {
    fontSize: 14,
    color: '#666',
    marginVertical: 4,
    textAlign: 'center',
    fontFamily: 'Poppins',
  },
  modalButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 40,
    marginTop: 16,
    width: '100%',
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Poppins',
  },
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


