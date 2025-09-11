// Botpress Configuration
// To set up your Botpress chatbot:
// 1. Go to https://app.botpress.cloud/
// 2. Create an account and new bot
// 3. Design your chatbot flows
// 4. Get your bot ID and configuration
// 5. Update the values below

export const BOTPRESS_CONFIG = {
  // Your Botpress webchat shareable URL
  WEBCHAT_URL: 'https://cdn.botpress.cloud/webchat/v3.2/shareable.html?configUrl=https://files.bpcontent.cloud/2025/09/11/07/20250911074955-PW12WNNT.json',
  
  // Your actual Botpress client ID (extracted from the config)
  BOT_ID: 'bef52e74-61bd-4e08-8102-57365f0971d5',
  
  // Additional configuration for customization
  CONFIG: {
    theme: 'prism',
    themeColor: '#4CAF50',
    botName: 'Anihan Support',
    enableConversationDeletion: true,
    showPoweredBy: false,
  }
};

// Sample FAQ data that you can sync with your Botpress bot
export const CHATBOT_FAQ = [
  {
    intent: 'account_creation',
    question: 'How do I create an account?',
    answer: 'To create an account, tap on "Sign Up" on the login screen and fill in your personal information.',
  },
  {
    intent: 'start_selling',
    question: 'How do I start selling?',
    answer: 'Go to your profile and tap "Start Selling". You\'ll need to register your store information.',
  },
  {
    intent: 'manage_products',
    question: 'How do I manage products?',
    answer: 'You can manage products in the "My Store" section where you can add, edit, or remove items.',
  },
  {
    intent: 'payment_info',
    question: 'How do payments work?',
    answer: 'Payments are processed securely through our platform with various payment methods available.',
  },
  {
    intent: 'track_orders',
    question: 'How do I track orders?',
    answer: 'You can track all orders in the "Customer\'s Orders" section of your seller profile.',
  },
  {
    intent: 'forgot_password',
    question: 'I forgot my password',
    answer: 'Tap "Forgot Password?" on the login screen and follow the instructions to reset it.',
  },
];

// Helper function to generate chatbot HTML with v3.2 API (much simpler!)
export const generateChatbotHTML = (webchatUrl: string) => `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Anihan Support</title>
    <style>
      body {
        margin: 0;
        padding: 0;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        background-color: #f8f9fa;
        height: 100vh;
        overflow: hidden;
      }
      .webchat-frame {
        width: 100%;
        height: 100vh;
        border: none;
        background: white;
      }
    </style>
  </head>
  <body>
    <iframe 
      src="${webchatUrl}" 
      class="webchat-frame"
      title="Anihan Support Chat"
      allow="microphone; camera; geolocation"
      loading="lazy">
    </iframe>
  </body>
  </html>
`;
