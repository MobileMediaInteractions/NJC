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

- [ ] Idle screen rotates every 60 s and exhausts the 8-per-10-minute limit in about 8 minutes
- [ ] Web and TV poll in a tight loop while a request is processing
- [ ] Approver is never shown device name, approximate origin or request time
- [ ] QR prefills the code, so approval does not prove the person sees the device
- [ ] `POST /approve` accepts `target:"web"` without a claim
- [ ] No rate limit on claim, deny, poll or QR; non-UUID ids reach a uuid column
- [ ] Denied, expired and already-used share one message; expiry is silent
- [ ] One failed poll drops the web request; TV and Roku delete tokens on network errors
- [ ] No device list or remote revocation
- [ ] Web QR uses `harborline://` but the mobile app registers `njcourier`
- [ ] Signed-out mobile users lose the pairing parameters
- [ ] Roku "Try again" is dead after a denial; QR opacity never resets
- [ ] `/studio/sign-in` loses deep links; QR link on `/sign-in` omits the return path
- [ ] On the plus host `/sign-in` rewrites to `/plus/sign-in`

## Media defects

- [ ] Story `videoUrl` is never played anywhere
- [ ] Player: no keyboard, Media Session, error/retry, buffering, theatre, mini-player, next episode, HLS
- [ ] Initial load failure spins forever
- [ ] Chapters are supported by the player but missing from the NJC+ contract and database check
- [ ] Locked users are promised a preview but get no player
- [ ] Live pages load the oldest 500 updates; `live_banner=false` overrides an active live event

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
