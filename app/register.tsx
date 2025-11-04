import { supabase } from '@/lib/supabase';
// Temporarily use mock for testing in Expo Go
import { registerForPushNotificationsAsync } from '@/lib/notificationServiceMock';
// Use this after installing development build:
// import { registerForPushNotificationsAsync } from '@/lib/notificationService';
import { encryptText } from '@/lib/encryptionUtils';
import { FontAwesome, FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { readAsStringAsync } from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Dimensions, Image, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function RegisterScreen() {
  const municipalities = [
    'Agoncillo', 'Alitagtag', 'Balayan', 'Balete', 'Batangas City', 'Bauan',
    'Calaca City', 'Calatagan', 'Cuenca', 'Ibaan', 'Laurel', 'Lemery',
    'Lian', 'Lipa City', 'Lobo', 'Mabini', 'Malvar', 'Mataas na Kahoy',
    'Nasugbu', 'Padre Garcia', 'Rosario', 'San Jose', 'San Juan', 'San Luis',
    'San Nicolas', 'San Pascual', 'Sta. Teresita', 'Sto. Tomas City', 'Taal',
    'Talisay', 'Tanauan City', 'Tingloy', 'Tuy', 'Tysan'
  ];

  const barangaysByMunicipality: { [key: string]: string[] } = {
    'Agoncillo': ['Adia', 'Bagong Sikat', 'Balangon', 'Banyaga', 'Bilibinwang', 'Bangin', 'Barigon', 'Coral Na Munti', 'Guitna', 'Mabini', 'Pamiga', 'Panhulan', 'Pansipit', 'Poblacion', 'Pook', 'San Jacinto', 'San Teodoro', 'Santa Cruz', 'Santo Tomas', 'Subic Ibaba', 'Subic Ilaya'],
    'Alitagtag': ['Balagbag', 'Concepcion', 'Concordia', 'Dalipit East', 'Dalipit West', 'Dominador East', 'Dominador West', 'Munlawin Sur', 'Munlawin Norte', 'Muzon Primero', 'Muzon Segundo', 'Pinagkurusan', 'Ping-As', 'Poblacion East', 'Poblacion West', 'San Jose', 'Santa Cruz', 'Tadlac', 'San Juan'],
    'Balayan': ['Baclaran', 'Concordia', 'Barangay 10 (Pob.)', 'Barangay 11 (Pob.)', 'Barangay 12 (Pob.)', 'Barangay 2 (Pob.)', 'Barangay 3 (Pob.)', 'Barangay 4 (Pob.)', 'Barangay 5 (Pob.)', 'Barangay 6 (Pob.)', 'Barangay 7 (Pob.)', 'Barangay 8 (Pob.)', 'Barangay 9 (Pob.)', 'Barangay 10', 'Barangay 11', 'Barangay 12', 'Calan', 'Caloocan', 'Calzada', 'Canda', 'Carenahan', 'Caybunga', 'Cayponce', 'Dalig', 'Dao', 'Dilao', 'Duhatan', 'Durungao', 'Gimalas', 'Gumamela', 'Lagnas', 'Lanatan', 'Langgangan', 'Lucban Putol', 'Lucban Pook', 'Magabe', 'Malalay', 'Malibu City', 'Munting Tubig', 'Navotas', 'Patugo', 'Palikpikan', 'Palincaro', 'Pooc', 'Sambat', 'Sampaga', 'San Juan', 'San Piro', 'Santol', 'Sukol', 'Tactac', 'Taludtud', 'Tanggoy'],
    'Balete': ['Alangilan', 'Calawit', 'Looc', 'Magapi', 'Makina', 'Malabanan', 'Paligawan', 'Palsara', 'Poblacion', 'Sala', 'Sampalocan', 'Solis', 'San Sebastian'],
    'Bauan': ['Alangilan', 'Calawit', 'Looc', 'Magapi', 'Makina', 'Malabanan', 'Paligawan', 'Palsara', 'Poblacion', 'Sala', 'Sampalocan', 'Solis', 'San Sebastian'],
    'Batangas City': ['Alangilan', 'Balagtas', 'Balete', 'Banaba Center', 'Banaba Kanluran', 'Banaba Silangan', 'Banaba Ibaba', 'Bilogo', 'Maapas', 'Bolbok', 'Bukal', 'Calicanto', 'Catandala', 'Concepcion', 'Conde Itaas', 'Conde Labak', 'Cuta', 'Dalig', 'Dela Paz', 'Dela Paz Pulot Aplaya', 'Dela Paz Pulot Itaas', 'Dumuclay', 'Dumantay', 'Gulod Itaas', 'Gulod Labak', 'Haligue Kanluran', 'Haligue Silangan', 'Ilijan', 'Kumba', 'Kumintang Ibaba', 'Kumintang Ilaya', 'Libjo', 'Liponpon, Isla Verde', 'Mahabang Dahilig', 'Mahabang Parang', 'Mahacot Silangan', 'Mahacot Kanluran', 'Malalim', 'Malibayo', 'Malitam', 'Maruclap', 'Mabacong (Matoco)', 'Pagkilatan', 'Paharang Kanluran', 'Paharang Silangan', 'Pallocan Silangan', 'Pallocan Kanluran', 'Pinamucan', 'Pinamucan Ibaba', 'Pinamucan Silangan', 'Barangay 1 (Pob.)', 'Barangay 10 (Pob.)', 'Barangay 11 (Pob.)', 'Barangay 12 (Pob.)', 'Barangay 13 (Pob.)', 'Barangay 14 (Pob.)', 'Barangay 15 (Pob.)', 'Barangay 16 (Pob.)', 'Barangay 17 (Pob.)', 'Barangay 18 (Pob.)', 'Barangay 19 (Pob.)', 'Barangay 2 (Pob.)', 'Barangay 20 (Pob.)', 'Barangay 21 (Pob.)', 'Barangay 22 (Pob.)', 'Barangay 23 (Pob.)', 'Barangay 24 (Pob.)', 'Barangay 3 (Pob.)', 'Barangay 4 (Pob.)', 'Barangay 5 (Pob.)', 'Barangay 6 (Pob.)', 'Barangay 7 (Pob.)', 'Barangay 8 (Pob.)', 'Barangay 9 (Pob.)', 'Sampaga', 'San Agapito, Isla Verde', 'San Agustin Kanluran, Isla Verde', 'San Agustin Silangan, Isla Verde', 'San Andres, Isla Verde', 'San Antonio, Isla Verde', 'San Isidro', 'San José Sico', 'San Miguel', 'San Pedro', 'Santa Clara', 'Santa Rita Aplaya', 'Santa Rita Karsada', 'Santo Domingo', 'Santo Niño', 'Simlong', 'Sirang Lupa', 'Sorosoro Ibaba', 'Sorosoro Ilaya', 'Sorosoro Karsada', 'Tabangao Aplaya', 'Tabangao Ambulong', 'Tabangao Dao', 'Talahib Pandayan', 'Talahib Payapa', 'Talumpok Kanluran', 'Talumpok Silangan', 'Tinga Itaas', 'Tinga Labak', 'Tulo', 'Wawa'],
    'Calaca City': ['Bagong Tubig', 'Baclas', 'Balimbing', 'Bambang', 'Barangay 1 (Pob.)', 'Barangay 2 (Pob.)', 'Barangay 3 (Pob.)', 'Barangay 4 (Pob.)', 'Barangay 5 (Pob.)', 'Barangay 6 (Pob.)', 'Bisaya', 'Cahil', 'Caluangan', 'Calantas', 'Camastilisan', 'Coral Ni Lopez (Sugod)', 'Coral Ni Bacal', 'Dacanlao', 'Dila', 'Loma', 'Lumbang Calzada', 'Lumbang Na Bata', 'Lumbang Na Matanda', 'Madalunot', 'Makina', 'Matipok', 'Munting Coral', 'Niyugan', 'Pantay', 'Puting Bato West', 'Puting Kahoy', 'Puting Bato East', 'Quisumbing', 'Salong', 'San Rafael', 'Sinisian', 'Taklang Anak', 'Talisay', 'Tamayo', 'Timbain'],
    'Calatagan': ['Bagong Silang', 'Baha', 'Balibago', 'Balitoc', 'Biga', 'Bucal', 'Carlosa', 'Carretunan', 'Encarnacion', 'Gulod', 'Hukay', 'Lucsuhin', 'Luya', 'Paraiso', 'Barangay 1 (Pob.)', 'Barangay 2 (Pob.)', 'Barangay 3 (Pob.)', 'Barangay 4 (Pob.)', 'Quilitisan', 'Real', 'Sambungan', 'Sta. Ana', 'Talibayog', 'Talisay', 'Tanagan'],
    'Cuenca': ['Balagbag', 'Bungahan', 'Calumayin', 'Dalipit East', 'Dalipit West', 'Dita', 'Don Juan', 'Emmanuel', 'Ibabao', 'Labac', 'Pinagkaisahan', 'San Felipe', 'San Isidro', 'Barangay 1 (Pob.)', 'Barangay 2 (Pob.)', 'Barangay 3 (Pob.)', 'Barangay 4 (Pob.)', 'Barangay 5 (Pob.)', 'Barangay 6 (Pob.)', 'Barangay 7 (Pob.)', 'Barangay 8 (Pob.)'],
    'Ibaan': ['Bago', 'Balanga', 'Bungahan', 'Calamias', 'Catandala', 'Coliat', 'Dayapan', 'Lapu-lapu', 'Lucsuhin', 'Mabalor', 'Malainin', 'Matala', 'Munting-Tubig', 'Palindan', 'Pangao', 'Panghayaan', 'Poblacion', 'Quilo', 'Sabang', 'Salaban I', 'Salaban II', 'San Agustin', 'Sandalan', 'Santo Niño', 'Talaibon', 'Tulay'],
    'Laurel': ['As-Is', 'Balakilong', 'Berinayan', 'Bugaan East', 'Bugaan West', 'Buso-buso', 'Dayap Itaas', 'Gulod', 'Leviste', 'Molinete', 'Niyugan', 'Paliparan', 'Barangay 1 (Pob.)', 'Barangay 2 (Pob.)', 'Barangay 3 (Pob.)', 'Barangay 4 (Pob.)', 'Barangay 5 (Pob.)', 'San Gabriel', 'San Gregorio', 'Santa Maria', 'Ticub'],
    'Lemery': ['Anak-Dagat', 'Arumahan', 'Ayao-iyao', 'Bagong Pook', 'Bagong Sikat', 'Balanga', 'Bukal', 'Cahilan I', 'Cahilan II', 'Dayapan', 'Dita', 'Gulod', 'Lucky', 'Maguihan', 'Mahabang Dahilig', 'Mahayahay', 'Maigsing Dahilig', 'Maligaya', 'Malinis', 'Masalisi', 'Mataas Na Bayan', 'Matingain I', 'Matingain II', 'Mayasang', 'Niugan', 'Nonong Casto', 'Palanas', 'Payapa Ibaba', 'Payapa Ilaya', 'District I (Pob.)', 'District II (Pob.)', 'District III (Pob.)', 'District IV (Pob.)', 'Rizal', 'Sambal Ibaba', 'Sambal Ilaya', 'San Isidro Ibaba', 'San Isidro Itaas', 'Sangalang', 'Talaga', 'Tubigan', 'Tubuan', 'Wawa Ibaba', 'Wawa Ilaya', 'Sinisian East', 'Sinisian West'],
    'Lian': ['Bagong Pook', 'Balibago', 'Binubusan', 'Bungahan', 'Cumba', 'Humayingan', 'Kapito', 'Lumaniag', 'Luyahan', 'Malaruhatan', 'Matabungkay', 'Barangay 1 Also known as Bonbon(Pob.)', 'Barangay 2 (Pob.)', 'Barangay 3 (Pob.)', 'Barangay 4 (Pob.)', 'Barangay 5 Tabok City(Pob.)', 'Prenza', 'Puting-Kahoy', 'San Diego'],
    'Lipa City': ['Adya', 'Anilao', 'Anilao-Labac', 'Antipolo Del Norte', 'Antipolo Del Sur', 'Bagong Pook', 'Balintawak', 'Banaybanay', 'Bolbok', 'Bugtong na Pulo', 'Bulacnin', 'Bulaklakan', 'Calamias', 'Cumba', 'Dagatan', 'Duhatan', 'Halang', 'Inosluban', 'Kayumanggi', 'Labac', 'Latag', 'Lodlod', 'Lumbang', 'Mabini', 'Malagonlong', 'Malitlit', 'Marauoy', 'Mataas Na Lupa', 'Munting Pulo', 'Pagolingin Bata', 'Pagolingin East', 'Pagolingin West', 'Pangao', 'Pinagkawitan', 'Pinagtongulan', 'Plaridel', 'Poblacion Barangay 1', 'Poblacion Barangay 2', 'Poblacion Barangay 3', 'Poblacion Barangay 4', 'Poblacion Barangay 5', 'Poblacion Barangay 6', 'Poblacion Barangay 7', 'Poblacion Barangay 8', 'Poblacion Barangay 9', 'Poblacion Barangay 9-A', 'Poblacion Barangay 10', 'Poblacion Barangay 11', 'Poblacion Barangay 12', 'Pusil', 'Quezon', 'Rizal', 'Sabang', 'Sampaguita', 'San Benito', 'San Carlos', 'San Celestino', 'San Francisco', 'San Guillermo', 'San Isidro (formerly Sapac)', 'San Jose', 'San Lucas', 'San Salvador', 'San Sebastian (Balagbag)', 'Santo Niño', 'Santo Toribio', 'Sico', 'Talisay', 'Tambo', 'Tangob', 'Tanguay', 'Tibig', 'Tipacan'],
    'Lobo': ['Apar', 'Balatbat', 'Balibago', 'Banalo', 'Biga', 'Bignay', 'Calo', 'Calumpit', 'Fabrica', 'Jaybanga', 'Lagadlarin', 'Mabilog Na Bundok', 'Malabrigo', 'Malalim Na Sanog', 'Malapad Na Parang', 'Masaguitsit', 'Nagtalongtong', 'Nagtoctoc', 'Olo-olo', 'Pinaghawanan', 'San Miguel', 'San Nicolas', 'Sawang', 'Soloc', 'Tayuman', 'Población'],
    'Mabini': ['Anilao II', 'Anilao I', 'Bagalangit', 'Bulacan', 'Calamias', 'Estrella', 'Gasang', 'Laurel', 'Ligaya', 'Mainaga', 'Mainit', 'Majuben', 'Malimatoc I', 'Malimatoc II', 'Nag-Iba', 'Pilahan', 'Poblacion', 'Pulang Lupa', 'Pulong Anahao', 'Pulong Balibaguhan', 'Pulong Niogan', 'Saguing', 'Sampaguita', 'San Francisco', 'San Jose', 'San Juan', 'San Teodoro', 'Santa Ana', 'Santa Mesa', 'Santo Niño', 'Sili', 'Solo', 'Talaga Proper', 'Talaga East'],
    'Malvar': ['Bagong Pook', 'Bilucao (San Isidro West)', 'Bulihan', 'San Gregorio', 'Luta Del Norte', 'Luta Del Sur', 'Poblacion', 'San Andres', 'San Fernando', 'San Isidro East', 'San Juan', 'San Pedro I (East)', 'San Pedro II (West)', 'San Pioquinto', 'Santiago'],
    'Mataas na Kahoy': ['Barangay I (Pob.)', 'Barangay II (Pob.)', 'Barangay III (Pob.)', 'Barangay IV (Pob.)', 'Bayorbor', 'Bubuyan', 'Calingatan', 'Kinalaglagan', 'Loob', 'Lumang Lipa', 'Manggahan', 'Nangkaan', 'San Sebastian', 'Santol', 'Upa', 'Barangay II-A (Pob.)'],
    'Nasugbu': ['Aga', 'Balaytigui', 'Banilad', 'Barangay 10 (Poblacion)', 'Barangay 11 (Poblacion)', 'Barangay 12 (Poblacion)', 'Barangay 2 (Poblacion)', 'Barangay 3 (Poblacion)', 'Barangay 4 (Poblacion)', 'Barangay 5 (Poblacion)', 'Barangay 6 (Poblacion)', 'Barangay 7 (Poblacion)', 'Barangay 8 (Poblacion)', 'Barangay 9 (Poblacion)', 'Bilaran', 'Bucana', 'Bulihan', 'Bunducan', 'Butucan', 'Calayo', 'Catandaan', 'Kaylaway', 'Kayrilaw', 'Cogunan', 'Dayap', 'Latag', 'Looc', 'Lumbangan', 'Malapad na Bato', 'Mataas na Pulo', 'Maugat', 'Munting Indan', 'Natipuan', 'Pantalan', 'Papaya', 'Putat', 'Reparo', 'Talangan', 'Tumalim', 'Utod', 'Wawa', 'Barangay 1 (Poblacion)'],
    'Padre Garcia': ['Banaba', 'Banaybanay', 'Bawi', 'Bukal', 'Castillo', 'Cawongan', 'Manggas', 'Maugat East', 'Maugat West', 'Pansol', 'Payapa', 'Poblacion', 'Quilo-quilo North', 'Quilo-quilo South', 'San Felipe', 'San Miguel', 'Tamak', 'Tangob'],
    'Rosario': ['Alupay', 'Antipolo', 'Bagong Pook', 'Balibago', 'Bayawang', 'Baybayin', 'Bulihan', 'Cahigam', 'Calantas', 'Colongan', 'Itlugan', 'Lumbangan', 'Maalas-As', 'Mabato', 'Mabunga', 'Macalamcam A', 'Macalamcam B', 'Malaya', 'Maligaya', 'Marilag', 'Masaya', 'Matamis', 'Mavalor', 'Mayuro', 'Namuco', 'Namunga', 'Natu', 'Nasi', 'Palakpak', 'Pinagsibaan', 'Barangay A (Pob.)', 'Barangay B (Pob.)', 'Barangay C (Pob.)', 'Barangay D (Pob.)', 'Barangay E (Pob.)', 'Putingkahoy', 'Quilib', 'Salao', 'San Carlos', 'San Ignacio', 'San Isidro', 'San Jose', 'San Roque', 'Santa Cruz', 'Timbugan', 'Tiquiwan', 'Leviste (Tubahan)', 'Tulos'],
    'San Jose': ['Aguila', 'Anus', 'Aya', 'Bagong Pook', 'Balagtasin', 'Balagtasin I', 'Banaybanay I', 'Banaybanay II', 'Bigain I', 'Bigain II', 'Calansayan', 'Dagatan', 'Don Luis', 'Galamay‑Amo', 'Lalayat', 'Lapolapo I', 'Lapolapo II', 'Lepute', 'Lumil', 'Natunuan', 'Palanca', 'Pinagtung‑Ulan', 'Poblacion Barangay I', 'Poblacion Barangay II', 'Poblacion Barangay III', 'Poblacion Barangay IV', 'Sabang', 'Salaban', 'Santo Cristo', 'Mojon‑Tampoy', 'Taysan', 'Tugtug', 'Bigain South'],
    'San Juan': ['Abung', 'Balagbag', 'Barualte', 'Bataan', 'Buhay na Sapa', 'Bulsa', 'Calicanto', 'Calitcalit', 'Calubcub I', 'Calubcub II', 'Catmon', 'Coloconto', 'Escribano', 'Hugom', 'Imelda (Tubog)', 'Janaojanao', 'Laiya‑Ibabao', 'Laiya‑Aplaya', 'Libato', 'Lipahan', 'Mabalanoy', 'Nagsaulay', 'Maraykit', 'Muzon', 'Palahanan I', 'Palahanan II', 'Palingowak', 'Pinagbayanan', 'Poblacion', 'Poctol', 'Pulangbato', 'Putingbuhangin', 'Quipot', 'Sampiro', 'Sapangan', 'Sico I', 'Sico II', 'Subukin', 'Talahiban I', 'Talahiban II', 'Ticalan', 'Tipaz'],
    'San Luis': ['Abiacao', 'Bagong Tubig', 'Balagtasin', 'Balite', 'Banoyo', 'Boboy', 'Bonliw', 'Calumpang', 'Calumpang East', 'Dulangan', 'Durungao', 'Locloc', 'Luya', 'Mahabang Parang', 'Manggahan', 'Muzon', 'San Antonio', 'San Isidro', 'San Jose', 'San Martin', 'Santa Monica', 'Taliba', 'Talon', 'Tejero', 'Tungal', 'Población'],
    'San Nicolas': ['Abelo', 'Balete', 'Baluk‑baluk', 'Bancoro', 'Bangin', 'Calangay', 'Hipit', 'Maabud North', 'Maabud South', 'Munlawin', 'Pansipit', 'Poblacion', 'Santo Niño', 'Sinturisan', 'Tagudtod', 'Talang', 'Alas‑as', 'Pulang‑Bato'],
    'San Pascual': ['Alalum', 'Antipolo', 'Balimbing', 'Banaba', 'Bayanan', 'Danglayan', 'Del Pilar', 'Gelerang Kawayan', 'Ilat North', 'Ilat South', 'Kaingin', 'Laurel', 'Malaking Pook', 'Mataas Na Lupa', 'Natunuan North', 'Natunuan South', 'Padre Castillo', 'Palsahingin', 'Pila', 'Poblacion', 'Pook Ni Banal', 'Pook Ni Kapitan', 'Resplandor', 'Sambat', 'San Antonio', 'San Mariano', 'San Mateo', 'Santa Elena', 'Santo Niño'],
    'Sta. Teresita': ['Antipolo', 'Bihis', 'Burol', 'Calayaan', 'Calumala', 'Cuta East', 'Cutang Cawayan', 'Irukan', 'Pacifico', 'Poblacion I', 'Saimsim', 'Sampa', 'Sinipian', 'Tambo Ibaba', 'Tambo Ilaya', 'Poblacion II', 'Poblacion III'],
    'Sto. Tomas City': ['Barangay I (Pob.)', 'Barangay II (Pob.)', 'Barangay III (Pob.)', 'Barangay IV (Pob.)', 'San Agustin', 'San Antonio', 'San Bartolome', 'San Felix', 'San Fernando', 'San Francisco', 'San Isidro Norte', 'San Isidro Sur', 'San Joaquin', 'San Jose', 'San Juan', 'San Luis', 'San Miguel', 'San Pablo', 'San Pedro', 'San Rafael', 'San Roque', 'San Vicente', 'Santa Ana', 'Santa Anastacia', 'Santa Clara', 'Santa Cruz', 'Santa Elena', 'Santa Maria', 'Santiago', 'Santa Teresita'],
    'Taal': ['Apacay', 'Balisong', 'Bihis', 'Bolbok', 'Buli', 'Butong', 'Carasuche', 'Cawit', 'Caysasay', 'Cubamba', 'Cultihan', 'Gahol', 'Halang', 'Iba', 'Ilog', 'Imamawo', 'Ipil', 'Luntal', 'Mahabang Lodlod', 'Niogan', 'Pansol', 'Poblacion 1', 'Poblacion 2', 'Poblacion 3', 'Poblacion 4', 'Poblacion 5', 'Poblacion 6', 'Poblacion 7', 'Poblacion 8', 'Poblacion 9', 'Poblacion 10', 'Poblacion 11', 'Poblacion 12', 'Poblacion 13', 'Poblacion 14', 'Pook', 'Seiran', 'Laguile', 'Latag', 'Tierra Alta', 'Tulo', 'Tatlong Maria'],
    'Talisay': ['Miranda', 'Aya', 'Tranca', 'Quiling', 'Tumaway', 'San Guillermo', 'Banga', 'Buco', 'Sta. Maria', 'Sampaloc', 'Caloocan', 'Balas', 'Leynes'],
    'Tanauan City': ['Altura Bata', 'Altura Matanda', 'Altura-South', 'Ambulong', 'Banadero', 'Bagbag', 'Bagumbayan', 'Balele', 'Banjo East (Bungkalot)', 'Banjo West (Banjo Laurel)', 'Bilog-bilog', 'Boot', 'Cale', 'Darasa', 'Pagaspas (Balokbalok)', 'Gonzales', 'Hidalgo', 'Janopol', 'Janopol Oriental', 'Laurel', 'Luyos', 'Mabini', 'Malaking Pulo', 'Maria Paz', 'Maugat', 'Montaña (Ik-ik)', 'Natatas', 'Pantay Matanda', 'Pantay Bata', 'Poblacion Barangay 1', 'Poblacion Barangay 2', 'Poblacion Barangay 3', 'Poblacion Barangay 4', 'Poblacion Barangay 5', 'Poblacion Barangay 6', 'Poblacion Barangay 7', 'Sala', 'Sambat', 'San Jose', 'Santol (Doña Jacoba Garcia)', 'Santor', 'Sulpoc', 'Suplang', 'Talaga', 'Tinurik', 'Trapiche', 'Ulango', 'Wawa', 'Demograpiko'],
    'Tingloy': ['Corona', 'Gamao', 'Makawayan', 'Marikaban', 'Papaya', 'Pisa', 'Barangay 13 (Poblacion 1)', 'Barangay 14 (Poblacion 2)', 'Barangay 15 (Poblacion 3)', 'San Isidro', 'San Jose', 'San Juan', 'San Pedro', 'Santo Tomas', 'Talahib'],
    'Tuy': ['Acle', 'Bayudbud', 'Bolboc', 'Dalima', 'Dao', 'Guinhawa', 'Lumbangan', 'Luntal', 'Magahis', 'Malibu', 'Mataywanac', 'Palincaro', 'Luna (Pob.)', 'Burgos (Pob.)', 'Rizal (Pob.)', 'Rillo (Pob.)', 'Putol', 'Sabang', 'San Jose', 'San Jose (Putic)', 'Talon', 'Toong', 'Tuyon-tuyon'],
    'Tysan': ['Bukal', 'Dagatan', 'Guinhawa', 'Laurel', 'Mabayabas', 'Mahanadiong', 'Mapulo', 'Mataas na lupa', 'Pag-Asa', 'Panghayaan', 'Sto Niño'],
  };

  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address, setAddress] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [barangay, setBarangay] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState({
    hasMinLength: false,
    hasUppercase: false,
    hasSpecialChar: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showMunicipalityModal, setShowMunicipalityModal] = useState(false);
  const [showBarangayModal, setShowBarangayModal] = useState(false);
  const [indigencyCertificateUri, setIndigencyCertificateUri] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertAction, setAlertAction] = useState<(() => void) | null>(null);
  
  // New states for ID type and location
  const [idType, setIdType] = useState('');
  const [showIdTypeModal, setShowIdTypeModal] = useState(false);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [mapUrl, setMapUrl] = useState('');

  const idTypes = ['National ID', 'TIN ID', 'Passport', 'Driver\'s License', 'Voter\'s ID'];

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

  // Check password strength
  const checkPasswordStrength = (pwd: string) => {
    setPasswordStrength({
      hasMinLength: pwd.length >= 6,
      hasUppercase: /[A-Z]/.test(pwd),
      hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(pwd),
    });
  };

  // Create interactive map when modal opens or 3D toggle changes
  useEffect(() => {
    if (showMapPicker) {
      createInteractiveMap();
    }
  }, [showMapPicker]);

  const createInteractiveMap = async () => {
    // Get current location as default center
    let coords = { latitude: 14.0894, longitude: 121.1150 }; // Default to Santo Tomas
    
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const location = await Location.getCurrentPositionAsync({});
        coords = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude
        };
        setCurrentLocation(coords);
      }
    } catch (error) {
      console.log('Location error:', error);
    }

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <style>
    body { margin: 0; padding: 0; font-family: Arial, sans-serif; }
    #map { height: 100vh; width: 100vw; }
    .selected-marker {
      background: #4CAF50;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 4px solid white;
      box-shadow: 0 3px 6px rgba(0,0,0,0.3);
      animation: pulse 1.5s infinite;
    }
    @keyframes pulse {
      0% { transform: scale(1); }
      50% { transform: scale(1.1); }
      100% { transform: scale(1); }
    }
    .instruction-banner {
      position: absolute;
      top: 10px;
      left: 10px;
      right: 10px;
      background: rgba(76, 175, 80, 0.95);
      color: white;
      padding: 12px;
      border-radius: 8px;
      text-align: center;
      z-index: 1000;
      font-weight: bold;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    }
  </style>
</head>
<body>
  <div class="instruction-banner">📍 Tap anywhere on the map to select your location</div>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map', {
      center: [${coords.latitude}, ${coords.longitude}],
      zoom: 15,
      zoomControl: true
    });
    
    // Use OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    var selectedMarker = null;

    // Add current location marker if available
    ${currentLocation ? `
    var currentLocationIcon = L.divIcon({
      html: '<div style="background:#2196F3;width:20px;height:20px;border-radius:50%;border:3px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);"></div>',
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
    L.marker([${currentLocation.latitude}, ${currentLocation.longitude}], {icon: currentLocationIcon})
      .addTo(map)
      .bindPopup('Your current location');
    ` : ''}

    // Handle map clicks
    map.on('click', function(e) {
      var lat = e.latlng.lat;
      var lng = e.latlng.lng;
      
      // Remove previous marker
      if (selectedMarker) {
        map.removeLayer(selectedMarker);
      }
      
      // Add new marker
      var icon = L.divIcon({
        html: '<div class="selected-marker"></div>',
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      });
      
      selectedMarker = L.marker([lat, lng], {icon: icon}).addTo(map);
      selectedMarker.bindPopup('Selected Location<br>' + lat.toFixed(6) + ', ' + lng.toFixed(6)).openPopup();
      
      // Send location to React Native
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'LOCATION_SELECTED',
          latitude: lat,
          longitude: lng
        }));
      }
    });
  </script>
</body>
</html>`;

    const dataUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
    setMapUrl(dataUrl);
  };


  const hashPassword = async (password: string): Promise<string> => {
  
    const salt = Math.random().toString(36).substring(2, 15);
   
    const saltedPassword = password + salt;

    const hashedPassword = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      saltedPassword
    );

    return salt + ':' + hashedPassword;
  };

  const pickIndigencyCertificate = async () => {
    try {
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        showAlert('Permission Denied', 'Sorry, we need camera roll permissions to upload your indigency certificate.');
        return;
      }

      setUploadingImage(true);

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        
        // Convert to base64 if not already provided
        let base64String = asset.base64;
        
        if (!base64String && asset.uri) {
          // Fallback: read file and convert to base64
          const base64 = await readAsStringAsync(asset.uri, {
            encoding: 'base64',
          });
          base64String = base64;
        }
        
        if (base64String) {
          // Store the base64 string with proper data URI format
          const imageDataUri = `data:image/jpeg;base64,${base64String}`;
          setIndigencyCertificateUri(imageDataUri);
        } else {
          showAlert('Error', 'Failed to process image. Please try again.');
        }
      }
      
      setUploadingImage(false);
    } catch (error) {
      console.error('Error picking image:', error);
      showAlert('Error', 'Failed to pick image. Please try again.');
      setUploadingImage(false);
    }
  };

  const navigation = useNavigation();
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  const validateForm = () => {
    if (!firstName.trim()) {
      showAlert('Error', 'Please enter your first name');
      return false;
    }
    if (!lastName.trim()) {
      showAlert('Error', 'Please enter your last name');
      return false;
    }
    if (!municipality) {
      showAlert('Error', 'Please select your municipality');
      return false;
    }
    if (!barangay) {
      showAlert('Error', 'Please select your barangay');
      return false;
    }
    if (!address.trim()) {
      showAlert('Error', 'Please enter your address');
      return false;
    }
    if (!phoneNumber.trim()) {
      showAlert('Error', 'Please enter your phone number');
      return false;
    }
    // Validate Philippine phone number format (+63)
    if (!phoneNumber.startsWith('+63')) {
      showAlert('Error', 'Phone number must start with +63 (Philippine format)');
      return false;
    }
    // Check if the first digit after +63 is 9 (Philippine mobile format)
    if (phoneNumber.length < 4 || phoneNumber.charAt(3) !== '9') {
      showAlert('Error', 'Philippine mobile numbers must start with +639');
      return false;
    }
    // Check if phone number has valid length (should be +63 followed by 10 digits)
    const phoneDigits = phoneNumber.replace(/[^0-9]/g, '');
    if (phoneDigits.length !== 12) { // 63 + 10 digits
      showAlert('Error', 'Please enter a valid Philippine phone number (+63 followed by 10 digits)');
      return false;
    }
    // Email is now optional - skip validation if empty
    if (!password.trim()) {
      showAlert('Error', 'Please enter a password');
      return false;
    }
    if (password !== confirmPassword) {
      showAlert('Error', 'Passwords do not match');
      return false;
    }
    if (password.length < 6) {
      showAlert('Error', 'Password must be at least 6 characters long');
      return false;
    }

    // Only validate email format if email is provided and not empty
    if (emailAddress.trim() !== '') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(emailAddress.trim())) {
        showAlert('Error', 'Please enter a valid email address');
        return false;
      }
    }

    if (!termsAccepted || !privacyAccepted) {
      showAlert('Terms Required', 'Please accept both Terms of Conditions and Privacy Policy to continue.');
      return false;
    }

    if (!indigencyCertificateUri) {
      showAlert('Error', 'Please upload your indigency certificate');
      return false;
    }
    
    if (!idType) {
      showAlert('Error', 'Please select your ID type');
      return false;
    }
    
    if (!latitude || !longitude) {
      showAlert('Error', 'Please pin your location on the map');
      return false;
    }

    return true;
  };

  const handleRegister = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    
    try {
      // Combine names into full_name for database storage
      const fullName = `${firstName.trim()} ${middleName.trim() ? middleName.trim() + ' ' : ''}${lastName.trim()}`.trim();
      // Only check for existing email if email is provided and not empty
      if (emailAddress.trim() !== '') {
        const { data: existingUserByEmail, error: emailCheckError } = await supabase
          .from('users')
          .select('email')
          .eq('email', emailAddress.trim())
          .maybeSingle();

        if (emailCheckError) {
          showAlert('Registration Error', 'Failed to check existing email: ' + emailCheckError.message);
          return;
        }

        if (existingUserByEmail) {
          showAlert('Registration Error', 'An account with this email already exists. Please use a different email or try logging in.');
          return;
        }
      }

      const { data: existingUserByPhone, error: phoneCheckError } = await supabase
        .from('users')
        .select('phone_number')
        .eq('phone_number', phoneNumber.trim())
        .maybeSingle();

      if (phoneCheckError) {
        showAlert('Registration Error', 'Failed to check existing phone number: ' + phoneCheckError.message);
        return;
      }

      if (existingUserByPhone) {
        showAlert('Registration Error', 'An account with this phone number already exists. Please use a different phone number.');
        return;
      }

      const hashedPassword = await hashPassword(password);
      
      // Encrypt password for admin viewing (as per panel requirement)
      // WARNING: This is less secure but required for admin panel
      const encryptedPassword = await encryptText(password);

      const userId = Crypto.randomUUID();

      const { error: insertError } = await supabase
        .from('users')
        .insert([
          {
            id: userId,
            full_name: fullName.trim(),
            municipality: municipality,
            barangay: barangay,
            address: address.trim(),
            phone_number: phoneNumber.trim(),
            email: emailAddress.trim() === '' ? null : emailAddress.trim(),
            password_hash: hashedPassword,
            password_encrypted: encryptedPassword, // For admin panel viewing
            indigency_certificate_base64: indigencyCertificateUri,
            id_type: idType,
            latitude: latitude,
            longitude: longitude,
            status: 'pending',
            created_at: new Date().toISOString(),
          }
        ]);

      if (insertError) {
        showAlert('Registration Error', 'Failed to create account: ' + insertError.message);
        return;
      }

      // Register for push notifications and save token
      try {
        const pushToken = await registerForPushNotificationsAsync();
        if (pushToken) {
          await supabase
            .from('users')
            .update({ push_token: pushToken })
            .eq('id', userId);
          console.log('Push token saved for new user');
        }
      } catch (error) {
        console.log('Could not register push notifications:', error);
        // Don't block registration if push notifications fail
      }

      setFirstName('');
      setMiddleName('');
      setLastName('');
      setPhoneNumber('');
      setEmailAddress('');
      setPassword('');
      setConfirmPassword('');
      setMunicipality('');
      setBarangay('');
      setAddress('');

      setShowSuccessModal(true);
      
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();

      setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }).start(() => {
          setShowSuccessModal(false);
          router.push('/login');
        });
      }, 2500);
        
    } catch (error) {
      showAlert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={true}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.logoContainer}>
        <Image 
          source={require('@/assets/images/anihanlogo.png')} 
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      <Text style={styles.title}>Sign Up</Text>

  <View style={styles.inputContainer}>
        <View style={styles.pickerWrapper}>
          <TouchableOpacity 
            style={styles.customPickerContainer} 
            onPress={() => setShowMunicipalityModal(true)}
          >
            <Text style={styles.customPickerText}>
              {municipality || "Select Municipality"}
            </Text>
            <FontAwesome name="chevron-down" size={16} color="#4CAF50" />
          </TouchableOpacity>
        </View>

        {municipality && (
          <View style={styles.pickerWrapper}>
            <TouchableOpacity 
              style={styles.customPickerContainer} 
              onPress={() => setShowBarangayModal(true)}
            >
              <Text style={styles.customPickerText}>
                {barangay || "Select Barangay"}
              </Text>
              <FontAwesome name="chevron-down" size={16} color="#4CAF50" />
            </TouchableOpacity>
          </View>
        )}

        {barangay && (
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Zone, Street Number/Home Number</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Full Address Details"
              placeholderTextColor="#999"
              value={address}
              onChangeText={setAddress}
              autoCapitalize="sentences"
            />
          </View>
        )}

        <View style={styles.nameFieldsContainer}>
          <View style={styles.nameField}>
            <Text style={styles.nameLabel}>First Name *</Text>
            <TextInput
              style={styles.nameInput}
              placeholder="First Name"
              placeholderTextColor="#999"
              value={firstName}
              onChangeText={setFirstName}
              autoCapitalize="words"
            />
          </View>

          <View style={styles.nameField}>
            <Text style={styles.nameLabel}>Middle Name</Text>
            <TextInput
              style={styles.nameInput}
              placeholder="Middle Name (Optional)"
              placeholderTextColor="#999"
              value={middleName}
              onChangeText={setMiddleName}
              autoCapitalize="words"
            />
          </View>

          <View style={styles.nameField}>
            <Text style={styles.nameLabel}>Last Name *</Text>
            <TextInput
              style={styles.nameInput}
              placeholder="Last Name"
              placeholderTextColor="#999"
              value={lastName}
              onChangeText={setLastName}
              autoCapitalize="words"
            />
          </View>
        </View>
        
        <TextInput
          style={styles.input}
          placeholder="Phone Number (+63)"
          placeholderTextColor="#999"
          value={phoneNumber}
          onChangeText={(text) => {
            // Remove all non-digits first
            let digits = text.replace(/[^0-9]/g, '');
            
            // If user typed +63 prefix, extract the digits after it
            if (text.startsWith('+63')) {
              digits = text.substring(3).replace(/[^0-9]/g, '');
            }
            
            // Auto-prepend +63 and limit to 10 digits after +63
            if (digits.length > 0) {
              setPhoneNumber('+63' + digits.substring(0, 10));
            } else {
              setPhoneNumber('');
            }
          }}
          keyboardType="phone-pad"
          maxLength={13}
        />

        <TextInput
          style={styles.input}
          placeholder="Email Address (Optional)"
          placeholderTextColor="#999"
          value={emailAddress}
          onChangeText={setEmailAddress}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Password"
            placeholderTextColor="#999"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              checkPasswordStrength(text);
            }}
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity 
            style={styles.eyeButton}
            onPress={() => setShowPassword(!showPassword)}
          >
            <FontAwesome 
              name={showPassword ? "eye-slash" : "eye"} 
              size={18} 
              color="#666" 
            />
          </TouchableOpacity>
        </View>

        {/* Password Strength Indicators */}
        {password.length > 0 && (
          <View style={styles.passwordStrengthContainer}>
            <View style={styles.strengthItem}>
              <FontAwesome5 
                name={passwordStrength.hasMinLength ? "check-circle" : "circle"} 
                size={14} 
                color={passwordStrength.hasMinLength ? "#4CAF50" : "#999"} 
                solid={passwordStrength.hasMinLength}
              />
              <Text style={[
                styles.strengthText,
                passwordStrength.hasMinLength && styles.strengthTextValid
              ]}>
                At least 6 characters
              </Text>
            </View>
            <View style={styles.strengthItem}>
              <FontAwesome5 
                name={passwordStrength.hasUppercase ? "check-circle" : "circle"} 
                size={14} 
                color={passwordStrength.hasUppercase ? "#4CAF50" : "#999"} 
                solid={passwordStrength.hasUppercase}
              />
              <Text style={[
                styles.strengthText,
                passwordStrength.hasUppercase && styles.strengthTextValid
              ]}>
                At least one uppercase letter
              </Text>
            </View>
            <View style={styles.strengthItem}>
              <FontAwesome5 
                name={passwordStrength.hasSpecialChar ? "check-circle" : "circle"} 
                size={14} 
                color={passwordStrength.hasSpecialChar ? "#4CAF50" : "#999"} 
                solid={passwordStrength.hasSpecialChar}
              />
              <Text style={[
                styles.strengthText,
                passwordStrength.hasSpecialChar && styles.strengthTextValid
              ]}>
                At least one special character (!@#$%^&*...)
              </Text>
            </View>
          </View>
        )}

        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Confirm Password"
            placeholderTextColor="#999"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirmPassword}
          />
          <TouchableOpacity 
            style={styles.eyeButton}
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
          >
            <FontAwesome 
              name={showConfirmPassword ? "eye-slash" : "eye"} 
              size={18} 
              color="#666" 
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* ID Type Dropdown */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>ID Type *</Text>
        <TouchableOpacity
          style={styles.idTypeDropdown}
          onPress={() => setShowIdTypeModal(true)}
          activeOpacity={0.7}
        >
          <View style={styles.idTypeIconContainer}>
            <FontAwesome name="id-card" size={20} color={idType ? '#4CAF50' : '#999'} />
          </View>
          <Text style={[styles.idTypeText, !idType && styles.idTypePlaceholder]}>
            {idType || 'Select your ID type'}
          </Text>
          <FontAwesome name="chevron-down" size={16} color="#999" />
        </TouchableOpacity>
      </View>

      {/* Indigency Certificate Upload */}
      <View style={styles.uploadSection}>
        <Text style={styles.uploadLabel}>Upload ID *</Text>
        <TouchableOpacity
          style={styles.uploadButton}
          onPress={pickIndigencyCertificate}
          disabled={uploadingImage}
        >
          <FontAwesome name="upload" size={20} color="#4CAF50" />
          <Text style={styles.uploadButtonText}>
            {indigencyCertificateUri ? 'Change Certificate' : 'Upload Here'}
          </Text>
        </TouchableOpacity>
        
        {indigencyCertificateUri && (
          <View style={styles.imagePreviewContainer}>
            <Image 
              source={{ uri: indigencyCertificateUri }} 
              style={styles.imagePreview}
            />
            <TouchableOpacity
              style={styles.removeImageButton}
              onPress={() => setIndigencyCertificateUri(null)}
            >
              <FontAwesome name="times-circle" size={24} color="#f44336" />
            </TouchableOpacity>
          </View>
        )}
        
        {uploadingImage && (
          <View style={styles.uploadingContainer}>
            <Text style={styles.uploadingText}>Processing certificate...</Text>
          </View>
        )}
      </View>

      {/* Map Picker */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Location for Shipping *</Text>
        <TouchableOpacity
          style={styles.mapButton}
          onPress={() => setShowMapPicker(true)}
        >
          <FontAwesome name="map-marker" size={20} color="#4CAF50" />
          <Text style={styles.mapButtonText}>
            {latitude && longitude ? 'Location Pinned ✓' : 'Pin Your Location'}
          </Text>
        </TouchableOpacity>
        {latitude && longitude && (
          <Text style={styles.coordinatesText}>
            Lat: {latitude.toFixed(6)}, Lng: {longitude.toFixed(6)}
          </Text>
        )}
      </View>

      {/* Terms and Privacy Checkboxes */}
      <View style={styles.termsContainer}>
        <TouchableOpacity 
          style={styles.checkboxContainer}
          onPress={() => setTermsAccepted(!termsAccepted)}
        >
          <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
            {termsAccepted && <FontAwesome name="check" size={12} color="#FFF" />}
          </View>
          <Text style={styles.checkboxText}>
            I agree to the{' '}
            <Text 
              style={styles.linkText}
              onPress={() => setShowTermsModal(true)}
            >
              Terms of Conditions
            </Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.checkboxContainer}
          onPress={() => setPrivacyAccepted(!privacyAccepted)}
        >
          <View style={[styles.checkbox, privacyAccepted && styles.checkboxChecked]}>
            {privacyAccepted && <FontAwesome name="check" size={12} color="#FFF" />}
          </View>
          <Text style={styles.checkboxText}>
            I agree to the{' '}
            <Text 
              style={styles.linkText}
              onPress={() => setShowPrivacyModal(true)}
            >
              Data Privacy Policy
            </Text>
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity 
        style={[styles.registerButton, isLoading && styles.registerButtonDisabled]}
        onPress={handleRegister}
        disabled={isLoading}
      >
        <Text style={styles.registerButtonText}>
          {isLoading ? 'REGISTERING...' : 'REGISTER'}
        </Text>
      </TouchableOpacity>

      <View style={styles.signInContainer}>
        <Text style={styles.signInText}>Already have an Account? </Text>
        <TouchableOpacity onPress={() => router.push('/login')}>
          <Text style={styles.signInLink}>Sign In</Text>
        </TouchableOpacity>
      </View>

      {/* Terms of Conditions Modal */}
      <Modal
        visible={showTermsModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
        onRequestClose={() => setShowTermsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.modalBackdrop} 
            activeOpacity={1} 
            onPress={() => setShowTermsModal(false)}
          />
          <View style={styles.termsModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Terms of Conditions</Text>
              <TouchableOpacity 
                onPress={() => setShowTermsModal(false)}
                style={styles.closeButton}
              >
                <FontAwesome name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView 
              style={styles.modalContent} 
              showsVerticalScrollIndicator={true}
              contentContainerStyle={{ paddingBottom: 20 }}
              nestedScrollEnabled={true}
            >
              <Text style={styles.termsText}>
                <Text style={styles.boldText}>Welcome to Anihan v2.0!</Text>{'\n\n'}
                
                These Terms and Conditions ("Terms") govern your access to and use of our e-commerce platform, operated by ANIHAN TEAM ("we", "our", "us").{'\n\n'}
                
                By creating an account or purchasing through our application, you agree to be bound by these Terms. If you do not agree with any part of these Terms, you should not use the app or make any purchase.{'\n\n'}
                
                <Text style={styles.boldText}>1. Definitions</Text>{'\n'}
                Application refers to the Anihan v2.0 mobile or web application.{'\n'}
                User means any person who accesses, browses, or makes a purchase through the Application.{'\n'}
                Products refer to the goods and/or services offered for sale on the Application.{'\n'}
                Account means the user profile created to access or make purchases.{'\n\n'}
                
                <Text style={styles.boldText}>2. Eligibility</Text>{'\n'}
                You must be at least 18 years old to use this Application.{'\n'}
                By using our platform, you confirm that you have the legal capacity to enter into a binding contract.{'\n\n'}
                
                <Text style={styles.boldText}>3. User Accounts</Text>{'\n'}
                You must register for an account to access certain features or place an order.{'\n'}
                You are responsible for maintaining the confidentiality of your login credentials and for all activities under your account.{'\n'}
                You must immediately notify us if you suspect unauthorized access to your account.{'\n'}
                We reserve the right to suspend or terminate accounts that violate these Terms.{'\n\n'}
                
                <Text style={styles.boldText}>4. Product Information</Text>{'\n'}
                We make every effort to display product information, prices, and availability accurately.{'\n'}
                However, errors may occur. If a product is listed incorrectly due to typographical or pricing errors, we reserve the right to correct such errors and cancel or refuse orders affected.{'\n'}
                Product images are for illustration purposes only; actual products may vary slightly in appearance.{'\n\n'}
                
                <Text style={styles.boldText}>5. Orders and Payments</Text>{'\n'}
                Placing an order constitutes an offer to purchase.{'\n'}
                We reserve the right to accept or reject any order for any reason.{'\n'}
                Prices displayed are in Pesos and include applicable taxes unless otherwise stated.{'\n'}
                Payment must be completed through approved payment methods listed in the app (e.g., pick-up, e-wallet, cash-on-delivery).{'\n'}
                You agree to provide accurate billing and payment information.{'\n'}
                Once payment is confirmed, you will receive an order confirmation via email or in-app notification.{'\n\n'}
                
                <Text style={styles.boldText}>6. Shipping and Delivery</Text>{'\n'}
                Delivery times are estimates and may vary based on location and availability.{'\n'}
                We are not liable for delays caused by courier services, weather, or unforeseen circumstances.{'\n'}
                Ownership and risk of loss for items pass to you upon delivery.{'\n\n'}
                
                <Text style={styles.boldText}>7. Returns, Refunds, and Cancellations</Text>{'\n'}
                You may request a return or refund in accordance with our Return Policy.{'\n'}
                Products eligible for return must be in their original condition and packaging.{'\n'}
                Refunds are processed to your original payment method within negotiable business days after approval.{'\n\n'}
                
                <Text style={styles.boldText}>8. Pricing and Promotions</Text>{'\n'}
                Prices and promotions are subject to change without notice.{'\n'}
                Discount codes or vouchers are valid only during their promotional period and cannot be exchanged for cash.{'\n'}
                In case of a pricing or discount error, we reserve the right to correct or cancel affected orders.{'\n\n'}
                
                <Text style={styles.boldText}>9. Intellectual Property</Text>{'\n'}
                All content in the Application—including logos, trademarks, images, and designs—is the property of Anihan v2.0 and is protected by applicable copyright and intellectual property laws.{'\n'}
                You may not use, copy, or reproduce any part of the Application without our written consent.{'\n\n'}
                
                <Text style={styles.boldText}>10. Limitation of Liability</Text>{'\n'}
                We are not liable for:{'\n'}
                • Any indirect, incidental, or consequential damages arising from your use of the Application.{'\n'}
                • Product damage, loss, or dissatisfaction beyond the conditions stated in our Return Policy.{'\n'}
                Your use of the Application is at your own risk.{'\n\n'}
                
                <Text style={styles.boldText}>11. Privacy Policy</Text>{'\n'}
                Your personal data is collected and processed in accordance with our Privacy Policy, which explains how we handle your information when you use our Application.{'\n\n'}
                
                <Text style={styles.boldText}>12. Termination</Text>{'\n'}
                We may suspend or terminate your account and access to the Application if you breach these Terms or engage in fraudulent activity.{'\n'}
                Upon termination, your right to use the Application will cease immediately.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Privacy Policy Modal */}
      <Modal
        visible={showPrivacyModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
        onRequestClose={() => setShowPrivacyModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.modalBackdrop} 
            activeOpacity={1} 
            onPress={() => setShowPrivacyModal(false)}
          />
          <View style={styles.termsModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Data Privacy Policy</Text>
              <TouchableOpacity 
                onPress={() => setShowPrivacyModal(false)}
                style={styles.closeButton}
              >
                <FontAwesome name="times" size={20} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView 
              style={styles.modalContent} 
              showsVerticalScrollIndicator={true}
              contentContainerStyle={{ paddingBottom: 20 }}
              nestedScrollEnabled={true}
            >
                <Text style={styles.termsText}>
                Your Privacy Matters to Us{'\n\n'}
                
                This Privacy Policy explains how Anihan App collects, uses, and protects your information:{'\n\n'}
                
                <Text style={styles.boldText}>Information We Collect:</Text>{'\n'}
                • Personal information (name, email, phone number, address){'\n'}
                • Location data for delivery services{'\n'}
                • Transaction history and preferences{'\n'}
                • Device information for app functionality{'\n\n'}
                
                <Text style={styles.boldText}>How We Use Your Information:</Text>{'\n'}
                • To provide and improve our services{'\n'}
                • To facilitate transactions between buyers and sellers{'\n'}
                • To send important notifications about your orders{'\n'}
                • To ensure platform security and prevent fraud{'\n\n'}
                
                <Text style={styles.boldText}>Information Security:</Text>{'\n'}
                • Your data is encrypted and stored securely{'\n'}
                • We use industry-standard security measures{'\n'}
                • Access to your information is strictly limited{'\n'}
                • We never sell your personal information{'\n\n'}
                
                <Text style={styles.boldText}>Your Rights:</Text>{'\n'}
                • You can update your information anytime{'\n'}
                • You can request data deletion{'\n'}
                • You can opt-out of non-essential communications{'\n\n'}
                
                By using Anihan App, you consent to this privacy policy.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showSuccessModal}
        transparent={true}
        animationType="none"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.successModal, { opacity: fadeAnim }]}>
            <View style={styles.successIconContainer}>
              <FontAwesome name="check-circle" size={60} color="#4CAF50" />
            </View>
            <Text style={styles.successTitle}>Registration Successful!</Text>
            <Text style={styles.successMessage}>
              Your account has been created successfully.{'\n'}
              Redirecting to login...
            </Text>
            <View style={styles.loadingContainer}>
              <View style={styles.loadingBar}>
                <View style={styles.loadingProgress} />
              </View>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* Municipality Selection Modal */}
      <Modal
        visible={showMunicipalityModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
        onRequestClose={() => setShowMunicipalityModal(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowMunicipalityModal(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            <View style={styles.municipalityModal}>
              <View style={styles.municipalityHeader}>
                <Text style={styles.municipalityHeaderText}>Select Municipality</Text>
              </View>
              <ScrollView style={{ backgroundColor: '#fff' }}>
              {municipalities.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.municipalityItem}
                  onPress={() => {
                    setMunicipality(m);
                    setBarangay(''); // Reset barangay when municipality changes
                    setShowMunicipalityModal(false);
                  }}
                >
                  <Text style={styles.municipalityItemText}>{m}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={[styles.municipalityItem, { borderBottomWidth: 0, backgroundColor: '#f8f9fa' }]}
              onPress={() => setShowMunicipalityModal(false)}
            >
              <Text style={[styles.municipalityItemText, { textAlign: 'center', color: '#666' }]}>Cancel</Text>
            </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Barangay Selection Modal */}
      <Modal
        visible={showBarangayModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
        onRequestClose={() => setShowBarangayModal(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowBarangayModal(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            <View style={styles.municipalityModal}>
              <View style={styles.municipalityHeader}>
                <Text style={styles.municipalityHeaderText}>Select Barangay</Text>
              </View>
              <ScrollView style={{ backgroundColor: '#fff' }}>
                {municipality && barangaysByMunicipality[municipality]?.map((b) => (
                  <TouchableOpacity
                    key={b}
                    style={styles.municipalityItem}
                    onPress={() => {
                      setBarangay(b);
                      setShowBarangayModal(false);
                    }}
                  >
                    <Text style={styles.municipalityItemText}>{b}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity
                style={[styles.municipalityItem, { borderBottomWidth: 0, backgroundColor: '#f8f9fa' }]}
                onPress={() => setShowBarangayModal(false)}
              >
                <Text style={[styles.municipalityItemText, { textAlign: 'center', color: '#666' }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* ID Type Selection Modal */}
      <Modal
        visible={showIdTypeModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowIdTypeModal(false)}
      >
        <TouchableOpacity 
          style={styles.municipalityModalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowIdTypeModal(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            <View style={styles.idTypeModalContainer}>
              <View style={styles.idTypeModalHeader}>
                <FontAwesome name="id-card" size={24} color="#4CAF50" />
                <Text style={styles.idTypeModalTitle}>Select Your ID Type</Text>
                <TouchableOpacity onPress={() => setShowIdTypeModal(false)}>
                  <FontAwesome name="times" size={24} color="#999" />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.idTypeScrollView}>
                {idTypes.map((type, index) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.idTypeOption,
                      idType === type && styles.idTypeOptionSelected,
                      index === idTypes.length - 1 && { borderBottomWidth: 0 }
                    ]}
                    onPress={() => {
                      setIdType(type);
                      setShowIdTypeModal(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.idTypeOptionContent}>
                      <View style={[
                        styles.idTypeRadio,
                        idType === type && styles.idTypeRadioSelected
                      ]}>
                        {idType === type && (
                          <View style={styles.idTypeRadioInner} />
                        )}
                      </View>
                      <Text style={[
                        styles.idTypeOptionText,
                        idType === type && styles.idTypeOptionTextSelected
                      ]}>
                        {type}
                      </Text>
                    </View>
                    {idType === type && (
                      <FontAwesome name="check" size={18} color="#4CAF50" />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Map Picker Modal */}
      <Modal
        visible={showMapPicker}
        animationType="slide"
        transparent={false}
        statusBarTranslucent={true}
      >
        <View style={styles.locationPickerModal}>
          <View style={styles.locationPickerHeader}>
            <TouchableOpacity 
              onPress={() => setShowMapPicker(false)}
              style={styles.locationPickerBackButton}
            >
              <FontAwesome name="arrow-left" size={20} color="#4CAF50" />
            </TouchableOpacity>
            <Text style={styles.locationPickerTitle}>Pin Your Location</Text>
            <TouchableOpacity 
              onPress={() => {
                if (selectedLocation) {
                  setLatitude(selectedLocation.latitude);
                  setLongitude(selectedLocation.longitude);
                  setShowMapPicker(false);
                }
              }}
              style={[
                styles.locationPickerDoneButton,
                !selectedLocation && styles.locationPickerDoneButtonDisabled
              ]}
              disabled={!selectedLocation}
            >
              <Text style={[
                styles.locationPickerDoneText,
                !selectedLocation && styles.locationPickerDoneTextDisabled
              ]}>Done</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.locationPickerInstructions}>
            <FontAwesome name="hand-o-right" size={16} color="#4CAF50" />
            <Text style={styles.locationPickerInstructionText}>
              Tap anywhere on the map to select your location for shipping
            </Text>
          </View>

          {mapUrl ? (
            <WebView
              source={{ uri: mapUrl }}
              style={styles.locationPickerWebView}
              onMessage={(event) => {
                try {
                  const data = JSON.parse(event.nativeEvent.data);
                  if (data.type === 'LOCATION_SELECTED') {
                    setSelectedLocation({
                      latitude: data.latitude,
                      longitude: data.longitude
                    });
                  }
                } catch (error) {
                  console.error('Error parsing message:', error);
                }
              }}
              javaScriptEnabled={true}
              domStorageEnabled={true}
            />
          ) : (
            <View style={styles.locationPickerLoading}>
              <FontAwesome name="spinner" size={30} color="#4CAF50" />
              <Text style={styles.locationPickerLoadingText}>Loading map...</Text>
            </View>
          )}

          {selectedLocation && (
            <View style={styles.locationPickerSelectedInfo}>
              <FontAwesome name="map-pin" size={16} color="#4CAF50" />
              <Text style={styles.locationPickerSelectedText}>
                Selected: {selectedLocation.latitude.toFixed(6)}, {selectedLocation.longitude.toFixed(6)}
              </Text>
            </View>
          )}
        </View>
      </Modal>

      {/* Custom Alert Modal */}
      <Modal
        visible={showAlertModal}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  scrollContainer: {
    paddingHorizontal: Math.max(16, screenWidth * 0.05),
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 30,
    backgroundColor: '#F5F7FA',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logo: {
    width: Math.min(150, screenWidth * 0.4),
    height: Math.min(110, screenWidth * 0.29),
  },
  title: {
    fontSize: Math.min(30, screenWidth * 0.08),
    fontWeight: '700',
    textAlign: 'center',
    marginVertical: 10,
    color: '#2E3A59',
    letterSpacing: 0.5,
    marginBottom: screenHeight * 0.03,
  },
  inputContainer: {
    marginBottom: screenHeight * 0.015,
  },
  nameFieldsContainer: {
    marginBottom: screenHeight * 0.02,
  },
  nameField: {
    marginBottom: screenHeight * 0.015,
  },
  nameLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555',
    marginBottom: 8,
    marginLeft: 2,
  },
  nameInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: screenWidth * 0.035,
    paddingVertical: screenHeight * 0.015,
    fontSize: Math.min(15, screenWidth * 0.04),
    backgroundColor: '#fff',
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  inputGroup: {
    marginBottom: screenHeight * 0.02,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#555',
    marginBottom: 10,
    marginLeft: 2,
  },
  pickerWrapper: {
    marginBottom: screenHeight * 0.015,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    backgroundColor: '#fff',
    overflow: 'hidden',
    elevation: 1,
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  picker: {
    height: Math.max(48, screenHeight * 0.06),
    width: '100%',
    color: '#000',
    fontSize: Math.min(15, screenWidth * 0.04),
    backgroundColor: '#ffffff',
    ...Platform.select({
      android: {
        backgroundColor: '#ffffff',
        color: '#000000',
      },
      ios: {
        backgroundColor: '#ffffff',
        color: '#000000',
      },
    }),
  },
  pickerItem: {
    fontSize: Math.min(14, screenWidth * 0.035),
    backgroundColor: '#ffffff',
    color: '#000000',
    ...Platform.select({
      android: {
        backgroundColor: '#ffffff',
        color: '#000000',
      },
      ios: {
        backgroundColor: '#ffffff',
        color: '#000000',
      },
    }),
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: screenWidth * 0.035,
    paddingVertical: screenHeight * 0.015,
    fontSize: Math.min(15, screenWidth * 0.04),
    marginBottom: screenHeight * 0.015,
    backgroundColor: '#fff',
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  passwordContainer: {
    position: 'relative',
    marginBottom: screenHeight * 0.015,
  },
  passwordInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: screenWidth * 0.035,
    paddingVertical: screenHeight * 0.015,
    paddingRight: screenWidth * 0.12,
    fontSize: Math.min(15, screenWidth * 0.04),
    backgroundColor: '#fff',
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  eyeButton: {
    position: 'absolute',
    right: screenWidth * 0.035,
    top: '50%',
    transform: [{ translateY: -12 }],
    padding: 6,
  },
  passwordStrengthContainer: {
    marginBottom: screenHeight * 0.015,
    paddingHorizontal: 4,
  },
  strengthItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  strengthText: {
    fontSize: 12,
    color: '#999',
    marginLeft: 8,
  },
  strengthTextValid: {
    color: '#4CAF50',
    fontWeight: '500',
  },
  registerButton: {
    backgroundColor: '#2E7D32',
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 24,
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
    minHeight: 52,
  },
  registerButtonDisabled: {
    backgroundColor: '#A5D6A7',
    opacity: 0.7,
  },
  registerButtonText: {
    color: '#fff',
    fontSize: Math.min(16, screenWidth * 0.042),
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  signInContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
    paddingBottom: 20,
  },
  signInText: {
    color: '#555',
    fontSize: Math.min(14, screenWidth * 0.035),
  },
  signInLink: {
    color: '#2E7D32',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  successModal: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
    width: 320,
  },
  successIconContainer: {
    backgroundColor: '#E8F5E9',
    borderRadius: 60,
    padding: 22,
    marginBottom: 20,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2E3A59',
    marginBottom: 10,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  loadingContainer: {
    width: '100%',
    alignItems: 'center',
  },
  loadingBar: {
    width: 200,
    height: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    overflow: 'hidden',
  },
  loadingProgress: {
    width: '100%',
    height: '100%',
    backgroundColor: '#2E7D32',
  },
  termsContainer: {
    marginBottom: screenHeight * 0.025,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: screenHeight * 0.015,
    paddingHorizontal: 4,
  },
  checkbox: {
    width: Math.max(18, screenWidth * 0.05),
    height: Math.max(18, screenWidth * 0.05),
    borderWidth: 2,
    borderColor: '#DDD',
    borderRadius: 4,
    marginRight: screenWidth * 0.03,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  checkboxChecked: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  checkboxText: {
    fontSize: Math.min(14, screenWidth * 0.035),
    color: '#555',
    flex: 1,
    lineHeight: Math.min(20, screenWidth * 0.05),
  },
  linkText: {
    color: '#2E7D32',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  termsModal: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    width: screenWidth * 0.95,
    height: screenHeight * 0.85,
    maxWidth: 500,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: screenWidth * 0.05,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  modalTitle: {
    fontSize: Math.min(18, screenWidth * 0.045),
    fontWeight: '700',
    color: '#2E3A59',
  },
  closeButton: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
    padding: screenWidth * 0.05,
  },
  termsText: {
    fontSize: Math.min(16, screenWidth * 0.04),
    color: '#555',
    lineHeight: Math.min(24, screenWidth * 0.06),
    marginBottom: 8,
  },
  boldText: {
    fontWeight: '600',
    color: '#2E3A59',
  },
  customPickerContainer: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: screenWidth * 0.035,
    paddingVertical: screenHeight * 0.015,
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: Math.max(48, screenHeight * 0.06),
  },
  customPickerText: {
    fontSize: Math.min(15, screenWidth * 0.04),
    color: '#111',
    flex: 1,
  },
  municipalityModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: screenWidth * 0.9,
    maxHeight: screenHeight * 0.6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  municipalityItem: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  municipalityItemText: {
    fontSize: 16,
    color: '#111',
  },
  municipalityHeader: {
    padding: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  municipalityHeaderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2E3A59',
    textAlign: 'center',
  },
  uploadSection: {
    marginTop: 16,
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  uploadLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 20,
    gap: 10,
  },
  uploadButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
  },
  imagePreviewContainer: {
    marginTop: 16,
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
    padding: 4,
  },
  uploadingContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#E8F5E9',
    borderRadius: 8,
    alignItems: 'center',
  },
  uploadingText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '500',
  },
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  alertBox: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  alertTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2E3A59',
    marginBottom: 12,
    textAlign: 'center',
  },
  alertMessage: {
    fontSize: 16,
    color: '#555',
    lineHeight: 24,
    textAlign: 'center',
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
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderRadius: 12,
    paddingVertical: 15,
    paddingHorizontal: 20,
    gap: 10,
  },
  mapButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
  },
  coordinatesText: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  locationPickerModal: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  locationPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  locationPickerBackButton: {
    padding: 8,
  },
  locationPickerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2E3A59',
    flex: 1,
    textAlign: 'center',
  },
  locationPickerDoneButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  locationPickerDoneButtonDisabled: {
    backgroundColor: '#CCC',
  },
  locationPickerDoneText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  locationPickerDoneTextDisabled: {
    color: '#888',
  },
  locationPickerInstructions: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    padding: 12,
    gap: 10,
  },
  locationPickerInstructionText: {
    flex: 1,
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '500',
  },
  locationPickerWebView: {
    flex: 1,
  },
  locationPickerLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 15,
  },
  locationPickerLoadingText: {
    fontSize: 16,
    color: '#666',
  },
  locationPickerSelectedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
    gap: 10,
  },
  locationPickerSelectedText: {
    flex: 1,
    fontSize: 14,
    color: '#2E3A59',
    fontWeight: '500',
  },
  idTypeDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  idTypeIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F0F9F4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  idTypeText: {
    flex: 1,
    fontSize: 16,
    color: '#2E3A59',
    fontWeight: '600',
  },
  idTypePlaceholder: {
    color: '#999',
    fontWeight: '400',
  },
  municipalityModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  idTypeModalContainer: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: screenHeight * 0.7,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  idTypeModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    gap: 12,
  },
  idTypeModalTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: '#2E3A59',
  },
  idTypeScrollView: {
    backgroundColor: '#FFF',
  },
  idTypeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  idTypeOptionSelected: {
    backgroundColor: '#F0F9F4',
  },
  idTypeOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  idTypeRadio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#DDD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  idTypeRadioSelected: {
    borderColor: '#4CAF50',
  },
  idTypeRadioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
  },
  idTypeOptionText: {
    fontSize: 16,
    color: '#555',
    fontWeight: '500',
  },
  idTypeOptionTextSelected: {
    color: '#2E3A59',
    fontWeight: '700',
  },
  mapToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#F5F5F5',
    padding: 4,
    margin: 12,
    borderRadius: 12,
    gap: 4,
  },
  mapToggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 8,
  },
  mapToggleButtonActive: {
    backgroundColor: '#4CAF50',
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  mapToggleText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  mapToggleTextActive: {
    color: '#FFF',
    fontWeight: '700',
  },
});
