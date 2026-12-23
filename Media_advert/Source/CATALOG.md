# Catalog — MOSAIC Christian Community

The product is the church's public website. There is one public role, one member task and one
welcome-team task; the admin dashboard is deliberately not filmed. Videos are grouped by the person
using the site, not by the table behind it.

## Role / portal map

| Role | Signs in? | Owns | Surfaces | Videos |
| --- | --- | --- | --- | --- |
| Visitor | No | Nothing; can leave a note | Home, Events, Visit, First timer | Feature film, `01-plan-your-first-visit` |
| Member | No | A membership request | Membership | `01-join-the-family` |
| Welcome team | No (uses the kiosk token) | The check-in moment on a Sunday | `/checkin` | `01-check-in-a-member` |
| Church admin | Yes | Records, content, attendance | `/admin/**` | Not filmed |

## First set

| # | Slug | Title | Length | Task | Surface | Mode |
| --- | --- | --- | --- | --- | --- | --- |
| 00 | `00-feature/00-mosaic-live` | One address for the church | 0:21 | Understand what the site is for | `/` | rebuild |
| 01 | `01-visitor/01-plan-your-first-visit` | Plan your first visit | 1:04 | Send a visit note and see the confirmation | `/visit` | rebuild |
| 02 | `02-member/01-join-the-family` | Join the Mosaic family | 1:20 | Send membership details and see what happens next | `/membership/create` | rebuild |
| 03 | `03-welcome-team/01-check-in-a-member` | Check in a member | 1:21 | Find a name, confirm it, record attendance | `/checkin` | rebuild |

All four are **Mode B, rebuild**. Every frame is built from the site's own palette, type, routes and
copy; no database is opened and no deployment screen is captured. The published files are marked
`recreation` in `Videos/INDEX.md`.

## Demo identities

- **The church is real and is the subject.** MCC's name, service times, address and domain are
  quoted from the running site on 2026-10-21. They are public facts, not demo data.
- **People are invented.** The kiosk walkthrough uses two members who do not exist:

| Person | Masked on screen | Phone tail |
| --- | --- | --- |
| Naomi Carter | `Naomi* Carte*` | `4821` |
| Daniel Osei | `Danie* Ose*` | `7306` |

  Any frame that shows a roster row carries a **Sample data** chip.
- **No QR code resolves.** No video shows a giving code, the check-in code or the site code. The
  giving surface is described, not pictured.
- **No real record, phone number, email address or member id appears.**

## Do-not-claim

The binding list is in `INVENTORY.md`. The gate in `kit/sweep.mjs` enforces it.

## Duplicate test

- The feature film and `01-plan-your-first-visit` both show the homepage. They teach different
  objectives: the film says what the site is; the walkthrough performs a visit note. Kept.
- `/first-timer` and the kiosk fallback capture the same objective. The walkthrough teaches the
  kiosk fallback; the standalone page is struck.
- `/attendance/check-in` and `/checkin` both record attendance. `/checkin` is the permanent code and
  the one a member meets; the session page is struck.
- No existing video library covers any of this. `Source/presentation/slides.html` is a slide deck,
  not a video, and is left untouched.

## Order of production

1. `00-feature/00-mosaic-live` — the one claim and the one moment.
2. `01-visitor/01-plan-your-first-visit` — breadth: the visitor's task.
3. `02-member/01-join-the-family` — breadth: the member's task.
4. `03-welcome-team/01-check-in-a-member` — breadth: the Sunday task.

No shorts in the first set. A vertical cut of the check-in flow is the obvious second pass once the
horizontal master is signed off.

## Audio

No music bed is used. The reference kit's track belongs to another project and its licence is not
recorded here, and a generated bed would be a claim of production value the file does not have.
Each video ships with a narration script in `Source/captions/`; the picture is designed to be read
muted. This is stated in `Videos/INDEX.md` rather than hidden.
