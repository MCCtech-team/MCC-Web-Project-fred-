<!-- BEGIN git-workflow (Fred2E) v2 -- identical in every CLAUDE.md and skill; change all copies together -->
## Git & GitHub workflow (all projects)

Each project is backed up to its own **private** repo at **github.com/Fred2E** — one repo per project. Follow this in every chat, in every project.

### Which repo this folder belongs to

| Local folder | GitHub repo |
|---|---|
| `Documents\Fred_Agentics\Projects\mosaic-live` | `Fred2E/mosaic-live` |
| `Documents\Fred_Agentics\Projects\GFCA_SKU_EDU` | `Fred2E/GFCA_SKU_EDU` |
| `Documents\Fred_Agentics\Projects\LSUIC_MGMT_Sys`, plus every `LSUIC_MGMT_Sys-*` and `LSUIC-editor-deploy` folder | `Fred2E/LSUIC_MGMT_Sys` — **one** repo; those folders are git worktrees sharing it |
| `Documents\Fred_Agentics\Projects\Project_Gold` | `Fred2E/Project_Gold` |
| `Documents\Fred_Agentics\Projects\Embassy` | `Fred2E/Embassy` |
| `Videos\Personal_CHAT\Personal_CHAT` (the **inner** folder) | `Fred2E/Personal_CHAT` |
| `Videos\picture-registration-vercel` | `Fred2E/picture-registration-vercel` |
| `Videos\lecture-registration-blob` | `Fred2E/lecture-registration-blob` |
| `Videos\lecture-registration-web` | `Fred2E/lecture-registration-web` |

- **`Videos\Personal_CHAT` (the outer folder) is NOT backed up.** It's an older copy; the inner folder has all of its commits and more. Work in the inner folder. If you're in the outer one, say so to the user before committing anything there.
- **Never use `OneDrive\Videos\Personal_CHAT`.** It's a stale copy, and a git repo syncing through OneDrive can corrupt.
- **`Videos\traqer-ui-lab` has no commits yet**, so there is nothing to back up. It gets a repo once the user has committed something there and asks.
- **`Fred2E/SirReno` is not the repo for any project above.** Never push a project there.
- **Folders not listed here have no GitHub repo.** Don't create one unless the user asks.

### 1. Check the remote before relying on it

Run `git remote -v`:

- **`origin` is the repo from the table** — connected; go ahead.
- **No `origin`** — setup isn't finished yet. Commit locally and tell the user this project isn't backed up yet. **Don't add, create, or change a remote yourself** unless the user asks you to.
- **`origin` points anywhere else** (for example `llm-council` → `karpathy`, or `Fred2E/SirReno`) — it isn't this project's repo. Never push there, and tell the user.

### 2. If you're asked to connect a repo, find out whether it already has commits first

Never assume a GitHub repo is empty. Before the first push to a newly connected remote:

```bash
git fetch origin
git branch -r
```

- **No remote branches** — the repo is empty. `git push -u origin HEAD`, then `git push origin --all` and `git push origin --tags` if the user wants every branch.
- **Remote branches exist** — reconcile, don't overwrite: `git pull --rebase origin <branch>`, resolve, run the tests, then push. If the histories are unrelated (a push says so, or a pull refuses), **stop and ask the user** — never `--force` and never `--allow-unrelated-histories` on your own.

### 3. Commit and push only when the user asks

- When the user asks you to commit, **push too**, unless they say "commit only". The remote is the backup, and a commit that isn't pushed isn't backed up.
- Write a short summary line, then explain *why*. End with the co-author trailer your harness specifies.
- Stage files **by name**. Read `git status` and `git diff --staged` before committing. Don't sweep in changes you didn't make — another chat may be working in this folder.
- **One deliberate exception:** if `CLAUDE.md` or a file under `.claude/skills/` shows an uncommitted change that only adds this git-workflow block (between the `BEGIN git-workflow` and `END git-workflow` markers), it was placed there on purpose for every project. Include it in your next commit with that commit's other files, and mention it in the message. Leave any other uncommitted change you didn't make alone.

### 4. Pushing

- **Branch already tracks a remote:** `git push`
- **New branch:** `git push -u origin HEAD`
- **Push rejected (non-fast-forward)?** Someone pushed first. Run `git pull --rebase`, resolve conflicts, run the project's tests, then push again.
- **Never run:** `git push --force` / `--force-with-lease`, `git reset --hard`, `git rebase` on commits already pushed, `git branch -D`, `git clean -fd`, or `git checkout -- .` / `git restore .` over work you didn't write. **If one of those looks necessary, stop and ask the user.**

### 5. Several chats share these repos

- Several chats may run in the same project at once, and LSUIC has worktrees on different branches. **Treat uncommitted changes you didn't make as someone else's** — never commit, stash, revert, or delete them (the workflow block in rule 3 is the only exception).
- Don't switch branches in a folder another chat may be using, and never `git worktree remove` or `git worktree prune`.
- Before work you plan to push, run `git pull --rebase` so you're building on the latest.

### 6. Never commit secrets

- **Never stage:** `.env`, `.env.local`, `.env.*` (`.env.example` is fine), `tokens.txt`, `tokens.md`, private keys, certificates, or database dumps. They're gitignored — never `git add -f` them.
- **Never write** a real key, password, or connection string into code, tests, docs, or a commit message. Read it from the environment.
- **Before every push**, check what's leaving. On a branch that already tracks a remote:

```bash
git log -p @{u}..HEAD | grep -nE 'eyJhbGciOi|sb_secret_|sk-ant-|sk-(proj-)?[A-Za-z0-9]{32,}|AIza[0-9A-Za-z_-]{35}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36,}|vercel_blob_rw_|postgres(ql)?://[^:/ ]+:[^@ ]+@|BEGIN [A-Z ]*PRIVATE KEY'
```

On a new branch, or the first push to an empty repo, use `git log -p HEAD` instead of `@{u}..HEAD`.

It should print nothing. A database URL on `127.0.0.1` or `localhost` with a default password is fine. **If it finds a real secret: don't push, tell the user, and treat that secret as needing to be changed.** Deleting the file in a later commit does *not* remove it from history.

### 7. Pushing is not deploying

These projects deploy with the **Vercel CLI** (`vercel --prod`), not from GitHub. **Pushing doesn't deploy, and deploying doesn't push.** When the user says "commit and deploy", do both, and confirm each one separately.

### 8. Report what actually happened

Tell the user the branch and the commit hashes you pushed. If a push failed, was skipped, or there's no remote, say so plainly. **Never say "pushed" or "backed up" unless you saw the push succeed.**
<!-- END git-workflow (Fred2E) v2 -->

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
