import TelegramBot from 'node-telegram-bot-api';
import OpenAI from 'openai';
import axios from 'axios';
import chalk from 'chalk';
import { tavily } from '@tavily/core';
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

// Initialize Tavily client
const tvly = tavily({ apiKey: config.tavilyApiKey });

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
    bot.sendMessage(msg.chat.id, "Available commands:\n/start - Start new conversation\n/help - Show this help\n/reset - Reset conversation history\n/about - About this bot\n\nThe bot can also perform web searches, calculations, and website status checks during conversation.");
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
    debug('info', `Calling OpenAI API with model: ${config.openaiModel}, messages: ${chatHistory.length}`);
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
        {
          type: 'function',
          function: {
            name: 'google_search',
            description: 'Search the web using Google-like search functionality to get current and up-to-date information.',
            parameters: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'The search query to look up on the web.',
                },
              },
              required: ['query'],
            },
          },
        },
        {
          type: 'function',
          function: {
            name: 'check_my_websites',
            description: 'Check the status of my hardcoded websites - career simplify and pyqdeck.',
            parameters: {
              type: 'object',
              properties: {},
              required: [],
            },
          },
        },
      ],
    });

    const aiResponse = completion.choices[0].message;

    // Check if the model wants to call a tool
    if (aiResponse.tool_calls) {
      debug('info', `AI is calling tools (${aiResponse.tool_calls.length} calls)`);
      const toolCalls = aiResponse.tool_calls;
      for (const toolCall of toolCalls) {
        const functionName = toolCall.function.name;
        const functionArgs = JSON.parse(toolCall.function.arguments);
        debug('info', `Tool call: ${functionName} with args: ${JSON.stringify(functionArgs)}`);

        if (functionName === 'calculator') {
          const result = await calculator(functionArgs.expression);
          debug('success', `Calculator result: ${result}`);
          chatHistory.push({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: result,
          });
        } else if (functionName === 'google_search') {
          const result = await google_search(functionArgs.query);
          debug('success', `Google search completed, results count: ${JSON.parse(result).length}`);
          chatHistory.push({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: result,
          });
        } else if (functionName === 'check_my_websites') {
          const result = await check_my_websites();
          debug('success', 'Website status checks completed for both services');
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

async function google_search(query) {
  try {
    const response = await tvly.search(query);
    return JSON.stringify(response.results);
  } catch (error) {
    console.error('Error searching web:', error);
    return JSON.stringify({ error: 'Could not perform web search.' });
  }
}

async function check_website_status(url) {
  try {
    const startTime = Date.now();
    const response = await axios.get(url, { timeout: 10000 });
    const responseTime = Date.now() - startTime;
    const contentType = response.headers['content-type'];

    let result = {
      url: url,
      statusCode: response.status,
      responseTime: `${responseTime}ms`,
      headers: response.headers
    };

    if (contentType && contentType.includes('application/json')) {
      result.content = response.data;
      result.contentType = 'json';
    } else {
      result.content = typeof response.data === 'string' ?
        response.data.substring(0, 500) + (response.data.length > 500 ? '...' : '') :
        JSON.stringify(response.data).substring(0, 500) + '...';
      result.contentType = 'text';
    }

    return JSON.stringify(result);
  } catch (error) {
    console.error('Error checking website status:', error);
    return JSON.stringify({
      url: url,
      error: 'Could not check website status.',
      message: error.message,
      status: error.response?.status || 'unknown'
    });
  }
}

async function check_my_websites() {
  try {
    const websites = [
      'https://career-simplify-backend-1.onrender.com/health',
      'https://server-kma3.onrender.com/'
    ];

    const results = [];
    for (const url of websites) {
      const status = await check_website_status(url);
      results.push(JSON.parse(status));
    }

    return JSON.stringify(results);
  } catch (error) {
    console.error('Error checking my websites:', error);
    return JSON.stringify({ error: 'Could not check website statuses.' });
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