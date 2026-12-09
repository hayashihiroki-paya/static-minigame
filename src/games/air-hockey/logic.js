// 試合の状態とルールを物理エンジンから分けると、盤面の動きに頼らず得点処理をテストできます。
export const TABLE_WIDTH = 840;
export const TABLE_HEIGHT = 520;
export const PUCK_RADIUS = 13;
export const PADDLE_RADIUS = 27;
export const GOAL_HEIGHT = 176;
export const GOAL_TOP = (TABLE_HEIGHT - GOAL_HEIGHT) / 2;
export const GOAL_BOTTOM = GOAL_TOP + GOAL_HEIGHT;
export const WINNING_SCORE = 5;
export const PLAYER_HOME = { x: 150, y: TABLE_HEIGHT / 2 };
export const CPU_HOME = { x: TABLE_WIDTH - 150, y: TABLE_HEIGHT / 2 };

const SIDE_WALL = 16;
const CENTER_GAP = PADDLE_RADIUS + 18;
const PADDLE_MARGIN = PADDLE_RADIUS + SIDE_WALL + 8;

export function createMatch() {
  return {
    playerScore: 0,
    cpuScore: 0,
    phase: "playing",
    // 最初のパックはCPU側へ進みます。以降はラリーごとにサーブ方向を交互にします。
    serveDirection: 1,
  };
}

/**
 * パックの中心が盤面を抜けて、ゴール開口を通ったかを判定します。
 * 「左のゴールへ入ったらCPUの得点」のように、得点する側を入口側から決めます。
 */
export function getGoalScorer(position) {
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return null;

  // パックがゴール枠にかかるだけの位置では得点にせず、開口を抜けた場合だけ認めます。
  const insideOpening = position.y >= GOAL_TOP + PUCK_RADIUS
    && position.y <= GOAL_BOTTOM - PUCK_RADIUS;
  if (!insideOpening) return null;
  if (position.x < 0) return "cpu";
  if (position.x > TABLE_WIDTH) return "player";
  return null;
}

/** 得点後の試合状態を新しいオブジェクトで返し、終了後の入力は無視します。 */
export function awardGoal(match, scorer) {
  if (match.phase !== "playing" || (scorer !== "player" && scorer !== "cpu")) return match;

  const next = {
    ...match,
    playerScore: match.playerScore + (scorer === "player" ? 1 : 0),
    cpuScore: match.cpuScore + (scorer === "cpu" ? 1 : 0),
    serveDirection: -match.serveDirection,
  };
  next.phase = next.playerScore >= WINNING_SCORE || next.cpuScore >= WINNING_SCORE
    ? "finished"
    : "playing";
  return next;
}

/**
 * パドルの指示位置を自陣とテーブル内に制限します。
 * 物理更新後にも同じ境界を使うので、入力方法によって中央線を越えません。
 */
export function clampPaddlePosition(position, side) {
  const xMin = side === "player"
    ? PADDLE_MARGIN
    : TABLE_WIDTH / 2 + CENTER_GAP;
  const xMax = side === "player"
    ? TABLE_WIDTH / 2 - CENTER_GAP
    : TABLE_WIDTH - PADDLE_MARGIN;
  const yMin = PADDLE_MARGIN;
  const yMax = TABLE_HEIGHT - PADDLE_MARGIN;

  return {
    x: Math.max(xMin, Math.min(xMax, Number.isFinite(position.x) ? position.x : (xMin + xMax) / 2)),
    y: Math.max(yMin, Math.min(yMax, Number.isFinite(position.y) ? position.y : TABLE_HEIGHT / 2)),
  };
}

/**
 * CPUは自陣にパックが近づいた時だけ追い、遠い時は中央の守備位置へ戻ります。
 * 追従そのものの速さは物理モジュール側で上限を設けます。
 */
export function getCpuTarget(puckPosition) {
  const isThreatening = puckPosition.x > TABLE_WIDTH / 2;
  return clampPaddlePosition(
    {
      x: isThreatening ? Math.min(TABLE_WIDTH - 70, puckPosition.x + 82) : CPU_HOME.x,
      y: isThreatening ? puckPosition.y : TABLE_HEIGHT / 2,
    },
    "cpu",
  );
}

/** 1回の物理ステップで目標に近づける距離を制限します。 */
export function moveToward(current, target, maximumDistance) {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= maximumDistance || distance === 0) return { x: target.x, y: target.y };
  const ratio = maximumDistance / distance;
  return { x: current.x + dx * ratio, y: current.y + dy * ratio };
}
