# Idents

Three openers for original content, 1920 x 1080 at 30 frames a second with stereo sound.

| File | Seconds | Picture | Place in Studio |
| --- | --- | --- | --- |
| `njc.mp4` | 7.4 | N, J and C strike like type on a press, over gold route lines | NJC: investigations, live coverage, reporting |
| `njc-plus.mp4` | 7.8 | A needle crosses a radio dial and becomes the plus | NJC+: everything else |
| `njc-films.mp4` | 11.0 | A Shore lighthouse turns until its lamp fills the lens | NJC Films: films and documentaries |

They share one theme: A, E, D for N, J, C, over B flat, C and D major. NJC+ adds a fourth note, F sharp.

**Rights.** Pictures and music were made for The New Jersey Courier in code. The instruments are recordings
from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), public domain (CC0 1.0), so no
credit or fee is required. Letters use Newsreader and Archivo, both under the SIL Open Font License.

**Files.** Finished films are in `apps/cdn/public/assets/idents/v1`. Published files are cached for a year,
so a change goes in `v2`, never over `v1`.

**Making them again.** The samples (about 700 MB) are not in the repository. In a working folder, get the
library's file list as `tree.json` from the GitHub API, run `fetch.py` and download `urls.txt` with curl.
Put the fonts in `fonts/`, install `ffmpeg-static`, then run `score.py` for the music and
`movie.sh <film> <name> <frames>` for the picture (221, 235 and 331 frames).
