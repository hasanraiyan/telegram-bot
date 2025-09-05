# Private Telegram AI Bot

A private Telegram bot that integrates with OpenAI GPT-3.5 for AI-powered conversations. Only authorizes a specific user ID.

## Setup

1. Clone this repository.

2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env` and fill in your details:
   - `TELEGRAM_BOT_TOKEN`: Your bot token from Telegram BotFather
   - `OPENAI_API_KEY`: Your OpenAI API key
   - `ALLOWED_USER_ID`: Your Telegram user ID (integer)

4. Run the bot:
   ```bash
   node bot.js
   ```

## Features

- Private access control (only specific user can interact)
- AI responses using GPT-3.5-turbo
- Conversation history for context
- Error handling and graceful shutdown

## Usage

- Send `/start` to begin
- Chat with the bot - it will respond with AI-generated messages

## Running Continuously

Use a process manager like PM2:
```bash
npm install -g pm2
pm2 start bot.js
```

Or use `forever`:
```bash
npm install -g forever
forever start bot.js