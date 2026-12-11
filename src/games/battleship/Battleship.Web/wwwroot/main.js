// このモジュールは海戦ページだけが読み込みます。トップページから.NETランタイムは取得されません。
import { dotnet } from "./_framework/dotnet.js";

const playerBoardElement = document.querySelector("#player-board");
const enemyBoardElement = document.querySelector("#enemy-board");
const messageElement = document.querySelector("#game-message");
const statusElement = document.querySelector("#game-status");
const playerShipsElement = document.querySelector("#player-ships");
const cpuShipsElement = document.querySelector("#cpu-ships");
const restartButton = document.querySelector("#restart-game");

let gameApi;
let gameState;
let enemyFocusIndex = 0;

function createSeed() {
  // 暗号学的な乱数は不要です。対局ごとに配置を変えられる整数の種を作ります。
  const seed = new Uint32Array(1);
  globalThis.crypto.getRandomValues(seed);
  return seed[0] & 0x7fffffff;
}

function startNewGame(moveFocus = true) {
  gameState = JSON.parse(gameApi.StartNewGame(createSeed()));
  enemyFocusIndex = 0;
  renderGame();

  if (moveFocus) {
    enemyBoardElement.querySelector("button:not(:disabled)")?.focus();
  }
}

function fireAt(row, column) {
  const selectedIndex = row * 10 + column;
  gameState = JSON.parse(gameApi.FireAt(row, column));

  if (gameState.status !== "playing") {
    renderGame();
    restartButton.focus();
    return;
  }

  // 攻撃後に同じボタンが無効になっても、フォーカスを次の未攻撃マスへ移します。
  enemyFocusIndex = findNextAvailableIndex(selectedIndex);
  renderGame();
  enemyBoardElement.querySelector(`[data-cell-index="${enemyFocusIndex}"]`)?.focus();
}

function findNextAvailableIndex(startIndex) {
  for (let offset = 1; offset <= 100; offset++) {
    const candidateIndex = (startIndex + offset) % 100;
    const row = Math.floor(candidateIndex / 10);
    const column = candidateIndex % 10;
    if (gameState.enemyBoard[row][column].state === "unknown") {
      return candidateIndex;
    }
  }

  return startIndex;
}

function renderGame() {
  const gameOver = gameState.status !== "playing";

  messageElement.textContent = gameState.message;
  statusElement.textContent = gameOver
    ? gameState.status === "player-won" ? "対局終了：あなたの勝ち" : "対局終了：CPUの勝ち"
    : "対局中：あなたの手番";
  playerShipsElement.textContent = `${gameState.playerRemainingShips}隻`;
  cpuShipsElement.textContent = `${gameState.cpuRemainingShips}隻`;

  renderPlayerBoard();
  renderEnemyBoard(gameOver);
}

function renderPlayerBoard() {
  const cells = gameState.playerBoard.flat();
  playerBoardElement.replaceChildren(
    ...cells.map((cell) => createDisplayCell(cell)),
  );
}

function renderEnemyBoard(gameOver) {
  const cells = gameState.enemyBoard.flat();
  enemyBoardElement.replaceChildren(
    ...cells.map((cell, index) => createTargetCell(cell, index, gameOver)),
  );
}

function createDisplayCell(cell) {
  const element = document.createElement("span");
  element.className = `board-cell board-cell--${cell.state}`;
  element.textContent = getSymbol(cell.state);
  element.setAttribute("role", "img");
  element.setAttribute("aria-label", cell.label);
  return element;
}

function createTargetCell(cell, index, gameOver) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `board-cell board-cell--${cell.state}`;
  button.dataset.cellIndex = String(index);
  button.textContent = getSymbol(cell.state);
  button.setAttribute("aria-label", `相手の盤面、${cell.label}`);
  button.disabled = gameOver || cell.state !== "unknown";
  button.tabIndex = index === enemyFocusIndex ? 0 : -1;

  button.addEventListener("click", () => fireAt(cell.row, cell.column));
  button.addEventListener("keydown", handleGridArrowKey);
  button.addEventListener("focus", () => {
    enemyFocusIndex = index;
  });
  return button;
}

function handleGridArrowKey(event) {
  const movement = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  }[event.key];

  if (!movement) {
    return;
  }

  event.preventDefault();
  const current = Number(event.currentTarget.dataset.cellIndex);
  const row = Math.floor(current / 10);
  const column = current % 10;
  let nextRow = row + movement[0];
  let nextColumn = column + movement[1];

  // 既に攻撃したマスを飛ばし、同じ行または列の中で次の操作可能セルを探します。
  while (
    nextRow >= 0 && nextRow < 10 &&
    nextColumn >= 0 && nextColumn < 10
  ) {
    if (gameState.enemyBoard[nextRow][nextColumn].state === "unknown") {
      enemyFocusIndex = nextRow * 10 + nextColumn;
      renderEnemyBoard(gameState.status !== "playing");
      enemyBoardElement
        .querySelector(`[data-cell-index="${enemyFocusIndex}"]`)
        ?.focus();
      return;
    }

    nextRow += movement[0];
    nextColumn += movement[1];
  }
}

function getSymbol(state) {
  // 記号と色の両方で状態を示し、色を区別しにくい場合にも結果が分かるようにします。
  return {
    unknown: "・",
    ship: "■",
    miss: "○",
    hit: "×",
    sunk: "沈",
  }[state];
}

restartButton.addEventListener("click", () => startNewGame(false));

try {
  const { getAssemblyExports, getConfig } = await dotnet
    .withDiagnosticTracing(false)
    .create();

  const config = getConfig();
  const exports = await getAssemblyExports(config.mainAssemblyName);
  gameApi = exports.BattleshipExports;

  if (!gameApi?.StartNewGame || !gameApi?.FireAt) {
    throw new Error("C#のゲームAPIを読み込めませんでした。");
  }

  startNewGame(false);
  restartButton.disabled = false;
  statusElement.textContent = "対局中：あなたの手番";
  // C#の継続処理はなく、以降の対局操作をJSExportメソッドから呼ぶためMainは実行しません。
} catch (error) {
  console.error("海戦ゲームを開始できませんでした。", error);
  statusElement.textContent = "読み込みに失敗しました";
  messageElement.textContent =
    "ゲームを読み込めませんでした。ページを再読み込みしてください。";
  restartButton.disabled = true;
}
