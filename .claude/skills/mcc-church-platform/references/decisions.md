# Decisions — what was tried, and why it is the way it is

Read this before "improving" anything. Several entries are reversals: something
reasonable was built, shipped, and taken back out for a concrete reason.

## Reverted — do not reintroduce

**Photo band across the top of the mobile hero.** Built so the whole 1.60-ratio
building fit a portrait phone. It left a tall black void underneath with the title
floating in it and read as broken. Reverted to full-bleed `cover` with a *short*
mobile hero instead.

**Drawn text outline on the hero title.** `-webkit-text-stroke` with
`paint-order: stroke fill`. It thickened the letterforms and read as an outline
rather than depth. Shadow only now (`.text-legible`).

**Centring a lone trailing card at one column's width.** Still read as a gap on
both sides. It now spans the full row, so it has two corners to sit against.

**Rearranging the membership page** (hero → intro → "Share your details" → form).
Rejected. It is hero → form, with a centred "Why Membership Matters" block above.

**Pinned hero on desktop.** The desktop hero is a full viewport tall, so pinning
held a whole screen of photograph while the page crawled over it — far heavier
than the same effect on a short mobile hero. Now `max-width: 767px` only.

**Q&A launcher on the left.** Moved to the right on request. The back `<` took
the left, and all three floating controls were re-verified for overlap.

**Scope creep during the MCC rename.** A pass also rewrote the meta description,
replaced "Ask Mosaic Live AI" with "Ask a question", shortened the loading line,
rewrote the contact confirmation, and dropped the Q&A prompt's `ai_chat_intro`
binding. None was asked for; all reverted to name-swap-only. **When asked to
change two things, change two things.**

**The check-in QR in a band of its own could not be found.** It shipped as a
full-width white section between Departments and Connect — present in the HTML,
verified in production, and still invisible to the church, because it read as
page furniture rather than content. It now sits on the weekly-affirmation card
in the same three-across row as the offering codes, with the same shape: words
first, code underneath.

On a phone that card is **last in the DOM**, so the two offering codes pair off
in the first row and the check-in card drops beneath them at full width --
`.grid-center-orphan` keys off `:last-child:nth-child(odd)`, which is DOM order,
not visual order. `md:order-first` puts it back at the head of the desktop row,
so the three-across arrangement above the breakpoint is unchanged. Reordering
the DOM alone would have silently reordered desktop too. It is a link as well as a code: roughly nine in ten
visitors are reading the page ON a phone and cannot scan their own screen.

**`wxp://` is not a URL.** The first attempt at a tappable WeChat code linked
to the QR's own payload, `wxp://f2f0...`. That is the string WeChat's scanner
expects to READ; no phone registers `wxp` as a scheme, so the tap did nothing
while Alipay -- whose payload happens to be a real `https://qr.alipay.com/...`
URL -- worked first time. **There is no external deep link to a personal WeChat
receive code**; Tencent restricts payment links originating outside WeChat on
purpose. **Three schemes were tried against a real phone and all three failed** -- do not spend another afternoon on this. `weixin://dl/scan`: WeChat opens, then shows its own "Sorry, this page is not available". Bare `weixin://`: WeChat opens on the Chats tab, no error but no closer to paying. So **the WeChat card has no button at all** -- one that dumps someone in their message list looks broken. The long press on the code is the whole route, and the note says so. The one thing that would change this is a WeChat Pay MERCHANT account, whose code carries a real URL; `paymentAction` already links straight to that if `wechatPaymentUrl` is ever an http(s) address -- inside
WeChat's browser that offers "Extract QR code" and finishes outright, elsewhere
it saves the image for the scanner's Album button. The code images are plain
`<img>` on both surfaces for exactly this reason: wrapping one in a link steals
the long-press gesture, which on WeChat is the only route that completes a
payment.

**An offering code you can tap.** Nobody can scan the screen they are holding,
and ~90% of visitors are on a phone. Each code now carries the payload it
encodes (`settings.alipayPaymentUrl`, `settings.wechatPaymentUrl`, read out of
the uploaded images once) and links to it. **The two are not equally reliable
and the UI says so:** Alipay's payload is an ordinary
`https://qr.alipay.com/...` URL and hands off to the app properly; WeChat's is a
`wxp://` face-to-face code, and Tencent deliberately restricts payment links
originating outside WeChat, so that tap may do nothing. The WeChat card keeps a
visible fallback ("press and hold › Extract QR code"). Never present the WeChat
tap as a guarantee.

**Both offering buttons read "Offering".** `payment_qr_settings.label` is
"Offering" for the Alipay row and the WeChat row alike, so a picker built from
`label` produced two identical buttons. The name comes from `payment_method`
now (`paymentMethodLabel` in `lib/paymentLinks.ts`), which is what the homepage
cards already did.

## Bugs whose cause was not the obvious one

**The check-in page stopped scrolling once you checked in.** The confirmation
dialog locks body scrolling behind it, and the lock ran for every phase except
the search screen -- which included the success screen. The dialog was gone, the
page was frozen, and the offering codes below it were unreachable with nothing
on screen to explain why. A scroll lock has to be tied to the thing being locked
behind, not to "not the first screen". Shipped to production before anyone
caught it; there is now an e2e assertion, verified to fail against the old code.

**"Platform isn't clickable."** Not broken. It is an `<h3>` styled in the *same
brass as the links beneath it*. There is no `/platform` route and never was. Fixed
by restyling the headings, not by adding a link.

**Announcement saves failing.** Looked like `writeDb` silently discarding them.
Actually `collectionAccess` had no `announcements` entry and denies by default, so
every save 403'd before reaching the database.

**Desktop drifting 3px after a mobile-only change.** `md:text-xl` sits in a media
query that resolves *after* the base `leading-tight`, silently overriding the
line-height. Pair every `md:text-*` with `md:leading-*`.

**`/giving` alternating 0 and 2 stale-name hits.** A scan had requested named
columns from `payment_qr_settings`, got a 400, logged "skipped", and moved on — so
one row kept old text and surfaced intermittently. **A skipped check is not a
passed check.** Re-scan with `select=*`.

**Only the red cross visible in the hero.** Not an icon — the crosses are in the
photograph. At `opacity-45` under an 82% scrim, saturated red was the only hue with
enough chroma to survive. Fixing the exposure fixed both that and "it doesn't look
like a church".

**The homepage menu could not be scrolled.** Its overlay had no `overflow-y`,
no `overscroll-contain` and no body scroll lock, so every touch fell through to
the document. Two components already solved it correctly — `AdminSidebar` and
`members/Modal` — and the fix was to reuse that, not invent one. It also had no
Escape handler, so a keyboard user could not dismiss it.

**The page painted on top of the open menu.** Not leftover content — a
stacking-context trap. The hero is `position: sticky` on mobile, and sticky
*always* creates a stacking context, so `HeroMenu`'s `fixed … z-50` overlay was
scoped inside the hero. `.scrolls-over-hero` is a sibling at `z-index: 10`,
which beat the hero's own `auto`, so every section below showed through the
menu. Raising the z-index cannot fix this; the overlay has to leave the context.
It is now portalled to `document.body`. **Any overlay rendered inside the hero,
or inside anything sticky/transformed/filtered, needs the same treatment.**

**Google Maps is the wrong map default here.** The church is in Changchun and
Google Maps does not work in mainland China. `MapLink` sends iOS to `maps://`
(Apple Maps works there, on Amap data), Android to `geo:` so the phone offers
whatever is installed (Amap, Baidu, Google), and desktop to Google Maps. It
queries `locationAddressZh` — `types.ts` already describes it as "the string that
resolves in local map apps". There are no stored coordinates, so every link is an
address search, and `CopyField` stays beside it because a scheme handoff can be
blocked inside WeChat's webview.

**Removing a form control can silently corrupt downstream data.** The first-timer
form asked for WhatsApp twice — a phone input and a `preferredContactMethod`
dropdown. Deleting the dropdown alone would have defaulted every submission to
`whatsapp`, including people who left only an email, and that value drives the
follow-up action's `actionType` and the communication log's `channel`. It is now
derived (`email ? "email" : phone ? "whatsapp" : "none"`), the same rule
`createMemberProfileSubmission` already used.

**The attendance handle was readable.** `lib/attendanceToken.ts` was
`base64url(payload) + "." + hmac(payload)`. Unforgeable, but base64url is an
encoding, not a secret — so the member's UUID could be read by anyone who pasted
a handle into a decoder, while the module's own comment claimed no id crossed
the boundary. Now AES-256-GCM with the scope as additional authenticated data:
the ciphertext reveals nothing, the tag still rejects tampering, and a fresh
nonce means the same member gets a different handle every time (a deterministic
one is itself a stable identifier).

**Kiosk handles cannot be session-scoped.** The permanent QR never changes and
the gathering it lands in does not exist until somebody checks in, so there is no
session id at search time. `KIOSK_SCOPE` is the binding instead. What is given up
is only replay of one's OWN handle against another gathering inside fifteen
minutes — reachable anyway by typing your name again.

**Masking is not free, and the limit is stated.** `maskName` keeps the first four
characters of each part, so any part of four characters or fewer shows in full:
"Wei" and "Ming" are not hidden. That is why the four-digit phone tail is on
every row rather than only ambiguous ones, and why tapping a row opens a
confirmation dialog instead of checking in immediately. Under masking
"Fred**** John***" collides far more easily than a full name did, and marking the
wrong person present is a mistake neither of them will ever notice.

**The check-in QR is no longer per-gathering.** The homepage QR only appeared if
an admin had remembered to publish a session that morning — the exact step the
church asked to stop having to remember. `/checkin` is permanent, and the first
scan opens the window.

**A skipped check is not a passed check, again.** The attendance columns in
`lib/types.ts` were taken at face value, and the duplicate check filtered on
`member_id`. That column does not exist in this database; a PostgREST filter
naming a missing column fails the whole query, so every check-in returned 503.
**Read the live columns before filtering on them.**

## Performance

- **A check-in took nine seconds.** `mutateTableWithOptionalRetry` drops one
  column per failed round trip, and `attendance_records` is missing nine of the
  optional columns, so a single insert was ten round trips to a remote database.
  It now caches what each table has rejected. With that plus the token and
  missing-RPC caches, and looking for an open session before sweeping expired
  ones, a check-in is ~2.9s and a search ~1.2s from a laptop on a VPN — roughly
  five and two round trips at ~500ms each.
- **`/api/records` returned the whole database on every save** — ~31 round trips
  per field edit. Now returns one row.
- **Public pages called `readDb()`** — 29 selects, ~17 discarded, including the
  full members table on every visitor page load. Now `readPublicDb()`, 12 selects.
- **`/api/admin/[collection]` called `readDb()`** and returned one of 29 results.
  Now `readCollection()`, one select.
- **recharts eagerly imported** exhausted the V8 heap during Turbopack dev
  compilation. Now `next/dynamic({ ssr: false })`.
- Hero pinning is CSS sticky, never a scroll-linked transform — the compositor
  handles sticky, so it does not judder on a phone.

## Data honesty

- The app once fell back to a **fictional demo dataset** when the database could
  not be read, showing staff fake members. Hence `connected: false` meaning
  unknown, and the rule against inventing data.
- `safeData()` turns a failed non-core query into `[]`, so a broken table looked
  like an empty one. Hence `failedCollections` and the admin banner.
- Dashboard tiles say **"count unavailable — query failed"**, never a dash that
  reads as zero, and each names its source table.
- Two `ReadOnlyTable` callers hard-sliced to 20 and 30 rows with nothing on screen
  saying so. Never render a truncated view without saying so.

## Copy

The public site read like an administrative system — "admin review", "approved",
"digital layer", "public profile", "follow-up details". Rewritten in the church's
voice: "I'm New Here", "Join the Mosaic Family", "Speak With a Church Leader",
each with its own CTA (Get Connected / Become a Member / Book a Conversation)
where all three previously said "Open".

**The visit form's reason dropdown is gone.** It opened on "I want to visit"
with no placeholder, so a message from anyone who never touched it was filed as
a visit. The reason is no longer asked; new rows store `general`, and the email
omits the reason rather than printing one nobody chose. Old rows and cached
pages that still send `visit`/`prayer` keep their wording.

**The Bible calendar's plan is static.** `lib/biblePlan.ts` derives 365 days from
a curated chapter sequence; nothing is stored in `bible_plan`. That table has no
`day` or `date` column, `publicSnapshot` returns only seven rows of it, and a
static plan resolves a day without a database round trip — and lets one unit test
prove all 1,189 chapters appear exactly once.

**"Mosaic Live" is gone from the product.** The church is MOSAIC Christian
Community (MCC); Mosaic Live was the software's name. Removing it needed **both**
code (25 edits) and **65 database rows** — the hero title, `settings.churchName`,
and 38 knowledge-base answers the assistant reads aloud. Code alone was not enough.

Some copy still lives in `site_sections` and is authored by the church. Where the
database held platform-speak, the code hardcodes correct copy and a comment says
to restore the binding once the row is fixed.

## Security

- **The Zoom host key must never appear anywhere.** It grants meeting host control
  and the site is public and indexed. The join link, meeting ID and passcode are
  fine — Zoom embeds the passcode in the `?pwd=` of the link.
- Tracking parameters (`?si=`, `?igsh=`, `?mibextid=`) were stripped from social
  URLs. They identify the account that shared the link, not the destination.
- External links: `target="_blank" rel="noreferrer"`.
- `PATCH /api/admin/members/[id]` is `.strict()` so the form cannot smuggle
  `deleted_at` / `id` / `workspace_id` into an update.

## Accessibility

- Touch targets `min-h-11`. Footer links were 24px tall and stacked close enough
  to mis-tap.
- The header wordmark was `hidden … sm:inline`, so **a phone showed no header text
  at all**.
- Icon-only controls carry `aria-label` **and** `title`.
- The back button never fades while it holds keyboard focus — vanishing from under
  someone tabbing to it would be a trap.
- `aria-sort` on sortable headers; rows are keyboard-activatable.
- `prefers-reduced-motion` unpins the hero and drops hover transforms.

## Testing

There was no test runner at all until 2026-09-09. Now `npm test` (Vitest, 48
unit tests, pure logic only) and `npm run test:e2e` (Playwright, 15 tests, mobile
viewport).

- **The e2e suite runs against the church's real Supabase project.** There is
  only one. Every fixture is named `ZZ-E2E-…`, teardown deletes by that prefix
  and only that prefix, and it **throws** rather than warning so a leaked row
  fails the run instead of accumulating in the register the church reads.
- Sequential, one worker: the kiosk opens ONE rolling window and every check-in
  joins it, so parallel specs would race into the same session.
- Sign in **once per spec file**. `/api/auth/login` allows ten attempts per
  fifteen minutes, so a spec that signs in per test locks itself out on the
  second run — and then looks like a broken feature.
- The rate limiter is in-process: restarting the server clears it.
- Timeouts are generous (25s) because each Supabase round trip costs ~500ms from
  a laptop. Ten seconds produced failures that looked like page bugs.
- `Response.text()` strips a leading BOM per spec, so the CSV's BOM is asserted
  on `response.body()` bytes. Asserting on the string would pass even if the
  server stopped sending one.

## Known outstanding

- **`20260909_attendance_kiosk.sql` is not applied.** Verified 2026-09-09: the
  `search_members_for_checkin` RPC returns PGRST202. Search works on the `ILIKE`
  fallback, so it is exact-substring and typo-intolerant; the shared-phone unique
  index is still in place and handled by the NULL-phone fallback. There is no
  exec-SQL RPC on this project, so it must be pasted into the Supabase SQL editor
  by hand.
- `20260818_content_collections.sql` may not be applied — verify the four tables.
- `20260602_mosaic_core_workflows.sql` is **confirmed not applied**: none of the
  duplicate attendance columns it adds exist.
- `npm run lint` is broken (`next lint` was removed in Next 16, and there is no
  flat ESLint config).
- `/visit` has two chat entry points: its inline card and the floating launcher.
- `site_sections` rows `church_rhythm.body` and `resources.title` still contain
  "approved …" phrasing; they surface when the first event/resource is published.
- `settings.mission` / `settings.vision` describe the software, not the church.
- The Vercel project and `*.vercel.app` hostnames still read `mosaic-live`.
- `HeroNav` is exported and imported nowhere.
- The Q&A drag→save round trip is verified only by inspection; synthetic pointer
  events never triggered framer's `onDragEnd`.
- The back button's no-history fallback (QR arrival → `/`) is likewise unverified
  end-to-end.
