# Card faces: source and licence

| | |
|---|---|
| Designer | Adrian Kennard (RevK), https://www.me.uk/cards/ |
| Licence | CC0 1.0. The page says "Released under CC0 Public Domain licence" and "No attribution required". Copy of the page: `licence-page-20261218.html`. |
| Court cards | "Based on 19th Century Goodall & Son designs" (same page) |
| Requested, not required | A credit. The New game dialog gives one. |
| Not used | The generator's repository, codeberg.org/RevK/SVG-playing-cards. Its code is GPLv3. Nothing from it enters this project. |
| Downloaded | 2026-12-18, from the site's generator |

| File | Used for | SHA-256 |
|---|---|---|
| `deck-split-medium.zip` | the 52 card faces | `7ccd660d1807d41ee6df09997fc4f12e0794853066cc2c44f660b40fd53940f5` |

The archive holds 56 SVG files: 52 faces, two jokers (`1J`, `2J`) and two blank backs (`1B`, `2B`).
File names are rank then suit, with `T` for ten: `AS`, `TH`, `QC`. Every file has the view box
`-120 -168 240 336`, a 5:7 card.

Scan on 2026-12-18: no script, event handler, `foreignObject`, entity, outside link or
embedded data. The largest file is 63 KB.

## Generator settings

POST to https://www.me.uk/cards/makeadeck.cgi. The archive carries timestamps, so a new download has a
different hash; compare the SVG files instead. A phone set (`super` `2`) was dropped with the phone
version on 2026-12-19.

| Field | Value |
|---|---|
| `size` | `poker` |
| `ace` | `Plain` (no text or QR code; `ace1`, `ace2` and `qr` empty) |
| `back` | `Plain` |
| `splitindex` | `on` |
| `super` | `1` |
| `pip` | `1` |
| `value` | `0` |
| `frontcolour`, `backcolour` | `#fdfaf2`, `#ffffff` |
| `blackcolour`, `redcolour` | `#1d1b1c`, `#c2181f` |
| `zip` | `Download zip file of SVG for web use` |
