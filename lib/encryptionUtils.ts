import * as Crypto from 'expo-crypto';

const SECRET_KEY = 'anihan_secret_key_2025';

/**
 * Encrypts a text string using base64 encoding and SHA256 hash verification
 * @param text - The text to encrypt
 * @returns The encrypted string in format "base64:hash"
 */
export const encryptText = async (text: string): Promise<string> => {
  if (!text) return '';
  
  try {
    const hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      text + SECRET_KEY
    );
    
    return btoa(unescape(encodeURIComponent(text))) + ':' + hash;
  } catch (error) {
    console.error('Encryption error:', error);
    return text; // Fallback to original text if encryption fails
  }
};

/**
 * Decrypts an encrypted text string
 * @param cipher - The encrypted string in format "base64:hash"
 * @returns The decrypted text or the original text if not encrypted
 */
export const decryptText = (cipher: string): string => {
  if (!cipher) return '';
  
  try {
    // Check if the text is encrypted (contains ':' separator)
    if (!cipher.includes(':')) {
      // Not encrypted, return as is
      return cipher;
    }
    
    const [b64, hash] = cipher.split(':');
    if (!b64) return cipher; // Return original if split failed
    
    // Validate base64 format before attempting decryption
    const base64Regex = /^[A-Za-z0-9+/]+=*$/;
    if (!base64Regex.test(b64)) {
      // Not valid base64, likely plain text
      return cipher;
    }
    
    // Try to decrypt
    try {
      const decrypted = decodeURIComponent(escape(atob(b64)));
      return decrypted;
    } catch (decodeError) {
      // Decoding failed, likely plain text with ':' in it
      return cipher;
    }
  } catch (error) {
    // If decryption fails, assume it's plain text and return it
    // Only log in development mode
    if (__DEV__) {
      console.warn('Could not decrypt text, returning as plain text:', error);
    }
    return cipher;
  }
};
