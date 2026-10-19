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
