import {
  GOAL_BOTTOM,
  GOAL_TOP,
  PADDLE_RADIUS,
  PUCK_RADIUS,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  awardGoal,
  clampPaddlePosition,
  createMatch,
} from "./logic.js";
import { PHYSICS_STEP_MS, advanceWorld, createWorld, servePuck } from "./physics.js";

const canvas = document.querySelector("#air-hockey-table");
const context = canvas.getContext("2d");
const playerScoreOutput = document.querySelector("#player-score");
const cpuScoreOutput = document.querySelector("#cpu-score");
const status = document.querySelector("#match-status");
const resultOverlay = document.querySelector("#result-overlay");
const resultMessage = document.querySelector("#result-message");
const resetButton = document.querySelector("#match-reset");

let match;
let world;
let animationId = 0;
let previousFrameTime = null;
let accumulatedTime = 0;
let pointerId = null;
let pointerTarget = null;
const heldKeys = new Set();

const MAX_FRAME_GAP_MS = 100;
const KEYBOARD_SPEED_PER_STEP = 7;

function drawArena() {
  context.clearRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);
  context.fillStyle = "#071d28";
  context.fillRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);

  // 中央線と左右の淡い帯は、パックの位置や自陣を見分けやすくする装飾です。
  context.fillStyle = "#0c4d4a";
  context.fillRect(14, 14, TABLE_WIDTH / 2 - 14, TABLE_HEIGHT - 28);
  context.fillStyle = "#0e5750";
  context.fillRect(TABLE_WIDTH / 2, 14, TABLE_WIDTH / 2 - 14, TABLE_HEIGHT - 28);
  context.fillStyle = "#155f58";
  context.fillRect(TABLE_WIDTH * 0.25, 14, TABLE_WIDTH * 0.25, TABLE_HEIGHT - 28);

  context.strokeStyle = "rgba(227, 250, 234, 0.48)";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(TABLE_WIDTH / 2, 16);
  context.lineTo(TABLE_WIDTH / 2, TABLE_HEIGHT - 16);
  context.stroke();
  context.beginPath();
  context.arc(TABLE_WIDTH / 2, TABLE_HEIGHT / 2, 66, 0, Math.PI * 2);
  context.stroke();

  // ゴールの開口だけ左右の壁を描かず、そこを通過した座標をルール側で得点判定します。
  context.strokeStyle = "#c5eee0";
  context.lineWidth = 8;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(16, 18);
  context.lineTo(TABLE_WIDTH - 16, 18);
  context.moveTo(16, TABLE_HEIGHT - 18);
  context.lineTo(TABLE_WIDTH - 16, TABLE_HEIGHT - 18);
  context.moveTo(16, 18);
  context.lineTo(16, GOAL_TOP);
  context.moveTo(16, GOAL_BOTTOM);
  context.lineTo(16, TABLE_HEIGHT - 18);
  context.moveTo(TABLE_WIDTH - 16, 18);
  context.lineTo(TABLE_WIDTH - 16, GOAL_TOP);
  context.moveTo(TABLE_WIDTH - 16, GOAL_BOTTOM);
  context.lineTo(TABLE_WIDTH - 16, TABLE_HEIGHT - 18);
  context.stroke();

  context.fillStyle = "rgba(239, 97, 115, 0.28)";
  context.fillRect(0, GOAL_TOP, 26, GOAL_BOTTOM - GOAL_TOP);
  context.fillStyle = "rgba(79, 226, 192, 0.28)";
  context.fillRect(TABLE_WIDTH - 26, GOAL_TOP, 26, GOAL_BOTTOM - GOAL_TOP);
  context.strokeStyle = "rgba(255, 255, 255, 0.5)";
  context.lineWidth = 2;
  context.strokeRect(0, GOAL_TOP, 52, GOAL_BOTTOM - GOAL_TOP);
  context.strokeRect(TABLE_WIDTH - 52, GOAL_TOP, 52, GOAL_BOTTOM - GOAL_TOP);
}

function drawPaddle(position, color) {
  context.save();
  context.shadowColor = color;
  context.shadowBlur = 20;
  context.beginPath();
  context.arc(position.x, position.y, PADDLE_RADIUS, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
  context.restore();

  context.beginPath();
  context.arc(position.x, position.y, PADDLE_RADIUS - 7, 0, Math.PI * 2);
  context.strokeStyle = "#f2fff9";
  context.lineWidth = 3;
  context.stroke();
  context.beginPath();
  context.arc(position.x, position.y, 5, 0, Math.PI * 2);
  context.fillStyle = "#f2fff9";
  context.fill();
}

function drawPuck(position) {
  context.save();
  context.shadowColor = "#ffffff";
  context.shadowBlur = 12;
  context.beginPath();
  context.arc(position.x, position.y, PUCK_RADIUS, 0, Math.PI * 2);
  context.fillStyle = "#f7f5df";
  context.fill();
  context.restore();
  context.beginPath();
  context.arc(position.x, position.y, 4, 0, Math.PI * 2);
  context.fillStyle = "#56736e";
  context.fill();
}

function draw() {
  drawArena();
  drawPaddle(world.playerPaddle.position, "#4fe2c0");
  drawPaddle(world.cpuPaddle.position, "#ef7184");
  drawPuck(world.puck.position);
}

function updateScoreboard() {
  playerScoreOutput.textContent = String(match.playerScore);
  cpuScoreOutput.textContent = String(match.cpuScore);
}

function readPointerPosition(event) {
  const bounds = canvas.getBoundingClientRect();
  const scaleX = TABLE_WIDTH / bounds.width;
  const scaleY = TABLE_HEIGHT / bounds.height;
  return clampPaddlePosition(
    {
      x: (event.clientX - bounds.left) * scaleX,
      y: (event.clientY - bounds.top) * scaleY,
    },
    "player",
  );
}

function getKeyboardTarget() {
  let x = 0;
  let y = 0;
  if (heldKeys.has("ArrowLeft") || heldKeys.has("a")) x -= 1;
  if (heldKeys.has("ArrowRight") || heldKeys.has("d")) x += 1;
  if (heldKeys.has("ArrowUp") || heldKeys.has("w")) y -= 1;
  if (heldKeys.has("ArrowDown") || heldKeys.has("s")) y += 1;
  if (x === 0 && y === 0) return null;

  // 斜め操作だけが速くならないよう、移動ベクトルを正規化します。
  const magnitude = Math.hypot(x, y);
  return clampPaddlePosition(
    {
      x: world.playerPaddle.position.x + (x / magnitude) * KEYBOARD_SPEED_PER_STEP,
      y: world.playerPaddle.position.y + (y / magnitude) * KEYBOARD_SPEED_PER_STEP,
    },
    "player",
  );
}

function finishMatch() {
  if (match.phase !== "finished") return;
  resultMessage.textContent = match.playerScore > match.cpuScore
    ? "あなたの勝ちです！"
    : "CPUの勝ちです。もう一度挑戦してみよう。";
  resultOverlay.hidden = false;
  status.textContent = resultMessage.textContent;
}

function scoreGoal(scorer) {
  match = awardGoal(match, scorer);
  updateScoreboard();

  if (match.phase === "finished") {
    finishMatch();
    return;
  }

  status.textContent = (scorer === "player" ? "あなた" : "CPU")
    + "に1点。パックを中央から再開します。";
  servePuck(world, match.serveDirection);
}

function animate(timestamp) {
  const elapsed = previousFrameTime === null
    ? PHYSICS_STEP_MS
    : Math.min(timestamp - previousFrameTime, MAX_FRAME_GAP_MS);
  previousFrameTime = timestamp;
  accumulatedTime += elapsed;

  let goalScored = false;
  while (accumulatedTime >= PHYSICS_STEP_MS && match.phase === "playing") {
    const target = pointerTarget ?? getKeyboardTarget();
    const scorer = advanceWorld(world, target);
    accumulatedTime -= PHYSICS_STEP_MS;
    if (scorer) {
      scoreGoal(scorer);
      goalScored = true;
      // ゴールしたフレームの余った時間で次のサーブを進めると、再配置直後に飛び過ぎます。
      accumulatedTime = 0;
      break;
    }
  }

  if (goalScored) previousFrameTime = timestamp;
  draw();

  if (match.phase === "playing") {
    animationId = requestAnimationFrame(animate);
  } else {
    animationId = 0;
  }
}

function startMatch() {
  cancelAnimationFrame(animationId);
  match = createMatch();
  world = createWorld();
  servePuck(world, match.serveDirection);
  accumulatedTime = 0;
  previousFrameTime = null;
  pointerId = null;
  pointerTarget = null;
  heldKeys.clear();
  resultOverlay.hidden = true;
  status.textContent = "パックを打ち返して、CPUのゴールに入れよう。";
  updateScoreboard();
  draw();
  animationId = requestAnimationFrame(animate);
}

canvas.addEventListener("pointerdown", (event) => {
  if (match.phase !== "playing") return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  pointerId = event.pointerId;
  pointerTarget = readPointerPosition(event);
  canvas.setPointerCapture(pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (event.pointerId === pointerId) pointerTarget = readPointerPosition(event);
});

function releasePointer(event) {
  if (event.pointerId !== pointerId) return;
  pointerId = null;
  pointerTarget = null;
}

canvas.addEventListener("pointerup", releasePointer);
canvas.addEventListener("pointercancel", releasePointer);
canvas.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "d", "w", "s"].includes(key)) return;
  event.preventDefault();
  heldKeys.add(key);
});
window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  heldKeys.delete(key);
});
window.addEventListener("blur", () => heldKeys.clear());
document.addEventListener("visibilitychange", () => {
  // 非表示中の時間をまとめて物理計算せず、戻った時に急にパックが飛ぶのを防ぎます。
  previousFrameTime = null;
  accumulatedTime = 0;
  heldKeys.clear();
});
resetButton.addEventListener("click", startMatch);
document.querySelector("#result-reset").addEventListener("click", startMatch);

// 描画は毎フレーム、物理状態は一定間隔で更新し、画面のリフレッシュレートに依存させません。
startMatch();
