# V3 reconstruction: progress and decisions

Living document. Read this first when resuming. Update it at every checkpoint.

## State

- Branch: `feature/v3-reconstruction`. Base: `main` at `3a95fab`, plus the Next.js 16.5.3 security upgrade.
- Pre-release production reference: `3a95fab` (V2 design active, Clerk development instance).
- Nothing from this branch is in production yet.

## Creative direction

**The Route.** The gold rule under the Courier wordmark becomes a working line that
runs through the product: it marks the current section in navigation, times the
latest-news run, shows reading progress, scrubs media and marks what is live.
One line, always meaning "where you are". It is never decoration.

- Type: Newsreader (display optical sizes) for journalism, Geist for interface,
  Geist Mono for times and durations only.
- Colour: Courier Forest, Turnpike Gold as the line, Courier Red only for live or
  breaking. Paper and ink are neutral; dark mode is its own deep-green palette.
- Shape: square media, hairline rules, no card chrome, shadows or pills.
- Density: production has about five stories, so every composition is designed
  for 0, 1, 3, 5 and 30+ items. Never pad with invented content.

**NJC+: The Dial.** Keeps its existing black, lime and cyan identity. Discovery works
like tuning a receiver: titles are stations on a dial across watch, listen and read.

## Architecture decisions

| Decision | Reason |
| --- | --- |
| V3 is a third value in the existing design resolver | Keeps Legacy and V2 as Studio-controlled rollbacks |
| Additive migrations only | Production builds run migrations automatically |
| Beta keys issue rows into the existing beta grant table | One entitlement path, existing capacity and audit rules |
| Existing `/api/v1` responses are never narrowed | Installed mobile, TV and Roku apps depend on them |
| `LOCAL_DATABASE_WS_PROXY` works only for loopback databases | Allows isolated local testing with Neon's driver |

## Checklist

- [x] Security upgrade, boundary register, local toolchain
- [x] Isolated local database with all migrations
- [x] Research (`RESEARCH.md`) and audits
- [x] Design resolver, schema, preview, Studio switch for V3
- [x] V3 tokens, shell, navigation, search, footer
- [x] Homepage and Studio composition controls
- [x] Story layouts, sections, latest, author, utility pages
- [x] Watch, Listen, Live and persistent player
- [x] NJC+ experience
- [x] NJC+ Studio area
- [x] Beta keys: schema, service, API, Studio, redemption
- [x] Sign-in and device pairing
- [x] Newsroom Studio
- [x] URL consolidation and `URL_MAP.md`
- [x] Full test, visual and accessibility pass
- [x] Release and production verification (`6c0fa2a`). The Vercel preview built but needs a Vercel login, so the production bundle was checked locally instead

## Verification log

| Date | What | Result |
| --- | --- | --- |
| 2026-12-29 | Web suite 422, types, lint, production build, boundary audit; employee, internal, status, mobile, TV, Roku, playground, platform and conformance checks | Pass |
| 2026-12-29 | axe WCAG 2.2 AA on 13 public and 12 staff pages, light at 1280 and dark at 390 | One contrast fault fixed; one sidebar report checked by eye and dismissed |
| 2026-12-28 | Pairing over HTTP, 43 checks (`pair-api`), and 17 browser journeys | Pass, local fixtures |
| 2026-12-28 | Beta key redemption, capacity race, raw-key scan of every table | Pass, local fixtures |
| 2026-12-28 | TV and mobile typecheck, Roku validation | Pass; no physical device was used |
| 2026-12-28 | Full baseline and post-upgrade checks | Pass, 345 web tests |

## Known external limits

- No Vercel CLI login on the development machine.
- Production uses a Clerk development instance; changing it needs an ID migration.
- No transcoding or streaming provider, so no adaptive bitrate for uploaded files.
- Physical TV, Roku and phone testing is not available here.

## Sign-in and device pairing rules

- States never grow: released TV apps treat an unknown state as a refusal.
- Browsers can only be approved by scanning, and the code is typed on the phone.
- Staff accounts can never sign in a browser by phone. Studio always needs its own sign-in.
- TVs receive a 90-day viewing credential that can be revoked at `/profile/devices`.
- A scan by a signed-out person holds the code for five minutes (`hold`).
- Clerk's own forms can only be checked on a deployment, not locally.

## Still to do

- Newsroom Studio: live desk, media, tips, community, team, notifications, distribution,
  press, finance (add page-level guards), analytics, legal, links, exports, profile.
- Public V3: author, weather, newsletters, tips, community, about, staff, press kit, saved,
  not-found, error and loading pages, cookie notice, homepage NJC+ block.
- Full visual matrix, accessibility pass, builds, preview deployment, release.
- Release step: change the default of `presentation.v3.state` to `production`.
