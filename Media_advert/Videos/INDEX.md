# Videos — MOSAIC Christian Community

Four films about the public site: one feature, three walkthroughs, grouped by the
person using it. Every frame is a **recreation**, built synthetically from the site's own
palette, type, routes and copy. No screen was captured, no database was opened, and no
real record appears. A "Sample data" chip sits on every frame that shows a roster or a
form entry.

There is no music bed. The films are designed to be read muted; a narration script for
each sits beside its video in this folder and in `Source/captions/`.

Generated 2026-10-21 by `node Media_advert/Source/kit/index.mjs`. Every length and
resolution below was read from the published file, not typed from the spec.

## Feature

- `feature/00-one-address-for-the-church.mp4` — One address for the church, 0:21, 1920×1080, 30 fps, rebuild (recreation) — filmed 2026-10-21 from `/` — checked against commit `9acd8cc`

## Member

- `member/01-join-the-family-v3.mp4` — Join the Mosaic family, 1:20, 1920×1080, 30 fps, rebuild (recreation) — filmed 2026-10-21 from `/membership/create` — checked against commit `9acd8cc`
  - Earlier cut kept beside it: `01-join-the-family.mp4`. Not current; do not publish this one.
  - Earlier cut kept beside it: `01-join-the-family-v2.mp4`. Not current; do not publish this one.

## Visitor

- `visitor/01-plan-your-first-visit-v2.mp4` — Plan your first visit, 1:04, 1920×1080, 30 fps, rebuild (recreation) — filmed 2026-10-21 from `/visit` — checked against commit `9acd8cc`
  - Earlier cut kept beside it: `01-plan-your-first-visit.mp4`. Not current; do not publish this one.

## Welcome-team

- `welcome-team/01-check-in-a-member-v2.mp4` — Check in a member, 1:21, 1920×1080, 30 fps, rebuild (recreation) — filmed 2026-10-21 from `/checkin` — checked against commit `9acd8cc`
  - Earlier cut kept beside it: `01-check-in-a-member.mp4`. Not current; do not publish this one.

## Status

4 fresh, 0 stale or unverified, 0 not published, of 4 specs.

A stale render is not a smaller problem than a missing one: a viewer cannot tell an
old cut from a current one. The cut hash covers the scenes, title, claim and caption;
moving a file or choosing a different poster frame does not change it.

## Rebuilding one

```bash
node Media_advert/Source/kit/build.mjs Media_advert/Source/specs/<slug>.json
node Media_advert/Source/kit/sweep.mjs                    # copy gate: 0 findings
cd Media_advert/Source/build/<slug>/composition
npx --yes hyperframes check                               # 0 errors, 0 warnings
npx --yes hyperframes render --quality looks --output ../video.mp4
bash Media_advert/Source/kit/finish.sh <slug>             # poster, publish, stamp
node Media_advert/Source/kit/index.mjs                    # refresh this file
```
