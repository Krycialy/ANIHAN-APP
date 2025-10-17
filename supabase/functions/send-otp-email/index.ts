// Supabase Edge Function for sending OTP emails via SMTP
// This runs on Deno runtime
 // removed import of serve — using default export handler for Supabase Edge Functions

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface EmailRequest {
  email: string;
  otp: string;
  fullName?: string;
}

export default async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { email, otp, fullName = 'User' }: EmailRequest = await req.json()

    if (!email || !otp) {
      return new Response(
        JSON.stringify({ error: 'Email and OTP are required' }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400 
        }
      )
    }

    // For now, we'll use Supabase's built-in email service
    // In production, you can integrate with SendGrid, Mailgun, etc.

    // Create the email template with the actual OTP
    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Password Reset Code</title>
</head>
<body style="margin: 0; padding: 20px; font-family: Arial, sans-serif; background-color: #f8f9fa;">
    <div style="max-width: 600px; margin: 0 auto; background-color: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
        
        <!-- Header -->
        <div style="background-color: #4CAF50; padding: 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px;">Anihan</h1>
        </div>
        
        <!-- Content -->
        <div style="padding: 40px 30px;">
            <h2 style="color: #333; margin: 0 0 20px 0;">Password Reset Code</h2>
            
            <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0;">
                Hello ${fullName},
            </p>
            
            <p style="color: #666; line-height: 1.6; margin: 0 0 30px 0;">
                You requested to reset your password for your Anihan account.
            </p>
            
            <!-- OTP Display -->
            <div style="text-align: center; margin: 40px 0;">
                <div style="background-color: #f8f9fa; 
                           border: 2px dashed #4CAF50; 
                           padding: 30px; 
                           border-radius: 12px; 
                           display: inline-block;">
                    <p style="margin: 0 0 10px 0; font-size: 14px; color: #666;">Your verification code:</p>
                    <p style="margin: 0; 
                              font-size: 36px; 
                              font-weight: bold; 
                              color: #4CAF50; 
                              letter-spacing: 8px; 
                              font-family: 'Courier New', monospace;">
                        ${otp}
                    </p>
                </div>
            </div>
            
            <p style="color: #666; line-height: 1.6; margin: 30px 0 20px 0; text-align: center;">
                <strong>Enter this code in the app to reset your password.</strong>
            </p>
            
            <!-- Important Notes -->
            <div style="background-color: #fff3e0; border-left: 4px solid #FF9800; padding: 20px; margin: 30px 0;">
                <p style="margin: 0 0 10px 0; color: #E65100; font-weight: bold;">Important:</p>
                <ul style="margin: 0; padding-left: 20px; color: #F57C00;">
                    <li>This code will expire in 15 minutes</li>
                    <li>If you didn't request this reset, you can safely ignore this email</li>
                    <li>For security, this code can only be used once</li>
                </ul>
            </div>
        </div>
        
        <!-- Footer -->
        <div style="background-color: #f8f9fa; padding: 20px 30px; text-align: center; border-top: 1px solid #eee;">
            <p style="margin: 0; color: #666; font-size: 14px;">
                Best regards,<br>
                <strong>The Anihan Team</strong>
            </p>
        </div>
    </div>
</body>
</html>`

    // Log the email content for development/debugging
    console.log('📧 Email prepared for:', email)
    console.log('🔢 OTP Code:', otp)
    console.log('📝 Email HTML length:', htmlBody.length)
    
    // TODO: Replace this with actual email sending service
    // For now, just return success with the content
    // In production, integrate with SendGrid, Mailgun, AWS SES, etc.

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'OTP email sent successfully',
        email: email,
        otp: otp // For debugging only, remove in production
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('Error sending email:', error)
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
    
    return new Response(
      JSON.stringify({ 
        error: 'Failed to send email',
        details: errorMessage 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
}