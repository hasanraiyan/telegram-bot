# Ask Mode Rules (Non-Obvious Only)

## Project Architecture
- Single entry point (bot.js) handles all Telegram interactions
-altham Config validation happens in separate config.js file using dotenv
- In-memory conversation storage with per-chat organization
- OpenAI client configured with custom baseURL support for different providers

## Command Structure
- `/start` - Resets conversation and initializes with system instruction
- `/help` - Lists all available commands
- `/reset` - Clears conversation history but keeps system instruction
- `/about` - Shows bot information
- Regular messages (not starting with /) are sent to AI with conversation context

## Configuration Details
- Environment variables required: TELEGRAM_BOT_TOKEN, OPENAI_API_KEY, ALLOWED_USER_ID
- Optional: OPENAI_BASE_URL (defaults to official OpenAI)
- Single user access control based on Telegram user ID comparison
- ES modules throughout (no CommonJS require() statements)

## Conversation Flow
- New conversations automatically get system instruction prepended
- History limited to last 20 messages (system + user/assistant pairs)
- Commands are completely separate from AI conversation flow
- Unauthorized users see rejection message but attempt is logged