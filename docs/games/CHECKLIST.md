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
| Spendable currency | Picas | A printer's measure. Name check still to do |
| Picas to NJC+ credits | Built, off | Needs an approved rate |

## Work

- [x] Three engines with solvers or validators (`tests/games-engines.test.ts`)
- [x] Tables and additive migration `0046_courier_games`
- [ ] Editions, plays, result links and claim API exercised against a database
- [ ] Playable screens for all three
- [ ] Original art and manifest
- [ ] Overprint in 3D, with a flat version
- [ ] Sharing layer, capability matrix, result pages, pictures
- [ ] Link previews across the site, Studio preview inspector
- [ ] Hub, archive, statistics, collections, achievements, account rewards
- [ ] Games Studio
- [ ] Rewards catalog, conversion, simulator
- [ ] Consent-aware measurement
- [ ] Verification matrix and human playtest script
- [ ] Release
