# Architect Mode Rules (Non-Obvious Only)

## Architectural Decisions
- Stateless bot architecture with in-memory conversation storage
- Single-threaded Node.js process handling all Telegram interactions
- Direct integration with OpenAI API without intermediate processing layers
- Private access control at message-handler level (not API level)

## Security Architecture
- Single-user access control using Telegram user ID comparison
- Security-by-obscurity: unauthorized users get rejection message but with detailed logging
- Environment variables as configuration source of truth
- Graceful failure on configuration issues (process.exit with clear error)

## Conversation Management
- Per-chat conversation context with automatic system instruction injection
- Rolling conversation history (last 20 messages) prevents memory leaks
- Automatic conversation initialization on first message post-access check
- OpenAI interchange format used for consistent message storage

## Integration Patterns
- Polling-based Telegram Bot API integration (not webhooks)
- Custom OpenAI client configuration supporting alternative providers
- Dotenv configuration loading with validation and early exit
- Synchronous configuration validation on module import

## Scalability Considerations
- In-memory conversation storage limits scalability to single process
- No persistence layer for conversation history
- Direct API integration replaces proxy pattern
- Single-user targeting eliminates need for user session management