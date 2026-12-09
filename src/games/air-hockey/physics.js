import Matter from "matter-js";
import {
  CPU_HOME,
  GOAL_BOTTOM,
  GOAL_TOP,
  PADDLE_RADIUS,
  PLAYER_HOME,
  PUCK_RADIUS,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  clampPaddlePosition,
  getCpuTarget,
  getGoalScorer,
  moveToward,
} from "./logic.js";

const { Bodies, Body, Composite, Engine } = Matter;
export const PHYSICS_STEP_MS = 1000 / 60;
export const CPU_MAX_STEP_DISTANCE = 3.8;

const WALL_THICKNESS = 40;
const PLAYER_SPEED_PER_STEP = 7;
const MAX_PUCK_SPEED = 15;

function createPaddle(label, home) {
  return Bodies.circle(home.x, home.y, PADDLE_RADIUS, {
    label: label,
    isStatic: true,
    restitution: 0.9,
    friction: 0,
    frictionStatic: 0,
    // パドルは目標位置へ移動する静的ボディです。位置差から速度を計算して、
    // パックとぶつかった時に動いていた方向へ押し返す効果も伝えます。
  });
}

function createWalls() {
  const options = { isStatic: true, restitution: 0.92, friction: 0.04 };
  const goalOpening = GOAL_BOTTOM - GOAL_TOP;
  const upperWallHeight = GOAL_TOP;
  const lowerWallHeight = TABLE_HEIGHT - GOAL_BOTTOM;

  return [
    Bodies.rectangle(TABLE_WIDTH / 2, 0, TABLE_WIDTH, WALL_THICKNESS, options),
    Bodies.rectangle(TABLE_WIDTH / 2, TABLE_HEIGHT, TABLE_WIDTH, WALL_THICKNESS, options),
    Bodies.rectangle(0, upperWallHeight / 2, WALL_THICKNESS, upperWallHeight, options),
    Bodies.rectangle(0, GOAL_BOTTOM + lowerWallHeight / 2, WALL_THICKNESS, lowerWallHeight, options),
    Bodies.rectangle(TABLE_WIDTH, upperWallHeight / 2, WALL_THICKNESS, upperWallHeight, options),
    Bodies.rectangle(TABLE_WIDTH, GOAL_BOTTOM + lowerWallHeight / 2, WALL_THICKNESS, lowerWallHeight, options),
    // ゴールの上下に枠を置き、パックが斜めに出た時も盤外へ抜けにくくします。
    Bodies.rectangle(WALL_THICKNESS, GOAL_TOP, WALL_THICKNESS, 8, options),
    Bodies.rectangle(WALL_THICKNESS, GOAL_BOTTOM, WALL_THICKNESS, 8, options),
    Bodies.rectangle(TABLE_WIDTH - WALL_THICKNESS, GOAL_TOP, WALL_THICKNESS, 8, options),
    Bodies.rectangle(TABLE_WIDTH - WALL_THICKNESS, GOAL_BOTTOM, WALL_THICKNESS, 8, options),
  ];
}

export function createWorld() {
  const engine = Engine.create({
    enableSleeping: false,
    positionIterations: 8,
    velocityIterations: 6,
  });
  // Matter.jsは既定で下向きの重力を使うため、エアホッケーでは両軸を明示的に0にします。
  engine.gravity.x = 0;
  engine.gravity.y = 0;
  engine.gravity.scale = 0;

  const puck = Bodies.circle(TABLE_WIDTH / 2, TABLE_HEIGHT / 2, PUCK_RADIUS, {
    label: "puck",
    restitution: 0.94,
    friction: 0.015,
    frictionAir: 0.0025,
    density: 0.004,
    slop: 0.01,
  });
  const playerPaddle = createPaddle("player-paddle", PLAYER_HOME);
  const cpuPaddle = createPaddle("cpu-paddle", CPU_HOME);
  const walls = createWalls();

  Composite.add(engine.world, [...walls, puck, playerPaddle, cpuPaddle]);
  return { engine, puck, playerPaddle, cpuPaddle };
}

function movePaddle(body, side, target, speedPerStep) {
  const boundedTarget = clampPaddlePosition(target, side);
  const next = moveToward(body.position, boundedTarget, speedPerStep);

  // setPositionの第3引数で移動量から速度を更新し、打ち返す力にも動きを反映します。
  Body.setPosition(body, next, true);
}

function capPuckSpeed(puck) {
  const speed = Math.hypot(puck.velocity.x, puck.velocity.y);
  if (speed <= MAX_PUCK_SPEED) return;
  const ratio = MAX_PUCK_SPEED / speed;
  Body.setVelocity(puck, { x: puck.velocity.x * ratio, y: puck.velocity.y * ratio });
}

/** Matter.Engineを1ステップだけ進め、ゴールに入った側を返します。 */
export function advanceWorld(world, playerTarget = null) {
  if (playerTarget) {
    movePaddle(world.playerPaddle, "player", playerTarget, PLAYER_SPEED_PER_STEP);
  } else {
    // 入力を離した後に前フレームのパドル速度が衝突へ残らないよう停止します。
    Body.setPosition(world.playerPaddle, world.playerPaddle.position, true);
  }

  const cpuTarget = getCpuTarget(world.puck.position);
  movePaddle(world.cpuPaddle, "cpu", cpuTarget, CPU_MAX_STEP_DISTANCE);
  Engine.update(world.engine, PHYSICS_STEP_MS);
  capPuckSpeed(world.puck);
  return getGoalScorer(world.puck.position);
}

/** 得点後に同じ盤面を使い、速度・回転を消して中央から次のラリーを始めます。 */
export function servePuck(world, direction) {
  Body.setPosition(world.puck, { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT / 2 }, false);
  Body.setAngle(world.puck, 0);
  Body.setVelocity(world.puck, { x: direction * 4.4, y: 0 });
  Body.setAngularVelocity(world.puck, 0);
}
