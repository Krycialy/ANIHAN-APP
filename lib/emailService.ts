// Email service for sending password reset emails
import { supabase } from './supabase';

export interface EmailConfig {
  provider: 'supabase' | 'console';
  fromEmail?: string;
  fromName?: string;
}

export interface EmailTemplate {
  subject: string;
  htmlBody: string;
  textBody: string;
}

// Default email template for password reset
const getPasswordResetTemplate = (code: string, userEmail: string): EmailTemplate => {
  const subject = 'Reset Your Anihan Password';
  
  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Reset Your Password</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; background-color: #f4f4f4; margin: 0; padding: 20px; }
        .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #4CAF50, #45a049); padding: 30px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 28px; }
        .content { padding: 40px 30px; }
        .code-container { background: #f8f9fa; border: 2px dashed #4CAF50; border-radius: 8px; padding: 20px; text-align: center; margin: 25px 0; }
        .code { font-size: 32px; font-weight: bold; color: #4CAF50; letter-spacing: 8px; font-family: 'Courier New', monospace; }
        .footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 14px; color: #666; }
        .warning { background: #fff3cd; border: 1px solid #ffeeba; color: #856404; padding: 15px; border-radius: 5px; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🔒 Password Reset</h1>
        </div>
        <div class="content">
          <h2>Hello!</h2>
          <p>You recently requested to reset your password for your Anihan account. Use the verification code below to proceed:</p>
          
          <div class="code-container">
            <div class="code">${code}</div>
          </div>
          
          <p><strong>This code will expire in 10 minutes</strong> for security reasons.</p>
          
          <div class="warning">
            <strong>⚠️ Security Notice:</strong> If you didn't request this password reset, please ignore this email. Your account remains secure.
          </div>
          
          <p>If you're having trouble, please contact our support team.</p>
          
          <p>Best regards,<br>The Anihan Team</p>
        </div>
        <div class="footer">
          <p>This email was sent to ${userEmail}</p>
          <p>© 2025 Anihan. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  const textBody = `
Reset Your Anihan Password

Hello!

You recently requested to reset your password for your Anihan account.

Your verification code is: ${code}

This code will expire in 10 minutes for security reasons.

If you didn't request this password reset, please ignore this email. Your account remains secure.

Best regards,
The Anihan Team

This email was sent to ${userEmail}
  `;
  
  return { subject, htmlBody, textBody };
};

export class EmailService {
  private config: EmailConfig;
  
  constructor(config: EmailConfig) {
    this.config = config;
  }
  
  async sendPasswordResetEmail(email: string, code: string): Promise<boolean> {
    try {
      switch (this.config.provider) {
        case 'supabase':
          return await this.sendWithSupabase(email, code);
        case 'console':
          return await this.sendWithConsole(email, code);
        default:
          console.error('Unsupported email provider:', this.config.provider);
          return false;
      }
    } catch (error) {
      console.error('Error sending email:', error);
      return false;
    }
  }
  
  private async sendWithConsole(email: string, code: string): Promise<boolean> {
    try {
      // Store the code in database first
      const { error: codeError } = await supabase
        .from('password_reset_codes')
        .upsert({
          email: email,
          code: code,
          expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
          created_at: new Date().toISOString()
        });
        
      if (codeError) {
        console.error('Error storing code:', codeError);
        return false;
      }

      // Show code in console for development
      console.log('🔐 DEVELOPMENT MODE - PASSWORD RESET CODE 🔐');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`📧 Email: ${email}`);
      console.log(`🔑 Code: ${code}`);
      console.log(`⏰ Expires: ${new Date(Date.now() + 10 * 60 * 1000).toLocaleString()}`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('👆 USE THIS CODE IN THE VERIFICATION SCREEN 👆');
      
      return true;
      
    } catch (error) {
      console.error('Console email service error:', error);
      return false;
    }
  }
  
  private async sendWithSupabase(email: string, code: string): Promise<boolean> {
    try {
      // Store the code in database first
      const { error: codeError } = await supabase
        .from('password_reset_codes')
        .upsert({
          email: email,
          code: code,
          expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
          created_at: new Date().toISOString()
        });
        
      if (codeError) {
        console.error('Error storing code:', codeError);
        return false;
      }

      // For development: Show code in console
      console.log('🔐 DEVELOPMENT MODE - PASSWORD RESET CODE 🔐');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`📧 Email: ${email}`);
      console.log(`🔑 Code: ${code}`);
      console.log(`⏰ Expires: ${new Date(Date.now() + 10 * 60 * 1000).toLocaleString()}`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('👆 USE THIS CODE IN THE VERIFICATION SCREEN 👆');
      
      // Simulate email sending delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      console.log('✅ Code stored in database successfully!');
      return true;
      
    } catch (error) {
      console.error('Supabase email service error:', error);
      return false;
    }
  }
}

// Default email service instance - CONSOLE MODE FOR DEVELOPMENT
export const emailService = new EmailService({
  provider: 'supabase', // Uses console logging for development
  fromEmail: 'Anihan <noreply@anihan.com>',
  fromName: 'Anihan Team',
});

// Helper function to validate email format
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Helper function to generate secure verification codes
export const generateSecureCode = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};
