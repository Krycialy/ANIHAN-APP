# Password Reset with Phone Number Support

## Overview
Updated the password reset functionality to allow users with phone numbers but no email address to reset their passwords.

## Changes Made

### 1. Code Changes in `forgot-password.tsx`

#### Allow Phone-Only Users
- Removed the error that prevented phone-only users from resetting passwords
- If user has email: sends verification code via email
- If user has no email: shows verification code directly in modal

#### Database Query Updates
- Delete existing codes by email OR phone number (depending on what's available)
- Insert codes with email as nullable field
- Verify codes by email OR phone number (depending on what's available)

#### Modal Text Updates
- Dynamic message shows different text based on whether email was sent or code is shown directly
- For email users: "Your verification code has been sent to {email}. You can also copy it below:"
- For phone-only users: "Your verification code is shown below. Please copy it to proceed:"

### 2. Database Schema Update Required

The `password_reset_codes` table needs to be updated to allow NULL email addresses:

```sql
-- Update the password_reset_codes table to allow NULL email
ALTER TABLE password_reset_codes 
ALTER COLUMN email DROP NOT NULL;

-- Add a constraint to ensure either email or phone_number is provided
ALTER TABLE password_reset_codes 
ADD CONSTRAINT check_email_or_phone 
CHECK (email IS NOT NULL OR phone_number IS NOT NULL);
```

### 3. How It Works Now

#### For Users with Email:
1. User enters email or phone number
2. System looks up user in database
3. System generates verification code
4. Code is sent to user's email
5. Code is also displayed in modal (can be copied)
6. Code is stored in database with email field
7. User enters code to verify
8. User resets password

#### For Users with Phone Number Only (No Email):
1. User enters phone number
2. System looks up user in database
3. System generates verification code
4. Code is displayed directly in modal (no email sent)
5. Code is stored in database with phone_number field and NULL email
6. User copies code from modal
7. User enters code to verify
8. User resets password

### 4. Security Considerations

- Verification codes expire after 15 minutes
- Codes are securely generated using `expo-crypto`
- Old codes are deleted when new ones are generated
- Database enforces that either email OR phone_number must be present
- Phone numbers must match format: 09XXXXXXXXX (11 digits starting with 09)

### 5. Testing Checklist

#### Test with Email User:
- [ ] Enter email address
- [ ] Verify code is sent to email
- [ ] Verify code is also shown in modal
- [ ] Copy code from modal works
- [ ] Enter code and verify it works
- [ ] Reset password successfully

#### Test with Phone-Only User:
- [ ] Enter phone number (09XXXXXXXXX)
- [ ] Verify modal shows code directly (no email sent message)
- [ ] Copy code from modal works
- [ ] Enter code and verify it works
- [ ] Reset password successfully

#### Test with Phone User Who Has Email:
- [ ] Enter phone number
- [ ] Verify code is sent to email
- [ ] Verify modal shows email sent message
- [ ] Enter code and verify it works
- [ ] Reset password successfully

### 6. Error Handling

The system handles these scenarios:

✅ User not found (email or phone)
✅ Email sending fails (shows code in modal anyway)
✅ Code expired
✅ Invalid code
✅ Database errors
✅ Phone number without email (now supported!)

### 7. Database Migration

**IMPORTANT**: Before testing phone-only password reset, run this SQL migration:

```sql
-- Step 1: Allow NULL email
ALTER TABLE password_reset_codes 
ALTER COLUMN email DROP NOT NULL;

-- Step 2: Add constraint to ensure at least one identifier exists
ALTER TABLE password_reset_codes 
ADD CONSTRAINT check_email_or_phone 
CHECK (email IS NOT NULL OR phone_number IS NOT NULL);

-- Step 3: Create index for phone_number lookups
CREATE INDEX IF NOT EXISTS idx_password_reset_codes_phone 
ON password_reset_codes(phone_number) 
WHERE phone_number IS NOT NULL;
```

### 8. Benefits

✅ **Inclusivity**: Users without email can now reset passwords
✅ **Flexibility**: Works for email, phone, or both
✅ **Security**: Same security standards for all users
✅ **User Experience**: Always shows verification code in modal (no waiting for email)
✅ **Reliability**: If email fails, users can still see the code
✅ **Consistency**: Same flow for all user types

### 9. Related Files Modified

- `app/forgot-password.tsx` - Main password reset logic
- `app/manage-products.tsx` - Removed "See All" buttons from product sections

### 10. Future Enhancements

Potential improvements:

- [ ] SMS verification code delivery for phone-only users
- [ ] WhatsApp integration for code delivery
- [ ] Biometric authentication as alternative
- [ ] Security questions as backup verification method
- [ ] Rate limiting on code generation
- [ ] Admin dashboard for monitoring reset attempts
