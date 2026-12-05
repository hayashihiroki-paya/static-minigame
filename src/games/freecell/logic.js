// フリーセルの状態とルールを画面から切り離し、Node.jsでも同じ処理を検証します。
export const SUITS = Object.freeze([
  Object.freeze({ key: "clubs", name: "クラブ", symbol: "♣", color: "black" }),
  Object.freeze({ key: "diamonds", name: "ダイヤ", symbol: "♦", color: "red" }),
  Object.freeze({ key: "hearts", name: "ハート", symbol: "♥", color: "red" }),
  Object.freeze({ key: "spades", name: "スペード", symbol: "♠", color: "black" }),
]);

const RANK_COUNT = 13;
const TABLEAU_COLUMN_COUNT = 8;
const FREE_CELL_COUNT = 4;

export function createDeck() {
  // カードの同一性はスートと数字の組で表し、表示文字列に依存させません。
  return SUITS.flatMap((suit) =>
    Array.from({ length: RANK_COUNT }, (_, index) => ({ suit: suit.key, rank: index + 1 })),
  );
}

export function shuffleDeck(deck, random = Math.random) {
  const shuffled = deck.map((card) => ({ ...card }));

  // Fisher–Yates法では、後ろから確定させるカードを残り全体から一様に選びます。
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError("乱数関数は0以上1未満の数を返してください。");
    }

    const swapIndex = Math.floor(value * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

function isKnownCard(card) {
  return (
    card !== null &&
    typeof card === "object" &&
    SUITS.some((suit) => suit.key === card.suit) &&
    Number.isInteger(card.rank) &&
    card.rank >= 1 &&
    card.rank <= RANK_COUNT
  );
}

export function createGameFromDeck(deck) {
  if (!Array.isArray(deck) || deck.length !== 52 || deck.some((card) => !isKnownCard(card))) {
    throw new RangeError("52枚の標準デッキを指定してください。");
  }

  const cardKeys = new Set(deck.map((card) => `${card.suit}:${card.rank}`));
  if (cardKeys.size !== 52) {
    throw new RangeError("デッキに同じカードが重複しています。");
  }

  const tableau = Array.from({ length: TABLEAU_COLUMN_COUNT }, () => []);

  // 左から順番に配ると、最初の4列が7枚、残りの4列が6枚になります。
  deck.forEach((card, index) => tableau[index % TABLEAU_COLUMN_COUNT].push({ ...card }));

  return {
    tableau,
    freeCells: Array(FREE_CELL_COUNT).fill(null),
    foundations: Object.fromEntries(SUITS.map((suit) => [suit.key, []])),
    moves: 0,
    isWon: false,
  };
}

export function createGame(random = Math.random) {
  return createGameFromDeck(shuffleDeck(createDeck(), random));
}

export function cloneGame(game) {
  // やり直し用に初期状態を保持できるよう、カードと入れ物をすべて複製します。
  return {
    tableau: game.tableau.map((column) => column.map((card) => ({ ...card }))),
    freeCells: game.freeCells.map((card) => (card ? { ...card } : null)),
    foundations: Object.fromEntries(
      SUITS.map((suit) => [suit.key, game.foundations[suit.key].map((card) => ({ ...card }))]),
    ),
    moves: game.moves,
    isWon: game.isWon,
  };
}

function getCardColor(card) {
  return SUITS.find((suit) => suit.key === card.suit)?.color ?? null;
}

export function isValidSequence(cards) {
  if (!Array.isArray(cards) || cards.length === 0 || cards.some((card) => !isKnownCard(card))) {
    return false;
  }

  // 列は下から上へ保存します。上のカードは数字が1小さく、色が反対です。
  for (let index = 1; index < cards.length; index += 1) {
    const lowerCard = cards[index - 1];
    const upperCard = cards[index];
    if (
      lowerCard.rank !== upperCard.rank + 1 ||
      getCardColor(lowerCard) === getCardColor(upperCard)
    ) {
      return false;
    }
  }

  return true;
}

function getSourceCards(game, source) {
  if (!source || typeof source !== "object") return null;

  if (source.zone === "tableau") {
    const column = game.tableau[source.columnIndex];
    if (
      !Array.isArray(column) ||
      !Number.isInteger(source.cardIndex) ||
      source.cardIndex < 0 ||
      source.cardIndex >= column.length
    ) {
      return null;
    }

    return column.slice(source.cardIndex);
  }

  if (source.zone === "freecell") {
    const card = game.freeCells[source.index];
    return card ? [card] : null;
  }

  return null;
}

export function canSelectSource(game, source) {
  if (game.isWon) return false;
  const cards = getSourceCards(game, source);
  return cards !== null && isValidSequence(cards);
}

function countEmptyCells(game) {
  return game.freeCells.filter((card) => card === null).length;
}

export function getSequenceCapacity(game, destinationColumnIndex) {
  // 移動先の空列は完成した列を置く場所なので、途中の退避場所には数えません。
  const temporaryColumns = game.tableau.filter(
    (column, index) => column.length === 0 && index !== destinationColumnIndex,
  ).length;

  // 空きセル1つは一時置き場1つ、空列1つは置き換えで一時置き場を2倍にします。
  return (countEmptyCells(game) + 1) * 2 ** temporaryColumns;
}

function canPlaceOnTableau(game, cards, destinationColumnIndex) {
  const destination = game.tableau[destinationColumnIndex];
  if (!Array.isArray(destination) || !isValidSequence(cards)) return false;

  if (destination.length > 0) {
    const movingBottomCard = cards[0];
    const destinationTopCard = destination.at(-1);
    if (
      destinationTopCard.rank !== movingBottomCard.rank + 1 ||
      getCardColor(destinationTopCard) === getCardColor(movingBottomCard)
    ) {
      return false;
    }
  }

  return cards.length <= getSequenceCapacity(game, destinationColumnIndex);
}

function isSamePile(source, destination) {
  if (source.zone !== destination.zone) return false;
  if (source.zone === "tableau") return source.columnIndex === destination.columnIndex;
  return source.zone === "freecell" && source.index === destination.index;
}

export function moveCards(game, source, destination) {
  if (game.isWon || !canSelectSource(game, source) || !destination || isSamePile(source, destination)) {
    return game;
  }

  const cards = getSourceCards(game, source);
  let destinationTypeIsValid = false;

  if (destination.zone === "tableau") {
    destinationTypeIsValid =
      Number.isInteger(destination.columnIndex) &&
      destination.columnIndex >= 0 &&
      destination.columnIndex < game.tableau.length &&
      canPlaceOnTableau(game, cards, destination.columnIndex);
  } else if (destination.zone === "freecell") {
    destinationTypeIsValid =
      source.zone === "tableau" &&
      cards.length === 1 &&
      Number.isInteger(destination.index) &&
      destination.index >= 0 &&
      destination.index < game.freeCells.length &&
      game.freeCells[destination.index] === null;
  } else if (destination.zone === "foundation") {
    const suit = SUITS[destination.suitIndex];
    const foundation = suit && game.foundations[suit.key];
    const topCard = foundation?.at(-1);
    destinationTypeIsValid =
      cards.length === 1 &&
      Array.isArray(foundation) &&
      cards[0].suit === suit.key &&
      cards[0].rank === (topCard ? topCard.rank + 1 : 1);
  }

  if (!destinationTypeIsValid) return game;

  const next = cloneGame(game);

  if (source.zone === "tableau") {
    next.tableau[source.columnIndex].splice(source.cardIndex);
  } else {
    next.freeCells[source.index] = null;
  }

  if (destination.zone === "tableau") {
    next.tableau[destination.columnIndex].push(...cards.map((card) => ({ ...card })));
  } else if (destination.zone === "freecell") {
    next.freeCells[destination.index] = { ...cards[0] };
  } else {
    const suit = SUITS[destination.suitIndex];
    next.foundations[suit.key].push({ ...cards[0] });
  }

  next.moves += 1;
  next.isWon = SUITS.every((suit) => next.foundations[suit.key].length === RANK_COUNT);
  return next;
}
