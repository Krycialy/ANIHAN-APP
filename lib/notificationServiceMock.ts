/**
 * Mock notification service for testing without development build
 * Use this temporarily while development build is being created
 */

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  // Return a mock token for testing
  const mockToken = `ExponentPushToken[mock-${Date.now()}]`;
  return mockToken;
}

export async function savePushTokenToDatabase(userId: string, pushToken: string): Promise<void> {
}

export async function sendLocalNotification(title: string, body: string, data?: any): Promise<void> {
  (global as any).alert(`📱 Notification: ${title}\n${body}`);
}
