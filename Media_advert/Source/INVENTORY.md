# Inventory — MOSAIC Christian Community (mosaic-live)

Read from the code and the running production build on 2026-10-21, not from the landing page.
The site is the church's own public website, so the church name, service times and address are
quoted as published. Every person, phone tail and record shown in a video is invented.

## Surfaces

| Surface | Route | The one task | Proving file | Film / skip |
| --- | --- | --- | --- | --- |
| Home | `/` | See who MCC is, then choose where to go next | `app/page.tsx` | Film (feature film) |
| Events | `/events` | See what is coming up | `app/events/page.tsx` | Film (inside the visit walkthrough) |
| Departments | `/departments` | Find a team to serve on | `app/departments/page.tsx` | Skip: read-only list, no action to teach |
| Bible Plan | `/bible-plan` | Read this month's theme, prayer focus and action step | `app/bible-plan/page.tsx` | Skip: no task beyond reading; the feature film shows the surface |
| Resources | `/resources` | Read published notes and links | `app/resources/page.tsx` | Skip: empty until the church publishes material; the empty state is honest but teaches nothing |
| Giving | `/giving` | Scan a church giving code in WeChat or Alipay | `app/giving/page.tsx` | Skip: the live page carries the church's real payment QR codes, and no video may reproduce a code that resolves |
| Visit | `/visit` | Send a visit note, prayer request or question | `app/visit/page.tsx`, `components/ContactForm.tsx` | Film (walkthrough 01) |
| Membership | `/membership/create` | Send your details to the church team | `app/membership/create/page.tsx`, `components/PublicMemberProfileForm.tsx` | Film (walkthrough 02) |
| Check-in | `/checkin` | Find your name and mark yourself present | `app/checkin/page.tsx`, `components/attendance/KioskCheckIn.tsx` | Film (walkthrough 03) |
| First timer | `/first-timer` | Leave your details after a first visit | `app/first-timer/page.tsx` | Skip: same capture as the kiosk fallback, which the walkthrough already teaches |
| First timer by code | `/first-timer/[qrToken]` | Same form, tied to one gathering | `app/first-timer/[qrToken]/page.tsx` | Skip: duplicate of the above, and needs a live token |
| Custom form | `/forms/[qrToken]` | Answer a form the church published | `app/forms/[qrToken]/page.tsx` | Skip: no published form to name honestly, and the token is not public |
| First-timer form | `/forms/first-timer/[qrToken]` | Answer the first-timer form for one gathering | `app/forms/first-timer/[qrToken]/page.tsx` | Skip: duplicate of the first-timer capture |
| Session attendance | `/attendance/check-in?token=` | Check in to one open gathering | `app/attendance/check-in/page.tsx` | Skip: variant of the kiosk flow; the code expires and is not a permanent address |
| Accessibility | `/accessibility` | Read the accessibility statement | `app/accessibility/page.tsx` | Skip: a statement, not a task |
| Admin sign-in | `/admin/login` | Sign in to the church dashboard | `app/admin/login/page.tsx` | Skip by default: staff credentials and admin internals are not advert material |
| Admin | `/admin` | Run the church's records | `app/admin/**` | Skip by default: no production data, no real account |
| Change password | `/admin/change-password` | Replace a temporary password | `app/admin/change-password/page.tsx` | Skip: admin internal |

## What the product really does

- A public website with no member account and no install step. `components/PublicLayout.tsx`.
- Visit notes, prayer requests and questions are written to `visitors`; the form shows a
  confirmation only, it does not send an email. `app/api/contact/route.ts`.
- Membership details are written to `members` for the church team to review. The form shows the
  API's message. `app/api/public/membership/route.ts`.
- The permanent check-in code opens `/checkin`. A member types two letters, picks a masked row,
  confirms, and the attendance is recorded against the gathering that is open.
  `components/attendance/KioskCheckIn.tsx`, `app/api/public/attendance/route.ts`.
- Someone not on the roster can leave a first-timer record from the same page.
- Giving is a QR handoff to WeChat or Alipay. The site processes no payment.
  `app/giving/page.tsx`.

## Do-not-claim list (binding on every script and every frame)

| Never say or imply | Why |
| --- | --- |
| That the site takes a payment, a card, or an amount | No payment is processed. Giving is a code the member scans in their own app. |
| That a visit note or membership form sends an email or a notification | No sending is implemented. The only confirmation is the message on screen. |
| That a member has an account, a login, a password or a profile they can return to | There is no member authentication. |
| That checking in reserves a seat, registers for an event, or issues a ticket | It records attendance only. |
| That the site live-streams a service | It links out to Zoom and YouTube; there is no embedded stream. |
| That MCC AI answers questions | The public chat exists, but its provider path was not verified for this run, so it is not filmed or claimed. |
| That attendance history, giving history or receipts are available to a member | No such member surface exists. |
| That a QR code shown in a video can be scanned to give or check in | No video may contain a resolving code. |
| That the site is an app, installable, or works offline | No verified install or offline path was tested. |
| That records are encrypted or that a security guarantee applies | The product copy does not claim it, and the assessment has open owner items. |
| Any real member name, phone number, email address or record | Only the invented cast below. |
| That a person can check in from anywhere, or that the check-in list is public | The kiosk is for the door. Its list is masked on purpose. |

## Product vocabulary (use these exact labels)

`MOSAIC Christian Community`, `MCC`, `Check in`, `Find your name`, `Type two letters of any of
your names`, `I cannot find my name`, `First time with us?`, `Is this you?`, `Not me`,
`Yes, check me in`, `You're checked in`, `Already checked in`, `Visit`, `Weekly Gatherings`,
`Location`, `Ask MCC AI`, `Visitor follow-up`, `Send to admins`, `Membership`,
`Join the Mosaic family`, `Why Membership Matters`, `Send My Information`, `Giving`,
`Give and partner with us.`, `No payment is processed on this website.`, `Events`,
`What's coming up.`, `Departments`, `Find your place to serve.`, `Bible Plan`,
`Read together, grow together.`, `Resources`, `Notes, links, and study materials.`

Published facts quoted from the running site (verified 2026-10-21):

- `Sunday Bible Study 11:30 AM, Sunday Service 12:00 PM, Saturday Morning Glory 7:30 AM`
- `Yunyou Road, Changchun, Jilin Province`
- `Yunyou Road Christian Church Living Water Hall — Northwest Gate, Yunyou Road, Caizhi Street,
  Changchun City, Jilin Province, China`
- `www.mosaiclive.org`
