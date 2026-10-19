# Credential rotation runbook — 🛑 owner executes

Prepared by: security assessment (agent) · Date: **2026-10-19** · Related findings: `SEC-01`,
`SEC-02`, `SUPPLY-06` (`F-04`)

> **This file contains no secret values.** It names what must be rotated, where it is consumed, and
> the order that avoids an outage. The owner performs every step; the agent verifies afterwards and
> never rotates, revokes or regenerates a credential.

---

## 1 · Why

| | |
| --- | --- |
| What happened | A local file `tokens.txt` in the project root holds live-looking credentials in plaintext: a Supabase personal access token, a Vercel access token, a Resend API key and a PostgreSQL connection string. A separate local backup, `.env.local.bak-old-supabase`, holds superseded Supabase configuration. `docs/migration/2026-08-08-supabase-account-move/.env.migration` holds a PAT, service-role key, Vercel token and database password, and the same folder is documented to contain member PII and bcrypt password hashes. `.env.local` holds the live service-role key, session secret and Anthropic key. |
| Exposed since | Unknown. The file is gitignored and **was never committed** (verified against full history), so this is a local-filesystem exposure rather than a public one. Treat it as read anyway: the machine may be backed up, synced or compromised. |
| Confirmed live? | **Assume yes until the owner checks.** The assessment did not call the providers to test the credentials. |
| What it can reach | Supabase PAT: Supabase Management API for the account/projects (create/read/change projects, keys, members). Vercel token: Vercel account/team API, including deploys and environment variables. Resend key: send email from the verified domain. Postgres URL: the database itself, subject to network rules. |
| Also outstanding | `tokens.txt` itself must be deleted **after** the rotation is verified. Deleting it first removes the only record of what to rotate. |

**Also in scope:** any copy of these values in `.env.local`, shell history, another project folder,
a password manager note, or a cloud-synced backup. A rotation that misses a copy of the *old* value
is fine once the old value is revoked; a rotation that misses a copy of the *new* value breaks
something later.

## 2 · Every consumer — the list that makes or breaks this

Search the repo and the machine before starting. The known consumers are:

| # | Consumer | Where the value lives | Who updates it |
| --- | --- | --- | --- |
| 1 | Production web app — Supabase URL/key | Vercel → Project `mosaic-live` → Settings → Environment Variables (Production) | owner |
| 2 | Preview deployments | Same panel → Preview environment | owner |
| 3 | Development / local app | `.env.local` in this folder | owner |
| 4 | Local Supabase CLI / Management API | The shell or CLI config that used the PAT | owner |
| 5 | Vercel CLI deploys (`vercel --prod`) | The token used by the deploy command; check `~/.vercel` and the shell environment | owner |
| 6 | Any CI or scheduled job | **None found in this repo** — no `.github/workflows`. Confirm no external CI holds it. | owner |
| 7 | Resend | Any script or dashboard integration; **no live sending path was found in the code** | owner |
| 8 | Database clients | Any `.env*`, SQL client profile, backup script or teammate machine holding the Postgres URL | owner + each person |
| 9 | `.env.local.bak-old-supabase` | This folder — superseded values only | owner |
| 10 | `tokens.txt` | This folder — the source record to delete last | owner |
| 11 | Local runtime `.env.local` | This folder — service-role key, session secret, Anthropic key | owner |
| 12 | Migration record `docs/migration/2026-08-08-supabase-account-move/` | This folder — `.env.migration` credentials plus member PII and bcrypt hashes | owner |

**If a consumer is missing here, it breaks at step 4.6 and you will not know why.** Update this
table before starting if you find another.

## 3 · Blast radius — read this before starting

| Question | Answer |
| --- | --- |
| Does rotating sign users out? | **Supabase PAT:** no — it is a management credential, not the JWT secret. **Supabase service-role/JWT secret:** yes, potentially every session if the JWT secret is rotated. **Postgres password:** no sessions, but every connection string breaks. **Vercel token:** no. **Resend key:** no. |
| Does it break deploys? | Yes if the Vercel CLI token is revoked before the replacement is in place. |
| Does it break running traffic? | Only if the database password or service-role key is revoked before the new value is deployed. The running build holds the old value until it is rebuilt. |
| Can both keys be live at once? | **Supabase PAT:** yes — create a new PAT, then revoke the old. **Vercel:** yes. **Resend:** yes. **Postgres password:** usually no, unless the provider supports dual passwords; plan a short maintenance window. |
| Rollback | The old value keeps working until the final revoke step. That is the whole point of the order. |
| Is the project on legacy Supabase keys? | **Confirm in the dashboard before touching the service-role key.** If it uses legacy `anon`/`service_role` and has not migrated to asymmetric JWT signing keys, the legacy keys may not be rotatable without migrating first. A PAT rotation is independent and safe. |

## 4 · The order — do not reorder

> **Create new → update every consumer → redeploy → verify the new value works → only then revoke
> the old value.**
>
> Revoking first is the mistake that causes the outage. The old credential working for an extra ten
> minutes is not the risk; having no working credential is.

### 4A · Supabase personal access token (safe, no session impact)

- [ ] **4A.1** Dashboard → Account → Access Tokens → create a new token. Name it for this project.
      Do not revoke the old one yet.
- [ ] **4A.2** Record the new token in the owner's password manager — **not** in `tokens.txt`, a
      chat, this doc, or the repo.
- [ ] **4A.3** Update the local Supabase CLI / Management API consumer (§2 row 4).
- [ ] **4A.4** Verify the new PAT works: run a read-only Management API call or `supabase projects
      list`. It must succeed.
- [ ] **4A.5** Revoke the old PAT in the dashboard.
- [ ] **4A.6** Verify the old PAT is rejected (a call with it returns 401).

### 4B · Vercel access token

- [ ] **4B.1** Vercel → Account Settings → Tokens → create a replacement. Scope it to the
      `mosaic-live` project if the job only deploys that project; set an expiry of **≤90 days**.
- [ ] **4B.2** Record it in the password manager; update the deploy shell/`~/.vercel` consumer.
- [ ] **4B.3** Run a non-production check: `vercel whoami` and `vercel ls` with the new token.
- [ ] **4B.4** Deploy a preview (not production) and confirm it succeeds.
- [ ] **4B.5** Revoke the old token.
- [ ] **4B.6** Verify the old token is rejected by `vercel whoami`.
- [ ] **4B.7** Confirm the production deploy path still works: `vercel --prod` (or the project's
      normal route), and that the deployment is healthy.

### 4C · Resend API key

- [ ] **4C.1** Confirm whether Resend is used at all. The codebase's send path is a stub; no live
      campaign path was found. If it is unused, **revoke the key and do not create a replacement**.
- [ ] **4C.2** If it will be used, create a new key scoped to sending only, update the server
      environment (never `NEXT_PUBLIC_*`), and redeploy.
- [ ] **4C.3** Revoke the old key.
- [ ] **4C.4** Verify with a test send to an address the owner controls, and read the inbox. A 200
      response alone does not prove delivery.

### 4D · PostgreSQL connection string / database password

> This is the highest-blast-radius item. If the provider does not support two live passwords,
> schedule a short maintenance window.

- [ ] **4D.1** Confirm which connection string is live and which consumers use it (§2 row 8).
- [ ] **4D.2** Prefer creating a **dedicated application role** with only the privileges the app
      needs (no `DROP`, no role creation) over reusing the owner/superuser password.
- [ ] **4D.3** Set the new password/role. Update Vercel Production, Preview and Development, plus
      every local `.env.local` and teammate machine.
- [ ] **4D.4** Redeploy production. An environment variable change does not reach a running
      deployment until it is rebuilt.
- [ ] **4D.5** Verify: the app can read and write; `/api/health/supabase` reports connected; a
      member list loads; a public form writes.
- [ ] **4D.6** Revoke/disable the old password.
- [ ] **4D.7** Verify the old connection string is rejected.

### 4E · `.env.local.bak-old-supabase`

- [ ] **4E.1** Read it (do not paste values into chat) and determine whether its Supabase project is
      still live.
- [ ] **4E.2** If live, rotate that project's credentials or delete the project if it is obsolete.
- [ ] **4E.3** Delete the backup file after the old project is confirmed dead or rotated.

### 4F · Local migration record and `.env.local`

- [ ] **4F.1** Confirm the August 2026 Supabase account move is complete and nothing in
      `docs/migration/2026-08-08-supabase-account-move/` is still needed.
- [ ] **4F.2** If it is needed, move it to the owner's documented backup store with access control —
      never to a synced consumer folder. If it is not, delete it securely rather than relying on the
      recycle bin.
- [ ] **4F.3** Remove any cloud-sync or backup copy of that folder and of the old `.env` files.
- [ ] **4F.4** Keep `.env.local` only as the local runtime file, holding the **new** values; confirm
      it is gitignored and carries no superseded credentials.

### 4G · Delete the source record last

- [ ] **4G.1** Only after 4A–4F are verified, delete `tokens.txt`.
- [ ] **4G.2** Search the machine for copies of the old values (other project folders, notes, shell
      history) and remove or replace them.
- [ ] **4G.3** Add a pre-commit secret scan (`gitleaks`) so the next one is caught before it lands.
- [ ] **4G.4** Tell the assessing agent it is done, so it can run §5 and close the finding.

## 5 · Verification — the agent runs this after the owner confirms

- [ ] The **old** Supabase PAT is rejected by the Management API
- [ ] The **old** Vercel token is rejected by `vercel whoami`
- [ ] The **old** Resend key is rejected by a send attempt (or the key is deleted)
- [ ] The **old** Postgres connection string is rejected
- [ ] The **new** credentials work from production
- [ ] The app's main journeys still work: admin sign-in, member list, public membership form,
      kiosk check-in
- [ ] A production deploy still succeeds
- [ ] No consumer in §2 was missed — watch error rates for 30 minutes
- [ ] `gitleaks detect` across full history flags the old values → expected, and fine: they are now
      dead strings
- [ ] `tokens.txt` no longer exists
- [ ] Ledger updated; `SEC-01` / `SEC-02` closed with the date

## 6 · Afterwards

| | |
| --- | --- |
| Rotated on | ________ · by ________ |
| Next scheduled rotation | Put it in a calendar, not in a file. Suggested: Vercel token ≤90 days; PAT annually; database password on staff change or annually. |
| How it leaked, and what stops a repeat | Plaintext scratch file on a developer machine. Add `gitleaks` pre-commit + CI, and never store credentials outside the password manager / platform env store. |
| Should these be shorter-lived or narrower? | Yes: project-scoped Vercel token with expiry; one Supabase PAT per machine; dedicated least-privilege database role. |
