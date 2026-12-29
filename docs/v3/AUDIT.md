# V3 audit findings

Static audit of the pre-V3 code (December 2026). Tick items as they are fixed.

## Pairing: contract to preserve

States: `pending` (60 s), `processing` (120 s), `approved`, `consumed`, `denied`, `expired`.
Never add a poll status: Roku treats unknown values as denied. Add fields instead.
Start and poll must keep accepting lowercase and snake_case keys (Roku).

Fields read by installed clients: `id, deviceSecret, userCode, verificationUri, qrImageUrl,
expiresAt, lifetimeSeconds, pollIntervalSeconds`; poll `status, expiresAt, ticket, accessToken,
account.{name,platform,releaseChannel}`; mobile parses `session, code, nonce, target` from the QR URL.

## Pairing and sign-in defects

- [x] Idle screen rotates every 60 s and exhausts the 8-per-10-minute limit in about 8 minutes
- [x] Web and TV poll in a tight loop while a request is processing
- [x] Approver is never shown device name, approximate origin or request time
- [x] QR prefills the code, so approval does not prove the person sees the device
- [x] `POST /approve` accepts `target:"web"` without a claim
- [x] No rate limit on claim, deny, poll or QR; non-UUID ids reach a uuid column
- [x] Denied, expired and already-used share one message; expiry is silent
- [x] One failed poll drops the web request; TV and Roku delete tokens on network errors
- [x] No device list or remote revocation
- [x] Web QR uses `harborline://` but the mobile app registers `njcourier`
- [x] Signed-out mobile users lose the pairing parameters
- [x] Roku "Try again" is dead after a denial; QR opacity never resets
- [x] `/studio/sign-in` loses deep links; QR link on `/sign-in` omits the return path
- [x] On the plus host `/sign-in` rewrites to `/plus/sign-in`

## Media defects

- [x] Story `videoUrl` is never played anywhere
- [x] Player: no keyboard, Media Session, error/retry, buffering, theatre, mini-player, next episode, HLS
- [x] Initial load failure spins forever
- [x] Chapters are supported by the player but missing from the NJC+ contract and database check
- [x] Locked users are promised a preview but get no player
- [x] Live pages load the oldest 500 updates; `live_banner=false` overrides an active live event

## Routing constraints

- Old www `/plus*` to `plus.` redirects were permanent (308) and may be cached by browsers.
  Reversing direction must avoid loops for those visitors.
- Exempt `/api/*` on old hosts from redirects.
- `njcPlusOrigin` builds `/account`, `/courier-cut`, `/{slug}` without a `/plus` prefix.
- `/press` (legacy kit) and `/press-portal` must be merged before moving `press.`.
- Mobile hard-codes www; no client hard-codes plus, cut, press or links.
- Universal links cover `/story/*`, `/latest`, `/weather`, `/watch` only.
- Status and domain tests need the registry labels kept.

## Data layer notes

- Every story read runs `publishDueStories()` first; if it throws, public pages render empty.
- Database outage and missing story both look like a 404.

## Studio: security and data integrity

Static findings; reproduce each with a test before or while fixing it.

- [x] High: any staff role can unpublish or archive NJC+ titles (content PUT checks only the target status)
- [x] High: scheduled NJC+ titles skip publish checks; the cron publishes with no revision, audit or revalidation
- [x] NJC+ PUT compares `updatedAt` with a value read in the same request, so stale editors overwrite
- [x] Story PUT sends no version: a colleague's save is silently lost; revision restore has no guard
- [x] Any staff role can replace timelines and trash or change visibility of any media
- [x] Media visibility changes the row only, not access to the stored file
- [x] Several NJC+ and all finance pages authorize only in a layout; add page-level checks

## Studio: beta access

- [x] Capacity is counted then inserted without a lock
- [x] Expired testers cannot be re-invited: grants stay `active`, and the unique index ignores dates
- [x] Resume and update skip status, capacity and eligibility checks, so a revoked grant can be revived
- [x] Audit is written after the change, outside a transaction
- [x] Repeated credit idempotency key throws instead of returning the original

Plan: one transactional `grantInvitedBeta(tx, ...)` with an advisory lock, used by admin grants and key redemption.

## Studio: NJC+ management gaps

- [x] No season or episode ordering, artwork variants, title logo, trailers or collection contents
- [x] Editing people drops credit roles and ids
- [x] No availability windows; revisions are stored but never shown
- [x] Shows, series and podcasts cannot publish without a `mediaUrl`
- [x] Homepage composer: no delete, date window or preview; automatic module types render nothing

## Studio: newsroom gaps

- [x] Unlayered `studio-adminlte.css` beats utilities; portalled UI misses Studio tokens
- [x] Story lists stop at 200 with no paging; tags allow 20 in the UI but 12 in the schema
- [x] No library picker for the lead image; no controls for video, live, exclusive or developing
- [x] Media library cannot edit alt text, credit or license; native prompts throughout
- [x] "Today" uses the server time zone; exports shown to roles that cannot use them
- [ ] Module switches are not enforced on the server by settings, NJC+ or story routes (partly: MagEngine, Community and Games check on the server; other switches only hide navigation)

Keep: story approvals and integrity checks, settings revisions, navigation model, command palette.
