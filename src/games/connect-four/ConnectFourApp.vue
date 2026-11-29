<script setup>
import { computed, ref } from "vue";
import {
  COLUMNS,
  RED,
  ROWS,
  YELLOW,
  canDropDisc,
  createInitialState,
  dropDisc,
} from "./logic.js";

// refはVueに状態の変更を知らせます。dropDiscが新しい盤面を返すたびに画面が更新されます。
const game = ref(createInitialState());
const rows = Array.from({ length: ROWS }, (_, index) => index);
const columns = Array.from({ length: COLUMNS }, (_, index) => index);

// 算出プロパティは盤面状態から表示文を作り、表示専用の状態を重複して持たないようにします。
const statusMessage = computed(() => {
  if (game.value.winner === RED) return "赤の勝ちです！もう一度遊べます。";
  if (game.value.winner === YELLOW) return "黄の勝ちです！もう一度遊べます。";
  if (game.value.isDraw) return "引き分けです。もう一度遊べます。";
  return `${playerName(game.value.currentPlayer)}の番です。列を選んでください。`;
});

const winningCellSet = computed(
  () => new Set(game.value.winningCells.map(({ row, column }) => `${row},${column}`)),
);

function playerName(player) {
  return player === RED ? "赤" : "黄";
}

function placeInColumn(column) {
  // ボタンのクリックとEnter・Spaceは同じルール関数に入り、入力方法ごとの処理を増やしません。
  game.value = dropDisc(game.value, column);
}

function restartGame() {
  game.value = createInitialState();
}

function columnLabel(column) {
  if (game.value.winner || game.value.isDraw) return `第${column + 1}列、対局終了`;
  if (!canDropDisc(game.value, column)) return `第${column + 1}列は満杯です`;
  return `第${column + 1}列に${playerName(game.value.currentPlayer)}の石を置く`;
}

function cellLabel(row, column) {
  const cell = game.value.board[row][column];
  const description = cell === RED ? "赤" : cell === YELLOW ? "黄" : "空き";
  const isWinningCell = winningCellSet.value.has(`${row},${column}`);
  return `${row + 1}行目、${column + 1}列目、${description}${isWinningCell ? "、勝ちの並び" : ""}`;
}
</script>

<template>
  <main class="page-shell connect-four-page">
    <header class="connect-four-header">
      <a class="back-link" href="../../../index.html">← ゲーム一覧へ</a>
      <h1>四目並べ</h1>
      <p class="lead">交互に石を落として、先に4つ並べよう。</p>
    </header>

    <section class="connect-four-card" aria-labelledby="connect-four-title">
      <h2 id="connect-four-title">赤と黄の対戦</h2>

      <p id="connect-four-help" class="connect-four-help">
        列のボタンを押して石を落とします。キーボードではTabで列を選び、EnterまたはSpaceで置けます。
      </p>

      <p class="connect-four-status" role="status" aria-live="polite" aria-atomic="true">
        {{ statusMessage }}
      </p>

      <div class="board-wrap">
        <div class="column-controls" role="group" aria-label="石を置く列を選択">
          <button
            v-for="column in columns"
            :key="column"
            class="column-button"
            type="button"
            :aria-label="columnLabel(column)"
            aria-describedby="connect-four-help"
            :disabled="!canDropDisc(game, column)"
            @click="placeInColumn(column)"
          >
            <span aria-hidden="true">{{ column + 1 }}</span>
          </button>
        </div>

        <div class="connect-four-board" role="grid" aria-label="四目並べの盤面">
          <div v-for="row in rows" :key="row" class="board-row" role="row">
            <div
              v-for="column in columns"
              :key="`${row}-${column}`"
              class="board-cell"
              role="gridcell"
              :aria-label="cellLabel(row, column)"
            >
              <span
                class="disc"
                :class="[
                  game.board[row][column] ? `disc--${game.board[row][column]}` : 'disc--empty',
                  winningCellSet.has(`${row},${column}`) ? 'disc--winning' : '',
                ]"
                aria-hidden="true"
              ></span>
            </div>
          </div>
        </div>
      </div>

      <div class="connect-four-legend" aria-label="石の色">
        <span><i class="legend-disc legend-disc--red" aria-hidden="true"></i>赤</span>
        <span><i class="legend-disc legend-disc--yellow" aria-hidden="true"></i>黄</span>
      </div>

      <div class="connect-four-actions">
        <button class="connect-four-restart" type="button" @click="restartGame">
          もう一度遊ぶ
        </button>
      </div>
    </section>

    <footer class="site-footer">
      <p>縦・横・斜めのどの方向でも、4つ並べば勝ちです。</p>
    </footer>
  </main>
</template>
