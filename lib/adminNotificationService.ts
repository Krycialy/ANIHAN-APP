/**
 * Admin function to update user account status and send push notification
 * This should be called from your admin panel when verifying/declining accounts
 */

import { supabase } from '../lib/supabase';

export async function updateUserAccountStatus(
  userId: string,
  newStatus: 'pending' | 'accepted' | 'declined'
): Promise<{ success: boolean; error?: string }> {
  try {
    // Get user's push token before updating
    const { data: userData, error: fetchError } = await supabase
      .from('users')
      .select('push_token, full_name')
      .eq('id', userId)
      .single();

    if (fetchError) {
      console.error('Error fetching user:', fetchError);
      return { success: false, error: fetchError.message };
    }

    // Update user status
    const { error: updateError } = await supabase
      .from('users')
      .update({ status: newStatus })
      .eq('id', userId);

    if (updateError) {
      console.error('Error updating status:', updateError);
      return { success: false, error: updateError.message };
    }

    // Send push notification if user has a push token and status changed to accepted/declined
    if (userData.push_token && (newStatus === 'accepted' || newStatus === 'declined')) {
      await sendAccountStatusNotification(userData.push_token, newStatus, userData.full_name);
    }

    return { success: true };
  } catch (error) {
    console.error('Error in updateUserAccountStatus:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

/**
 * Send push notification to user about account status
 */
async function sendAccountStatusNotification(
  expoPushToken: string,
  status: 'accepted' | 'declined',
  userName: string
): Promise<void> {
  const message = {
    to: expoPushToken,
    sound: 'default',
    title: status === 'accepted' ? '✅ Account Verified!' : '❌ Account Declined',
    body:
      status === 'accepted'
        ? `Hello ${userName}! Your account has been verified. You can now log in to Anihan and start using the app.`
        : `Hello ${userName}, your account verification was declined. Please contact support for more information.`,
    data: { 
      status, 
      screen: 'login',
      type: 'account_verification'
    },
    priority: 'high',
    channelId: 'default',
  };

  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });

    const result = await response.json();
    console.log('Push notification sent:', result);
    
    if (result.data?.status === 'error') {
      console.error('Push notification error:', result.data.message);
    }
  } catch (error) {
    console.error('Error sending push notification:', error);
  }
}

/**
 * Example usage in admin panel:
 * 
 * // Accept user
 * await updateUserAccountStatus('user-uuid-here', 'accepted');
 * 
 * // Decline user
 * await updateUserAccountStatus('user-uuid-here', 'declined');
 */
