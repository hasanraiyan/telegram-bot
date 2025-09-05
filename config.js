import dotenv from 'dotenv';

dotenv.config();

export const config = {
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  openaiApiKey: process.env.OPENAI_API_KEY,
  openaiBaseUrl: process.env.OPENAI_BASE_URL,
  allowedUserId: process.env.ALLOWED_USER_ID,
  
};

if (!config.telegramBotToken || !config.openaiApiKey || !config.allowedUserId) {
  console.error('Missing required environment variables. Please check your .env file.');
  process.exit(1);
}

export default config;