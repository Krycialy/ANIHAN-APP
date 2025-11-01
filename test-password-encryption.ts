/**
 * Test Password Decryption
 * Run this to verify your encryption/decryption is working
 */

import { decryptText, encryptText } from './lib/encryptionUtils';

async function testPasswordEncryptionDecryption() {
  const testPassword = 'MyTestPassword123';
  
  console.log('=== Password Encryption/Decryption Test ===');
  console.log('Original Password:', testPassword);
  
  // Encrypt
  const encrypted = await encryptText(testPassword);
  console.log('Encrypted:', encrypted);
  
  // Decrypt
  const decrypted = decryptText(encrypted);
  console.log('Decrypted:', decrypted);
  
  // Verify
  if (decrypted === testPassword) {
    console.log('✅ SUCCESS: Encryption and decryption working correctly!');
  } else {
    console.log('❌ FAIL: Decryption did not return original password');
    console.log('Expected:', testPassword);
    console.log('Got:', decrypted);
  }
}

// Run the test
testPasswordEncryptionDecryption();
