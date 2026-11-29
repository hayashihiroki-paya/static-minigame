import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  COLUMNS,
  RED,
  ROWS,
  YELLOW,
  canDropDisc,
  createInitialState,
  dropDisc,
} from "../src/games/connect-four/logic.js";

const homePage = await readFile(new URL("../index.html", import.meta.url), "utf8");
const appSource = await readFile(new URL("../src/games/connect-four/ConnectFourApp.vue", import.meta.url), "utf8");
const configSource = await readFile(new URL("../vite.connect-four.config.js", import.meta.url), "utf8");
const workflow = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const technologyLog = await readFile(new URL("../docs/technology-log.md", import.meta.url), "utf8");

function playColumns(columns) {
  return columns.reduce((state, column) => dropDisc(state, column), createInitialState());
}

test("新しい対局は6行×7列の空盤面で赤から始まる", () => {
  const game = createInitialState();

  assert.equal(game.board.length, ROWS);
  assert.ok(game.board.every((row) => row.length === COLUMNS && row.every((cell) => cell === null)));
  assert.equal(game.currentPlayer, RED);
  assert.equal(game.winner, null);
  assert.equal(game.isDraw, false);
  assert.equal(game.moveCount, 0);
});

test("列の一番下へ石を落とし、元の盤面を変更せずに手番を交代する", () => {
  const initial = createInitialState();
  const afterRed = dropDisc(initial, 2);
  const afterYellow = dropDisc(afterRed, 2);

  assert.equal(afterRed.board[ROWS - 1][2], RED);
  assert.equal(afterRed.currentPlayer, YELLOW);
  assert.equal(afterYellow.board[ROWS - 2][2], YELLOW);
  assert.equal(afterYellow.currentPlayer, RED);
  assert.equal(initial.board[ROWS - 1][2], null);
  assert.notEqual(afterRed.board, initial.board);
});

test("不正な列、満杯の列、終了後の操作は盤面を変えない", () => {
  let game = createInitialState();
  assert.equal(canDropDisc(game, -1), false);
  assert.equal(dropDisc(game, -1), game);
  assert.equal(dropDisc(game, COLUMNS), game);

  for (let move = 0; move < ROWS; move += 1) game = dropDisc(game, 0);
  assert.equal(canDropDisc(game, 0), false);
  assert.equal(dropDisc(game, 0), game);

  const won = playColumns([0, 6, 1, 6, 2, 5, 3]);
  assert.equal(won.winner, RED);
  assert.equal(dropDisc(won, 4), won);
});

test("横方向と縦方向の4連を勝利として判定する", () => {
  const horizontal = playColumns([0, 6, 1, 6, 2, 5, 3]);
  assert.equal(horizontal.winner, RED);
  assert.equal(horizontal.winningCells.length, 4);
  assert.ok(horizontal.winningCells.every(({ row }) => row === ROWS - 1));

  const vertical = playColumns([6, 0, 5, 0, 6, 0, 5, 0]);
  assert.equal(vertical.winner, YELLOW);
  assert.equal(vertical.winningCells.length, 4);
  assert.ok(vertical.winningCells.every(({ column }) => column === 0));
});

test("左右どちら向きの斜め4連も勝利として判定する", () => {
  const risingRight = playColumns([0, 1, 1, 2, 2, 6, 2, 3, 3, 3, 3]);
  assert.equal(risingRight.winner, RED);
  assert.equal(risingRight.winningCells.length, 4);

  const risingLeft = playColumns([6, 5, 5, 4, 4, 0, 4, 3, 3, 3, 3]);
  assert.equal(risingLeft.winner, RED);
  assert.equal(risingLeft.winningCells.length, 4);
});

test("最後の合法手で4連がなければ引き分けになる", () => {
  // この手順は交互に合法な列を埋め、最後に第2列の最上段だけを残します。
  // 完成形は横・縦・斜めのどの方向にも同色4連がない引き分け盤面です。
  const drawMoves = [1, 0, 0, 1, 0, 0, 3, 0, 0, 1, 1, 2, 1, 3, 2, 3, 2, 2, 3, 2, 2, 4, 3, 3, 4, 6, 4, 4, 5, 4, 4, 5, 6, 5, 6, 6, 5, 6, 5, 5, 6];
  let game = createInitialState();

  for (const column of drawMoves) {
    game = dropDisc(game, column);
    assert.equal(game.winner, null, "引き分け盤面へ至る途中に勝者がいない");
  }

  assert.equal(game.moveCount, ROWS * COLUMNS - 1);
  assert.equal(game.currentPlayer, YELLOW);
  assert.equal(canDropDisc(game, 1), true);

  const final = dropDisc(game, 1);
  assert.equal(final.isDraw, true);
  assert.equal(final.winner, null);
  assert.equal(final.moveCount, ROWS * COLUMNS);
  assert.equal(final.currentPlayer, YELLOW);
  assert.equal(dropDisc(final, 1), final);
});

test("3つだけ並んだ状態では勝者を作らず、Vue画面とCIを登録する", () => {
  const threeInRow = playColumns([0, 6, 1, 6, 2]);
  assert.equal(threeInRow.winner, null);
  assert.equal(threeInRow.isDraw, false);

  assert.match(homePage, /href="\.\/dist\/games\/connect-four\/"/);
  assert.match(homePage, /<h3>四目並べ<\/h3>/);
  assert.match(appSource, /<script setup>/);
  assert.match(appSource, /aria-live="polite"/);
  assert.match(configSource, /@vitejs\/plugin-vue/);
  assert.match(workflow, /Vue版四目並べの静的ファイルをビルド[\s\S]*npm run build:connect-four/);
  assert.match(technologyLog, /\[四目並べ\][\s\S]*Vue 3 Composition API/);
});
