import TelegramBot from 'node-telegram-bot-api';
import OpenAI from 'openai';
import axios from 'axios';
import chalk from 'chalk';
import { config } from './config.js';

// Debug logging function with colors
const debug = (level, message, ...args) => {
  if (!config.debug) return;
  const colors = {
    info: chalk.cyan,
    success: chalk.green,
    warn: chalk.yellow,
    error: chalk.red,
    auth: chalk.magenta,
  };
  const color = colors[level] || chalk.white;
  console.log(color(`[${level.toUpperCase()}] ${message}`), ...args.map(arg => chalk.gray(arg)));
};

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: config.openaiApiKey,
  baseURL: config.openaiBaseUrl,
});

// Create a bot that uses polling
const bot = new TelegramBot(config.telegramBotToken, { polling: true });

debug('info', 'Bot initialized with polling');
debug('info', 'Debug mode enabled:', config.debug);

// Simple in-memory conversation history for context (per chat)
const conversationHistory = {};
const SYSTEM_INSTRUCTION = "You are a helpful and friendly AI assistant integrated into a Telegram bot. Respond naturally and engagingly. Always stay in character and be polite.";

// Start command
bot.onText(/.start/, (msg) => {
  debug('info', 'Start command received', { userId: msg.from.id, chatId: msg.chat.id });
  if (msg.from.id.toString() === config.allowedUserId) {
    debug('auth', 'User authorized for /start');
    conversationHistory[msg.chat.id] = [{ role: 'system', content: SYSTEM_INSTRUCTION }]; // Reset conversation with system instruction
    bot.sendMessage(msg.chat.id, "Hello! I'm your private AI assistant. How can I help you?\n\nUse /help to see available commands.");
    debug('success', 'Start command completed successfully');
  } else {
    debug('auth', 'Unauthorized access to /start', { userId: msg.from.id });
    bot.sendMessage(msg.chat.id, "Sorry, you are not authorized.");
  }
});

// Help command
bot.onText(/.help/, (msg) => {
  debug('info', 'Help command received', { userId: msg.from.id });
  if (msg.from.id.toString() === config.allowedUserId) {
    debug('auth', 'User authorized for /help');
    bot.sendMessage(msg.chat.id, "Available commands:\n/start - Start new conversation\n/help - Show this help\n/reset - Reset conversation history\n/about - About this bot");
  } else {
    debug('auth', 'Unauthorized access to /help', { userId: msg.from.id });
    bot.sendMessage(msg.chat.id, "Sorry, you are not authorized.");
  }
});

// Reset command
bot.onText(/.reset/, (msg) => {
  if (msg.from.id.toString() === config.allowedUserId) {
    conversationHistory[msg.chat.id] = [{ role: 'system', content: SYSTEM_INSTRUCTION }];
    bot.sendMessage(msg.chat.id, "Conversation history reset.");
  } else {
    bot.sendMessage(msg.chat.id, "Sorry, you are not authorized.");
  }
});

// About command
bot.onText(/.about/, (msg) => {
  if (msg.from.id.toString() === config.allowedUserId) {
    bot.sendMessage(msg.chat.id, "This is a private Telegram bot powered by AI. It uses OpenAI-compatible API for conversations.");
  } else {
    bot.sendMessage(msg.chat.id, "Sorry, you are not authorized.");
  }
});

// Handle any other messages
bot.on('message', async (msg) => {
  debug('info', 'Message received', { userId: msg.from.id, chatId: msg.chat.id, text: msg.text?.substring(0, 50) + '...' });
  try {
    if (msg.from.id.toString() !== config.allowedUserId) {
      debug('auth', 'Unauthorized message blocked', { userId: msg.from.id });
      console.log(`Unauthorized access attempt from user ${msg.from.id} (${msg.from.username || 'unknown'}) at ${new Date().toISOString()}`);
      return;
    }
    if (msg.text?.startsWith('/')) {
      debug('info', 'Command message ignored');
      return;
    }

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
    debug('info', 'Calling OpenAI API', { model: config.openaiModel, messageCount: chatHistory.length });
    const completion = await openai.chat.completions.create({
      model: config.openaiModel,
      messages: chatHistory,
      max_tokens: 1000, // Adjust as needed
      tools: [
        {
          type: 'function',
          function: {
            name: 'calculator',
            description: 'A simple calculator to perform basic arithmetic operations.',
            parameters: {
              type: 'object',
              properties: {
                expression: {
                  type: 'string',
                  description: 'The mathematical expression to evaluate, e.g., "2 + 2".',
                },
              },
              required: ['expression'],
            },
          },
        },
      ],
    });

    const aiResponse = completion.choices[0].message;

    // Check if the model wants to call a tool
    if (aiResponse.tool_calls) {
      const toolCalls = aiResponse.tool_calls;
      for (const toolCall of toolCalls) {
        const functionName = toolCall.function.name;
        const functionArgs = JSON.parse(toolCall.function.arguments);

        if (functionName === 'calculator') {
          const result = await calculator(functionArgs.expression);
          chatHistory.push({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: result,
          });
        }
      }

      const secondCompletion = await openai.chat.completions.create({
        model: config.openaiModel,
        messages: chatHistory,
        max_tokens: 1000,
      });

      const finalResponse = secondCompletion.choices[0].message.content;
      chatHistory.push({ role: 'assistant', content: finalResponse });
      bot.sendMessage(msg.chat.id, finalResponse);
    } else {
      // Add AI response to history
      chatHistory.push({ role: 'assistant', content: aiResponse.content });
      bot.sendMessage(msg.chat.id, aiResponse.content);
      debug('success', 'Message processed successfully', { responseLength: aiResponse.content.length });
    }
  } catch (error) {
    debug('error', 'Error processing message', error.message);
    console.error('Error processing message:', error);
    bot.sendMessage(msg.chat.id, 'Sorry, I encountered an error. Please try again.');
  }
});

async function calculator(expression) {
  try {
    // Sanitize and evaluate the expression
    const result = eval(expression);
    return JSON.stringify({ result });
  } catch (error) {
    console.error('Error evaluating expression:', error);
    return JSON.stringify({ error: 'Could not evaluate the expression.' });
  }
}


// Basic error handling for polling
bot.on('polling_error', (error) => {
  debug('error', 'Polling error occurred', error.code);
  console.error('Polling error:', error);
});

// Graceful shutdown
process.on('SIGINT', () => {
  debug('warn', 'SIGINT received, shutting down gracefully');
  console.log('Shutting down gracefully...');
  bot.stopPolling();
  process.exit(0);
});

console.log('Bot is running...');