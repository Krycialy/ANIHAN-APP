import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    BackHandler,
    FlatList,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    View
} from 'react-native';
import AppHeader from '../components/AppHeader';
import BottomNavigation from '../components/BottomNavigation';
import SellerProtectedScreen from '../components/SellerProtectedScreen';
import { supabase } from '../lib/supabase';

interface UserData {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
}

interface ProductReview {
  id: string;
  order_id: string;
  rating: number;
  comment: string;
  created_at: string;
  user_id: string;
  users?: {
    full_name: string;
    email: string;
  };
  orders?: {
    id: string;
    created_at: string;
  };
  order_items?: {
    my_products?: {
      name: string;
      id: string;
    };
  }[];
}

interface ReviewStats {
  totalReviews: number;
  averageRating: number;
  ratingDistribution: { [key: number]: number };
  newReviews: number; // Reviews from last 7 days
}

export default function MyReviewsScreen() {
  const navigation = useNavigation();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewStats, setReviewStats] = useState<ReviewStats>({
    totalReviews: 0,
    averageRating: 0,
    ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    newReviews: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (navigation && navigation.setOptions) {
      navigation.setOptions({ 
        headerShown: false,
        gestureEnabled: true,
      });
    }
    loadUserData();
    loadReviews();
  }, [navigation]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => backHandler.remove();
  }, []);

  const loadUserData = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (currentUserString) {
        const currentUser = JSON.parse(currentUserString);
        setUserData(currentUser);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const loadReviews = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (!currentUserString) {
        setIsLoading(false);
        return;
      }

      const currentUser = JSON.parse(currentUserString);

      // Get all products belonging to this seller
      const { data: sellerProducts, error: productsError } = await supabase
        .from('my_products')
        .select('id')
        .eq('user_id', currentUser.id);

      if (productsError || !sellerProducts || sellerProducts.length === 0) {
        
        setReviews([]);
        setIsLoading(false);
        return;
      }

      const productIds = sellerProducts.map(p => p.id);

      // Get all order items for these products to find orders
      const { data: orderItems, error: orderItemsError } = await supabase
        .from('order_items')
        .select('order_id, my_products!inner(id, name)')
        .in('product_id', productIds);

      if (orderItemsError || !orderItems) {
        console.error('Error loading order items:', orderItemsError);
        setIsLoading(false);
        return;
      }

      // Get unique order IDs
      const orderIds = [...new Set(orderItems.map(item => item.order_id))];

      if (orderIds.length === 0) {
        setReviews([]);
        setIsLoading(false);
        return;
      }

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
        setIsLoading(false);
        return;
      }

      // Add product information to reviews
      const reviewsWithProducts = (reviewsData || []).map(review => {
        const relatedOrderItems = orderItems.filter(item => item.order_id === review.order_id);
        return {
          ...review,
          order_items: relatedOrderItems
        };
      });

      setReviews(reviewsWithProducts);
      calculateReviewStats(reviewsWithProducts);

    } catch (error) {
      console.error('Error loading reviews:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const calculateReviewStats = (reviewsData: ProductReview[]) => {
    if (reviewsData.length === 0) {
      setReviewStats({
        totalReviews: 0,
        averageRating: 0,
        ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        newReviews: 0
      });
      return;
    }

    const totalReviews = reviewsData.length;
    const totalRating = reviewsData.reduce((sum, review) => sum + review.rating, 0);
    const averageRating = totalRating / totalReviews;

    // Calculate rating distribution
    const ratingDistribution: { [key: number]: number } = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    reviewsData.forEach(review => {
      ratingDistribution[review.rating]++;
    });

    // Calculate new reviews (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const newReviews = reviewsData.filter(review => 
      new Date(review.created_at) > sevenDaysAgo
    ).length;

    setReviewStats({
      totalReviews,
      averageRating,
      ratingDistribution,
      newReviews
    });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadReviews();
    setRefreshing(false);
  };

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <FontAwesome5
          key={i}
          name="star"
          size={14}
          color={i <= rating ? '#FFD700' : '#DDD'}
          solid={i <= rating}
          style={{ marginRight: 2 }}
        />
      );
    }
    return stars;
  };

  const renderRatingBar = (rating: number, count: number, total: number) => {
    const percentage = total > 0 ? (count / total) * 100 : 0;
    
    return (
      <View key={rating} style={styles.ratingBarContainer}>
        <Text style={styles.ratingBarLabel}>{rating}</Text>
        <FontAwesome5 name="star" size={12} color="#FFD700" solid />
        <View style={styles.ratingBarBackground}>
          <View style={[styles.ratingBarFill, { width: `${percentage}%` }]} />
        </View>
        <Text style={styles.ratingBarCount}>({count})</Text>
      </View>
    );
  };

  const renderReviewItem = ({ item }: { item: ProductReview }) => (
    <View style={styles.reviewCard}>
      <View style={styles.reviewHeader}>
        <View style={styles.reviewerInfo}>
          <Text style={styles.reviewerName}>
            {item.users?.full_name || 'Anonymous Customer'}
          </Text>
          <View style={styles.reviewStars}>
            {renderStars(item.rating)}
          </View>
        </View>
        <Text style={styles.reviewDate}>
          {new Date(item.created_at).toLocaleDateString()}
        </Text>
      </View>

      <View style={styles.productInfo}>
        {item.order_items?.map((orderItem, index) => (
          <Text key={`${item.id}-${index}`} style={styles.productName}>
            Product: {orderItem.my_products?.name || 'Unknown Product'}
          </Text>
        ))}
      </View>

      <Text style={styles.reviewComment}>{item.comment}</Text>

      <View style={styles.reviewFooter}>
        <Text style={styles.orderInfo}>
          Order #{item.order_id.slice(-8).toUpperCase()}
        </Text>
        {isNewReview(item.created_at) && (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>NEW</Text>
          </View>
        )}
      </View>
    </View>
  );

  const isNewReview = (createdAt: string) => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    return new Date(createdAt) > sevenDaysAgo;
  };

  return (
    <SellerProtectedScreen>
      <View style={styles.container}>
        <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
        
        <AppHeader 
          title="My Reviews" 
          showBackButton={true}
          onBackPress={() => router.back()}
        />

        <ScrollView 
          style={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {/* Stats Section */}
          <View style={styles.statsSection}>
            <Text style={styles.statsTitle}>Review Statistics</Text>
            
            <View style={styles.statsCards}>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{reviewStats.totalReviews}</Text>
                <Text style={styles.statLabel}>Total Reviews</Text>
              </View>
              
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>
                  {reviewStats.averageRating.toFixed(1)}
                </Text>
                <View style={styles.statStars}>
                  {renderStars(Math.round(reviewStats.averageRating))}
                </View>
                <Text style={styles.statLabel}>Average Rating</Text>
              </View>
              
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{reviewStats.newReviews}</Text>
                <Text style={styles.statLabel}>New Reviews</Text>
                <Text style={styles.statSubLabel}>(Last 7 days)</Text>
              </View>
            </View>

            {/* Rating Distribution */}
            {reviewStats.totalReviews > 0 && (
              <View style={styles.ratingDistribution}>
                <Text style={styles.distributionTitle}>Rating Distribution</Text>
                {[5, 4, 3, 2, 1].map(rating => (
                  renderRatingBar(
                    rating, 
                    reviewStats.ratingDistribution[rating], 
                    reviewStats.totalReviews
                  )
                ))}
              </View>
            )}
          </View>

          {/* Reviews List */}
          <View style={styles.reviewsSection}>
            <View style={styles.reviewsHeader}>
              <Text style={styles.reviewsTitle}>Customer Reviews</Text>
              {reviewStats.newReviews > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationText}>
                    {reviewStats.newReviews} new
                  </Text>
                </View>
              )}
            </View>

            {isLoading ? (
              <View style={styles.loadingContainer}>
                <Text style={styles.loadingText}>Loading reviews...</Text>
              </View>
            ) : reviews.length === 0 ? (
              <View style={styles.emptyContainer}>
                <FontAwesome5 name="star-half-alt" size={64} color="#ccc" />
                <Text style={styles.emptyTitle}>No Reviews Yet</Text>
                <Text style={styles.emptySubtitle}>
                  Customer reviews for your products will appear here
                </Text>
              </View>
            ) : (
              <FlatList
                data={reviews}
                keyExtractor={(item) => item.id}
                renderItem={renderReviewItem}
                scrollEnabled={false}
                ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
              />
            )}
          </View>
        </ScrollView>

        <BottomNavigation activeTab="profile" />
      </View>
    </SellerProtectedScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  content: {
    flex: 1,
  },
  statsSection: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  statsCards: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    marginHorizontal: 4,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  statStars: {
    flexDirection: 'row',
    marginVertical: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  statSubLabel: {
    fontSize: 10,
    color: '#999',
    textAlign: 'center',
  },
  ratingDistribution: {
    marginTop: 8,
  },
  distributionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  ratingBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  ratingBarLabel: {
    fontSize: 12,
    color: '#666',
    width: 12,
    marginRight: 4,
  },
  ratingBarBackground: {
    flex: 1,
    height: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 4,
    marginHorizontal: 8,
    overflow: 'hidden',
  },
  ratingBarFill: {
    height: '100%',
    backgroundColor: '#FFD700',
  },
  ratingBarCount: {
    fontSize: 11,
    color: '#666',
    width: 30,
    textAlign: 'right',
  },
  reviewsSection: {
    backgroundColor: '#fff',
    margin: 16,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  reviewsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  notificationBadge: {
    backgroundColor: '#FF5722',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  notificationText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    lineHeight: 20,
  },
  reviewCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  reviewerInfo: {
    flex: 1,
  },
  reviewerName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  reviewStars: {
    flexDirection: 'row',
  },
  reviewDate: {
    fontSize: 12,
    color: '#666',
  },
  productInfo: {
    marginBottom: 8,
  },
  productName: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '500',
  },
  reviewComment: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
    marginBottom: 12,
  },
  reviewFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderInfo: {
    fontSize: 11,
    color: '#999',
  },
  newBadge: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  newBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
  },
});
