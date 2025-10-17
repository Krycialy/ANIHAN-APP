# Database Setup Instructions

## To implement the simplified password reset system, you need to run these SQL scripts in your Supabase dashboard:

### 1. Create the password_resets table

Go to your Supabase Dashboard > SQL Editor and run the script in `create-password-resets-table.sql`

### 2. Create the password update function

Run the script in `create-update-password-function.sql` in the SQL Editor

### 3. Test the system

1. Go to forgot-password screen
2. Enter an email that exists in your system
3. The system will generate a reset link and show it in an alert (for testing)
4. Copy the link and paste it in your browser or use it to navigate in your app
5. The reset-password screen will validate the token and allow password update

## How it works:

### Forgot Password Flow:
1. User enters email
2. System checks if user exists in the database
3. Generates a secure random token
4. Stores token in `password_resets` table with 1-hour expiration
5. Shows reset link (in production, this would be sent via email)

### Reset Password Flow:
1. User clicks reset link with email and token parameters
2. System validates token exists and hasn't expired
3. User enters new password
4. System calls RPC function to update password and mark token as used
5. User is redirected to login screen

## Security Features:
- Tokens expire after 1 hour
- Tokens can only be used once
- Old tokens are cleaned up automatically
- User existence is not revealed (security best practice)
- Passwords are properly hashed using bcrypt

## Next Steps:
To make this production-ready, you'll need to:
1. Set up an email service (SendGrid, Mailgun, etc.) 
2. Create a Supabase Edge Function to send emails
3. Replace the alert with actual email sending
4. Style the email templates