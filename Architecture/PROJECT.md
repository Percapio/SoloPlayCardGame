# SoloPlayCardGame: project facts

| | |
|---|---|
| **Status** | v0.5, 2026-12-19. Feature complete for now with build 1 (PlayableBoard), which is verified and playtested. Builds 2 and 3 are on hold (S26). Desktop only. Items marked **PENDING** are open (§10); don't cite them as settled. §3 and §6 stand: that audit raised nothing against them. |
| **Read by** | Claude (imported by `CLAUDE.md`) and the auditor (`.github/copilot-instructions.md`). It outranks Claude's memory. |
| **Budget** | Under 200 lines. Design detail belongs in plans (`Architecture/YYYYMMDD-<Name>.md`). |

## 1. Domain
A single-player Klondike solitaire game for desktop browsers, published as a static site. There is no phone
or tablet layout, and no server, accounts, ads or analytics.

The first version comes in three builds, each with its own plan and audit: the playable board; saves,
personal bests, deal links, installing and offline play; then the final look, animation and four-colour suits.
Only the first is built. The other two are on hold (S26).

**House rules**
- 28 cards go to seven columns of 1 to 7 cards, the last of each face up. The other 24 are the stock.
- Columns build down in alternating colours. A face-up run, or the lower part of one, moves as a unit.
- Only a King, or a run headed by a King, fills an empty column.
- A face-down card turns over by itself when it becomes the last card of its column.
- The player draws 1 card (default) or 3, chosen for each new game. Only the last waste card can be
  played. Recycling the waste is unlimited and keeps its order.
- Foundations build up by suit from Ace to King. A foundation card can move back to a column.
- Undo is unlimited and restores the score. Undone moves still count as moves.

**Points**

| Event | Points |
|---|---|
| Any card to a foundation | +10 |
| Waste to a column | +5 |
| A face-down card turns over | +5 |
| A foundation card taken back to a column | −15 |

Nothing else scores. A win is worth 625 to 745 points, less 5 for each card taken back and replayed
(52 × 10, 21 × 5, and up to 24 × 5). The −15 has to stay larger than the +10, or moving one card up
and down earns unlimited points.

**Terms**: *deal number*, the number that fixes a shuffle; *run*, face-up cards in legal column order;
*take-back*, a move from a foundation to a column.

## 2. Pinned versions
Every third-party claim names one of these.

| Component | Version | Evidence |
|---|---|---|
| OS | Windows 11 Home 10.0.26300 | environment |
| Node.js / npm | 24.14.0 / 11.9.0 | S7 |
| TypeScript | 7.1.2 | S7 |
| Vite | 8.4.4 | S7 |
| Vitest | 5.1.2 | S7 |
| Playwright | 1.66.1, with its Firefox 162.0.1 and WebKit 27.2 | S7, S13 |
| @types/node | 24.19.5, tests only | S7 |
| Browsers on this PC | Edge 159.0.4402.55, Chrome 159.0.8154.108. Both update themselves. | S7 |
| Tested browsers | Edge 159.0.4402.55, Chrome 159.0.8154.108, Firefox 162.0.1, WebKit 27.2 | `reports/playable-board/g3-browsers.log` |
| Blender | 5.1.1, for rendering assets only | S11 |
| Card faces | Kennard deck, downloaded 2026-12-18 | S8, `reference/cards/SOURCE.md` |

npm packages are exact versions from a lockfile, installed with `npm ci` and install scripts disabled.

## 3. Rules

| Folder | Holds | May import |
|---|---|---|
| `src/core` | dealing, legal moves, scoring, undo, win detection | nothing |
| `src/storage` | saved game, personal bests, anything read from outside (build 2) | `src/core` |
| `src/ui` | board, input, clock, animation, screens | `src/core`, `src/storage` |

- **R1 Pure rules.** `src/core` uses no DOM, storage, clock, randomness or network. The caller passes in
  the deal number; time is the page's business. *Enforced by compiling it without the DOM library, plus a
  source scan for `Math.random`, `Date`, `performance` and `crypto`.*
- **R2 Same input, same game.** A deal number, draw mode and list of moves give the same position and
  score in Node, Chromium, Firefox and WebKit. The shuffle uses exact integer arithmetic only. *Enforced by
  golden deals and games, replayed in Node and in every test browser.*
- **R3 The shuffle freezes at the first release.** Deal numbers, saves and links depend on it. A later
  change needs a version marker that keeps the old numbers working.
- **R4 One way in.** The page changes a game only by submitting a move to `src/core`, then draws what
  comes back. It decides no rule itself.
- **R5 Outside data is untrusted.** Saves, links and pasted codes are checked for size, version and range.
  Unreadable data is set aside and the player is told. It never crashes the game or disappears silently.
- **R6 Nothing leaves the device.** The page contacts no other origin and ships no third-party code.
  *Enforced by a content security policy and a browser test that fails on any other-origin request.*
- **R7 Every asset has a source.** Each image, font, sound and icon has a ledger row: origin, licence, date
  and SHA-256. Nothing is copied from another solitaire product: no art, screen styling, animation, sound
  or text. Help text is written from scratch.
- **R8 Every build is playable.** An increment ends with §6's gates passing and the user having played it.

## 4. Hazards
Cautions, not premises. A plan that depends on one verifies it first.
- **H1** Safari deletes a site's saved data after 7 days without a tap, click or key press there. Apps on
  the Home Screen are exempt (S10). Whether apps added to a Mac's Dock are exempt is UNVERIFIED.
- **H2** An offline copy can keep serving an old version after a release. The plan that adds offline play
  says when a page updates.
- **H3** Playwright's types need `@types/node` and the ESNext library, so browser tests have their own
  tsconfig (S7).
- **H4** Playwright's WebKit is Safari's engine, not Safari on a Mac. Installing the app needs the real
  browser.
- **H5** A draggable image starts the browser's own drag, which ends ours. In WebKit no event says so, and
  the drag never finishes (S14).
- **H6** The content security policy goes in at build time only, so browser tests run against the production
  build, never the development server.

## 5. Trust boundaries

| Surface | Risk | Control |
|---|---|---|
| Typed deal number | any text | at most 32 characters, digits and spaces only, range-checked, never inserted as HTML |
| Saved game and personal bests (build 2) | old, truncated or edited | R5 |
| Deal link parameters (build 2) | anyone can craft one | R5; numbers only, never inserted as HTML |
| Pasted backup code (build 2) | anyone can craft one | R5, with a size cap |
| npm packages | third-party code at build time | exact versions, lockfile, no install scripts, nothing shipped (R6) |
| Downloaded art and fonts | third-party files | scanned for scripts and outside links, hashed, ledger row (R7) |

**Not present:** server, login, other users, uploads, payments, secrets. The host still logs ordinary page
requests.

## 6. Verification
The final run is on this PC, against the production build.

| Gate | Runs when | Method | Pass |
|---|---|---|---|
| G1 Build | every step | `npm run build`: type checks for every tsconfig, then the Vite build | 0 errors |
| G2 Tests | every step | `npm test`: Vitest, including golden deals and games, and a check that random legal play never loses or duplicates a card | all green |
| G3 Browsers | a step touches the page | `npm run test:browsers`: Playwright in Edge, Chrome, Firefox and WebKit | all green, no console errors, no other-origin requests |
| G4 Screens | a step changes what the player sees | screenshots at 1024×576, 1440×810 and 1920×950 into `reports/` | Claude inspects them: every card readable, nothing cut off |
| G5 Size | end of a build | gzip size of every file the first load needs | ≤ 1 MB (build 1: 0.252 MB) |
| G6 Playtest | end of a build | the user plays on this PC | a note in the plan's Implementation record |

## 7. Workload

| Input | Largest | Notes |
|---|---|---|
| Cards in one column | 19 | 6 face down and a 13-card run |
| Moves in one game | 188 in 3,095 won bot games; no natural limit, because recycling is unlimited | capped at 10,000 in effect, `MAX_MOVES` in `src/core/game.ts` |
| Deal numbers | 1 to 999,999,999 | `src/core/shuffle.ts` |
| Typed deal number | 11 characters, `999 999 999` | capped at 32, `MAX_TYPED_LENGTH` in `src/ui/tuning.ts` |
| Card set | 56 files, 584 KB raw, 251 KB zipped | 52 faces are used |
| Windows | 1024×576 to 3840×2000 | smaller ones scale down to about 684×385, then a notice replaces the board |

## 8. What counts as a contract
- **Contracts** change through a plan and an audit: the shuffle and deal numbers, the types and functions
  `src/core` exports, the point values, the saved-game format, settings keys, any link or backup format,
  and the rules in §3.
- **Not contracts:** colours, images, animation timing, wording and layout spacing.

## 9. Settled register
Auditors don't re-flag these. To reopen one, name what has changed. The user approved S1–S6 on 2026-12-18
("your recommendations approved") and S15–S20 on 2026-12-19 ("all recommendation approved except i've
changed my mind about the mobile version. desktop / web app only").

| ID | Entry | Version | Evidence |
|---|---|---|---|
| S1 | A browser game on a static site, in TypeScript, for desktop only. The phone version was dropped on 2026-12-19. | — | Round 1, Q1a, narrowed by round 2 |
| S2 | First version: the full game with drag and tap, undo, resume, personal bests, and auto-finish once the win is certain. No hints, sound, themes or daily deals. | — | Round 1, Q2a |
| S3 | Random deals, each with a number to replay or share. The game doesn't say whether a deal can be won. With every card known, 90.480 ± 0.116% of draw-1 and 81.945 ± 0.084% of draw-3 deals can be, under §1's rules. | — | Round 1, Q3a; Blake and Gent, arXiv 1906.12314v5, Table 3 |
| S4 | Card points only, as in §1. No time bonus. | — | Round 1, Q4a |
| S5 | Kennard's card faces, with our own card back and table. | — | Round 1, Q5a |
| S6 | The house rules in §1. | — | Listed as assumptions in round 1; no objection |
| S7 | The versions in §2 build, test and run together with install scripts disabled. | §2 | `reference/probes/20261218-toolchain.txt` |
| S8 | The card designs are CC0, with no attribution required. The generator's repository is GPLv3, so only files downloaded from the site are used. | 2026-12-18 | `reference/cards/SOURCE.md`, `licence-page-20261218.html` |
| S9 | The medium split-index card set shows rank and suit side by side, so overlapped cards stay readable in a 1024×576 window (cards of 90×126 px). | Edge 159.0.4402.55 | `reference/probes/20261219-board-1024x576.png` |
| S10 | Safari deletes script-writable storage after 7 days without user interaction on the site. Home Screen apps are exempt. | page undated, read 2026-12-18 | https://webkit.org/tracking-prevention/ |
| S11 | Godot isn't used: 4.7 can't export C# projects to the web. Blender may be used to render assets. | Godot 4.7, Blender 5.1.1 | docs.godotengine.org/en/4.7, "C# basics"; user, 2026-12-18: "feel free to use any of my applications" |
| S12 | Offline play needs HTTPS. Amazon S3 website endpoints have none, so S3 alone can't host it. | Edge 159.0.4402.55 | `reference/probes/20261218-https.txt`; AWS docs, "Website endpoints" |
| S13 | The PlayableBoard shuffle gives the same four golden deals in Node, Edge, Chrome, Firefox and WebKit. | §2 | `reference/probes/20261219-browsers.txt` |
| S14 | With `draggable="false"` on the card image, pointer capture delivers a whole drag in all four browsers. Without it the browser's own drag takes over. The policy `default-src 'none'` plus `'self'` sources allows moving cards through `element.style`. | §2 | `reference/probes/20261219-browsers.txt` |
| S15 | Look A, tile: cement-tile table, ochre card backs with the same pattern. The phone halves of the mockups are obsolete. | — | Round 2, Q1a; `reference/looks/look-a-tile.jpg`, `back-a-tile.svg`, `render_table.py` |
| S16 | Side layout: stock, waste and stats on the left, foundations down the right. | — | Round 2, Q2a |
| S17 | One tap moves a card to its best legal place; dragging chooses the place. In simulated play about 95% of movable cards had one legal place. | — | Round 2, Q3a; `reference/probes/20261218-one-tap.txt` |
| S18 | Only wins on new random deals count as personal bests. Restarted, numbered and linked deals don't. | — | Round 2, Q4a |
| S19 | The game can be installed and played offline, with a backup code for saves. | — | Round 2, Q5a. Its main reason was iPhone data loss, which no longer applies (O10). |
| S20 | The first version has deal links and optional four-colour suits. | — | Round 2, Q6a |
| S21 | The page needs an icon link. Without one Edge, Chrome and Firefox request `/favicon.ico`, and in Edge and Chrome the 404 is a console error. `cards/back.svg` works under the page policy. | §2, headless | `reference/probes/20261219-audit/log.txt` |
| S22 | Cards in motion are raised by a `z-index` written on each card: a class loses to the inline value, and `!important` loses a run's own order. Glides end on a timer, because a replaced glide's `transitioncancel` arrives after the new one starts. | §2 | same file |
| S23 | Releasing pointer capture mid-press needs `mousedown`'s default action prevented on the board. Otherwise text gets selected, and the next press in Edge and Chrome is lost to dragging it. | §2 | same file |
| S24 | The shuffle as built in `src/core/shuffle.ts` gives the four golden deals, and `src/core` replays the golden games and finishes exactly. It freezes at the first release (R3). | Node 24.14.0 | `tests/fixtures/golden-games.json`, `reports/playable-board/g2-tests.log` |
| S25 | Vitest has to start from the folder's real path, through `npm test`. Started from a lower-case drive letter (`d:\`) it loads itself twice and no test registers. | Vitest 5.1.2 | `tools/unit-tests.mjs`; PlayableBoard §18 |
| S26 | The project is feature complete for now with build 1. Builds 2 and 3 are on hold, so what S2, S15 and S18–S20 promise beyond build 1 isn't built. They still hold if work resumes. | — | User, 2026-12-19: "project is feature complete for now" |

## 10. Open items

| ID | Item | Settled by |
|---|---|---|
| O8 | Where it is hosted | before build 2's plan |
| O9 | Public name, with a trademark search | before release |
| O10 | Whether S19 is still worth its cost on desktop only | the user, before build 2's plan; kept until then |
