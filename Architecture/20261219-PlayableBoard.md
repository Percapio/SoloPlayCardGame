# Playable board (build 1 of 3)

| | |
|---|---|
| **Status** | Closed. Audited and ruled on (§17), built and verified 2026-12-19 (§18). The user's playtest passed the same day (AC6). |
| **Builds on** | `Architecture/PROJECT.md` v0.2. There is no earlier plan and no product code yet. |
| **Evidence** | Paths starting with `ref:` are under `Architecture/reference/` |

## 1. Scope

This build delivers a complete game of Klondike in a desktop browser: numbered deals, draw one or three,
moving cards by tap or drag, undo, points, moves and time, a Finish button, and a win panel.

| Later build | Holds |
|---|---|
| 2 | resume after closing, personal bests, deal links, installing, offline play, backup code |
| 3 | the rendered tile table, fonts, deal, flip and win animation, app icon, four-colour suits |

Out of scope here: anything in that table, sound, hints, keyboard play beyond undo, and telling the player
that a game can't be won. Until build 2, reloading or closing the page loses the game.

## 2. Decisions

D1–D5 are the user's, from the question rounds of 2026-12-18 and 2026-12-19. The rest are this plan's.

| ID | Decision | Reason or cost |
|---|---|---|
| D1 | Desktop browsers only. No phone or tablet layout. | User |
| D2 | Look A, tile. This build uses its card back on a plain background colour (`#3f6a73`). | User; the rendered table is build 3 |
| D3 | Side layout: stock, waste, stats and buttons on the left, foundations down the right. | User |
| D4 | A tap moves a card to its best legal place. A drag lets the player choose the place. | User; about 95% of movable cards have one legal place (`ref:probes/20261218-one-tap.txt`) |
| D5 | House rules and points as in PROJECT.md §1. | User |
| D6 | The page opens straight on a new random deal, draw one. | Draw one is the default (PROJECT.md §1); no start screen to click through |
| D7 | "Best place" means the foundation if the card fits it, otherwise the column with the fewest face-down cards, otherwise the leftmost. | Building on a column buries it, so bury the one with the least left to uncover |
| D8 | Tapping a foundation card does nothing. Taking one back needs a drag. | A take-back costs 15 points, too much for a stray click |
| D9 | After a tap moves a card, another press within 300 ms and 10 px is ignored, except on the stock. | A habitual double-click would also move the card underneath |
| D10 | A game is its deal number, draw mode and list of moves. Undo drops the last move and replays the rest. | Build 2 can save that list, and a damaged save can't produce an illegal position. Cost: one replay per undo, 1.1 ms at the cap (P7) |
| D11 | At most 10,000 moves in effect per game. | 53 times the longest won bot game (P8). At the cap a move is refused with a notice; undo or a new game clears it |
| D12 | A won game is final: no more moves and no undo. | Build 2 records each win once |
| D13 | Finishing is a button, not automatic. It appears when no column has a face-down card and §6.4's strategy reaches a win. | The player may still want the 5 points for moving waste cards to columns |
| D14 | The score may go below zero. | Only take-backs do it, and a floor at zero would hide their cost |
| D15 | One number, the card height, sets the whole layout. No column is ever squeezed. | The longest possible column always fits (P10) |
| D16 | Windows from 1024×576 are supported. Smaller ones scale down, and below a card height of 84 px a notice replaces the board. | A phone held upright gets the notice |
| D17 | No UI framework and no runtime packages. | The page is 52 positioned cards, a stats rail and two dialogs; R6 |
| D18 | Restart this deal and Replay this deal keep the running game's draw mode, whatever the New game dialog shows. | They play the same game again. Cost: the same deal in the other mode needs its number typed in |

## 3. Premises

| ID | Premise | Version | Evidence |
|---|---|---|---|
| P1 | The §6.1 shuffle is even. Over 1,000,000 deals the position-by-card chi-square is 2,695 on 2,601 degrees of freedom (z 1.30), and no two deals share their first nine cards. Neighbouring numbers are unrelated: 0.99943 ± 0.00041 cards in the same place over 6,000,000 pairs, where 1 is expected. | Node 24.14.0 | `ref:probes/20261219-rules/log.txt` |
| P2 | The shuffle gives the same deals in Node, Edge, Chrome, Firefox and WebKit. | PROJECT.md §2 | `ref:probes/20261219-browsers.txt` |
| P3 | With `draggable="false"` on the image and pointer capture on the board, all four browsers deliver down, moves, up, then `lostpointercapture`. Without it the browser's own drag takes over, and WebKit then sends neither `pointercancel` nor `pointerup`. After Escape releases the capture, the later `pointerup` still arrives. | PROJECT.md §2 | `ref:probes/20261219-browsers.txt` |
| P4 | Under a policy of `default-src 'none'` plus `'self'` sources, moving cards through `element.style` works, an injected inline script is blocked and so is a request to another origin. A Vite plugin with `apply: 'build'` puts the policy into the built page. | PROJECT.md §2 | same file |
| P5 | While a `<dialog>` opened with `showModal()` is up, the board behind it gets no pointer events. | PROJECT.md §2 | same file |
| P6 | Compiling `src/core` with `lib: ["ES2022"]` and `types: []` rejects DOM use. | TypeScript 7.1.2 | `ref:probes/20261219-browsers.txt`, last section |
| P7 | Replaying 10,000 stock turns from the deal takes 1.1 ms. | Node 24.14.0 | `ref:probes/20261219-rules/log.txt` |
| P8 | The longest of 3,095 won bot games had 188 moves. | — | same file |
| P9 | §6.4's finishing strategy reached a win in all 2,569 draw-one games and 532 of 624 draw-three games that had no face-down card left. The longest finish was 88 moves, 44 of them stock turns. | — | same file |
| P10 | With §7.1's proportions the longest possible column needs 4.52 card heights. The foundations rail, which sets the scale, needs 4.58. | — | same file, `layout-check.mjs` |
| P11 | Overlapped cards are readable at 1024×576. | Edge 159.0.4402.55 | `ref:probes/20261219-board-1024x576.png` |
| P12 | The rail's eight rows fit its box at 1024×576 and at 684×385, with text of 0.095 card heights in the system font and the longest values (999999999, 10:02:33, 12345, −12345). At 0.105 the deal number runs into its label. | PROJECT.md §2 | `ref:probes/20261219-audit/log.txt`, `rail.png` |
| P13 | With `cards/back.svg` as the page icon under §7.8's policy, no browser asks for a missing file or logs an error. With no icon, Edge, Chrome and Firefox request `/favicon.ico`, and in Edge and Chrome the 404 is a console error. WebKit requests no icon. | PROJECT.md §2, headless | `ref:probes/20261219-audit/log.txt` |
| P14 | A class can't raise a gliding run properly: its `z-index` loses to the inline one, and with `!important` the run loses its own order. A raised `z-index` written on each card keeps both. | PROJECT.md §2 | same file |
| P15 | When a glide is replaced by another, the old one's `transitioncancel` arrives after the new one has begun. With one 240 ms timer per card instead, a moving card was raised in every frame. | PROJECT.md §2 | same file |
| P16 | If capture is released while the button is still down, the browser starts selecting text. In Edge and Chrome the next press then drags that selection and is lost. Preventing `mousedown`'s default action on the board stops it in all four; `user-select: none` on the board alone doesn't in WebKit. | PROJECT.md §2 | same file |

## 4. Structure

```mermaid
flowchart LR
    subgraph ui["src/ui"]
        pointer["PointerInput"] -- move --> session["GameSession"]
        rail["StatsRail and dialogs"] -- "start, undo, finish" --> session
        session --> clock["GameClock"]
        session -- SessionView --> rail
        session -- SessionView --> layout["board_layout"]
        layout -- BoardLayout --> view["BoardView"]
        layout -- BoardLayout --> pointer
        pointer -- "lift, drag_by, refuse, glide back" --> view
        clock -- "playing time" --> rail
    end
    session -- "play, undo, finishing_moves" --> core["src/core"]
    pointer -- "source_of, legal_moves_from, one_tap_move" --> core
```

| Path | Holds |
|---|---|
| `src/core/cards.ts` | `Suit`, `Rank`, `CardId`, rank, suit and colour of a card |
| `src/core/result.ts` | `Result`, `Optional` |
| `src/core/shuffle.ts` | `shuffled_deck` |
| `src/core/position.ts` | `Position`, `Column`, `deal_position`, `is_won` |
| `src/core/moves.ts` | `Move`, `Source`, legality, effects, `source_of`, `legal_moves_from`, `one_tap_move` |
| `src/core/game.ts` | `Game`, `new_game`, `play`, `undo`, `finishing_moves` |
| `src/core/index.ts` | the only file `src/ui` imports from `src/core` |
| `src/ui/main.ts` | creates one of everything, wires it together, owns page-level listeners |
| `src/ui/tuning.ts` | every constant in §7.1 |
| `src/ui/session.ts`, `clock.ts`, `layout.ts`, `board-view.ts`, `pointer-input.ts`, `stats-rail.ts`, `dialogs.ts`, `notices.ts`, `deal-number.ts` | §7 |
| `public/cards/` | 52 faces and `back.svg` |
| `assets-ledger.json` | one row per file in `public/` (§10) |
| `tests/core/`, `tests/ui/`, `tests/assets.test.ts`, `tests/architecture.test.ts` | Vitest |
| `tests/fixtures/golden-games.json` | copy of `ref:probes/20261219-rules/golden-games.json` |
| `browser-tests/*.pw.ts` | Playwright |

`src/core` imports nothing outside itself. `src/ui` imports `src/core/index.ts` and itself. `src/storage`
starts in build 2.

## 5. Types

Pseudo-code names are snake_case; the TypeScript uses the same words in camelCase, with every field
`readonly`. `Result<T, E>` is either `{ ok: true, value: T }` or `{ ok: false, refusal: E }`.
`Optional<T>` is `T | undefined`.

```
enum Suit: SPADES = 0, HEARTS = 1, DIAMONDS = 2, CLUBS = 3
enum DrawMode: ONE = 1, THREE = 3
type Rank = Integer in 0..12
type CardId = Integer in 0..51
type ColumnIndex = Integer in 0..6
type DealNumber = Integer in 1..999_999_999

record Column:
    face_down: List<CardId>
    face_up: List<CardId>

record Position:
    columns: List<Column>
    stock: List<CardId>
    waste: List<CardId>
    foundations: List<Integer>
    score: Integer

union Move:
    TurnStock
    WasteToFoundation
    WasteToColumn(column: ColumnIndex)
    ColumnToFoundation(column: ColumnIndex)
    ColumnToColumn(from: ColumnIndex, to: ColumnIndex, count: Integer)
    FoundationToColumn(suit: Suit, column: ColumnIndex)

union Source:
    WasteTop
    ColumnRun(column: ColumnIndex, count: Integer)
    FoundationTop(suit: Suit)

record Game:
    deal_number: DealNumber
    draw_mode: DrawMode
    moves: List<Move>
    moves_made: Integer
    position: Position

enum MoveRefusal: GAME_IS_WON, MOVE_LIMIT, ILLEGAL_MOVE
enum UndoRefusal: GAME_IS_WON, NOTHING_TO_UNDO
```

Meaning of the fields:
- A card's rank is `card mod 13` (0 is the Ace, 12 the King) and its suit is `floor(card / 13)`. Hearts and
  diamonds are red.
- Lists run from the bottom of a pile to the top. The last `stock` card is drawn next, the last `waste` and
  `face_up` cards are playable, and the last `face_down` card turns over next.
- `foundations` has four entries, by `Suit`: how many cards are built.
- `moves` holds the moves in effect. `moves_made` also counts undone ones, and is what the player sees.

Invariants of a `Position`:
- **I1** Each of the 52 cards is in exactly one place.
- **I2** Every `face_up` list is a run: each card is one rank below the one before it and of the other colour.
- **I3** A column with face-down cards has at least one face-up card.
- **I4** `Game.position` equals the deal followed by `moves`.

In TypeScript a `Move` is an object with a `kind`: `'turn-stock'`, `'waste-to-foundation'`,
`'waste-to-column'`, `'column-to-foundation'`, `'column-to-column'` or `'foundation-to-column'`, plus the
fields above. The golden file uses this form.

## 6. Contracts: `src/core`

### 6.1 Shuffle and deal

```
# Shuffles the deck for one deal number. Frozen at the first release (R3).
# pre:  deal_number in 1..999_999_999
# post: a permutation of 0..51 whose element 0 is dealt first; the draw mode plays no part;
#       the same number gives the same deck in every engine
function shuffled_deck(deal_number: DealNumber) -> List<CardId>:
    a: UInt32 = 0
    b: UInt32 = deal_number
    c: UInt32 = 0
    counter: UInt32 = 1
    function next_random() -> UInt32:
        drawn: UInt32 = a + b + counter
        previous_c: UInt32 = c
        counter = counter + 1
        a = b XOR (b >> 9)
        b = previous_c + (previous_c << 3)
        c = rotate_left(previous_c, 21) + drawn
        return drawn
    repeat 15 times:
        next_random()
    deck: List<CardId> = [0, 1, ... 51]
    for last in 51 down to 1:
        pick: Integer = floor(next_random() * (last + 1) / 2^32)
        swap(deck[last], deck[pick])
    return deck
```

`UInt32` arithmetic wraps at 2^32 and shifts are unsigned. The product in `pick` stays below 2^38, so a
double holds it exactly. The golden deals define the result, whatever the generator is called.

```
# Deals the columns row by row, as by hand: row r puts one card on each of columns r..6.
# pre:  deal_number in 1..999_999_999
# post: the first card of row r is column r's face-up card and the others lie face down; the stock is
#       the other 24 cards, with deck[28] drawn first; waste and foundations are empty; score is 0
function deal_position(deal_number: DealNumber) -> Position
```

### 6.2 Moves

A card **fits a foundation** when that suit's foundation holds exactly the ranks below it. A card **fits a
column** when the column's last face-up card is one rank higher and of the other colour, or when the column
is empty and the card is a King.

| Move | Legal when | Points |
|---|---|---|
| `TurnStock` | stock or waste has a card | 0 |
| `WasteToFoundation` | the last waste card fits its foundation | +10 |
| `WasteToColumn` | the last waste card fits `column` | +5 |
| `ColumnToFoundation` | the last face-up card of `column` fits its foundation | +10 |
| `ColumnToColumn` | `from` ≠ `to`, 1 ≤ `count` ≤ face-up cards in `from`, and the first of those `count` cards fits `to` | 0 |
| `FoundationToColumn` | that foundation has a card and its top card fits `column` | −15 |

- `TurnStock` with cards in the stock moves the next `min(draw_mode, stock size)` cards to the waste one at a
  time, so the last one drawn is playable. With an empty stock it turns the waste over into the stock, and
  the cards come out again in the same order.
- When a move leaves a column with face-down cards and no face-up card, its last face-down card turns over
  and scores +5.
- A move is illegal when its kind is unknown, or when a column, suit or count isn't a whole number in range.
  Fractions, NaN and text are not whole numbers, even where a comparison would let them through. Nothing
  throws.

### 6.3 Game and undo

```
# Starts a game with no moves.
# pre:  deal_number in range
function new_game(
    deal_number: DealNumber,
    draw_mode: DrawMode
) -> Game

# Makes one move. Accepts any value of type Move, including one from a damaged save whose fields hold
# fractions or text (§6.2).
# post: on success `moves` and `moves_made` grow by one and the position changes as in §6.2;
#       on failure the game is unchanged. Refusals are checked in the order of MoveRefusal.
function play(game: Game, move: Move) -> Result<Game, MoveRefusal>

# Takes back the last move by replaying the others from the deal.
# post: on success the position, score included, is the one before that move, and `moves_made` is
#       unchanged; on failure the game is unchanged
function undo(game: Game) -> Result<Game, UndoRefusal>

# True when all four foundations hold 13 cards.
function is_won(position: Position) -> Boolean
```

`MOVE_LIMIT` applies when `moves` holds `MAX_MOVES` = 10,000 entries. An undo makes room again.

### 6.4 Choosing moves

```
# Finds where a card can be picked up.
# post: WasteTop for the last waste card, ColumnRun with every card from this one down for a face-up
#       column card, FoundationTop for a foundation's top card, and none for any other card
function source_of(position: Position, card: CardId) -> Optional<Source>

# Lists the legal moves of the card or run at a source.
# post: the foundation move first, if legal, then column moves from left to right
function legal_moves_from(position: Position, source: Source) -> List<Move>

# Picks the move a tap makes (D7, D8).
# post: none for FoundationTop and when nothing is legal; a King that is the first card of a column
#       without face-down cards never moves to another empty column
function one_tap_move(position: Position, source: Source) -> Optional<Move>

# Plans a sure win that uses only foundation moves and stock turns (D13).
# post: the whole list of moves that wins, or an empty list when the game is won, a column has a
#       face-down card, or this strategy doesn't reach a win; at most 700 moves
function finishing_moves(position: Position, draw_mode: DrawMode) -> List<Move>:
    if is_won(position) or any column has face-down cards:
        return []
    plan: List<Move> = []
    reached: Position = position
    idle_turns: Integer = 0
    while not is_won(reached):
        raising: Optional<Move> = first legal of ColumnToFoundation(0..6), then WasteToFoundation
        if raising exists:
            idle_turns = 0
            plan.append(raising)
        else:
            undealt: Integer = reached.stock.size + reached.waste.size
            idle_turns = idle_turns + 1
            if undealt == 0 or idle_turns > 2 * (ceil(undealt / draw_mode) + 1):
                return []
            plan.append(TurnStock)
        reached = reached after the last move of plan
    return plan
```

The loop ends because every foundation move raises the count towards 52, and at most two passes of the stock
separate two such moves.

## 7. Contracts: `src/ui`

### 7.1 Constants (`tuning.ts`)

| Name | Value | Unit |
|---|---|---|
| `CARD_ASPECT` | 5 / 7 | card width / height |
| `EDGE_Y`, `PILE_GAP`, `FAN_DOWN`, `FAN_UP` | 0.17, 0.08, 0.11, 0.21 | card heights |
| `EDGE_X`, `RAIL_GAP`, `COLUMN_GAP` | 0.36, 0.42, 0.14 | card widths |
| `RAIL_TEXT` | 0.095 | card heights |
| `MIN_CARD_HEIGHT`, `MAX_CARD_HEIGHT` | 84, 260 | px |
| `DRAG_THRESHOLD` | 6 | px |
| `DOUBLE_TAP_TIME`, `DOUBLE_TAP_DISTANCE` | 300, 10 | ms, px |
| `MIN_OVERLAP` | 0.25 | share of the card's area |
| `SLIDE`, `GLIDE_LIMIT` | 160, 240 | ms |
| `RAISE` | 1,000 | added to `depth`; every `depth` is below it |
| `FINISH_RAISE`, `FINISH_TURN` | 70, 25 | ms per foundation move, per stock turn |
| `CLOCK_TICK`, `MAX_TICK_GAP` | 250, 1,000 | ms |
| `PICTURE_TIMEOUT` | 8,000 | ms |
| `MAX_TYPED_LENGTH` | 32 | characters; the longest real input, `999 999 999`, has 11 |

### 7.2 Layout

```
record Size: width: Number, height: Number
record Rect: x: Number, y: Number, width: Number, height: Number
record CardPlacement: card: CardId, rect: Rect, face_up: Boolean, depth: Integer
record BoardLayout:
    card_height: Number
    cards: List<CardPlacement>
    stock: Rect
    waste: Rect
    columns: List<Rect>
    foundations: List<Rect>
    column_zones: List<Rect>
    stats: Rect
record DropCandidate: move: Move, zone: Rect
enum LayoutRefusal: WINDOW_TOO_SMALL

# Places every card and pile. Pure arithmetic; touches no page element.
# pre:  window sides > 0; position meets I1–I3
# post: 52 placements, all inside the window; fails when the card height would be under MIN_CARD_HEIGHT
function board_layout(
    window: Size,
    position: Position,
    draw_mode: DrawMode
) -> Result<BoardLayout, LayoutRefusal>

# Chooses where a dragged run lands.
# pre:  origin is the rectangle §7.2's last bullet gives for the run's source
# post: the candidate whose zone covers most of the leading card, if that is at least MIN_OVERLAP of the
#       card and more than origin covers; the earlier candidate wins a tie; otherwise none
function drop_move(
    leading_card: Rect,
    origin: Rect,
    candidates: List<DropCandidate>
) -> Optional<Move>
```

- Height in card heights: `rail = 4 + 3 × PILE_GAP + 2 × EDGE_Y` = 4.58.
- Width in card heights: `across = (2 × EDGE_X + 2 + 2 × RAIL_GAP + 7 + 6 × COLUMN_GAP) × CARD_ASPECT` = 8.143.
- `card_height = min(window.height / rail, window.width / across, MAX_CARD_HEIGHT)`.
- The board is centred across the window and starts at its top.

| Pile | Left edge (card widths) | Top (card heights) |
|---|---|---|
| Stock | `EDGE_X` | `EDGE_Y` |
| Waste | `EDGE_X` | `EDGE_Y + 1 + PILE_GAP` |
| Column *k* | `EDGE_X + 1 + RAIL_GAP + k × (1 + COLUMN_GAP)` | `EDGE_Y` |
| Foundation *s* | `EDGE_X + 1 + RAIL_GAP + 7 + 6 × COLUMN_GAP + RAIL_GAP` | `EDGE_Y + s × (1 + PILE_GAP)` |
| Stats | `EDGE_X − 0.05`, 1.1 wide | 2.79 to 4.41 |

- In a column each card sits `FAN_DOWN` below a face-down card and `FAN_UP` below a face-up one.
- In draw three the last three waste cards step down by `FAN_UP`. In draw one only the last one shows. All
  other piled cards sit exactly on their pile.
- `depth` orders cards within and across piles; a lifted run is above everything.
- A column zone is the column's width plus half of `COLUMN_GAP` on each side, from `EDGE_Y` to the bottom of
  the window. A foundation's zone is its own rectangle.
- The `origin` given to `drop_move` is the column's zone for a `ColumnRun`, the foundation's rectangle for a
  `FoundationTop`, and the card's own `CardPlacement.rect` for `WasteTop`, because a fanned waste card sits
  below the waste pile's rectangle.

### 7.3 Board view

```
# Owns the 52 card elements and the empty-pile outlines. Draws exactly what a BoardLayout says.
class BoardView:
    # post: every card is at its placement. With SLIDE, each card drawn anywhere else glides there,
    #       including a dragged card whose placement hasn't changed; with NONE, all are there at once
    function show(layout: BoardLayout, motion: Motion) -> None
    # post: these cards are on top and follow drag_by until the next show
    function lift(cards: List<CardId>) -> None
    function drag_by(dx: Number, dy: Number) -> None
    # post: the card shakes once; nothing else changes
    function refuse(card: CardId) -> None
enum Motion: SLIDE, NONE
```

- The elements are created once and moved with `transform`. Listeners sit on the board, never on a card.
- Each card element holds its rank and suit as text, the face image with `draggable="false"`, and the back.
  The accessible name is "Seven of spades", or "Face-down card" while it is face down.
- While a card is face down its text and face image are hidden, and the back is a plain ochre panel with
  `back.svg` over it. A missing `back.svg` therefore shows a plain back and never the card's identity.
- A card's `z-index` is written on its element: `depth`, plus `RAISE` while it is lifted or gliding. A raised
  run is above every resting card and keeps its own order (P14).
- Each card has one glide timer. A glide starts or restarts it; after `GLIDE_LIMIT` it lowers the card and
  removes the class that holds the transition. `show` with `NONE` clears it, and a `show` that doesn't move
  the card leaves it running, so one finishing move doesn't lower the card before it. No transition event is
  used, because a replaced glide's event would end the new one (P15).
- When the system asks for reduced motion, `SLIDE` acts as `NONE` and `refuse` outlines the card instead.

| Drawing | Motion |
|---|---|
| First appearance, new game, resize, redraw after an illegal move or an error | `NONE` |
| Move, undo, Finish, finishing move, cards going back after a drag | `SLIDE` |

A new game never slides: a card seen gliding from its old place to a face-down one would give itself away.

### 7.4 Pointer input

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Pressed: primary press on the stock or on a card with a source
    Pressed --> Idle: release, a tap
    Pressed --> Dragging: moved DRAG_THRESHOLD, not on the stock
    Dragging --> Idle: release, a drop
    Pressed --> Idle: interrupted
    Dragging --> Idle: interrupted
```

- The board takes pointer capture on press and ignores every pointer but that one until Idle. Every way back to
  Idle releases the capture if the board still has it. Non-primary buttons and pointers never start a press.
- The source comes from `source_of` at press time. Cards without one don't react.
- **Tap:** on the stock, submit `TurnStock` if the release is still over it. On a card, submit `one_tap_move`,
  or call `refuse` when there is none. On a foundation card, do nothing.
- **Drag:** lift the run, then on release build candidates from `legal_moves_from` and ask `drop_move`. Without
  a move the cards glide back.
- **Interrupted** means any of: Escape, `pointercancel`, `lostpointercapture`, window blur, page hidden, window
  resize, a change of the session, a dialog opening, or an unexpected error. The cards glide back and no move
  is made.
- The controller returns to Idle *before* it submits a move, so its own move doesn't count as an interruption.
- The board always prevents the default action of `mousedown`, so a press never selects text (P16), and of
  `dragstart`, in case an image is draggable after all (P3).
- D9's guard starts when `one_tap_move`'s move succeeds, at the time and place of that tap's `pointerup`. The
  next `pointerdown` is compared with them. Turning the stock never starts the guard, and a press on the stock
  is never ignored.

### 7.5 Session

```
enum Phase: PLAYING, FINISHING, WON
enum SessionChange: NEW_GAME, MOVE, UNDO, FINISH
record SessionView:
    game: Game
    phase: Phase
    can_undo: Boolean
    can_finish: Boolean
type SessionRefusal = MoveRefusal | UndoRefusal | NOT_PLAYING | FINISH_NOT_OFFERED

# The only holder of the current game.
class GameSession:
    # Begins a game and abandons the current one.
    # pre:  deal_number in range
    # post: the finishing timer is cleared first; phase PLAYING; clock at zero, not running
    function start(deal_number: DealNumber, draw_mode: DrawMode) -> None

    # Makes one move for the player.
    # post: on success the clock is running, or stopped if the move won; on failure nothing changes
    function submit(move: Move) -> Result<None, SessionRefusal>

    function undo() -> Result<None, SessionRefusal>

    # Plays the finishing moves one by one on a timer.
    # post: phase FINISHING until the last move, then WON
    function finish() -> Result<None, SessionRefusal>

    # Ends a finish after an unexpected error (§9.8).
    # post: in FINISHING the timer is cleared and the phase is PLAYING; in any other phase nothing
    #       changes. No listener runs: the caller redraws.
    function stop_finishing() -> None

    function view() -> SessionView

    # post: the listener runs exactly once after each successful start, submit, undo, finish and
    #       finishing move, when that change is complete. A move that also wins is one change.
    #       A finishing move is reported as MOVE, and FINISH is the press of the button itself.
    function on_change(listener: (view: SessionView, change: SessionChange) -> None) -> None
```

- `submit`, `undo` and `finish` fail with `NOT_PLAYING` in any phase but PLAYING. In PLAYING, `finish` fails with
  `FINISH_NOT_OFFERED` when `can_finish` is false.
- `can_undo` is true in PLAYING when `moves` isn't empty.
- `can_finish` is true in PLAYING when `finishing_moves` returns at least one move, and those moves added to the
  ones in `moves` come to `MAX_MOVES` or fewer.
- Each finishing move goes through `play`, so it scores and counts like any other. Only a bug can make one
  illegal; the timer step then throws, and §9.8 ends the finish.

### 7.6 Clock

```
type Milliseconds = Number, fractions allowed

# Counts playing time: the time during which it is both running and visible. The time source is passed
# in, so tests control it. "The current span" is the time since the last tick, or since counting began
# if that is later; at most MAX_TICK_GAP of it counts.
class GameClock:
    constructor(now: () -> Milliseconds)
    # post: running. Counting begins now if visible; a clock that was already running is unchanged
    function start() -> None
    # post: the current span is added, then counting ends
    function stop() -> None
    # post: not running, playing time zero
    function reset() -> None
    # post: false adds the current span, then pauses; true resumes counting from now, so no paused time
    #       is ever added. Repeating the same value changes nothing
    function set_visible(visible: Boolean) -> None
    # post: while running and visible, the current span is added; returns the whole playing time
    function tick() -> Milliseconds
    # post: returns the whole playing time as last added up; changes nothing
    function elapsed() -> Milliseconds
```

- The first successful move starts the clock. A win stops it.
- It pauses while the page is hidden or the window is too small: `main.ts` passes `set_visible` true only when
  neither holds. `MAX_TICK_GAP` keeps a sleeping PC from adding hours.
- `main.ts` ticks it every `CLOCK_TICK` for the life of the page, and only the time text changes. The time text
  is also written from `elapsed()` after every session change, so the rail and the win panel always agree.
  Times show as `4:12`, and from one hour as `1:02:33`.

### 7.7 Stats rail, dialogs and notices

- **Rail:** eight equal rows in the Stats rectangle, with text `RAIL_TEXT` high (P12): deal number, draw mode,
  time, moves, points, Undo (disabled while `can_undo` is false), New game, and Finish (only while `can_finish`;
  otherwise its row is empty). Ctrl+Z, or ⌘Z on a Mac, also undoes, unless a dialog is open or a card is pressed
  or dragged.
- **New game dialog:** draw one or three (starts on the current choice); a random deal (default) or a typed deal
  number; Start, Restart this deal, and Cancel; and the line "Card faces by Adrian Kennard, CC0". Focusing the
  number field chooses the typed deal. While that is chosen, Start is disabled unless the number is valid. The
  restart button names the mode it keeps (D18): "Restart this deal (draw three)".
- **Win panel:** time, moves and points; New random deal, Replay this deal, Close. Both new games keep the draw
  mode. The panel opens once per win. If another dialog is open it waits for that one to close, and a new game
  cancels it.
- A button that starts a game calls `GameSession.start` first and closes its dialog second, so a waiting win panel
  is cancelled before the close could open it.
- The dialogs use buttons, not a `<form>`, so the policy's `form-action` never applies.

```
# Reads a typed deal number.
# post: digits with optional spaces, in range; anything else is none. Text longer than MAX_TYPED_LENGTH is
#       none without being read. The field itself sets no length limit, because a long paste cut short
#       could leave a different, valid number
function parse_deal_number(typed: Text) -> Optional<DealNumber>

# Picks a deal number at random from the browser's cryptographic source.
# post: 1 + floor(r / 2^53 * 999_999_999) for a 53-bit random r, so every number in range is equally
#       likely to within one part in a million
function random_deal_number() -> DealNumber
```

| Notice | Text | Goes away when |
|---|---|---|
| `PICTURES_MISSING` | Some card pictures didn't load. The cards still work. Reload the page to try again. | closed, or every picture arrives |
| `MOVE_LIMIT` | This game has reached 10,000 moves. Undo a move or start a new game. | undo, new game |
| `UNEXPECTED_ERROR` | Something went wrong. Undo your last move or start a new game. | closed, undo, new game |
| `WINDOW_TOO_SMALL` | This game needs a larger window, at least 1024 × 576. | the window is large enough |

### 7.8 Page shell

- Policy, added by a Vite plugin with `apply: 'build'`: `default-src 'none'; script-src 'self';
  style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'`.
- Vite: `base: './'`, so the site works from any folder, and `assetsInlineLimit: 0`, so no image becomes a
  `data:` address. The page icon is `cards/back.svg`; without one, three of the four browsers request a missing
  file (P13).
- Text uses the system font until build 3.
- The pictures are settled once each has loaded or failed, or `PICTURE_TIMEOUT` has passed, and stay settled. The
  board shows only while they are settled and `board_layout` succeeds. `main.ts` checks both whenever either
  changes, so neither a resize nor the last picture can show it early. `WINDOW_TOO_SMALL` shows whenever the
  layout fails, settled or not.
- A picture that fails is hidden, which uncovers a face-up card's text or a face-down card's plain back. One that
  arrives late covers it again.

## 8. Failure handling

| Failure | What happens |
|---|---|
| A move is refused as illegal (a stale event or a bug) | The board is drawn again from the session. Nothing is counted. |
| A move at the cap | `MOVE_LIMIT` shows. The game is unchanged. |
| A face picture is missing or late | That card shows its text, the others are normal, and `PICTURES_MISSING` shows. |
| The back picture is missing or late | Face-down cards are plain ochre and give nothing away. `PICTURES_MISSING` shows. |
| A drag is interrupted | The cards glide back. No move. |
| The window is too small | The notice replaces the board and the clock pauses. The game is kept. |
| An uncaught error or rejected promise | A finish stops, `UNEXPECTED_ERROR` shows, the error goes to the console, and the board is drawn again from the session (§9.8). If that fails too, the board stays as it is. |
| The page is hidden or the PC sleeps | The clock pauses, and a drag is interrupted. |
| The page is reloaded or closed | The game is lost until build 2. |

Nothing is retried: the page makes no request after it has loaded its own files.

## 9. Order of events

1. **A successful move:** `play`; start the clock if this is the first move; on a win, stop it; work out
   `can_finish`; then notify once. `main.ts` then interrupts any press, computes the layout, draws the board and
   updates the rail, in that order.
2. **New game during a finish:** `start` clears the timer before anything else, so no old move reaches the new
   game. Each timer step plays one move, then sets the next timer.
3. **A finish that wins behind an open dialog:** the win panel waits. Cancel lets it open; Start and Restart
   cancel it, because they start the game before they close the dialog (§7.7).
4. **Finish or New game by keyboard during a drag:** the session change or the dialog interrupts the drag first.
5. **Resize:** interrupt any press, then draw with `NONE`.
6. **Escape with a dialog open** closes the dialog. No drag can be active, because opening one interrupts it.
7. **Press and session change:** a source found at press time is never used after a change, because the change
   ends the press.
8. **An uncaught error or rejected promise:** `stop_finishing`; show `UNEXPECTED_ERROR`; then, inside one
   `try`/`catch`, interrupt any press, compute the layout, draw with `NONE` and update the rail. A failure in there
   goes to the console and isn't retried. Nothing in the handler can throw outside the `try`, so it can't start
   itself again.

## 10. Assets

- Extract the 52 faces from `ref:cards/deck-split-medium.zip` to `public/cards/`, unchanged: `AS.svg`, `TH.svg`
  and so on. Leave out the jokers and blank backs. Copy `ref:looks/back-a-tile.svg` to `public/cards/back.svg`.
- `assets-ledger.json` holds one row per file in `public/`: `path`, `origin`, `licence`, `date`, `sha256`.
- `tests/assets.test.ts` fails on a file without a row, a row without a file, a wrong hash, or an SVG with a
  script, an event attribute, `foreignObject`, a DOCTYPE or ENTITY, `@import`, a `data:` address, or a link or
  `url(...)` whose target doesn't start with `#`.

## 11. Steps

Each step ends with the gates it triggers (PROJECT.md §6).

1. **Skeleton.** `git init`; ignore `node_modules`, `dist` and `test-results`. Package files with the §2 versions,
   `.npmrc` with `ignore-scripts=true` and `save-exact=true`. One tsconfig each for core (P6), page, unit tests
   and browser tests (H3). Vite, Vitest and Playwright configurations, assets and ledger. Then
   `npx playwright install firefox webkit`, which downloads both browsers to the user's profile folder.
   Scripts: `npm run build` (type-checks all four tsconfigs, then runs the Vite build), `npm test`,
   `npm run test:browsers`. The shared browser fixture and B0 on the bare page, so G3 runs from this step on.
2. **`src/core`** with T1–T8.
3. **Layout, board view and rail** with T9, T10, B0 on the dealt board, B12 and the screenshots.
4. **Session, clock, input and dialogs** with T11–T14 and B1–B6, B8.
5. **Finish, win, notices and failure paths** with B7, B9–B11, B13. Then every gate once more, and the PROJECT.md
   edits in §15.

## 12. Tests

**Unit (Vitest, Node).** The golden file came from a separate prototype (`ref:probes/20261219-rules/core.mjs`),
so agreement is a real check, not a copy. Its SHA-256 is
`ac7733fe0e34919a20614a676ad51285cb7ef59315988300eca63d663e0560ae`.

| ID | Checks |
|---|---|
| T1 | `shuffled_deck` matches the four golden deals |
| T2 | Replaying the four golden games gives their `end`, `score` and `won` |
| T3 | 2,000 seeded random games of up to 300 legal moves keep I1–I4 after every move, use every kind of move, and replay to the same position |
| T4 | Every refusal: each kind of move when illegal and out of range, at `MAX_MOVES`, and after a win; every numeric field as 1.5, NaN, Infinity, −1 and the text "1", and an unknown kind; `undo` with no moves and after a win |
| T5 | Undoing a golden game to the start passes through every earlier position; `moves_made` doesn't change; one undo at `MAX_MOVES` takes under 50 ms |
| T6 | `source_of` for every place a card can be; `one_tap_move` prefers the foundation, then fewest face-down, then leftmost, and gives none for a foundation card and a pointless King move |
| T7 | `finishing_moves` matches the three golden `finishes`, including the draw-three case with no finish |
| T8 | `src/core` imports nothing outside itself and uses none of `Math.random`, `Date`, `performance`, `crypto`, `fetch` or `localStorage`; every import in `src/ui` resolves inside `src/ui` or to `src/core/index.ts`, so no package can be shipped |
| T9 | `board_layout` at 1024×576, 1280×585, 1366×625, 1440×810, 1920×950, 2560×1300 and 3840×2000, with a 19-card column in each place and three fanned waste cards: 52 placements inside the window, no pile over another or over the stats; `WINDOW_TOO_SMALL` at 680×384 |
| T10 | `drop_move`: most overlap wins, origin wins when it covers more, under `MIN_OVERLAP` gives none, ties go to the earlier candidate |
| T11 | Clock: starts at zero; counts up to the moment of a pause or stop and nothing during it, over several pauses; adds at most 1 s for a long gap; `elapsed` changes nothing |
| T12 | Session: one notification per change, with the right `SessionChange`; `submit`, `undo` and `finish` refused in FINISHING and WON; `can_undo` false in both; `can_finish` false on a new deal, true when the finish ends exactly at `MAX_MOVES` and false one move over; `start` and `stop_finishing` during a finish stop it |
| T13 | Assets and ledger (§10) |
| T14 | `parse_deal_number`: spaces, zero, ten digits, letters, signs, empty text, a valid number padded to 32 and to 33 characters; `random_deal_number` stays in range at both ends of its source |

**Browser (Playwright: Edge, Chrome, Firefox, WebKit; production build; 1440×810).** A shared fixture fails any
test that sees a console error, a page error, a policy violation or a request to another origin.

| ID | Checks |
|---|---|
| B0 | The page opens with nothing missing and no error. From step 3: 52 cards, seven of them face up, every picture loaded |
| B1 | Deal 123456789, typed in: the seven face-up cards and the rail match core |
| B2 | Golden game 13202 (draw one) by mouse, dragging every card move: the win panel shows 96 moves and 670 points |
| B3 | Golden game 1359 (draw three) the same way: 83 moves and 685 points |
| B4 | Taps: a card moves; a card with no place is refused and nothing is counted; a foundation card stays; a double-click moves one card; a double-click on the stock turns it twice |
| B5 | Drags that make no move: onto nothing, an illegal column, its own column, Escape, right button, window blur. A drop across two columns goes to the legal one it covers. After Escape with the button still down, the next drag works |
| B6 | Undo by button and Ctrl+Z; ignored while a dialog is open and during a drag |
| B7 | Golden game 13202 up to the first offered finish, then Finish: it wins, and the rail and the win panel show the same time; New game during a finish stops it. When it wins behind the New game dialog, Cancel opens the win panel, and Start doesn't |
| B8 | New game dialog: invalid numbers can't start; typing chooses the typed deal; draw mode; restart keeps the running mode when the other is selected; Cancel changes nothing |
| B9 | With `QS.svg` blocked, that card shows its text and the notice, and the game plays on. With `back.svg` blocked, no face-down card shows a rank or suit. With a picture held back, a resize doesn't show the board early. This test alone allows the console error for the blocked file |
| B10 | At 600×380 the notice shows, also when the page opens at that size; back at full size the same game is there |
| B11 | With reduced motion, no card glides |
| B12 | At 1024×576 and 684×385 with deal 999999999, no rail row is wider or taller than its box |
| B13 | An uncaught error that the test raises in the page during a finish stops the finish and shows the notice; Undo works and clears it. This test alone allows that error |

## 13. Acceptance criteria

All on this PC, against the production build. Evidence goes to `reports/playable-board/`.

| ID | Method | Pass | Evidence |
|---|---|---|---|
| AC1 | `npm run build`: type checks for all four tsconfigs, then the Vite build | exit 0, no type errors | `g1-build.log` |
| AC2 | `npm test` | T1–T14 green | `g2-tests.log` |
| AC3 | `npm run test:browsers` | B0–B13 green in all four browsers, versions printed | `g3-browsers.log` |
| AC4 | Screenshots in Edge at 1024×576, 1440×810 and 1920×950: deal 999999999, golden game 1359 after 40 moves, golden game 13202 after 70 moves with Finish offered, the New game dialog, the win panel | Claude inspects all fifteen: every rank and suit readable, nothing cut off or overlapping the stats | `screens/*.png` |
| AC5 | Sum of the gzip sizes of every file in `dist/` | ≤ 1 MB | `g5-size.txt` |
| AC6 | The user plays one game in each draw mode | a playtest note; anything that felt wrong is listed | §18 |

## 14. Changed symbols and departures

None. This is the first code in the project, and there is no closed plan to depart from.

## 15. PROJECT.md edits when this is built

- §2: add Firefox and WebKit to the tested browsers with the versions AC3 prints.
- §5: the 32-character cap on a typed deal number. §7: the same cap, `MAX_MOVES`, the deal-number range and the
  window sizes as built.
- §9: a Settled entry for the shuffle as built, with the golden file. G5's measured size.

## 16. Assumptions

- English only. Windows is the only system tested; WebKit stands in for Safari on a Mac.
- Touch screens on laptops send the same pointer events, but they are not tested or promised here.
- Wording in §7.7 can change without a plan (PROJECT.md §8).
- P12 holds for the system font. Build 3 brings its own fonts, so it has to repeat that check.

## 17. Audit disposition

Audit: `Architecture/20261219-PlayableBoardAudit.md` (Antigravity / Gemini Carbon, rules 2026-12-18). Ruled on
2026-12-19. All 30 findings are sound: 26 accepted, 4 accepted with a different fix, none rejected or declined.
Every quote is in the plan. Two citations are one line off (10.1: G3 is `PROJECT.md:123`; 10.3: G1 is
`PROJECT.md:121`), and both claims hold.

`log` is `ref:probes/20261219-audit/log.txt`, the probe run for this disposition on the versions in PROJECT.md §2.
Severities are the auditor's unless a change is shown.

| ID | Severity | Verdict | Evidence | Change |
|---|---|---|---|---|
| 1.1 | Minor | Accept | `Milliseconds` was defined nowhere | Defined in §7.6; fractions allowed |
| 2.1 | Critical | Accept | Reproduced on deal 1: `count` 1.5 leaves 51 cards (`log:6`). The same gap with a column index as text makes 53 (`log:7`). Nothing in this build can send such a move, but `play` promises to survive a damaged save and build 2 relies on that. | §6.2, §6.3, T4. Covers text and unknown kinds too |
| 2.2 | Major | Accept | An empty list does fit under the cap, and a new deal gives one (`log:13`). D13 had the right rule; §7.5 didn't. | §7.5, T12 |
| 2.3 | Major | Accept | §7.3 put the text in every card, and §7.8 uncovered it when a picture failed | §7.3, §7.8, §8, B9 |
| 2.4 | Major | Accept | The old contract counted up to 1 s of each pause and dropped up to 250 ms before it | §7.6 contracts, T11. Also: the two reasons to pause are combined, so one ending can't resume the clock during the other |
| 2.5 | Major | Accept | §8 named no way out of FINISHING | `stop_finishing` in §7.5; §8, §9.8, B13. An illegal finishing move now takes the same route |
| 2.6 | Major | Accept | Worse than reported: each element is one card for good (§7.3), so sliding into a new deal would show where face-up cards went face down | Motion table in §7.3, `SessionChange` in §7.5 |
| 2.7 | Minor | Accept | §7.5 named only `submit` and `undo` | §7.5, T12 |
| 3.1 | Major | Accept | §7.3 compared placements, and a returning card's placement hasn't changed | §7.3: a card glides if it is drawn anywhere but its placement |
| 3.2 | Major | Accept | `can_undo` was never defined, and §7.7's rule left Undo enabled in FINISHING and WON | §7.5, §7.7, T12 |
| 3.3 | Major | Accept | §7.7, same table row | §7.7, B13 |
| 3.4 | Minor | Accept | §7.3, §7.4 and §7.7 use both links | Two edges in §4 |
| 4.1 | Major → Minor | Accept | "Only the time text changes" already implied a total, and the next 250 ms tick corrected the rail | §7.6: `tick` returns the total, `elapsed` added, time text written after every change; B7 |
| 4.2 | Major | Accept | Both readings were open and start different games | D18, §7.7, B8 |
| 4.3 | Minor | Accept | §7.4 named no starting moment | §7.4 |
| 4.4 | Minor | Accept | Two fan steps of 0.21 leave the pile's rectangle covering 58% of the third waste card | §7.2 |
| 4.5 | Minor | Accept | D11 allows 10,000 moves in effect | §7.5, T12 |
| 5.1 | Major | Accept | Probed: all eight rows fit in all four browsers at both sizes with text of 0.095 card heights (`log:71`, `log:74`, `log:225`). 0.105 is too large (`log:69`). Deal 1359 still has 4 face-down cards after 40 moves (`log:8`). | P12, `RAIL_TEXT`, §7.7, B12, a fifth AC4 screen |
| 5.2 | Major | Accept | Probed: the claim holds for Edge, Chrome and Firefox, and the icon causes no error in any browser (`log:32`, `log:33`, `log:181`) | P13; the design is unchanged |
| 5.3 | Major | Accept | Probed: a class loses to the inline `z-index`, and `!important` loses the run's order, in all four (`log:34`, `log:35`, `log:183`, `log:184`) | P14, `RAISE`; §7.3 writes a raised `z-index` per card (`log:36`, `log:185`) |
| 6.1 | Major | Accept, different fix | The stale timer is real. So is the stale event: it arrives after the new glide starts (`log:37`, `log:186`). But it doesn't say which glide it belongs to, so a generation counter can't filter it. | P15; §7.3 drops transition events for one timer per card (`log:38`, `log:187`). This also fixes a fault the audit missed: each finishing move, 70 ms apart, would have lowered the card before it |
| 6.2 | Major → Minor | Accept, different fix | Probed: letting go of the button ends a kept capture, and the next click works in all four (`log:41-45`, `log:190-194`). Releasing it early, as asked, is right, but alone it made Edge and Chrome lose the next press to a text drag (`log:49`). | P16; §7.4 releases the capture and prevents `mousedown`'s default action (`log:63-67`); B5 |
| 6.3 | Major | Accept, different fix | §8 fixed no order and caught nothing | §9.8: notice first, then everything that can throw inside one `try`/`catch`. That leaves nothing to re-enter, so there is no extra flag |
| 7.1 | Major → Minor | Accept, different fix | Not a hang: 10 million characters take about 0.1 s (`log:15`). A limit is still right. | 32 characters, checked in `parse_deal_number` only. A limit on the field would cut a long paste into a different, valid number. T14 |
| 9.3 | Minor | Accept | `back-a-tile.svg` uses `url(#c)`; none of the 52 faces uses `url(...)` | §10 |
| 10.1 | Major | Accept | The skeleton touches the page too, so G3 applies from step 1. Playwright exits 1 with no tests (`log:19-20`). | B0 in steps 1 and 3 |
| 10.2 | Minor | Accept | T8 checked only imports of core | T8 |
| 10.3 | Minor | Accept | `PROJECT.md:121` | §11, AC1 |
| 11.1 | Major | Accept | §7.7 and §9.3 fixed no order | §7.7, §9.3, B7 |
| 11.2 | Major | Accept | §7.8 and §9.5 each allowed drawing without the other's condition | §7.8, B9, B10 |

## 18. Implementation record

Built 2026-12-19, steps 1 to 5.

### Results

| ID | Result | Evidence in `reports/playable-board/` |
|---|---|---|
| AC1 | Pass. Four type checks and the Vite build, exit 0 | `g1-build.log` |
| AC2 | Pass. 218 tests, T1–T14 | `g2-tests.log` |
| AC3 | Pass. 139 tests, B0–B13 in Edge 159.0.4402.55, Chrome 159.0.8154.108, Firefox 162.0.1 and WebKit 27.2. The 9 skipped are AC4's screenshots, taken in Edge only. Run twice more without AC4: 272 of 272 | `g3-browsers.log` |
| AC4 | Pass. Claude looked at all fifteen: every rank and suit readable, nothing cut off, nothing over the stats. The New game dialog was widened afterwards, retaken and looked at again | `screens/` |
| AC5 | Pass. 251,666 bytes for 56 files, 0.252 MB | `g5-size.txt` |
| AC6 | Pass. The user, 2026-12-19: "tested and runs well". Nothing was listed as feeling wrong | — |

Also measured, outside the plan's tests: 10,000 stock turns on the real page in Edge. The next turn was refused with the
`MOVE_LIMIT` notice, an undo took 2.3 ms and cleared it, and play went on.

### Departures

| Plan | Built | Why |
|---|---|---|
| §11: every step ends with its gates | Step 3 ended with the build, its unit tests and a look at two sizes in Edge. The page code of steps 4 and 5 was then written together. B0–B6, B8 and B12 ran first, with B8 failing on a real fault (below); B7, B9–B11, B13 and the screenshots ran after that | The browser tests start a numbered deal through step 4's dialog, and `main.ts` joins all of step 4 and 5's parts. Every gate passed at the end |
| §11: `npm test` runs Vitest | It runs `tools/unit-tests.mjs`, which starts Vitest from the folder's real path | Started from a lower-case drive letter (`d:\`), Vitest 5.1.2 loads itself twice and no test registers. No Vitest setting fixes it |
| §4's file table | Also `src/ui/elements.ts` (finds page elements), `pictures.ts` (§7.8's loading rule), `styles.css`, `tsconfig.base.json` | Each would have mixed a second job into `main.ts` or `board-view.ts` |
| §7.4 doesn't say how a press finds its card | By the layout, not by the element under the pointer, and the stock comes first | A card just turned glides over the stock for 160 ms, so the second click of a double-click would have hit it |
| §7.5 shows no constructor | `GameSession` takes the first deal and tells no listener about it | `view()` is then always valid, and the page draws its first board itself |
| §7.1 | Also `STATS_GAP`, `STATS_OVERHANG` (§7.2's 2.79 and 0.05) and `REFUSE_TIME`, 300 ms | They were numbers in the text, or not given |
| §12 | Also: three tests that the shared fixture notices faults, a rejected promise (B13), a picture that arrives after the timeout (B9), a foundation card dragged back (B5) | The fixture tests found a real gap: Firefox reports a policy violation late, so the fixture now waits 100 ms before it judges |
| Not in the plan | `npm run play` (build, then open the game), `.gitattributes`, no context menu during a press, Enter in the number field starts the game | A way to play it. Git would otherwise change line endings and break the hashes in the ledger |

Found and fixed while testing: Enter in the number field started the game, then the same keystroke pressed New game and
opened the dialog again (B8).

### Found in passing, not fixed

Nothing.

### PROJECT.md edits

Status. §2: a row for the tested browsers. §5 and §7: the 32-character limit, and the cap, deal numbers and windows as built.
§6: the command for each gate, and G5's measured size. §9: S24 (the shuffle as built) and S25 (Vitest and the drive letter).

### Left for the user

Done (AC6). The request was: run `npm run play` in the project folder, play one game with draw one and one with draw three, and note anything that feels
wrong. Worth a look: how fast the cards glide, how close a drop has to be, whether a tap picks the card you expect, and the
size of the stats text. Stop the server with Ctrl+C before running the browser tests, because Vite allows one preview per
project.
