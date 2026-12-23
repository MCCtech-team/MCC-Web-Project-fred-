---
name: mcc-church-platform
description: Build or extend the MOSAIC Christian Community (MCC) church platform — a Next.js 16 + Supabase system with a public church website, an AI Q&A assistant, and a role-gated admin covering members, first-timers, attendance, growth groups, department reports, meeting minutes, tasks, custom forms and giving QR codes. Use when recreating this platform from scratch, adding a feature to it, or answering questions about how it is built. Covers the attendance check-in kiosk, the data model, the 32 API routes, the glass design system, the permission matrix, the multi-tenant scoping rules, and the design decisions that must not be silently undone.
---

# MCC Church Platform

A church operations and engagement platform. One public website for visitors, one
role-gated admin for the church team, one Supabase database shared between them.

**Read `references/` before writing code.** This file is the map; the reference
files hold the exact schemas, tokens and contracts. Load only what the task needs.

| File | Read it when |
|---|---|
| `references/architecture.md` | Any structural work: routes, data flow, file layout |
| `references/data-model.md` | Touching types, tables, migrations, the store |
| `references/design-system.md` | Any UI work — tokens, glass classes, components |
| `references/api-contracts.md` | Adding or changing an endpoint |
| `references/permissions.md` | Anything role-gated or tenant-scoped |
| `references/decisions.md` | **Before "improving" anything.** Records what was tried and why it was reverted |
| `references/rebuild-order.md` | Building from zero — the phase-by-phase sequence |

---

## What the system is

**Public site** — homepage (pinned hero on mobile, service times, connect cards,
departments, scripture + giving, footer with brand social icons), plus `/events`,
`/departments`, `/bible-plan`, `/resources`, `/giving`, `/visit`,
`/membership/create`, `/first-timer`, `/checkin` (the permanent attendance
kiosk), and QR-token routes for the older per-gathering check-in and custom
forms. A draggable floating **Q&A** assistant sits on every page.

**Admin** — 27 tabs behind a login. 14 in `AdminPanel` (Overview, Members, Site
Content, Events, Departments, Bible Plan, Resources, Giving, Visitors, Message
Templates, Media Library, AI Monitoring, Admin Users, Settings) and 13 in
`ChurchOperationsPanel` (First-Timers, Follow-Up, Attendance, Member Health,
Growth Groups, Department Reports, Secretariat Reports, Meeting Minutes, Tasks,
Forms, Payment QR / Offering Flow, AI Insights, Role Permissions).

**Scale** — ~17,500 lines: 17 pages, 33 API routes, 46 components, 27 lib
modules, 11 migrations, plus a test suite (48 Vitest unit tests, 15 Playwright
end-to-end).

## Non-negotiables

These are load-bearing. Breaking one is a regression, not a preference.

1. **Never invent data.** When a read fails the UI says so. `connected: false`
   means "unknown", never "empty". A failed table and an empty table must never
   look the same. The app once fell back to a fictional demo dataset and showed
   staff fake members.
2. **Every table is workspace-scoped.** `scopedSelect`/`scopedCount` filter on
   `workspace_id`; writes stamp it via `withMosaicTenant`. A row without it is
   invisible and unreachable.
3. **Deny by default.** `collectionAccess` refuses any collection not explicitly
   mapped. An unmapped collection is a 403, not an open door.
4. **Members self-register only.** Admins may not create or hard-delete a member.
   Deletion is soft (Trash → purge). Enforced at the data layer, not just the UI.
5. **The AI never claims to have sent or published anything.** It drafts.
6. **No secrets in client-reachable code.** In particular the **Zoom host key must
   never appear anywhere** — it grants meeting host control and the site is public.
7. **Mobile first.** ~90% of visitors are on phones. Verify at 375px.
8. **The public check-in kiosk shows masked names only.** `/checkin` is reachable
   by anyone who can photograph a poster, so an unmasked roster there is a
   membership directory readable two letters at a time. Everything crossing that
   boundary goes through `lib/mask.ts`, and the identifier is an encrypted
   handle — never a member id, full name, phone or email.

## Conventions

- **Tailwind is mobile-first**: unprefixed = mobile, `md:` = desktop. To change
  mobile only, edit the base class *and* add `md:` restoring the old value.
- **A responsive font size resets line-height.** `md:text-xl` sits in a media
  query that resolves after a base `leading-tight`, silently overriding it. Always
  pair `md:text-*` with `md:leading-*`.
- **Comments explain *why*, in prose, referencing the symptom that forced the
  code.** Match that voice. Do not add narration of what the line does.
- **Verify by measuring, not by assuming.** Render the page and check computed
  values. Repeat page checks — a single pass has produced false "clean" results.

## Self-update mandate

**This skill must be updated in the same change that alters the system.** A skill
that lags the code is worse than none: it teaches a rebuild to produce something
that no longer exists.

When you add, remove or change anything in the platform:

1. Update the affected `references/*.md` — schema, route, token, component, rule.
2. Add a line to `references/decisions.md` if the change reverses a prior choice,
   or if you learned something that would otherwise be repeated as a mistake.
3. Bump **Last verified** below to the date, and note what changed.
4. **Update both copies.** They must stay byte-identical:
   - `~/.claude/skills/mcc-church-platform/`
   - `<project>/.claude/skills/mcc-church-platform/`
   Copy one over the other; do not hand-edit twice and hope they match. Verify:
   ```bash
   diff -r ~/.claude/skills/mcc-church-platform \
           <project>/.claude/skills/mcc-church-platform && echo "in sync"
   ```

Triggers that require an update: a new table or column; a new or changed API
route; a new page or component; a design token or CSS class; a permission or role;
a change to the tenant constants; anything in the Non-negotiables list; any
reverted experiment.

## Honest limits

This skill specifies the system precisely. It does **not** contain the source.
A rebuild from it will be **functionally** identical — same schema, routes,
permissions, tokens, behaviours, copy — but not line-for-line. Expect to differ
in: exact JSX nesting, prose of code comments, and the internals of the two large
files (`lib/store.ts` at 3,268 lines and `AdminPanel.tsx` at 633).

Two things live outside the repository and cannot be rebuilt from it:
- **Supabase content rows** — site sections, knowledge base, seeded settings.
  `references/data-model.md` lists what must exist; the wording is the church's.
- **Secrets** — `.env.local`, the Zoom host key. Never committed, never in a skill.

---

**Last verified:** 2026-12-18. `/bible-plan` dropped the Action step card and the
Day cards; the page is now the 365-day calendar, then the monthly theme and
prayer focus side by side (max-w-4xl, md:grid-cols-2). The page intro no longer
mentions "one step to take". Admin Bible Plan fields and the data were left
unchanged. Prior entry: 2026-11-29. The visit form lost its reason dropdown; the About
page's "Through the year" programs moved to `/events`; `/departments` gained a
"Join this department" sheet that lands in the admin Visitors inbox as
`inquiry_type: department`; `/bible-plan` gained a 365-day chronological calendar
generated from `lib/biblePlan.ts`. Prior entry: 2026-09-14. Adds the shared **Git & GitHub workflow** section at the
end of this file -- the same block now sits in every project's CLAUDE.md, in the
global `~/.claude/CLAUDE.md`, and in each project skill, so all chats follow one
rule set. Prior entry: 2026-09-10. The homepage check-in QR moved out of its own
full-width band and onto the weekly-affirmation card, laid out like the offering
cards (words, then code), behind an **Attendance Tracking QR code** checkbox in
Settings. Adds the admin `Checkbox` primitive.
Prior entry: 2026-09-09 (attendance kiosk). Adds the permanent check-in QR
(`/checkin`), rolling four-hour sessions that open and close themselves, masked
fuzzy search, admin rename/split/merge, a server-side CSV export, and the first
test suite in this repo. `lib/attendanceToken.ts` now encrypts rather than
signs. Prior entry the same day: the nav menu shows only its links (the
hover-preview column is gone) and is portalled to `document.body`.
Prior entry: 2026-09-07, the menu/map/first-timer fix. Adds
`components/MapLink.tsx`; `HeroMenu` gained the standard overlay scroll lock;
the first-timer form now derives `preferredContactMethod` instead of asking.
Prior baseline: commit `19045cc` ("Remove Mosaic Live from the product"). Verified: 17 pages, 32 API routes, 44 components, 26 lib modules,
11 migrations, 34 collections, 11 roles, 30 permission keys, 33 tenant-scoped
tables.

<!-- BEGIN git-workflow (Fred2E) v2 -- identical in every CLAUDE.md and skill; change all copies together -->
## Git & GitHub workflow (all projects)

_Same rules as the project's CLAUDE.md. Kept here so a rebuild from this skill inherits them._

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
