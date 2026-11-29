/**
 * 四目並べのルールを画面やVueから独立させます。
 * 盤面を新しい配列として返すため、前の状態と次の状態を並べて比較できます。
 */
export const ROWS = 6;
export const COLUMNS = 7;
export const WIN_LENGTH = 4;

export const RED = "red";
export const YELLOW = "yellow";

const VALID_PLAYERS = new Set([RED, YELLOW]);
const WIN_DIRECTIONS = [
  [0, 1], // 横
  [1, 0], // 縦
  [1, 1], // 左上から右下
  [1, -1], // 右上から左下
];

/** 新しい対局で使う、空の6行×7列の盤面を作ります。 */
export function createInitialState() {
  return {
    board: Array.from({ length: ROWS }, () => Array(COLUMNS).fill(null)),
    currentPlayer: RED,
    winner: null,
    isDraw: false,
    winningCells: [],
    moveCount: 0,
  };
}

/** 指定した列へ石を置けるかを調べ、UIのボタン状態にも利用します。 */
export function canDropDisc(state, column) {
  if (
    !state ||
    !Array.isArray(state.board) ||
    state.board.length !== ROWS ||
    !state.board.every((row) => Array.isArray(row) && row.length === COLUMNS) ||
    !Number.isInteger(column) ||
    column < 0 ||
    column >= COLUMNS ||
    !VALID_PLAYERS.has(state.currentPlayer) ||
    state.winner ||
    state.isDraw
  ) {
    return false;
  }

  // 石は一番下から積み上がるため、最上段が埋まっていれば列全体が満杯です。
  return state.board[0][column] === null;
}

/**
 * 選んだ列の一番下の空きマスに石を置いた次の状態を返します。
 * 不正な列、満杯の列、終了後の操作では元の状態をそのまま返します。
 */
export function dropDisc(state, column) {
  if (!canDropDisc(state, column)) return state;

  const board = state.board.map((row) => row.slice());
  let row = ROWS - 1;
  while (board[row][column] !== null) row -= 1;

  const player = state.currentPlayer;
  board[row][column] = player;
  const winningCells = findWinningCells(board, row, column, player);
  const moveCount = state.moveCount + 1;
  const isDraw = winningCells === null && moveCount === ROWS * COLUMNS;
  const winner = winningCells === null ? null : player;

  return {
    board,
    // 勝敗が決まったら手番を進めず、盤面の最終状態を保ちます。
    currentPlayer: winner || isDraw ? player : player === RED ? YELLOW : RED,
    winner,
    isDraw,
    winningCells: winningCells ?? [],
    moveCount,
  };
}

/**
 * 最後に置いた石から4方向を両側へ数え、勝ちにつながったマスを返します。
 * 直前の一手だけを調べることで、毎回盤面全体を走査せずに勝敗を判定できます。
 */
function findWinningCells(board, row, column, player) {
  for (const [rowStep, columnStep] of WIN_DIRECTIONS) {
    const before = collectInDirection(board, row, column, -rowStep, -columnStep, player);
    const after = collectInDirection(board, row, column, rowStep, columnStep, player);
    const line = [...before.reverse(), { row, column }, ...after];

    if (line.length >= WIN_LENGTH) return line;
  }

  return null;
}

/** 指定方向へ同じ色が続くあいだ、勝ち判定用の座標を集めます。 */
function collectInDirection(board, row, column, rowStep, columnStep, player) {
  const cells = [];
  let nextRow = row + rowStep;
  let nextColumn = column + columnStep;

  while (
    nextRow >= 0 &&
    nextRow < ROWS &&
    nextColumn >= 0 &&
    nextColumn < COLUMNS &&
    board[nextRow][nextColumn] === player
  ) {
    cells.push({ row: nextRow, column: nextColumn });
    nextRow += rowStep;
    nextColumn += columnStep;
  }

  return cells;
}
