# Supabase SMTP Setup for Password Reset

## ✅ **System Updated to Use Supabase SMTP**

Your password reset system now uses Supabase's built-in SMTP functionality! Here's what you need to configure:

## 🔧 **Supabase Dashboard Configuration**

### 1. **Configure SMTP Settings**
Go to your Supabase Dashboard → Authentication → Settings → SMTP Settings:

```
SMTP Host: your-smtp-server.com
SMTP Port: 587 (or 465 for SSL)
SMTP Username: your-smtp-username
SMTP Password: your-smtp-password
Sender Email: noreply@your-domain.com
Sender Name: Anihan Team
```

### 2. **Configure Site URL**
In Authentication → Settings → General:
```
Site URL: anihanv2://reset-password
```

### 3. **Configure Redirect URLs**
In Authentication → Settings → General → Redirect URLs, add:
```
anihanv2://reset-password
anihanv2://**
```

### 4. **Email Templates**
Go to Authentication → Email Templates → Reset Password:

**Subject:** `Reset your Anihan password`

**Body:**
```html
<h2>Reset your password</h2>
<p>Hi there!</p>
<p>Follow this link to reset your password for your Anihan account:</p>
<p><a href="{{ .ConfirmationURL }}">Reset Password</a></p>
<p>If you didn't ask to reset your password, you can ignore this email.</p>
<p>Thanks,<br>The Anihan Team</p>
```

## 🔍 **How It Works Now**

### **Forgot Password Screen:**
1. User enters email
2. Calls `supabase.auth.resetPasswordForEmail()` with `redirectTo: 'anihanv2://reset-password'`
3. Supabase sends email via your configured SMTP
4. Email contains link with Supabase auth tokens

### **Reset Password Screen:**
1. Validates Supabase auth tokens from URL
2. Sets session using `supabase.auth.setSession()`
3. Updates password using `supabase.auth.updateUser()`
4. Signs user out and redirects to login

## 📧 **Email Services You Can Use**

### **Free Options:**
- **Gmail SMTP** (up to 500 emails/day)
- **Outlook SMTP** (up to 300 emails/day)
- **SendGrid** (100 emails/day free)
- **Mailgun** (100 emails/day free)

### **Recommended: Gmail SMTP Setup**
```
SMTP Host: smtp.gmail.com
SMTP Port: 587
SMTP Username: your-gmail@gmail.com
SMTP Password: your-app-password (not regular password!)
Sender Email: your-gmail@gmail.com
Sender Name: Anihan Team
```

**Note:** You'll need to generate an App Password in your Google Account settings.

## 🚀 **Testing**

1. **Configure SMTP in Supabase Dashboard** (see above)
2. **Test the flow:**
   - Go to forgot-password screen
   - Enter your email
   - Check your email inbox
   - Click the reset link
   - Update your password
   - Success!

## 🛠️ **Troubleshooting**

### **Email not received:**
- Check SMTP settings in Supabase Dashboard
- Verify your email service credentials
- Check spam/junk folder
- Test with a different email address

### **Reset link doesn't work:**
- Ensure Site URL is set to `anihanv2://` in Supabase
- Verify redirect URL is `anihanv2://reset-password`
- Check app.json has proper deep linking configuration

### **"Invalid reset link" errors:**
- Check the console logs in the reset-password screen for debugging info
- Verify Site URL is set to `anihanv2://reset-password` (not just `anihanv2://`)
- Ensure redirect URLs include both `anihanv2://reset-password` and `anihanv2://**`
- Make sure the email link hasn't expired (1 hour limit)
- Try clicking the reset link again from the email
- Request a new password reset if the link is old

### **Deep linking issues:**
- Ensure your app.json includes proper intent filters for Android
- Test on a real device rather than simulator if possible
- Check that the scheme "anihanv2" is properly configured

## 📱 **Deep Linking Setup**

Make sure your `app.json` includes:
```json
{
  "expo": {
    "scheme": "anihanv2",
    "android": {
      "intentFilters": [
        {
          "action": "VIEW",
          "data": [
            {
              "scheme": "anihanv2"
            }
          ],
          "category": [
            "BROWSABLE",
            "DEFAULT"
          ]
        }
      ]
    }
  }
}
```

## ✅ **What's Different from Before**

- ❌ **No custom tokens** (removed password_resets table)
- ❌ **No custom RPC functions** (removed update_user_password)
- ❌ **No external email services** (uses Supabase SMTP)
- ✅ **Simple Supabase auth flow**
- ✅ **Built-in email templates**
- ✅ **Native session management**
- ✅ **Automatic token expiration**

This is much simpler and uses Supabase's proven authentication system! 🎉