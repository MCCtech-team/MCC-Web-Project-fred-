# Incident response plan

System: **mosaic-live** (MOSAIC Christian Community)
Owner and incident lead: **Frederick (repo owner)**
Last reviewed: **2026-10-19** · Next review: **2027-04-19**, or after any material change

This plan covers a security incident, a suspected data breach, and a sustained outage of the
member, attendance or public site. It is written to be usable at 2 a.m. by the two people who
operate this system. It does not decide legal notification; that is a counsel decision (N-04) and
is called out separately below.

> Contact details are deliberately **not** in this repository. The owner keeps the current phone
> number and email for every role below in the team password manager. This file names the roles so
> the plan stays useful without publishing personal data.

---

## 1. Roles

| Role | Who | Responsibilities |
| --- | --- | --- |
| Incident lead | Owner (Frederick) | Declares severity, owns decisions, communicates with the church, authorises containment that affects production |
| Technical handler | Maintainer | Investigates, contains, preserves evidence, executes the runbook, writes the timeline |
| Privacy/counsel | Owner + counsel (N-04) | Decides whether a notification duty applies, to whom, and by when |
| Communications | Owner | Single voice to staff, members and the public; no one else posts about an incident |

One person may hold two roles in a small incident, but the incident lead must not also be the only
person investigating if a second person is reachable.

## 2. Severity and response

| Severity | Definition | Examples | First response |
| --- | --- | --- | --- |
| **S1** | Confirmed or likely exposure of member, prayer, health or credential data; or the site is serving attacker content | Leaked `service_role` key, admin account takeover, public dump of member rows, defaced homepage | Immediately, any hour |
| **S2** | Serious risk with a narrow condition, or a core function is down | Repeated admin login failures from one source, suspected prompt-injection data pull, attendance unavailable on a Sunday | Within 4 hours |
| **S3** | Limited impact or a failed attack | Spam submissions, blocked upload attempt, single 5xx burst | Next business day |
| **S4** | Hardening observation | Missing header, noisy scanner traffic | Normal backlog |

When uncertain, start at the higher severity and downgrade once facts are known.

## 3. Detection sources

- **Vercel** — deployment and function logs, error rate, traffic anomalies.
- **Supabase** — database and storage logs, connection counts, auth events.
- **`audit_events`** — sign-in success/failure, admin changes, member views and changes, exports,
  media views, attendance changes, AI generation, purge. **This source is only live once the
  `20261019_audit_events.sql` migration is applied.** Until then, treat the absence of audit rows
  as expected, not as evidence that nothing happened.
- **Provider billing** — Anthropic/Google spend anomalies (owner configures alerts; N-08).
- **People** — a report to the monitored security address (N-06). Until that address exists, staff
  report to the owner directly.

## 4. First 30 minutes

1. **Record the clock.** Open a timeline document; note time, reporter, symptoms, and what was
   observed (not what is suspected).
2. **Declare severity** and name the incident lead.
3. **Preserve evidence before changing anything.** Export the relevant Vercel and Supabase logs,
   and `select * from audit_events order by created_at desc limit 500;` if the table exists. Do not
   delete rows, rotate keys, or redeploy until the export is saved.
4. **Contain** using the playbook in §5. Prefer the smallest action that stops the harm.
5. **Do not discuss** the incident outside the roles above, and do not post to social media.
6. **Decide the legal question early** (§7) — deadlines may run from the moment of awareness.

## 5. Containment playbooks

### 5.1 Credential exposed (Supabase, Vercel, provider key)
The agent may investigate and prepare the cutover, but **only the owner rotates**. Follow
`ROTATION-RUNBOOK.md`: create the new credential, run both where the platform allows, verify,
then revoke the old one. Rotating a legacy Supabase `service_role` key may require rotating the JWT
secret, which signs out every admin at once — do this outside a service window only if exposure
requires it, and tell the admins first.

### 5.2 Admin account compromised
1. Deactivate the account (`is_active = false`) and bump `token_version`, which invalidates every
   issued session for that account.
2. Force a password change on next sign-in and review `audit_events` for that actor.
3. Review what the role could reach (the permission matrix in `docs/AUTH.md`) and whether data was
   exported or viewed.
4. If the account was `super_admin` or `technical_admin`, treat as S1 and review all admin changes
   made in the session window.

### 5.3 Member data exposed through a public route
1. Reproduce from outside with a synthetic record. Do not use a real member's data.
2. Disable the route at the edge (Vercel) or revert to the last known-good deployment.
3. Identify the exposure window from logs, then determine which records were reachable.
4. Fix server-side, add a regression test, and re-verify from outside before re-enabling.

### 5.4 Malicious upload
1. Remove the object from the storage bucket and delete the `media_assets` row through the admin,
   which now also removes the stored object.
2. Check whether the file was served publicly; if so, treat the download window as exposure.
3. Preserve a copy of the object hash and metadata for the record; do not preserve the payload in
   the repository.

### 5.5 AI provider key leaked or spend spike
1. Owner revokes the key at the provider (owner-only).
2. Deactivate AI routes by unsetting the provider keys in Vercel; the app falls back to manual
   drafting and the public chat is deterministic.
3. Review `audit_events` `ai.generated` rows and provider usage for the window.

### 5.6 Supabase outage or data loss
1. Confirm the status page; do not attempt writes that could worsen corruption.
2. Apply the restore procedure once the owner confirms the backup plan (N-07). A restore has not
   yet been rehearsed — record the recovery time when it first is.
3. Reconcile writes made after the restore point from the admin audit trail and communication logs.

## 6. Eradication, recovery, verification

- Fix the cause, not only the symptom. Add a test that fails on the original defect.
- Deploy through the normal path; confirm security headers, CSP and route authentication after the
  deploy.
- Verify with the exact request or command that demonstrated the problem. Record it in the
  timeline.
- Re-enable anything disabled during containment only after that verification.

## 7. Notification decision ⚖

**This plan does not determine whether notification is required.** Jurisdiction and the applicable
regime are undetermined (N-04). Counsel must decide, and the owner must be able to answer:

| Question | Answer recorded |
| --- | --- |
| Which regimes apply (PIPL, GDPR/UK GDPR, US state law)? | pending N-04 |
| Is the data special-category (religious belief, health)? | yes, where GDPR Art. 9 applies |
| Who must be notified — regulator, members, both? | pending counsel |
| What is the deadline? | pending counsel (GDPR is 72 hours from awareness if it applies) |
| Who signs off the wording? | Owner after counsel review |

Until these are answered, the incident lead must escalate to counsel as soon as an S1 is declared
and must not assume that "no notification" is the safe default.

## 8. After the incident

Within five business days:

1. Write a factual timeline and a root-cause statement.
2. Update `COMPLIANCE-REGISTER.md` with the finding, the fix and the evidence.
3. Update this plan and the threat model if the incident exposed a gap.
4. Decide whether a penetration test or a control review is warranted.
5. Record the incident, without personal data, in the security log.

## 9. Testing this plan

- Run a tabletop exercise annually and after any material architecture change.
- The next tabletop should cover: leaked `service_role` key, compromised `technical_admin`, and a
  kiosk token posted publicly.
- Record the date, participants and what changed as a result.

## 10. Known gaps in this plan

- No monitored `security@` address yet (N-06), so there is no external reporting route.
- No automated alert reaches a human (OPS-04); detection currently depends on someone noticing.
- The audit table migration is not applied, so the audit source in §3 is not live.
- Backup restore has not been rehearsed (DATA-13/N-07).
- Notification duties are undetermined (N-04).
