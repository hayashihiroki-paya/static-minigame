// 固定カード配置でフリーセルのルールを再現し、空き場所による移動上限も確認します。
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SUITS,
  canSelectSource,
  cloneGame,
  createDeck,
  createGame,
  createGameFromDeck,
  getSequenceCapacity,
  isValidSequence,
  moveCards,
  shuffleDeck,
} from "../src/games/freecell/logic.js";

function card(suit, rank) {
  return { suit, rank };
}

function emptyGame() {
  return {
    tableau: Array.from({ length: 8 }, () => []),
    freeCells: Array(4).fill(null),
    foundations: Object.fromEntries(SUITS.map((suit) => [suit.key, []])),
    moves: 0,
    isWon: false,
  };
}

function completeCardList(game) {
  return [
    ...game.tableau.flat(),
    ...game.freeCells.filter(Boolean),
    ...SUITS.flatMap((suit) => game.foundations[suit.key]),
  ];
}

test("標準デッキは52種類で、初期配布は左4列に7枚、右4列に6枚", () => {
  const deck = createDeck();
  const game = createGameFromDeck(deck);
  const identities = completeCardList(game).map(({ suit, rank }) => `${suit}:${rank}`);

  assert.equal(deck.length, 52);
  assert.equal(new Set(identities).size, 52);
  assert.deepEqual(game.tableau.map((column) => column.length), [7, 7, 7, 7, 6, 6, 6, 6]);
  assert.deepEqual(game.freeCells, [null, null, null, null]);
  assert.equal(game.moves, 0);
  assert.equal(game.isWon, false);
});

test("注入した乱数でシャッフルと新しいゲームを再現できる", () => {
  let randomCalls = 0;
  const firstShuffle = shuffleDeck(createDeck(), () => {
    randomCalls += 1;
    return 0.37;
  });
  const secondShuffle = shuffleDeck(createDeck(), () => 0.37);
  const firstGame = createGame(() => 0.37);
  const secondGame = createGame(() => 0.37);

  assert.deepEqual(firstShuffle, secondShuffle);
  assert.equal(randomCalls, 51);
  assert.deepEqual(firstGame, secondGame);
});

test("重複カード、不正なデッキ、範囲外の乱数を拒否する", () => {
  const deck = createDeck();
  assert.throws(() => createGameFromDeck([...deck.slice(0, 51), deck[0]]), RangeError);
  assert.throws(() => createGameFromDeck([...deck.slice(0, 51), card("clubs", 14)]), RangeError);
  assert.throws(() => shuffleDeck(deck, () => 1), RangeError);
  assert.throws(() => shuffleDeck(deck, () => Number.NaN), RangeError);
});

test("場札のカード列は下から降順で、隣同士が赤黒交互なら有効", () => {
  assert.equal(
    isValidSequence([
      card("hearts", 9),
      card("clubs", 8),
      card("diamonds", 7),
      card("spades", 6),
    ]),
    true,
  );
  assert.equal(isValidSequence([card("hearts", 9), card("diamonds", 8)]), false);
  assert.equal(isValidSequence([card("hearts", 9), card("clubs", 7)]), false);
  assert.equal(isValidSequence([]), false);
});

test("複数枚移動の上限は空きセルと移動先以外の空列から決まる", () => {
  const game = emptyGame();
  game.tableau[0] = [
    card("hearts", 9),
    card("clubs", 8),
    card("diamonds", 7),
    card("spades", 6),
    card("hearts", 5),
    card("clubs", 4),
  ];
  for (let index = 2; index < 8; index += 1) game.tableau[index] = [card("spades", 13)];

  assert.equal(getSequenceCapacity(game, 1), 5);
  game.freeCells[0] = card("diamonds", 12);
  assert.equal(getSequenceCapacity(game, 1), 4);
  game.freeCells[0] = null;
  game.tableau[2] = [];
  assert.equal(getSequenceCapacity(game, 1), 10);
});

test("空き場所で一枚ずつ移せる長さの列を動かし、元の盤面を変えない", () => {
  const game = emptyGame();
  const sequence = [
    card("hearts", 9),
    card("clubs", 8),
    card("diamonds", 7),
    card("spades", 6),
    card("hearts", 5),
    card("clubs", 4),
  ];
  game.tableau[0] = sequence;
  for (let index = 2; index < 8; index += 1) game.tableau[index] = [card("spades", 13)];

  const blocked = moveCards(
    game,
    { zone: "tableau", columnIndex: 0, cardIndex: 0 },
    { zone: "tableau", columnIndex: 1 },
  );
  assert.strictEqual(blocked, game);
  assert.equal(game.tableau[0].length, 6);

  game.tableau[2] = [];
  assert.equal(canSelectSource(game, { zone: "tableau", columnIndex: 0, cardIndex: 0 }), true);
  const moved = moveCards(
    game,
    { zone: "tableau", columnIndex: 0, cardIndex: 0 },
    { zone: "tableau", columnIndex: 1 },
  );

  assert.notStrictEqual(moved, game);
  assert.deepEqual(moved.tableau[0], []);
  assert.deepEqual(moved.tableau[1], sequence);
  assert.equal(moved.moves, 1);
  assert.equal(game.tableau[0].length, 6);
});

test("場札には一段小さい反対色だけを重ね、違法な移動は状態を変えない", () => {
  const game = emptyGame();
  game.tableau[0] = [card("hearts", 8)];
  game.tableau[1] = [card("spades", 9)];
  game.tableau[2] = [card("diamonds", 9)];

  const legal = moveCards(
    game,
    { zone: "tableau", columnIndex: 0, cardIndex: 0 },
    { zone: "tableau", columnIndex: 1 },
  );
  const sameColor = moveCards(
    game,
    { zone: "tableau", columnIndex: 0, cardIndex: 0 },
    { zone: "tableau", columnIndex: 2 },
  );
  const sameColumn = moveCards(
    game,
    { zone: "tableau", columnIndex: 0, cardIndex: 0 },
    { zone: "tableau", columnIndex: 0 },
  );

  assert.deepEqual(legal.tableau[1], [card("spades", 9), card("hearts", 8)]);
  assert.strictEqual(sameColor, game);
  assert.strictEqual(sameColumn, game);
});

test("空きセルには一枚だけ置けて、使用中のセルやセル間の移動は拒否する", () => {
  const game = emptyGame();
  game.tableau[0] = [card("clubs", 11), card("hearts", 10)];
  const multiCardMove = moveCards(
    game,
    { zone: "tableau", columnIndex: 0, cardIndex: 0 },
    { zone: "freecell", index: 0 },
  );
  const oneCardMove = moveCards(
    game,
    { zone: "tableau", columnIndex: 0, cardIndex: 1 },
    { zone: "freecell", index: 0 },
  );

  assert.strictEqual(multiCardMove, game);
  assert.deepEqual(oneCardMove.freeCells[0], card("hearts", 10));
  assert.equal(oneCardMove.tableau[0].length, 1);

  oneCardMove.freeCells[1] = card("diamonds", 6);
  const occupiedCell = moveCards(
    oneCardMove,
    { zone: "tableau", columnIndex: 0, cardIndex: 0 },
    { zone: "freecell", index: 0 },
  );
  const cellToCell = moveCards(
    oneCardMove,
    { zone: "freecell", index: 0 },
    { zone: "freecell", index: 2 },
  );
  assert.strictEqual(occupiedCell, oneCardMove);
  assert.strictEqual(cellToCell, oneCardMove);
  assert.equal(canSelectSource(oneCardMove, { zone: "freecell", index: 0 }), true);
  assert.equal(canSelectSource(oneCardMove, { zone: "freecell", index: 3 }), false);
});

test("組札はエースから同じスートの順番で積み、空きセルからも移せる", () => {
  const game = emptyGame();
  game.freeCells[0] = card("hearts", 1);
  game.freeCells[1] = card("hearts", 2);
  game.freeCells[2] = card("spades", 1);

  const ace = moveCards(
    game,
    { zone: "freecell", index: 0 },
    { zone: "foundation", suitIndex: 2 },
  );
  const two = moveCards(
    ace,
    { zone: "freecell", index: 1 },
    { zone: "foundation", suitIndex: 2 },
  );
  const wrongSuit = moveCards(
    two,
    { zone: "freecell", index: 2 },
    { zone: "foundation", suitIndex: 2 },
  );

  assert.deepEqual(two.foundations.hearts, [card("hearts", 1), card("hearts", 2)]);
  assert.strictEqual(wrongSuit, two);
  assert.equal(two.moves, 2);
  assert.equal(game.foundations.hearts.length, 0);
});

test("各スートのキングを最後に組札へ移すとクリアになる", () => {
  const game = emptyGame();
  for (const suit of SUITS) {
    game.foundations[suit.key] = Array.from({ length: 12 }, (_, index) =>
      card(suit.key, index + 1),
    );
  }
  game.freeCells = SUITS.map((suit) => card(suit.key, 13));

  let current = game;
  SUITS.forEach((suit, index) => {
    current = moveCards(
      current,
      { zone: "freecell", index },
      { zone: "foundation", suitIndex: index },
    );
    assert.equal(current.isWon, index === SUITS.length - 1);
  });

  assert.equal(current.moves, 4);
  assert.equal(SUITS.every((suit) => current.foundations[suit.key].length === 13), true);
  assert.strictEqual(
    moveCards(current, { zone: "freecell", index: 0 }, { zone: "tableau", columnIndex: 0 }),
    current,
  );
});

test("初期状態の複製は再開に使え、後の移動で初期盤面を変えない", () => {
  const initial = createGame(() => 0.42);
  const restarted = cloneGame(initial);
  restarted.tableau[0].pop();
  restarted.moves = 8;
  restarted.isWon = true;

  assert.notDeepEqual(restarted.tableau, initial.tableau);
  assert.equal(initial.moves, 0);
  assert.equal(initial.isWon, false);
  assert.equal(initial.tableau[0].length, 7);
});
