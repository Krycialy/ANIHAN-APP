import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { Buffer } from 'buffer';
// Keep FileSystem import for potential future use, using legacy API for now
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useLayoutEffect, useState } from 'react';
import {
    Image,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import BottomNavigation from '../components/BottomNavigation';
import { decryptText, encryptText } from '../lib/encryptionUtils';
import { supabase } from '../lib/supabase';

interface Community {
  id: string;
  name: string;
  image_url: string;
  created_by: string;
  created_at: string;
  member_count?: number;
  is_member?: boolean;
}

interface CommunityPost {
  id: string;
  community_id: string;
  user_id: string;
  user_name: string;
  content: string;
  created_at: string;
  updated_at?: string;
  likes_count?: number;
  is_liked?: boolean;
  comments_count?: number;
}

interface PostComment {
  id: string;
  post_id: string;
  user_id: string;
  user_name: string;
  content: string;
  created_at: string;
}

interface BarterMessage {
  id: string;
  post_id: string;
  sender_id: string;
  sender_name: string;
  message: string;
  created_at: string;
}

export default function CommunityScreen() {
  const navigation = useNavigation();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [userCommunities, setUserCommunities] = useState<Community[]>([]);
  const [selectedCommunity, setSelectedCommunity] = useState<Community | null>(null);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showBarterModal, setShowBarterModal] = useState(false);
  const [showBarterMessagesModal, setShowBarterMessagesModal] = useState(false);
  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [selectedPost, setSelectedPost] = useState<CommunityPost | null>(null);
  const [barterMessages, setBarterMessages] = useState<BarterMessage[]>([]);
  const [postComments, setPostComments] = useState<PostComment[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [isSeller, setIsSeller] = useState(false);
  
  // Create community states
  const [communityName, setCommunityName] = useState('');
  const [communityImage, setCommunityImage] = useState<string | null>(null);
  
  // Post states
  const [postContent, setPostContent] = useState('');
  
  // Barter states
  const [barterMessage, setBarterMessage] = useState('');
  
  // Comment states
  const [commentContent, setCommentContent] = useState('');
  
  // Refresh states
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

  useLayoutEffect(() => {
    navigation.setOptions?.({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    checkUserStatus();
    fetchCommunities();
  }, []);

  // Fetch user's communities when userId is available
  useEffect(() => {
    if (userId) {
      fetchUserCommunities();
    }
  }, [userId]);

  const checkUserStatus = async () => {
    try {
      const currentUserString = await AsyncStorage.getItem('currentUser');
      
      if (currentUserString) {
        const currentUser = JSON.parse(currentUserString);
        
        setUserId(currentUser.id);
        setUserName(currentUser.fullName || currentUser.email);
        
        // Check if user is a seller
        const { data, error } = await supabase
          .from('store-owner')
          .select('id')
          .eq('user_id', currentUser.id);
        
        if (!error && data && data.length > 0) {
          setIsSeller(true);
          
        } else {
          
        }
      } else {
        
      }
    } catch (error) {
      console.error('Error checking user status:', error);
    }
  };

  // Function to decrypt/unhash messages (for display purposes)
  // Note: SHA256 is one-way, so we'll need to store both hashed and encrypted versions
  // For now, we'll use a simple encoding method that can be reversed
  const encodeMessage = (message: string): string => {
    try {
      // Simple base64 encoding for demonstration (can be decoded)
      return Buffer.from(message, 'utf-8').toString('base64');
    } catch (error) {
      console.error('Error encoding message:', error);
      return message;
    }
  };

  const decodeMessage = (encodedMessage: string): string => {
    try {
      // Decode base64 back to original message
      return Buffer.from(encodedMessage, 'base64').toString('utf-8');
    } catch (error) {
      console.error('Error decoding message:', error);
      return encodedMessage; // Return as-is if decoding fails
    }
  };

  // Function to get icon based on community name
  const getCommunityIcon = (communityName: string): string => {
    const name = communityName.toLowerCase();
    if (name.includes('eco') || name.includes('green')) return 'leaf';
    if (name.includes('harvest') || name.includes('farm')) return 'flower';
    if (name.includes('golden') || name.includes('sun')) return 'sunny';
    if (name.includes('aqua') || name.includes('water')) return 'water';
    if (name.includes('organic')) return 'earth';
    return 'people'; // default icon
  };

  // Refresh function for pull-to-refresh
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      // Refresh all data
      await Promise.all([
        fetchCommunities(),
        userId ? fetchUserCommunities() : Promise.resolve()
      ]);
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setRefreshing(false);
    }
  };

  // Refresh function for community posts
  const onRefreshCommunityPosts = async () => {
    if (!selectedCommunity) return;
    setRefreshing(true);
    try {
      await fetchCommunityPosts(selectedCommunity.id);
    } catch (error) {
      console.error('Error refreshing community posts:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const fetchCommunities = async () => {
    try {
      const { data, error } = await supabase
        .from('communities')
        .select('*');
      
      if (!error && data) {
        setCommunities(data);
      }
    } catch (error) {
      console.error('Error fetching communities:', error);
    }
  };

  const fetchUserCommunities = async () => {
    if (!userId) return;
    
    try {
      // Get communities where user is a member
      const { data: memberCommunities, error: memberError } = await supabase
        .from('community_members')
        .select(`
          community_id,
          communities (
            id,
            name,
            image_url,
            created_by,
            created_at
          )
        `)
        .eq('user_id', userId);

      // Get communities created by user
      const { data: createdCommunities, error: createdError } = await supabase
        .from('communities')
        .select('*')
        .eq('created_by', userId);

      if (!memberError && !createdError) {
        const joinedCommunities = memberCommunities?.map(item => item.communities).filter(Boolean) || [];
        const userCreatedCommunities = createdCommunities || [];
        
        // Combine and remove duplicates
        const allUserCommunities = [...joinedCommunities, ...userCreatedCommunities];
        const uniqueCommunities = allUserCommunities.filter((community, index, self) => 
          community && index === self.findIndex(c => c && c.id === community.id)
        );
        
        
        
        
        
        setUserCommunities(uniqueCommunities as Community[]);
      } else {
        console.error('Error fetching user communities:', { memberError, createdError });
      }
    } catch (error) {
      console.error('Error fetching user communities:', error);
    }
  };

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      showAlert('Permission required', 'Permission to access media library is required!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.7,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setCommunityImage(result.assets[0].uri);
    }
  };

  const convertToBase64 = async (uri: string): Promise<string> => {
    try {
      // Import the legacy API to avoid deprecation warnings
      const { readAsStringAsync } = require('expo-file-system/legacy');
      const base64 = await readAsStringAsync(uri, {
        encoding: 'base64',
      });
      return `data:image/jpeg;base64,${base64}`;
    } catch (error) {
      console.error('Error converting image to base64:', error);
      throw new Error('Failed to process image. Please try again.');
    }
  };

  const createCommunity = async () => {
    if (!communityName.trim() || !communityImage) {
      showAlert('Error', 'Please provide community name and image');
      return;
    }

    if (!userId) {
      showAlert('Error', 'You must be logged in to create a community');
      return;
    }

    try {
      const base64Image = await convertToBase64(communityImage);
      
      const { data, error } = await supabase
        .from('communities')
        .insert([{
          name: communityName.trim(),
          image_url: base64Image,
          created_by: userId,
        }])
        .select()
        .single();

      if (error) {
        console.error('Supabase error details:', error);
        showAlert('Error', `Failed to create community: ${error.message}`);
        return;
      }

      
      showAlert('Success', 'Community created successfully!');
      setCommunityName('');
      setCommunityImage(null);
      setShowCreateModal(false);
      fetchCommunities();
      fetchUserCommunities(); // Refresh user communities
    } catch (error) {
      console.error('Full error details:', error);
      if (error instanceof Error && error.message.includes('Failed to process image')) {
        showAlert('Image Error', error.message);
      } else {
        showAlert('Error', `An unexpected error occurred: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
  };

  const joinCommunity = async (communityId: string) => {
    if (!userId) {
      showAlert('Error', 'Please login to join community');
      return;
    }

    try {
      // Check if already a member
      const { data: existingMember, error: checkError } = await supabase
        .from('community_members')
        .select('id')
        .eq('community_id', communityId)
        .eq('user_id', userId)
        .single();

      if (existingMember) {
        showAlert('Info', 'You are already a member of this community');
        return;
      }

      const { error } = await supabase
        .from('community_members')
        .insert([{
          community_id: communityId,
          user_id: userId,
          user_name: userName,
        }]);

      if (error) {
        if (error.code === '23505') { // Unique constraint violation
          showAlert('Info', 'You are already a member of this community');
        } else {
          showAlert('Error', 'Failed to join community');
          console.error('Error joining community:', error);
        }
        return;
      }

      showAlert('Success', 'Joined community successfully!');
      
      // Refresh both community lists
      fetchCommunities();
      fetchUserCommunities();
    } catch (error) {
      showAlert('Error', 'An unexpected error occurred');
      console.error('Error:', error);
    }
  };

  const fetchCommunityPosts = async (communityId: string) => {
    try {
      
      
      // First, get all community posts
      const { data: posts, error: postsError } = await supabase
        .from('community_posts')
        .select('*')
        .eq('community_id', communityId)
        .order('created_at', { ascending: false });

      

      if (postsError) {
        console.error('Error fetching posts:', postsError);
        return;
      }

      if (posts && posts.length > 0) {
        // Get unique user IDs
        const userIds = [...new Set(posts.map(post => post.user_id).filter(Boolean))];
        
        let postsWithUpdatedNames = posts;
        
        if (userIds.length > 0) {
          // Fetch user names for all post authors
          const { data: users, error: usersError } = await supabase
            .from('users')
            .select('id, full_name')
            .in('id', userIds);

          

          if (!usersError && users) {
            // Update posts with current user names
            postsWithUpdatedNames = posts.map(post => {
              const user = users.find(u => u.id === post.user_id);
              return {
                ...post,
                user_name: user?.full_name || post.user_name || 'Unknown User'
              };
            });
          }
        }

        // Fetch likes and comments data for each post
        const postsWithLikesAndComments = await Promise.all(
          postsWithUpdatedNames.map(async (post) => {
            // Get total likes count
            const { data: likesData, error: likesError } = await supabase
              .from('post_likes')
              .select('id')
              .eq('post_id', post.id);

            // Check if current user liked this post
            const { data: userLikeData, error: userLikeError } = await supabase
              .from('post_likes')
              .select('id')
              .eq('post_id', post.id)
              .eq('user_id', userId)
              .single();

            // Get total comments count
            const { data: commentsData, error: commentsError } = await supabase
              .from('post_comments')
              .select('id')
              .eq('post_id', post.id);

            return {
              ...post,
              likes_count: likesData ? likesData.length : 0,
              is_liked: !!userLikeData && !userLikeError,
              comments_count: commentsData ? commentsData.length : 0
            };
          })
        );

        setCommunityPosts(postsWithLikesAndComments);
      } else {
        setCommunityPosts([]);
      }
    } catch (error) {
      console.error('Error fetching posts:', error);
    }
  };

  const joinCommunityIfNotMember = async (communityId: string) => {
    if (!userId) return;

    try {
      // Check if user is already a member
      const { data: existingMember, error: checkError } = await supabase
        .from('community_members')
        .select('id')
        .eq('community_id', communityId)
        .eq('user_id', userId)
        .single();

      // If no existing member found (and it's not an unexpected error), join the community
      if (!existingMember && checkError?.code === 'PGRST116') {
        const { error: joinError } = await supabase
          .from('community_members')
          .insert([{
            community_id: communityId,
            user_id: userId,
            user_name: userName,
          }]);

        if (joinError) {
          console.error('Error auto-joining community:', joinError);
        }
      }
    } catch (error) {
      console.error('Error checking community membership:', error);
    }
  };

  const createPost = async () => {
    if (!postContent.trim() || !selectedCommunity) {
      showAlert('Error', 'Please enter post content');
      return;
    }

    try {
      // Auto-join community if not already a member
      await joinCommunityIfNotMember(selectedCommunity.id);

      // Encrypt the post content before storing
      const encryptedContent = await encryptText(postContent.trim());

      const { error } = await supabase
        .from('community_posts')
        .insert([{
          community_id: selectedCommunity.id,
          user_id: userId,
          user_name: userName,
          content: encryptedContent,
        }]);

      if (error) {
        showAlert('Error', 'Failed to create post');
        console.error('Error creating post:', error);
        return;
      }

      setPostContent('');
      fetchCommunityPosts(selectedCommunity.id);
    } catch (error) {
      showAlert('Error', 'An unexpected error occurred');
      console.error('Error:', error);
    }
  };

  const toggleLike = async (postId: string) => {
    if (!userId) return;

    try {
      // Check if already liked
      const { data: existingLike, error: checkError } = await supabase
        .from('post_likes')
        .select('id')
        .eq('post_id', postId)
        .eq('user_id', userId)
        .single();

      if (existingLike) {
        // Unlike
        const { error } = await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', userId);
        
        if (!error) {
          fetchCommunityPosts(selectedCommunity?.id || '');
        }
      } else {
        // Like
        const { error } = await supabase
          .from('post_likes')
          .insert([{
            post_id: postId,
            user_id: userId,
          }]);
        
        if (!error) {
          fetchCommunityPosts(selectedCommunity?.id || '');
        }
      }
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  const sendBarterMessage = async () => {
    if (!barterMessage.trim() || !selectedPost) {
      showAlert('Error', 'Please enter a message');
      return;
    }

    try {
      // Auto-join community if not already a member
      if (selectedCommunity) {
        await joinCommunityIfNotMember(selectedCommunity.id);
      }

      // Encode the message before storing in database
      const encodedMessage = encodeMessage(barterMessage.trim());

      const { error } = await supabase
        .from('barter_messages')
        .insert([{
          post_id: selectedPost.id,
          sender_id: userId,
          sender_name: userName,
          message: encodedMessage, // Store encoded message
        }]);

      if (error) {
        showAlert('Error', 'Failed to send barter message');
        console.error('Error sending barter message:', error);
        return;
      }

      // Refresh the messages list to show the new message
      fetchBarterMessages(selectedPost.id);
      
      showAlert('Success', 'Barter message sent successfully!');
      setBarterMessage('');
      // Keep the modal open so user can see the new message
      // setShowBarterModal(false);
      // setSelectedPost(null);
    } catch (error) {
      showAlert('Error', 'An unexpected error occurred');
      console.error('Error:', error);
    }
  };

  const fetchBarterMessages = async (postId: string) => {
    try {
      
      
      // First, get all barter messages
      const { data: messages, error: messagesError } = await supabase
        .from('barter_messages')
        .select('*')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

      

      if (messagesError) {
        console.error('Error fetching barter messages:', messagesError);
        return;
      }

      if (messages && messages.length > 0) {
        // Get unique sender IDs
        const senderIds = [...new Set(messages.map(msg => msg.sender_id).filter(Boolean))];
        
        if (senderIds.length > 0) {
          // Fetch user names for all senders
          const { data: users, error: usersError } = await supabase
            .from('users')
            .select('id, full_name')
            .in('id', senderIds);

          

          if (!usersError && users) {
            // Update messages with current user names and decode messages
            const updatedMessages = messages.map(msg => {
              const user = users.find(u => u.id === msg.sender_id);
              return {
                ...msg,
                sender_name: user?.full_name || msg.sender_name || 'Unknown User',
                message: decodeMessage(msg.message) // Decode the message for display
              };
            });
            setBarterMessages(updatedMessages);
          } else {
            // Fallback to original messages if user fetch fails (but still decode)
            const decodedMessages = messages.map(msg => ({
              ...msg,
              message: decodeMessage(msg.message) // Decode the message for display
            }));
            setBarterMessages(decodedMessages);
          }
        } else {
          // Decode messages even without user name updates
          const decodedMessages = messages.map(msg => ({
            ...msg,
            message: decodeMessage(msg.message) // Decode the message for display
          }));
          setBarterMessages(decodedMessages);
        }
      } else {
        setBarterMessages([]);
      }
    } catch (error) {
      console.error('Error fetching barter messages:', error);
    }
  };

  const openBarterModal = (post: CommunityPost) => {
    setSelectedPost(post);
    fetchBarterMessages(post.id);
    setShowBarterModal(true);
  };

  // Comment functions
  const fetchPostComments = async (postId: string) => {
    try {
      
      
      const { data: comments, error: commentsError } = await supabase
        .from('post_comments')
        .select('*')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

      

      if (commentsError) {
        console.error('Error fetching comments:', commentsError);
        return;
      }

      if (comments && comments.length > 0) {
        // Get unique user IDs
        const userIds = [...new Set(comments.map(comment => comment.user_id).filter(Boolean))];
        
        if (userIds.length > 0) {
          // Fetch user names for all comment authors
          const { data: users, error: usersError } = await supabase
            .from('users')
            .select('id, full_name')
            .in('id', userIds);

          

          if (!usersError && users) {
            // Update comments with current user names
            const updatedComments = comments.map(comment => {
              const user = users.find(u => u.id === comment.user_id);
              return {
                ...comment,
                user_name: user?.full_name || comment.user_name || 'Unknown User'
              };
            });
            setPostComments(updatedComments);
          } else {
            setPostComments(comments);
          }
        } else {
          setPostComments(comments);
        }
      } else {
        setPostComments([]);
      }
    } catch (error) {
      console.error('Error fetching comments:', error);
    }
  };

  const addComment = async () => {
    if (!commentContent.trim() || !selectedPost) {
      showAlert('Error', 'Please enter a comment');
      return;
    }

    try {
      // Auto-join community if not already a member
      if (selectedCommunity) {
        await joinCommunityIfNotMember(selectedCommunity.id);
      }

      // Encrypt the comment content before storing
      const encryptedContent = await encryptText(commentContent.trim());

      const { error } = await supabase
        .from('post_comments')
        .insert([{
          post_id: selectedPost.id,
          user_id: userId,
          user_name: userName,
          content: encryptedContent,
        }]);

      if (error) {
        showAlert('Error', 'Failed to add comment');
        console.error('Error adding comment:', error);
        return;
      }

      // Refresh comments and posts to update comment count
      fetchPostComments(selectedPost.id);
      if (selectedCommunity) {
        fetchCommunityPosts(selectedCommunity.id);
      }
      
      setCommentContent('');
    } catch (error) {
      showAlert('Error', 'An unexpected error occurred');
      console.error('Error:', error);
    }
  };

  const openCommentsModal = (post: CommunityPost) => {
    setSelectedPost(post);
    fetchPostComments(post.id);
    setShowCommentsModal(true);
  };

  const renderCommunityView = () => {
    if (!selectedCommunity) return null;

    return (
      <View style={styles.container}>
        <View style={styles.communityHeader}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => {
              // Reset all modal states when going back to community list
              setShowBarterModal(false);
              setShowCreateModal(false);
              setShowBarterMessagesModal(false);
              setShowCommentsModal(false);
              setSelectedPost(null);
              setBarterMessage('');
              setCommentContent('');
              setPostContent('');
              setSelectedCommunity(null);
              setCommunityPosts([]);
              setPostComments([]);
            }}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.communityTitle}>{selectedCommunity.name}</Text>
        </View>

        <ScrollView 
          style={styles.communityContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefreshCommunityPosts}
              colors={['#4CAF50']} // Android
              tintColor="#4CAF50" // iOS
            />
          }
        >
          {/* Post Creation */}
          <View style={styles.postCreationCard}>
            <TextInput
              style={styles.postInput}
              placeholder="What's on your mind?"
              placeholderTextColor="#999"
              value={postContent}
              onChangeText={setPostContent}
              multiline
            />
            <TouchableOpacity style={styles.postButton} onPress={createPost}>
              <Text style={styles.postButtonText}>Post</Text>
            </TouchableOpacity>
          </View>

          {/* Posts */}
          {communityPosts.map((post) => (
            <View key={post.id} style={styles.postCard}>
              <View style={styles.postHeader}>
                <View style={styles.postUserInfo}>
                  <View style={styles.userAvatar}>
                    <FontAwesome5 name="user" size={16} color="#4CAF50" />
                  </View>
                  <Text style={styles.postUserName}>{post.user_name}</Text>
                </View>
                <TouchableOpacity 
                  style={styles.barterButton}
                  onPress={() => openBarterModal(post)}
                >
                  <FontAwesome5 name="handshake" size={16} color="#FF9800" />
                  <Text style={styles.barterButtonText}>Barter</Text>
                </TouchableOpacity>
              </View>
              
              <Text style={styles.postContent}>{decryptText(post.content)}</Text>
              
              <View style={styles.postActions}>
                <TouchableOpacity 
                  style={styles.likeButton}
                  onPress={() => toggleLike(post.id)}
                >
                  <FontAwesome5 
                    name="heart" 
                    size={16} 
                    color={post.is_liked ? "#E91E63" : "#666"} 
                    solid={post.is_liked}
                  />
                  <Text style={styles.likeText}>
                    {post.likes_count || 0} {(post.likes_count || 0) === 1 ? 'Like' : 'Likes'}
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.commentButton}
                  onPress={() => openCommentsModal(post)}
                >
                  <FontAwesome5 
                    name="comment" 
                    size={16} 
                    color="#666" 
                  />
                  <Text style={styles.commentText}>
                    {post.comments_count || 0} {(post.comments_count || 0) === 1 ? 'Comment' : 'Comments'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
        
        <BottomNavigation activeTab="community" />

        {/* Barter Modal */}
        <Modal
          visible={showBarterModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowBarterModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Barter Discussion</Text>
              
              {/* Display previous messages */}
              {barterMessages.length > 0 && (
                <View style={styles.messagesContainer}>
                  <Text style={styles.messagesHeader}>Previous Messages:</Text>
                  <ScrollView style={styles.messagesList} nestedScrollEnabled={true}>
                    {barterMessages.map((msg, index) => (
                      <View key={index} style={styles.messageItem}>
                        <Text style={styles.messageSender}>{msg.sender_name}:</Text>
                        <Text style={styles.messageText}>{msg.message}</Text>
                        <Text style={styles.messageDate}>
                          {new Date(msg.created_at).toLocaleDateString()}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}
              
              <TextInput
                style={[styles.modalInput, { height: 100, textAlignVertical: 'top' }]}
                placeholder="Enter your barter message..."
                placeholderTextColor="#999"
                value={barterMessage}
                onChangeText={setBarterMessage}
                multiline
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity 
                  style={styles.cancelButton}
                  onPress={() => {
                    setShowBarterModal(false);
                    setBarterMessage('');
                    setSelectedPost(null);
                  }}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.createButton} onPress={sendBarterMessage}>
                  <Text style={styles.createButtonText}>Send</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Comments Modal */}
        <Modal
          visible={showCommentsModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowCommentsModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Comments</Text>
              
              {/* Display existing comments */}
              {postComments.length > 0 && (
                <View style={styles.messagesContainer}>
                  <ScrollView style={styles.messagesList} nestedScrollEnabled={true}>
                    {postComments.map((comment, index) => (
                      <View key={index} style={styles.messageItem}>
                        <Text style={styles.messageSender}>{comment.user_name}:</Text>
                        <Text style={styles.messageText}>{decryptText(comment.content)}</Text>
                        <Text style={styles.messageDate}>
                          {new Date(comment.created_at).toLocaleDateString()}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}
              
              <TextInput
                style={[styles.modalInput, { height: 80, textAlignVertical: 'top' }]}
                placeholder="Write a comment..."
                placeholderTextColor="#999"
                value={commentContent}
                onChangeText={setCommentContent}
                multiline
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity 
                  style={styles.cancelButton}
                  onPress={() => {
                    setShowCommentsModal(false);
                    setCommentContent('');
                    setSelectedPost(null);
                  }}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.createButton} onPress={addComment}>
                  <Text style={styles.createButtonText}>Add Comment</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  };

  if (selectedCommunity) {
    return renderCommunityView();
  }
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Community</Text>
        {isSeller && (
          <TouchableOpacity 
            style={styles.addButton}
            onPress={() => setShowCreateModal(true)}
          >
            <Ionicons name="add" size={24} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
      
      <ScrollView 
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#4CAF50']} // Android
            tintColor="#4CAF50" // iOS
          />
        }
      >
        <Text style={styles.sectionTitle}>All Communities</Text>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.communitiesSlider}
        >
          {communities.map((community) => {
            // Check if user is already a member of this community
            const isUserMember = userCommunities.some(uc => uc.id === community.id);
            
            return (
              <TouchableOpacity 
                key={community.id} 
                style={styles.circularCommunityCard}
                onPress={() => {
                  if (isUserMember) {
                    setSelectedCommunity(community);
                    fetchCommunityPosts(community.id);
                  } else {
                    joinCommunity(community.id);
                  }
                }}
              >
                <View style={styles.circularImageContainer}>
                  {community.image_url ? (
                    <Image source={{ uri: community.image_url }} style={styles.circularCommunityImage} />
                  ) : (
                    <View style={styles.circularCommunityIconBg}>
                      <Ionicons name={getCommunityIcon(community.name) as any} size={32} color="#4CAF50" />
                    </View>
                  )}
                  {!isUserMember && (
                    <View style={styles.joinIndicator}>
                      <Ionicons name="add" size={16} color="#fff" />
                    </View>
                  )}
                </View>
                <Text style={styles.circularCommunityName} numberOfLines={2}>
                  {community.name}
                </Text>
                {isUserMember && (
                  <View style={styles.memberBadge}>
                    <Text style={styles.memberBadgeText}>Joined</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
          {communities.length === 0 && (
            <View style={styles.emptySliderCard}>
              <Text style={styles.emptyText}>No communities available</Text>
            </View>
          )}
        </ScrollView>
        
        <Text style={styles.sectionTitle}>My Communities</Text>
        {userCommunities.length > 0 ? (
          userCommunities.map((community) => (
            <View key={community.id} style={styles.communityCard}>
              <View style={styles.communityImageContainer}>
                {community.image_url ? (
                  <Image source={{ uri: community.image_url }} style={styles.communityImage} />
                ) : (
                  <View style={styles.communityIconBg}>
                    <Ionicons name="people" size={48} color="#4CAF50" />
                  </View>
                )}
              </View>
              <View style={styles.communityInfo}>
                <Text style={styles.communityName}>{community.name}</Text>
                <TouchableOpacity 
                  style={styles.joinBtn}
                  onPress={() => {
                    setSelectedCommunity(community);
                    fetchCommunityPosts(community.id);
                  }}
                >
                  <Text style={styles.joinBtnText}>View Community</Text>
                  <Ionicons name="arrow-forward" size={16} color="#fff" style={{ marginLeft: 4 }} />
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyCommunityCard}>
            <Text style={styles.emptyText}>
              You haven't joined any communities yet. Join a community above or create your own!
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Create Community Modal */}
      <Modal
        visible={showCreateModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Create Community</Text>
            
            <TouchableOpacity style={styles.imagePickerButton} onPress={pickImage}>
              {communityImage ? (
                <Image source={{ uri: communityImage }} style={styles.selectedImage} />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Ionicons name="camera" size={32} color="#999" />
                  <Text style={styles.imagePlaceholderText}>Upload Picture</Text>
                </View>
              )}
            </TouchableOpacity>
            
            <TextInput
              style={styles.modalInput}
              placeholder="Community Name"
              placeholderTextColor="#999"
              value={communityName}
              onChangeText={setCommunityName}
            />
            
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => {
                  setShowCreateModal(false);
                  setCommunityName('');
                  setCommunityImage(null);
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.createButton} onPress={createCommunity}>
                <Text style={styles.createButtonText}>Create</Text>
              </TouchableOpacity>
            </View>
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

      <BottomNavigation activeTab="community" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#f8f9fa' 
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  addButton: {
    backgroundColor: '#388E3C',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionTitle: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    marginTop: 20, 
    marginLeft: 16, 
    marginBottom: 8, 
    color: '#222' 
  },
  allCommunityScroll: { 
    paddingLeft: 16, 
    flexDirection: 'row' 
  },
  circleContainer: { 
    alignItems: 'center', 
    marginRight: 16 
  },
  circleIconBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  circleLabel: { 
    fontSize: 12, 
    color: '#222', 
    textAlign: 'center', 
    maxWidth: 70 
  },
  seeAllBtn: { 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginLeft: 8 
  },
  seeAllText: { 
    color: '#388E3C', 
    fontWeight: 'bold', 
    fontSize: 13 
  },
  communityCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    flexDirection: 'row',
    overflow: 'hidden',
    elevation: 2,
  },
  communityImageContainer: {
    width: 100,
    height: 100,
  },
  communityImage: {
    width: 100,
    height: 100,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
  },
  communityIconBg: {
    width: 100,
    height: 100,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  communityInfo: { 
    flex: 1, 
    padding: 16, 
    justifyContent: 'center' 
  },
  communityName: { 
    fontSize: 17, 
    fontWeight: 'bold', 
    color: '#222', 
    marginBottom: 10 
  },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
  },
  joinBtnText: { 
    color: '#fff', 
    fontWeight: 'bold', 
    fontSize: 14 
  },
  communityActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewBtn: {
    backgroundColor: '#4CAF50',
  },
  joinCommunityBtn: {
    backgroundColor: '#2196F3',
  },
  // Circular Community Slider Styles
  communitiesSlider: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  circularCommunityCard: {
    alignItems: 'center',
    marginRight: 16,
    width: 90,
  },
  circularImageContainer: {
    position: 'relative',
    marginBottom: 8,
  },
  circularCommunityImage: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: '#4CAF50',
  },
  circularCommunityIconBg: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#4CAF50',
  },
  circularCommunityName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 4,
    lineHeight: 14,
  },
  joinIndicator: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#2196F3',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  memberBadge: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  memberBadgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  emptySliderCard: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 200,
    padding: 20,
  },
  // Community View Styles
  communityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backButton: {
    marginRight: 16,
  },
  communityTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
  },
  communityContent: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  postCreationCard: {
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },
  postInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    minHeight: 80,
    textAlignVertical: 'top',
    color: '#000',
  },
  postButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  postButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  postCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  postUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  postUserName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  barterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF9800',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  barterButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  postContent: {
    fontSize: 16,
    color: '#333',
    lineHeight: 24,
    marginBottom: 12,
  },
  postActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  likeButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  likeText: {
    marginLeft: 6,
    fontSize: 14,
    color: '#666',
  },
  commentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 20,
  },
  commentText: {
    marginLeft: 6,
    fontSize: 14,
    color: '#666',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    margin: 20,
    maxWidth: 350,
    width: '90%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
  },
  imagePickerButton: {
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  selectedImage: {
    width: '100%',
    height: 150,
    borderRadius: 12,
  },
  imagePlaceholder: {
    width: '100%',
    height: 150,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#ddd',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePlaceholderText: {
    color: '#999',
    fontSize: 16,
    marginTop: 8,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
    fontSize: 16,
    color: '#000',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  createButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  messagesContainer: {
    marginBottom: 20,
    maxHeight: 200,
  },
  messagesHeader: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  messagesList: {
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 10,
  },
  messageItem: {
    marginBottom: 12,
    padding: 10,
    backgroundColor: '#fff',
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#4CAF50',
  },
  messageSender: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4CAF50',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },
  messageDate: {
    fontSize: 12,
    color: '#999',
  },
  emptyText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
    paddingHorizontal: 20,
  },
  emptyCommunityCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
  },
  bottomSpace: { 
    height: 24 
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
  confirmButton: {
    backgroundColor: '#4CAF50',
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




