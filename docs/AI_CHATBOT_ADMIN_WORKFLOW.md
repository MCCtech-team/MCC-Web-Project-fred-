# AI Chatbot Admin Workflow

## Public Matching

The chatbot now scores active/published knowledge entries using:

- exact question match
- partial phrase match
- keyword overlap
- category intent
- synonym groups for services, visiting, prayer, giving, departments, resources, events, Bible plan, contact, and general questions

If the best score is too low, the question routes to admin review.

## Routed Questions

Questions such as "speak to admin", "talk to someone", "I need help", prayer requests, visit follow-up requests, or requests for a pastor/admin are saved to `ai_chat_logs` as `unread` with `needs_admin_review=true`.

Admin inbox statuses:

- `unread`
- `read`
- `addressed`
- `archived`

Admins can add notes, add an admin response, copy the question, and convert a routed question into a knowledge base entry.

## Knowledge Base

Supported categories:

- services
- visiting
- departments
- giving
- events
- bible_plan
- resources
- prayer
- contact
- general

Entries must be active and published to answer public users.
