import { DrawMode, type Move, type Optional } from '../core';
import { BoardView, type Motion } from './board-view';
import { GameClock } from './clock';
import { randomDealNumber } from './deal-number';
import { NewGameDialog, WinPanel, type StartGame } from './dialogs';
import { elementOf } from './elements';
import { boardLayout, type BoardLayout } from './layout';
import { Notices } from './notices';
import { PictureWatch } from './pictures';
import { PointerInput } from './pointer-input';
import { GameSession } from './session';
import { StatsRail } from './stats-rail';
import './styles.css';
import { CLOCK_TICK } from './tuning';

// None while the window is too small.
let layout: Optional<BoardLayout>;
let winIsWaiting = false;

const table = elementOf('table', HTMLElement);
const board = elementOf('board', HTMLElement);
const clock = new GameClock(() => performance.now());
const session = new GameSession(clock, randomDealNumber(), DrawMode.One);
const notices = new Notices(elementOf('notices', HTMLElement));
const boardView = new BoardView(board);
const pictures = new PictureWatch(boardView.pictures, showPictures);
const startGame: StartGame = (dealNumber, drawMode) => session.start(dealNumber, drawMode);
const newGameDialog = new NewGameDialog(startGame, openWaitingWinPanel);
const winPanel = new WinPanel(startGame);
const rail = new StatsRail({
  undo: () => void session.undo(),
  newGame: openNewGame,
  finish: () => void session.finish(),
});
const pointer = new PointerInput(board, boardView, {
  layout: () => layout,
  position: () => session.view().game.position,
  submit: submitMove,
});

// Draws the whole page from the session. The table shows only with settled pictures and a window large
// enough, and the clock counts only while the page can be seen and played.
function draw(motion: Motion): void {
  const view = session.view();
  const { position, drawMode } = view.game;
  const placed = boardLayout({ width: innerWidth, height: innerHeight }, position, drawMode);
  layout = placed.ok ? placed.value : undefined;
  if (layout === undefined) notices.show('window-too-small');
  else notices.hide('window-too-small');
  clock.setVisible(!document.hidden && layout !== undefined);
  table.hidden = layout === undefined || !pictures.settled;
  if (layout !== undefined) {
    boardView.show(layout, motion);
    rail.place(layout.stats, layout.cardHeight);
  }
  rail.show(view);
  rail.showTime(clock.elapsed());
}

function showPictures(): void {
  if (table.hidden && pictures.settled) draw('none');
  if (pictures.missing) notices.show('pictures-missing');
  else notices.hide('pictures-missing');
}

function submitMove(move: Move): boolean {
  const submitted = session.submit(move);
  if (submitted.ok) return true;
  if (submitted.refusal === 'move-limit') notices.show('move-limit');
  draw(submitted.refusal === 'illegal-move' ? 'none' : 'slide');
  return false;
}

function openNewGame(): void {
  pointer.interrupt();
  newGameDialog.open(session.view().game);
}

function openWaitingWinPanel(): void {
  if (!winIsWaiting || newGameDialog.isOpen) return;
  winIsWaiting = false;
  pointer.interrupt();
  winPanel.open(session.view().game, clock.elapsed());
}

// The notice comes first, and everything that can throw is inside the try, so a failure in here can't start
// the handler again. The browser itself writes the first error to the console.
function recover(): void {
  session.stopFinishing();
  notices.show('unexpected-error');
  try {
    pointer.interrupt();
    draw('none');
  } catch (failure) {
    console.error(failure);
  }
}

session.onChange((view, change) => {
  pointer.interrupt();
  draw(change === 'new-game' ? 'none' : 'slide');
  if (change === 'new-game' || change === 'undo') {
    notices.hide('move-limit');
    notices.hide('unexpected-error');
  }
  if (change === 'new-game') winIsWaiting = false;
  if (change === 'move' && view.phase === 'won') {
    winIsWaiting = true;
    openWaitingWinPanel();
  }
});

addEventListener('error', recover);
addEventListener('unhandledrejection', recover);
addEventListener('blur', () => pointer.interrupt());
addEventListener('resize', () => {
  pointer.interrupt();
  draw('none');
});
document.addEventListener('visibilitychange', () => {
  pointer.interrupt();
  clock.setVisible(!document.hidden && layout !== undefined);
});
addEventListener('keydown', (event) => {
  if (event.key === 'Escape') pointer.interrupt();
  const isUndo =
    (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'z';
  if (!isUndo || newGameDialog.isOpen || winPanel.isOpen) return;
  event.preventDefault();
  if (!pointer.isActive) session.undo();
});
setInterval(() => rail.showTime(clock.tick()), CLOCK_TICK);

draw('none');
