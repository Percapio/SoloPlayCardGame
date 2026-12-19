# Solitaire

Klondike solitaire for desktop browsers. It's about 1,700 lines of TypeScript with no framework, and none of the
code that runs in the browser comes from a package. Play it as it is, or use it as a small, well-tested codebase to learn
from and change.

![A game in progress](reports/playable-board/screens/2-mid-game-1440x810.png)

## Play it

You need [Node.js](https://nodejs.org) 24 and [Git](https://git-scm.com).

```
git clone https://github.com/Percapio/SoloPlayCardGame.git
cd SoloPlayCardGame
npm ci
npm run play
```

The last command builds the game and opens it in your browser. Press Ctrl+C in the terminal to stop it.

### The goal

Build all four suits from Ace to King on the foundations, the four piles on the right.

### The rules

- In the seven columns, build downwards in alternating colours: a red 6 goes on a black 7.
- You can move a whole face-up run, or the lower part of one.
- Only a King, or a run that starts with a King, can go to an empty column.
- Click the stock (top left) to turn over one card, or three if you chose draw three. When it runs out, click its
  empty space to start again, as often as you like.

### The controls

| To do this | Do this |
|---|---|
| Move a card to its best legal place | Click it |
| Choose the place yourself | Drag it |
| Take a card back from a foundation | Drag it (clicking does nothing, because it costs points) |
| Undo, as far back as you like | **Undo**, Ctrl+Z, or ⌘Z on a Mac |
| Cancel a drag | Escape |
| Play out a game that's already won | **Finish**, which appears when every column card is face up and a simple run of moves wins |

### The points

| Event | Points |
|---|---|
| A card reaches a foundation | +10 |
| A card goes from the waste to a column | +5 |
| A face-down card turns over | +5 |
| A card is taken back from a foundation | −15 |

A win is worth 625 to 745 points. Speed doesn't count.

### Good to know

- Every deal has a number. Type it into **New game** to play the same deal again, or give it to a friend and compare.
- Not every deal can be won. If you could see every card, you could win about 90% of draw-one deals and 82% of
  draw-three deals ([Blake and Gent](https://arxiv.org/abs/1906.12314)).
- The game isn't saved. Reloading or closing the page ends it.
- It's made for windows of at least 1024 × 576. There is no phone version.

## Change it

Start the development server, which updates the page whenever you save a file:

```
npx vite
```

Open the address it prints, then try these, easiest first:

1. **Change the table colour.** Edit `--table` at the top of [`src/ui/styles.css`](src/ui/styles.css).
2. **Slow the cards down.** Raise `SLIDE` in [`src/ui/tuning.ts`](src/ui/tuning.ts). Keep `GLIDE_LIMIT` larger than it.
3. **Change the scoring.** Edit `Points` in [`src/core/moves.ts`](src/core/moves.ts), then run `npm test`. Four tests
   fail. [Why that's useful](#when-a-golden-test-fails) is explained below.

### How the code is organised

| Folder | What it holds |
|---|---|
| [`src/core`](src/core) | The rules: dealing, legal moves, points, undo. It knows nothing about the page. |
| [`src/ui`](src/ui) | The page: drawing, mouse input, clock, dialogs. It never decides a rule. |
| [`tests`](tests) | Unit tests for both, run in Node |
| [`browser-tests`](browser-tests) | Tests that play the real page with a real mouse in four browsers |
| [`public/cards`](public/cards) | The card pictures |

The split is the main idea in this project. Follow one move through it:

```mermaid
flowchart LR
    A["pointer-input.ts<br>turns a click or drag<br>into a move"] --> B["session.ts<br>holds the<br>current game"]
    B --> C["core/game.ts<br>checks the move and<br>returns a new game"]
    C --> B
    B --> D["layout.ts<br>works out where<br>every card goes"]
    D --> E["board-view.ts<br>moves the<br>cards there"]
```

`play(game, move)` in [`src/core/game.ts`](src/core/game.ts) never changes the game you give it. It returns a new one, or
the reason for refusing the move. The same deal and the same moves therefore always give the same result, which makes
the rules easy to test. Undo relies on it too: it drops the last move and replays the rest from the deal.

Good files to read first: [`position.ts`](src/core/position.ts), then [`moves.ts`](src/core/moves.ts), then
[`main.ts`](src/ui/main.ts), which connects everything.

### Check your work

| Command | What it does | When to run it |
|---|---|---|
| `npm test` | Unit tests | After every change |
| `npm run build` | Checks the types and builds the game into `dist/` | Before every commit |
| `npm run test:browsers` | Plays the built game in Edge, Chrome, Firefox and WebKit, the engine behind Safari | When you change the page |

The browser tests use the Edge and Chrome already on your computer. Download the other two once with
`npx playwright install firefox webkit`. To use only one browser, name it:

```
npm run test:browsers -- --project=firefox
```

The Edge run also retakes the screenshots in `reports/`, so Git may list them as changed.

### When a golden test fails

`tests/fixtures/golden-games.json` holds complete games with their expected results, recorded from a separate
prototype. If you change a rule by accident, these "golden" tests catch it. If you change one on purpose, update the
expected results in that file, and its checksum in `tests/core/shuffle.test.ts`.

### Rules the tests enforce

- `src/core` imports nothing from outside itself and uses no clock, randomness, network or browser storage.
- `src/ui` imports only its own files and `src/core/index.ts`, so no package ends up in the game.
- Every file in `public/` has a row in `assets-ledger.json` with its source, licence and SHA-256 checksum.

Avoid changing `src/core/shuffle.ts`: a different shuffle gives every deal number a different deal.

### Ideas for a bigger project

- **Save the game**, so that reloading keeps it. A game is only a deal number, a draw mode and a list of moves, so save
  those and replay them with `play`. Check what you load, because saved data can be damaged.
- **Personal bests**, for the fastest win and the highest score.
- **Deal links**, which open a deal from a number in the web address.
- **Keyboard play**, so that the game works without a mouse.
- **Hints.** `legalMovesFrom` already lists the legal moves of any card. Choosing a good one is the hard part.

Work on a branch, and run the checks above before you open a pull request.

## If something goes wrong

| Problem | Fix |
|---|---|
| `npm ci` complains about the Node version | Install Node.js 24 |
| "Found another Vite preview process" | The game is still running in another terminal. Stop it there with Ctrl+C. |
| `npx vitest` fails with "reading 'config'" on Windows | Use `npm test`, which works around it |

The game has been tested on Windows 11 only. It should run on macOS and Linux, but nobody has tried it yet.

## About the other files

[`Architecture`](Architecture) holds the design: [`PROJECT.md`](Architecture/PROJECT.md) lists the project's rules and
decisions, and the plan beside it explains why the code is the way it is. The project was designed and built with AI
tools. `CLAUDE.md` and `.github/copilot-instructions.md` are their instructions, and you can ignore both.

## Credits and licence

The code is under the [Artistic License 2.0](LICENSE). The card faces are by
[Adrian Kennard](https://www.me.uk/cards/), who released them into the public domain (CC0).
