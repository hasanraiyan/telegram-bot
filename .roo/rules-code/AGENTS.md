# Code Mode Rules (Non-Obvious Only)

## Bot Implementation Patterns
- ES modules used; import config from './config.js', not require()
- Bot command handlers must include private access control checks using `msg.from.id.toString() === config.allowedUserId`
- Conversation history stored in memory per chat ID with automatic system instruction inclusion
- Telegram commands (starting with `/`) are filtered out of regular message processing
- Custom OpenAI baseURL configuration affects model compatibility

## Error Handling Requirements
- All message processing wrapped in try/catch blocks with user feedback on errors
- Unauthorized access attempts logged to console with detailed user information
- Process SIGINT handler must stop polling before exit

## Security Implementation
- Access control validated for EVERY command and message handler
- Unauthorized attempts logged with: user ID, username, and ISO timestamp
- Environment variables validated on startup - missing vars cause process.exit(1)