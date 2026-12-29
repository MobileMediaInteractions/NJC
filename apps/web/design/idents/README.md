# Idents

Four openers for original content in cinema scope, 2.39:1 at 24 frames a second with stereo sound.
The masters are 4096 x 1716. The site plays 2048 x 858 copies, which start quickly on phones.

| File | Seconds | Picture | Place in Studio |
| --- | --- | --- | --- |
| `njc.mp4` | 7.4 | N, J and C strike like type on a press, over gold route lines | NJC: investigations, live coverage, reporting |
| `njc-plus.mp4` | 7.8 | A needle crosses a radio dial and becomes the plus | NJC+: everything else |
| `njc-films.mp4` | 11.0 | A Shore lighthouse turns until its lamp fills the lens | NJC Films: films and documentaries |
| `njc-special.mp4` | 9.0 | Red signals cross a night map of New Jersey and the title strikes beside it | NJC Special Report: breaking coverage and any title marked as a special report |

They share one theme: A, E, D for N, J, C, over B flat, C and D major. NJC+ adds a fourth note, F sharp.
Special Report plays the same notes in D minor.

**Rights.** Pictures and music were made for The New Jersey Courier in code. The instruments are recordings
from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), public domain (CC0 1.0), so no
credit or fee is required. Letters use Newsreader and Archivo, both under the SIL Open Font License.
County lines come from US Census Bureau maps, which are public domain, through
[us-atlas](https://github.com/topojson/us-atlas).

**Files.** The site's copies are in `apps/cdn/public/assets/idents/v2`; `v1` holds the first 16:9 versions.
Published files are cached for a year, so a change goes in `v3`, never over these. The 4K masters are too
large for the repository and are kept on the project drive, in `NJC Intros`.

**Making them again.** The samples (about 700 MB) are not in the repository. In a working folder, get the
library's file list as `tree.json` from the GitHub API, run `fetch.py` and download `urls.txt` with curl.
Put the fonts in `fonts/`, install `ffmpeg-static`, set `PW` to a folder with
Playwright installed, then run `score.py` for the music and
`movie.sh <film> <name> <frames>` for the picture (177, 188, 265 and 216 frames).
