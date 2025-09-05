# AGENTS.md

This file provides guidance to agents when working with code in this repository.

## Project Overview
- **Technology Stack**: Node.js, ES modules, Telegram Bot API, OpenAI-compatible APIs
- **Key Dependencies**: node-telegram-bot-api, openai, dotenv

## Non-Obvious Project-Specific Patterns

### Environment Configuration
- Custom OpenAI base URL supported via `OPENAI_BASE_URL` environment variable
- All required environment variables validated on startup in config.js
- Missing env vars cause immediate process exit with clear error message

### Bot-Specific Patterns
- In-memory conversation history automatically includes system instruction for each new conversation
- Conversation history limited to last 20 messages automatically
- Unauthorized access attempts logged with user ID, username, and timestamp
- Private access control restricts bot to single user ID only

### Command Handling
- `/start` command always resets conversation with fresh system instruction
- All commands (starting with `/`) are ignored in regular message processing
- Help, reset, and about commands provide quick access functions

### Error Handling & Security
- Unauthorized access logging format: `user {id} ({username}) at {ISO timestamp}`
- Process SIGINT handled gracefully with polling cleanup
- Conversation history initialization happens automatically on first message (not just /start)

### Startup Requirements
- All environment variables validated before bot initialization
- Invalid or missing env vars cause `process.exit(1)` with error message
- Bot won't start without proper OPENAI_API_KEY and TELEGRAM_BOT_TOKEN