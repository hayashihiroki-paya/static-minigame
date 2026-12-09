import assert from "node:assert/strict";
import Matter from "matter-js";
import { test } from "node:test";
import {
  CPU_HOME,
  GOAL_BOTTOM,
  GOAL_TOP,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  WINNING_SCORE,
  awardGoal,
  clampPaddlePosition,
  createMatch,
  getCpuTarget,
  getGoalScorer,
} from "../src/games/air-hockey/logic.js";
import {
  CPU_MAX_STEP_DISTANCE,
  advanceWorld,
  createWorld,
} from "../src/games/air-hockey/physics.js";

test("new match starts at zero and serves toward the CPU", () => {
  assert.deepEqual(createMatch(), {
    playerScore: 0,
    cpuScore: 0,
    phase: "playing",
    serveDirection: 1,
  });
});

test("a puck crossing the right goal awards a point to the player", () => {
  assert.equal(getGoalScorer({ x: TABLE_WIDTH + 1, y: TABLE_HEIGHT / 2 }), "player");
});

test("a puck crossing the left goal awards a point to the CPU", () => {
  assert.equal(getGoalScorer({ x: -1, y: TABLE_HEIGHT / 2 }), "cpu");
});

test("a puck outside the opening or still inside the table is not a goal", () => {
  assert.equal(getGoalScorer({ x: -1, y: GOAL_TOP }), null);
  assert.equal(getGoalScorer({ x: TABLE_WIDTH, y: TABLE_HEIGHT / 2 }), null);
  assert.equal(getGoalScorer({ x: Number.NaN, y: 1 }), null);
});

test("scoring creates a new score state and alternates the next serve", () => {
  const match = createMatch();
  const next = awardGoal(match, "player");
  assert.equal(match.playerScore, 0);
  assert.equal(next.playerScore, 1);
  assert.equal(next.cpuScore, 0);
  assert.equal(next.serveDirection, -1);
  assert.equal(next.phase, "playing");
});

test("the first side to five wins and later goals cannot change the result", () => {
  let match = createMatch();
  for (let point = 0; point < WINNING_SCORE; point += 1) {
    match = awardGoal(match, "cpu");
  }

  assert.equal(match.cpuScore, WINNING_SCORE);
  assert.equal(match.phase, "finished");
  assert.equal(awardGoal(match, "player"), match);
});

test("invalid scorer does not alter the match", () => {
  const match = createMatch();
  assert.equal(awardGoal(match, "spectator"), match);
});

test("player and CPU paddle targets stay on their half and inside the table", () => {
  const player = clampPaddlePosition({ x: TABLE_WIDTH, y: -100 }, "player");
  const cpu = clampPaddlePosition({ x: 0, y: TABLE_HEIGHT + 100 }, "cpu");
  assert.ok(player.x < TABLE_WIDTH / 2);
  assert.ok(player.y > 0 && player.y < TABLE_HEIGHT);
  assert.ok(cpu.x > TABLE_WIDTH / 2);
  assert.ok(cpu.y > 0 && cpu.y < TABLE_HEIGHT);
});

test("CPU returns to its home position when the puck is on the player's side", () => {
  assert.deepEqual(getCpuTarget({ x: TABLE_WIDTH / 4, y: 20 }), CPU_HOME);
});

test("CPU follows a threat while remaining within its movement zone", () => {
  const target = getCpuTarget({ x: TABLE_WIDTH * 0.8, y: GOAL_TOP });
  assert.ok(target.x > TABLE_WIDTH / 2);
  assert.ok(target.x < TABLE_WIDTH);
  assert.ok(target.y > 0 && target.y < TABLE_HEIGHT);
});

test("CPU paddle moves toward a threat without exceeding its speed cap", () => {
  const world = createWorld();
  Matter.Body.setPosition(world.puck, { x: TABLE_WIDTH * 0.7, y: GOAL_TOP + 24 }, false);
  const before = { x: world.cpuPaddle.position.x, y: world.cpuPaddle.position.y };

  advanceWorld(world);

  const movement = Math.hypot(
    world.cpuPaddle.position.x - before.x,
    world.cpuPaddle.position.y - before.y,
  );
  assert.ok(movement > 0);
  assert.ok(movement <= CPU_MAX_STEP_DISTANCE + 0.001);
});

test("Matter.js world has no gravity and the puck bounces from a wall", () => {
  const world = createWorld();
  Matter.Body.setPosition(world.puck, { x: TABLE_WIDTH / 2, y: 58 }, false);
  Matter.Body.setVelocity(world.puck, { x: 0, y: -8 });

  for (let step = 0; step < 12; step += 1) advanceWorld(world);

  assert.equal(world.engine.gravity.y, 0);
  assert.ok(world.puck.position.y > 24);
  assert.ok(world.puck.velocity.y > 0);
});

test("a moving player paddle can return a puck through Matter.js collision response", () => {
  const world = createWorld();
  Matter.Body.setPosition(world.puck, { x: 218, y: TABLE_HEIGHT / 2 }, false);
  Matter.Body.setVelocity(world.puck, { x: -7, y: 0 });

  for (let step = 0; step < 12; step += 1) {
    advanceWorld(world, { x: 180, y: TABLE_HEIGHT / 2 });
  }

  assert.ok(world.puck.position.x > 180);
  assert.ok(world.puck.velocity.x > 0);
});
