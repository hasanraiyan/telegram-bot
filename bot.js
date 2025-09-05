import TelegramBot from 'node-telegram-bot-api';
import OpenAI from 'openai';
import { config } from './config.js';

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: config.openaiApiKey,
  baseURL: config.openaiBaseUrl,
});

// Create a bot that uses polling
const bot = new TelegramBot(config.telegramBotToken, { polling: true });

// Simple in-memory conversation history for context (per chat)
const conversationHistory = {};
const SYSTEM_INSTRUCTION = "You are a helpful and friendly AI assistant integrated into a Telegram bot. Respond naturally and engagingly. Always stay in character and be polite.";

// Start command
bot.onText(/\/start/, (msg) => {
  if (msg.from.id.toString() === config.allowedUserId) {
    conversationHistory[msg.chat.id] = [{ role: 'system', content: SYSTEM_INSTRUCTION }]; // Reset conversation with system instruction
    bot.sendMessage(msg.chat.id, "Hello! I'm your private AI assistant. How can I help you?\n\nUse /help to see available commands.");
  } else {
    bot.sendMessage(msg.chat.id, "Sorry, you are not authorized.");
  }
});

// Help command
bot.onText(/\/help/, (msg) => {
  if (msg.from.id.toString() === config.allowedUserId) {
    bot.sendMessage(msg.chat.id, "Available commands:\n/start - Start new conversation\n/help - Show this help\n/reset - Reset conversation history\n/about - About this bot");
  } else {
    bot.sendMessage(msg.chat.id, "Sorry, you are not authorized.");
  }
});

// Reset command
bot.onText(/\/reset/, (msg) => {
  if (msg.from.id.toString() === config.allowedUserId) {
    conversationHistory[msg.chat.id] = [{ role: 'system', content: SYSTEM_INSTRUCTION }];
    bot.sendMessage(msg.chat.id, "Conversation history reset.");
  } else {
    bot.sendMessage(msg.chat.id, "Sorry, you are not authorized.");
  }
});

// About command
bot.onText(/\/about/, (msg) => {
  if (msg.from.id.toString() === config.allowedUserId) {
    bot.sendMessage(msg.chat.id, "This is a private Telegram bot powered by AI. It uses OpenAI-compatible API for conversations.");
  } else {
    bot.sendMessage(msg.chat.id, "Sorry, you are not authorized.");
  }
});

// Handle any other messages
bot.on('message', async (msg) => {
  try {
    if (msg.from.id.toString() !== config.allowedUserId) {
      console.log(`Unauthorized access attempt from user ${msg.from.id} (${msg.from.username || 'unknown'}) at ${new Date().toISOString()}`);
      return;
    }
    if (msg.text?.startsWith('/')) return;

    // Ensure conversation history exists
    if (!conversationHistory[msg.chat.id]) {
      conversationHistory[msg.chat.id] = [{ role: 'system', content: SYSTEM_INSTRUCTION }];
    }

    const chatHistory = conversationHistory[msg.chat.id];

    // Add user message to history
    chatHistory.push({ role: 'user', content: msg.text });

    // Keep history limited (last 20 messages)
    if (chatHistory.length > 20) {
      chatHistory.shift();
    }

    // Call OpenAI API with history for context
    const completion = await openai.chat.completions.create({
      model: 'openai',
      messages: chatHistory,
      max_tokens: 1000, // Adjust as needed
    });

    const aiResponse = completion.choices[0].message.content;

    // Add AI response to history
    chatHistory.push({ role: 'assistant', content: aiResponse });

    bot.sendMessage(msg.chat.id, aiResponse);
  } catch (error) {
    console.error('Error processing message:', error);
    bot.sendMessage(msg.chat.id, 'Sorry, I encountered an error. Please try again.');
  }
});

// Basic error handling for polling
bot.on('polling_error', (error) => {
  console.error('Polling error:', error);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down gracefully...');
  bot.stopPolling();
  process.exit(0);
});

console.log('Bot is running...');