/**
 * Admin Panel Helper Functions
 * 
 * WARNING: These functions expose sensitive user data.
 * Only use in secure admin panel with proper authentication.
 */

import { decryptText } from './encryptionUtils';
import { supabase } from './supabase';

/**
 * Get user with decrypted password for admin viewing
 * ONLY use this in authenticated admin panel
 */
export async function getDecryptedUserPassword(userId: string): Promise<{
  success: boolean;
  password?: string;
  error?: string;
}> {
  try {
    const { data: user, error } = await supabase
      .from('users')
      .select('password_encrypted')
      .eq('id', userId)
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    if (!user?.password_encrypted) {
      return { success: false, error: 'No encrypted password found' };
    }

    const decryptedPassword = decryptText(user.password_encrypted);
    
    return { 
      success: true, 
      password: decryptedPassword 
    };
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

/**
 * Get all users with decrypted passwords for admin panel
 * ONLY use this in authenticated admin panel
 */
export async function getAllUsersWithPasswords(): Promise<{
  success: boolean;
  users?: Array<{
    id: string;
    full_name: string;
    email: string | null;
    phone_number: string;
    password: string;
    status: string;
    municipality: string | null;
    barangay: string | null;
    created_at: string;
  }>;
  error?: string;
}> {
  try {
    const { data: users, error } = await supabase
      .from('users')
      .select('id, full_name, email, phone_number, password_encrypted, status, municipality, barangay, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      return { success: false, error: error.message };
    }

    const usersWithPasswords = users.map(user => ({
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      phone_number: user.phone_number,
      password: user.password_encrypted ? decryptText(user.password_encrypted) : 'N/A',
      status: user.status || 'pending',
      municipality: user.municipality,
      barangay: user.barangay,
      created_at: user.created_at,
    }));

    return { 
      success: true, 
      users: usersWithPasswords 
    };
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

/**
 * Example usage in admin panel:
 * 
 * // Get single user password
 * const result = await getDecryptedUserPassword('user-uuid-here');
 * if (result.success) {
 *   console.log('User password:', result.password);
 * }
 * 
 * // Get all users with passwords
 * const allUsers = await getAllUsersWithPasswords();
 * if (allUsers.success) {
 *   allUsers.users.forEach(user => {
 *     console.log(`${user.full_name}: ${user.password}`);
 *   });
 * }
 */
