# Courier Games: working checklist

A living list. Ticked means built and checked locally, with the evidence named.

## Decisions

| Question | Decision | Why |
|---|---|---|
| Overprint rule | Two inks on every mark, at most one everywhere else | The image-matching version is close to MASQLIGN and to a jigsaw |
| Misprint mechanic | Swap two letters in one column | With rotating columns, solving one line solves all four |
| Alibi cases | Travel times and dated exhibits; one statement is impossible | A computer can prove there is one answer; tone stays noncriminal |
| Launch difficulty | Gentle Monday and Tuesday, steady midweek, tricky at weekends | Readable rhythm, adjustable per edition |
| Edition address | `/games/<game>/<number>` | Lasts after midnight; `/games/<game>` is today |
| Day change | Midnight, America/New_York, computed on request | A missed job cannot close the games |
| Spendable currency | Picas | A printer's measure. A web search on 2026-12-29 found no rewards scheme using it; that is not legal clearance |
| Picas to NJC+ credits | Built, off | Needs an approved rate |

## Work

- [x] Three engines with solvers or validators (`tests/games-engines.test.ts`)
- [x] Tables and additive migration `0046_courier_games`
- [x] Editions, plays, result links and claim API exercised against a database
- [x] Playable screens for all three
- [x] Original art and manifest
- [x] Overprint in 3D, with a flat version
- [x] Sharing layer, capability matrix, result pages, pictures
- [x] Link previews across the site, Studio preview inspector
- [x] Hub, archive, statistics, collections, achievements, account rewards
- [x] Games Studio
- [x] Rewards catalog, conversion, simulator
- [x] Consent-aware measurement
- [x] Verification matrix and human playtest script
- [x] Release (2026-12-29, `6c0fa2a`)

## Overprint in 3D: decision

Plain Three.js, not React Three Fiber: the scene is three plates and a sheet, drawn on request, so a
second renderer would only add weight. The flat board is the game; the lifted view is optional.
Measured 2026-12-29 on an Apple M1 in Chromium: code loads only after "Lift plates"; median frame
16.7 ms while turning, slowest 5% 16.8 ms; no drawing while idle. Losing the graphics context, or having
none, returns to the flat board. Phones have not been measured.

## Evidence, 2026-12-29 (local fixtures)

Games API 27 checks, Games Studio API 43, two-person browser journey 20, Studio journey 14, sharing 14,
live midnight change 6, news tips 12. No human playtest yet: see `PLAYTEST.md`.
