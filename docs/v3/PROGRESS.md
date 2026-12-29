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
- [ ] Research (`RESEARCH.md`) and audits
- [ ] Design resolver, schema, preview, Studio switch for V3
- [ ] V3 tokens, shell, navigation, search, footer
- [ ] Homepage and Studio composition controls
- [ ] Story layouts, sections, latest, author, utility pages
- [ ] Watch, Listen, Live and persistent player
- [ ] NJC+ experience
- [ ] NJC+ Studio area
- [ ] Beta keys: schema, service, API, Studio, redemption
- [ ] Sign-in and device pairing
- [ ] Newsroom Studio
- [ ] URL consolidation and `URL_MAP.md`
- [ ] Full test, visual and accessibility pass
- [ ] Preview deployment, release, production verification

## Verification log

| Date | What | Result |
| --- | --- | --- |
| 2026-12-28 | Full baseline and post-upgrade checks | Pass, 345 web tests |

## Known external limits

- No Vercel CLI login on the development machine.
- Production uses a Clerk development instance; changing it needs an ID migration.
- No transcoding or streaming provider, so no adaptive bitrate for uploaded files.
- Physical TV, Roku and phone testing is not available here.
