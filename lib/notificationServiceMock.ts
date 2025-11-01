/**
 * Mock notification service for testing without development build
 * Use this temporarily while development build is being created
 */

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  // Return a mock token for testing
  const mockToken = `ExponentPushToken[mock-${Date.now()}]`;
  console.log('📱 Mock Push Token:', mockToken);
  console.log('⚠️ Using mock notification service. Build development build for real notifications.');
  return mockToken;
}

export async function savePushTokenToDatabase(userId: string, pushToken: string): Promise<void> {
  console.log('💾 Mock: Would save push token to database:', { userId, pushToken });
}

export async function sendLocalNotification(title: string, body: string, data?: any): Promise<void> {
  console.log('🔔 Mock Notification:', { title, body, data });
  alert(`📱 Notification: ${title}\n${body}`);
}
