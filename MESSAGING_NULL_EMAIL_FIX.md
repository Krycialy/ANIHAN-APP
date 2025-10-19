# Messaging System Fix for Null Email Support

## Problem
Users without email addresses were unable to send messages because the `sender_email` field in the `messages` table had a NOT NULL constraint.

## Solution
Update both the code and database to support null emails by using fallback identifiers.

## Code Changes Made

### app/message.tsx
Updated the message sending functionality to use phone number or user ID as fallback when email is null:

**Before:**
```typescript
sender_email: currentUser.email,
```

**After:**
```typescript
sender_email: currentUser.email || currentUser.phoneNumber || currentUser.id,
```

This change was applied to:
1. Database insert when sending message
2. Local state update after sending message

## Database Migration (If Needed)

If the `messages` table has a NOT NULL constraint on `sender_email`, run this SQL command in Supabase:

```sql
-- Allow NULL for sender_email in messages table
ALTER TABLE messages ALTER COLUMN sender_email DROP NOT NULL;
```

## How It Works

1. **For users with email**: Uses email as sender_email (unchanged behavior)
2. **For users without email**: Falls back to phone number
3. **If no phone number**: Falls back to user ID (always present)

This ensures:
- All users can send messages regardless of registration method
- Backward compatibility with existing messages
- Messages can still be tracked and associated with users

## Testing Checklist

- [ ] Users with email can send messages
- [ ] Users with only phone number can send messages
- [ ] Messages are properly encrypted and decrypted
- [ ] Message history displays correctly for both user types
- [ ] Friend suggestions and friend requests work for both user types

## Notes

- The messaging system primarily uses `fullName` for identifying users in conversations
- The `sender_email` field is kept for backward compatibility but is now nullable
- Friend system in chats.tsx already supports users without email (uses fullName and phone_number)
