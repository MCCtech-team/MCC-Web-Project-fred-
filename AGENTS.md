<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN required-skills (Fred2E) v1 -- identical in every project instruction file; change all copies together -->
## Required skills — load these first, on every task

Two skills are **mandatory in this project**. They are not optional background reading and
they are not something to reach for only when a task "looks like" a UI job. Load them at the
start of the work, before writing or changing code, and follow what they say.

### 1. `modern-web-guidance` — for every HTML, CSS and client-side JavaScript change

Load with `skill_view(name='modern-web-guidance')` before touching **any** of:

- markup, layout, or styling — HTML, CSS, Tailwind, CSS modules, design tokens, themes
- components, pages, forms, modals, dialogs, popovers, tables, navigation
- dark mode, container queries, anchor positioning, view transitions, scroll-driven
  animations, parallax or reveal effects
- form validation, autofill, accessibility, custom selects, scrollbars
- Core Web Vitals (LCP, INP, CLS), `content-visibility`, `fetch priority`, image optimisation
- client-side state, date and timezone handling, HTML sanitisation, Web Components
- security of anything rendered in a browser (CSP, passkeys, escaping)

Its rule, which this project adopts: **search it first, do not write from memory.** Browser
APIs move faster than any model's training data, and the outdated pattern usually still
works, which is exactly why it goes unnoticed.

It ships its own search CLI, which works on this machine (verified 19 Nov 2026):

```bash
npx -y modern-web-guidance@latest search "<verb> <UI primitive>" --skill-version 2026_11_10-47b4c80e
npx -y modern-web-guidance@latest retrieve "<id>" --skill-version 2026_11_10-47b4c80e
```

Search then retrieve the matching `id`. Its 210 guides also sit read-only at
`~/.agents/skills/modern-web-guidance/guides/` if you prefer to read a file directly. Query with
the UI primitive ("confirmation modal dialog"), not the domain ("confirm destructive action"),
and never invent a solution or reach for a dependency when a guide covers it.

**Not** for: SQL, ORMs, API routes, infrastructure, CI, Docker, Python or Go, or tooling
changes (Vite config, tsconfig, ESLint, test plumbing).

### 2. `ecc-guide` — the entry point to the Everything Claude Code (ECC) skill set

Load with `skill_view(name='ecc-guide')` when a task needs engineering method rather than
web-platform detail: planning a feature, reviewing code, debugging a failure, deciding
architecture, writing tests, or choosing which of the specialist skills applies.

ECC is a 327-skill set installed on this machine. The ones available here include
`codebase-onboarding`, `backend-patterns`, `frontend-a11y`, `error-handling`,
`architecture-decision-records`, `conventional-commit-review`, `tdd-workflow`,
`verification-loop`, `typescript-patterns`, `python-patterns`, `api-design`,
`agent-security-hardening`, `browser-qa` and `documentation-lookup`. `ecc-guide` reads the
live catalogue and tells you which one fits — use it rather than guessing a name.

Use it for anything that is a **method** question: how to structure the work, how to review
it, how to prove it is done.

### How the two combine with the house rules

- Design work still goes through `apple-design`, and writing still goes through `humanizer`.
  `modern-web-guidance` governs *how* the markup and CSS are written; `apple-design` governs
  *what* they should look like. Both apply to a UI task.
- Security still starts at the first line — `securitycomplience` for a new project or any
  change touching auth, payments, uploads, user content, email, AI or PII.
- These two skills are the default, not a substitute for those. When a task falls under a
  house rule, that rule wins on conflict and both sets are read.

### If a skill is missing

Skills live at `~/.agents/skills/`, which Hermes reads through `skills.external_dirs`. If
`skill_view` cannot find one, stop and say so in the message rather than silently proceeding
without it — a task done without the required guidance is not the task that was asked for.
<!-- END required-skills (Fred2E) v1 -->
