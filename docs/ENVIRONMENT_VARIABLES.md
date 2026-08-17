# Environment Variables

Mosaic Live uses server-side environment variables for Supabase persistence, admin sessions, and AI. Do not expose these values in client code and do not commit `.env.local`.

Required now:

```bash
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SESSION_SECRET=
ANTHROPIC_API_KEY=
AI_PROVIDER=anthropic
ANTHROPIC_MODEL=claude-3-5-haiku-latest
```

Reserved for later Google/Gemini support:

```bash
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
GOOGLE_API_KEY=
```

`AI_PROVIDER` controls the active provider. Production Vercel variables must be set before deploying so public chat, admin drafts, report structuring, meeting minutes, and AI insights can call the server-side provider.
