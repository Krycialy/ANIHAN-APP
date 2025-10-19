import { supabase } from '@/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Dimensions, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const screens = [
  {
    title: 'Browse &\nOrder',
    description: 'Built for farmers, trusted by growers.\nYour agri-essentials, just a tap away.',
    image: require('@/assets/images/boychilling.png'),
    button: 'NEXT',
  },
  {
    title: 'Harvest\nDeals',
    description: 'Your farm-to-market journey starts here.\nShop smart.\nGrow strong.',
    image: require('@/assets/images/girlshopping.png'),
    button: 'NEXT',
  },
  {
    title: 'Cultivating\nCommunity',
    description: 'Together, we grow greener, trade smarter, and support local farms.',
    image: require('@/assets/images/familyata.png'),
    button: 'GET STARTED',
  },
];

export default function OnboardingScreen() {
  const [page, setPage] = useState(0);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const { width } = Dimensions.get('window');
  const navigation = useNavigation();
  
  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  // Check for existing authentication on component mount
  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        const currentUserString = await AsyncStorage.getItem('currentUser');
        
        if (!currentUserString) {
          // No user data found, show onboarding
          setIsCheckingAuth(false);
          return;
        }

        const currentUser = JSON.parse(currentUserString);
        console.log('✅ Found saved user in onboarding:', currentUser.email || currentUser.phoneNumber || currentUser.id);

        // Verify user still exists in database using ID (more reliable than email)
        const { data, error } = await supabase
          .from('users')
          .select('id, email, full_name')
          .eq('id', currentUser.id)
          .single();

        if (error || !data) {
          // User no longer exists, clear storage and show onboarding
          console.log('❌ User not found in database during onboarding check');
          await AsyncStorage.removeItem('currentUser');
          setIsCheckingAuth(false);
          return;
        }

        // User is authenticated, skip onboarding and go to home
        console.log('🎉 User authenticated, skipping onboarding and going to home');
        router.replace('/home');

      } catch (error) {
        console.error('Error checking auth status in onboarding:', error);
        // On error, show onboarding
        setIsCheckingAuth(false);
      }
    };

    checkAuthStatus();
  }, []);

  const handleButtonPress = () => {
    if (page === screens.length - 1) {
      router.push('/login');
    } else {
      setPage(page + 1);
    }
  };

  // Show loading while checking authentication
  if (isCheckingAuth) {
    return (
      <View style={styles.loadingContainer}>
        <Image 
          source={require('@/assets/images/anihanlogo.png')} 
          style={styles.loadingLogo}
          resizeMode="contain"
        />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
   
      <View style={styles.curveBg} />
      
      <View style={styles.imageWrap}>
        <Image 
          source={screens[page].image} 
          style={[
            styles.image, 
            page === 0 && styles.imageFirstSlide,
            (page === 1 || page === 2) && styles.imageOtherSlides
          ]} 
          resizeMode="contain" 
        />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>{screens[page].title}</Text>
        <Text style={styles.desc}>{screens[page].description}</Text>
      </View>
      <View style={styles.pagination}>
        {screens.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, page === i && styles.activeDot]}
          />
        ))}
      </View>
      <View style={styles.actions}>
        <TouchableOpacity onPress={() => setPage(screens.length - 1)}>
          <Text style={styles.skip}>SKIP</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleButtonPress} style={styles.button}>
          <Text style={styles.buttonText}>{screens[page].button}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  curveBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '55%',
    backgroundColor: '#00e600',
    borderBottomRightRadius: 120,
    borderBottomLeftRadius: 120,
    zIndex: 0,
  },
  textWrap: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 24,
    zIndex: 2,
  },
  imageWrap: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 0,
    marginTop: 40,
    zIndex: 2,
  },
  image: {
    width: 260,
    height: 260,
    zIndex: 2,
  },
  imageFirstSlide: {
    paddingRight: 360,
  },
  imageOtherSlides: {
    width: 260,
    height: 260,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#222',
    textAlign: 'center',
    marginBottom: 12,
  },
  desc: {
    fontSize: 16,
    color: '#444',
    textAlign: 'center',
    marginBottom: 24,
  },
  pagination: {
    flexDirection: 'row',
    marginBottom: 24,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ccc',
    marginHorizontal: 4,
  },
  activeDot: {
    backgroundColor: '#00e600',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    alignItems: 'center',
  },
  button: {
    backgroundColor: '#00e600',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  skip: {
    color: '#888',
    fontSize: 16,
    marginRight: 16,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingLogo: {
    width: 120,
    height: 120,
    marginBottom: 20,
  },
  loadingText: {
    fontSize: 18,
    color: '#00e600',
    fontWeight: '500',
  },
});
