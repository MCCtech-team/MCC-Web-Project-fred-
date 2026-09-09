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

**Scale** — ~17,500 lines: 17 pages, 32 API routes, 44 components, 26 lib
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

**Last verified:** 2026-09-10. The homepage check-in QR moved out of its own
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
