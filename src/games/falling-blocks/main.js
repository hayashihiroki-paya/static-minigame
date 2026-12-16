// ブラウザー入力、Canvas描画、Go WebAssemblyの起動を管理します。
// 盤面ルールはGoのgameパッケージに置き、表示処理から分離します。
const canvas = document.querySelector("#game-board");
const context = canvas.getContext("2d");
const scoreValue = document.querySelector("#score-value");
const linesValue = document.querySelector("#lines-value");
const feedback = document.querySelector("#game-feedback");
const restartButton = document.querySelector("#restart-button");
const controlButtons = [...document.querySelectorAll("[data-action]")];

const columns = 10;
const rows = 20;
const cellSize = 30;
const shapeLabels = ["I", "O", "T", "S", "Z", "J", "L"];
// 色だけに頼らず、文字と輪郭でも形の種類を判別できるようにします。
const shapeColors = ["#49b7d8", "#f0c94d", "#aa7be8", "#67c587", "#ed7182", "#668ce6", "#ef9c52"];

let snapshot = null;
let previousLinesCleared = 0;
let previousGameOver = false;
let lastFrameTime = 0;
let fractionalElapsed = 0;

// Go SDKのランタイムは、この専用ゲームページを開いたときにだけ要求します。
// ホーム画面ではJavaScriptランタイムもWASMもダウンロードされません。
function loadGoRuntime() {
  return new Promise((resolve, reject) => {
    const runtimeScript = document.createElement("script");
    runtimeScript.src = new URL("./wasm_exec.js", import.meta.url).href;
    runtimeScript.onload = resolve;
    runtimeScript.onerror = () => reject(new Error("Go WebAssemblyランタイムを読み込めませんでした。"));
    document.head.append(runtimeScript);
  });
}

// WASMを取得してコンパイルし、Goがブラウザー用APIを公開するまで待ちます。
async function initializeGame() {
  await loadGoRuntime();
  if (typeof globalThis.Go !== "function") {
    throw new Error("Go WebAssemblyランタイムが利用できません。");
  }

  const go = new globalThis.Go();
  const response = await fetch(new URL("./falling-blocks.wasm", import.meta.url));
  if (!response.ok) {
    throw new Error(`ゲーム本体を読み込めませんでした（${response.status}）。`);
  }

  let compiled;
  if (WebAssembly.instantiateStreaming) {
    try {
      // ストリーミングコンパイルなら、応答を受け取る間にブラウザーがコンパイルできます。
      compiled = await WebAssembly.instantiateStreaming(response.clone(), go.importObject);
    } catch {
      // 静的ホストのMIME型がWASM向けでない場合は、バイト列からコンパイルします。
      compiled = await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject);
    }
  } else {
    compiled = await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject);
  }

  const ready = new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error("ゲームの起動に時間がかかっています。ページを再読み込みしてください。")), 10000);
    globalThis.fallingBlocksReady = () => {
      window.clearTimeout(timeout);
      resolve();
    };
  });
  // ゲーム中はGoのmainが動作し続けるため、終了通知は別に扱います。
  void go.run(compiled.instance).catch((error) => showError(error));
  await ready;
  delete globalThis.fallingBlocksReady;

  if (!globalThis.fallingBlocks) {
    throw new Error("Goからゲーム操作を受け取れませんでした。");
  }
  return globalThis.fallingBlocks;
}

// 通常プレイでは乱数シードを変え、Goのルールテストでは同じシードで再現します。
function createSeed() {
  if (globalThis.crypto?.getRandomValues) {
    return globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
  }
  return Math.floor(Math.random() * 2 ** 32);
}

function readState() {
  return JSON.parse(globalThis.fallingBlocks.state());
}

// 盤面の一マスを色と形状文字のタイルとして描画します。
function drawCell(x, y, kind) {
  const inset = 1;
  const left = x * cellSize;
  const top = y * cellSize;
  context.fillStyle = shapeColors[kind];
  context.fillRect(left + inset, top + inset, cellSize - inset * 2, cellSize - inset * 2);
  context.strokeStyle = "#152338";
  context.lineWidth = 2;
  context.strokeRect(left + 2, top + 2, cellSize - 4, cellSize - 4);
  context.fillStyle = "#142238";
  context.font = "700 13px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(shapeLabels[kind], left + cellSize / 2, top + cellSize / 2);
}

// ルールの副作用として描画せず、受け取った状態スナップショットから盤面を描きます。
function drawBoard() {
  context.fillStyle = "#101827";
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const value = snapshot.board[y][x];
      if (value > 0) drawCell(x, y, value - 1);
    }
  }

  if (snapshot.active) {
    for (const cell of snapshot.active.cells) {
      drawCell(cell.x, cell.y, snapshot.active.kind);
    }
  }
}

// 毎フレーム読み上げず、行消去や終了など重要な変化だけを通知します。
function updateDisplay(announce = false) {
  if (!snapshot) return;
  drawBoard();
  scoreValue.textContent = String(snapshot.score);
  linesValue.textContent = String(snapshot.linesCleared);
  const activeLabel = snapshot.active ? shapeLabels[snapshot.active.kind] : "なし";
  const accessibleName = `10列20行のゲーム盤面。操作中のブロック: ${activeLabel}。得点: ${snapshot.score}点。消した行: ${snapshot.linesCleared}。${snapshot.gameOver ? "ゲームオーバー。" : "プレイ中。"}`;
  if (canvas.getAttribute("aria-label") !== accessibleName) {
    canvas.setAttribute("aria-label", accessibleName);
  }

  if (announce && snapshot.linesCleared > previousLinesCleared) {
    const cleared = snapshot.linesCleared - previousLinesCleared;
    feedback.textContent = `${cleared}行消しました。得点は${snapshot.score}点です。`;
  }
  if (snapshot.gameOver && !previousGameOver) {
    feedback.textContent = `ゲームオーバー。得点は${snapshot.score}点です。最初から遊ぶボタンで再開できます。`;
  }
  previousLinesCleared = snapshot.linesCleared;
  previousGameOver = snapshot.gameOver;
}

function applyAction(action) {
  if (!globalThis.fallingBlocks || !snapshot || snapshot.gameOver) return;
  if (action === "left") globalThis.fallingBlocks.move(-1);
  if (action === "right") globalThis.fallingBlocks.move(1);
  if (action === "down") globalThis.fallingBlocks.softDrop();
  if (action === "rotate") globalThis.fallingBlocks.rotate();
  snapshot = readState();
  updateDisplay(true);
}

// requestAnimationFrameは画面更新に使い、落下判定はGoへ渡す経過時間で行います。
// 画面のリフレッシュ速度が高くても、ゲームが速くならないようにします。
function animate(timestamp) {
  if (!globalThis.fallingBlocks) return;
  if (lastFrameTime === 0) lastFrameTime = timestamp;
  const elapsed = Math.max(0, Math.min(timestamp - lastFrameTime, 1000));
  lastFrameTime = timestamp;
  // 1ミリ秒未満の端数を次のフレームへ繰り越し、毎回切り捨てて時間を失わないようにします。
  fractionalElapsed += elapsed;
  const elapsedMs = Math.floor(fractionalElapsed);
  fractionalElapsed -= elapsedMs;
  globalThis.fallingBlocks.advance(elapsedMs);
  snapshot = readState();
  updateDisplay(true);
  window.requestAnimationFrame(animate);
}

function showError(error) {
  feedback.textContent = `ゲームを起動できませんでした。${error.message}`;
  controlButtons.forEach((button) => { button.disabled = true; });
  restartButton.disabled = true;
}

controlButtons.forEach((button) => {
  button.addEventListener("click", () => applyAction(button.dataset.action));
});

restartButton.addEventListener("click", () => {
  if (!globalThis.fallingBlocks) return;
  globalThis.fallingBlocks.newGame(createSeed());
  snapshot = readState();
  previousLinesCleared = 0;
  previousGameOver = false;
  feedback.textContent = "新しいゲームを開始しました。";
  updateDisplay();
  canvas.focus();
});

document.addEventListener("keydown", (event) => {
  const actionByKey = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowDown: "down",
    ArrowUp: "rotate",
    x: "rotate",
    X: "rotate",
  };
  const action = actionByKey[event.key];
  if (!action) return;
  event.preventDefault();
  applyAction(action);
});

// ホーム画面ではWASMを読み込まず、このゲーム専用ページを開いた時点で起動します。
initializeGame()
  .then((bridge) => {
    bridge.newGame(createSeed());
    snapshot = readState();
    controlButtons.forEach((button) => { button.disabled = false; });
    restartButton.disabled = false;
    feedback.textContent = "ゲーム開始。矢印キーでブロックを動かせます。";
    updateDisplay();
    // ブラウザー測定ではこの印を読み取り、操作可能になった時刻を記録できます。
    performance.mark("falling-blocks-interactive");
    window.requestAnimationFrame(animate);
  })
  .catch(showError);
