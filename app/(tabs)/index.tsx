import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Image, StyleSheet } from 'react-native';

function shuffleWord(word: string) {
  const arr = word.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join('');
}

function HomeScreen() {
  const router = useRouter();
  const { width, height } = Dimensions.get('window');
  // Animation states
  const [step, setStep] = useState(1); // 1: white, 2: dot, 3: expand, 4: logo, 5: text, 6: subtitle
  const dotScale = useRef(new Animated.Value(1)).current;
  const dotY = useRef(new Animated.Value(-height * 0.3)).current;
  const bgColor = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;

  const [anihanText, setAnihanText] = useState('ANIHAN');
  const [shuffling, setShuffling] = useState(false);

  useEffect(() => {
    // Step 2: Drop dot from top to center
    setTimeout(() => {
      setStep(2);
      Animated.timing(dotY, {
        toValue: 0,
        duration: 900,
        useNativeDriver: true,
      }).start(() => {
        // Step 3: Scale up to fill (smooth, no delay)
        setStep(3);
        Animated.timing(dotScale, {
          toValue: Math.max(width, height) / 16, // scale so dot covers screen
          duration: 1200,
          useNativeDriver: true,
        }).start(() => {
          // Animate background color to green immediately after scale
          Animated.timing(bgColor, {
            toValue: 1,
            duration: 200,
            useNativeDriver: false,
          }).start(() => {
            // Step 4: Fade in logo
            setStep(4);
            Animated.timing(logoOpacity, {
              toValue: 1,
              duration: 400,
              useNativeDriver: true,
            }).start(() => {
              // Step 5: Fade in text
              setStep(5);
              Animated.timing(textOpacity, {
                toValue: 1,
                duration: 400,
                useNativeDriver: true,
              }).start(() => {
                // Step 6: Fade in subtitle
                setStep(6);
                Animated.timing(subtitleOpacity, {
                  toValue: 1,
                  duration: 400,
                  useNativeDriver: true,
                }).start(() => {
                  // Redirect after a short delay
                  setTimeout(() => {
                    router.replace('/onboarding');
                  }, 2000);
                });
              });
            });
          });
        });
      });
    }, 350);
  }, []);

  // After ANIHAN fade-in, shuffle and refix
  useEffect(() => {
    if (step === 5) {
      setTimeout(() => {
        setShuffling(true);
        let count = 0;
        const shuffleInterval = setInterval(() => {
          setAnihanText(shuffleWord('ANIHAN'));
          count++;
          if (count > 10) {
            clearInterval(shuffleInterval);
            setAnihanText('ANIHAN');
            setShuffling(false);
          }
        }, 80);
      }, 500); // Start shuffle after fade-in
    }
  }, [step]);

  // Interpolate background color
  const backgroundColor = bgColor.interpolate({
    inputRange: [0, 1],
    outputRange: ['#fff', '#00e600'],
  });

  // Hide tab bar during splash animation by rendering only splash
  if (step < 4) {
    return (
      <Animated.View style={[styles.container, { backgroundColor }]}> 
        {step >= 2 && (
          <Animated.View
            style={[
              styles.dot,
              {
                transform: [
                  { translateY: dotY },
                  { scale: dotScale },
                ],
                opacity: 1,
              },
            ]}
          />
        )}
      </Animated.View>
    );
  }

  // After splash, show logo and text
  return (
    <Animated.View style={[styles.container, { backgroundColor }]}> 
      <Animated.View style={[styles.logoContainer, { opacity: logoOpacity }]}> 
        <Image
          source={require('@/assets/images/anihanlogo.png')}
          style={[styles.logo, { width: 200, height: 200 }]}
          resizeMode="contain"
        />
      </Animated.View>
      <Animated.Text
        style={[styles.title, {
          opacity: textOpacity,
          transform: [{ translateY: textOpacity.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
        }]}
      >{anihanText}</Animated.Text>
      <Animated.Text
        style={[styles.subtitle, {
          opacity: subtitleOpacity,
          transform: [{ translateY: subtitleOpacity.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
        }]}
      >Since 2024</Animated.Text>
    </Animated.View>
  );
}

export default HomeScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  dot: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 16,
    height: 16,
    marginLeft: -8,
    marginTop: -8,
    borderRadius: 8,
    backgroundColor: '#00e600',
    zIndex: 2,
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    zIndex: 3,
  },
  logo: {
    width: 160,
    height: 160,
    marginBottom: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#005c2a',
    letterSpacing: 4,
    marginBottom: 4,
    textAlign: 'center',
    zIndex: 3,
  },
  subtitle: {
    fontSize: 18,
    color: '#005c2a',
    opacity: 0.8,
    textAlign: 'center',
    zIndex: 3,
  },
});
