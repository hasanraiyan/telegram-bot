# Debug Mode Rules (Non-Obvious Only)

## Error Logging Patterns
- Unauthorized access attempts logged with format: `user {id} ({username}) at {ISO timestamp}`
- API errors logged to console with full error object details
- Polling errors from Telegram Bot API logged automatically

## Conversation State Debugging
- In-memory conversation history accessible via `conversationHistory` object (keyed by chat ID)
- Each chat conversation is an array of messages in OpenAI format
- System instructions automatically included in every new conversation

## API Debugging
- Custom OpenAI baseURL can be set to any compatible API (localhost for local models)
- All OpenAI API calls include full conversation history as context
- Model parameter set to 'gemma3:270m' for GPT-3.5-turbo compatibility
- Max tokens limited to 1000 per response to prevent token limit issues

## Security Monitoring
- All non-authorized users blocked with detailed logging
- Access control checks performed on every message/command
- Environment variables validated on startup with process.exit on failure