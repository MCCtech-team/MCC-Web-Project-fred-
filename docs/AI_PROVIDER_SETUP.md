# AI Provider Setup

Mosaic Live currently uses Anthropic as the active AI provider.

- Active provider: `AI_PROVIDER=anthropic`
- Active model: `ANTHROPIC_MODEL=claude-3-5-haiku-latest`
- Required key: `ANTHROPIC_API_KEY`
- Future provider: Gemini/Google through `GEMINI_API_KEY`, `GEMINI_MODEL`, and `GOOGLE_API_KEY`

All AI calls are server-side. The public chatbot and admin AI routes use `lib/ai/aiRouter.ts`, which selects Anthropic now and can fall back to Gemini later when a key is present.

The public chatbot is grounded only in approved Mosaic Live data: `ai_knowledge_base`, published public site sections, published events, departments, resources, Bible plan data, and the current conversation. If the answer is not confirmed, the chatbot returns the safe follow-up message and the question is saved for admin review.
