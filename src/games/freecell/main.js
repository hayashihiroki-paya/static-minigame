import {
  SUITS,
  canSelectSource,
  cloneGame,
  createGame,
  moveCards,
} from "./logic.js";

const RANK_LABELS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

const GAME_STYLES = `
  :host { display: block; color: #1c2638; font-family: Inter, "Noto Sans JP", "Yu Gothic", sans-serif; }
  * { box-sizing: border-box; }
  .game { padding: clamp(1rem, 3vw, 2rem); border: 1px solid #dfe5f2; border-radius: 1.4rem; background: #fff; box-shadow: 0 1rem 3rem rgb(34 48 80 / 7%); }
  .header { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1rem; margin-bottom: 1.25rem; }
  .eyebrow { margin: 0 0 .35rem; color: #5369c8; font-size: .75rem; font-weight: 800; letter-spacing: .14em; }
  h1 { margin: 0; font-size: clamp(1.7rem, 5vw, 2.4rem); }
  .instructions { max-width: 48rem; margin: .65rem 0 0; color: #566176; line-height: 1.65; }
  .toolbar { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1rem; }
  button { color: inherit; font: inherit; touch-action: manipulation; }
  .action { min-height: 2.65rem; padding: .55rem .9rem; border: 1px solid #ccd4e7; border-radius: .65rem; background: #f7f8fc; font-weight: 700; cursor: pointer; }
  .action--primary { border-color: #4054b2; background: #4054b2; color: #fff; }
  .action:disabled { opacity: .5; cursor: not-allowed; }
  .piles { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(.5rem, 2vw, 1.5rem); margin-bottom: 1.25rem; }
  .pile-group h2 { margin: 0 0 .45rem; color: #566176; font-size: .82rem; }
  .pile-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(.2rem, 1vw, .55rem); }
  .pile, .card { position: relative; display: grid; width: 100%; min-width: 0; min-height: 4.35rem; place-items: center; padding: .25rem; border: 1px solid #b9c4db; border-radius: .55rem; background: #f8faff; cursor: pointer; }
  .pile { border-style: dashed; }
  .pile:focus-visible, .card:focus-visible, .column-target:focus-visible, .action:focus-visible { outline: 3px solid #5369c8; outline-offset: 2px; z-index: 3; }
  .pile--filled, .card { border-style: solid; background: #fff; box-shadow: 0 .15rem .35rem rgb(34 48 80 / 8%); }
  .pile--selected, .card--selected { border-color: #a76c00; outline: 3px solid #efbd4d; outline-offset: 1px; }
  .pile-label { color: #68748a; font-size: .7rem; text-align: center; }
  .card-face { position: relative; display: block; width: 100%; height: 100%; min-height: 3.75rem; }
  .rank { position: absolute; top: .1rem; left: .2rem; font-size: clamp(.68rem, 2.3vw, .9rem); font-weight: 800; }
  /* 重ねたカードの下側は次のカードに隠れるため、スート記号を見える上端へ置きます。 */
  .suit { position: absolute; top: .05rem; right: .2rem; font-size: clamp(.7rem, 2.4vw, 1rem); }
  .red { color: #bd3346; }
  .black { color: #202a3a; }
  .tableau-heading { margin: 0 0 .45rem; color: #566176; font-size: .82rem; }
  .tableau { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: clamp(.15rem, .8vw, .5rem); align-items: start; }
  .column { display: flex; min-width: 0; min-height: 5.4rem; flex-direction: column; align-items: stretch; }
  .card { min-height: 4.2rem; flex: none; padding: .15rem; }
  .card + .card { margin-top: -2.85rem; }
  .column-target { min-height: 2rem; margin-top: .35rem; padding: .2rem .05rem; border: 1px dashed #b9c4db; border-radius: .45rem; background: #f8faff; color: #566176; font-size: .67rem; line-height: 1.2; cursor: pointer; }
  .column-target--empty { min-height: 4.2rem; margin-top: 0; }
  .status { min-height: 3rem; margin: 1rem 0 0; padding: .75rem 1rem; border-radius: .7rem; background: #eef2ff; color: #293a86; line-height: 1.5; }
  .move-count { margin-left: auto; align-self: center; color: #566176; font-variant-numeric: tabular-nums; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; clip-path: inset(50%); }
  @media (max-width: 480px) {
    .game { padding: .85rem; border-radius: 1rem; }
    .piles { gap: .45rem; }
    .pile, .card { min-height: 3.9rem; border-radius: .4rem; }
    .card-face { min-height: 3.4rem; }
    .card + .card { margin-top: -2.55rem; }
    .column-target--empty { min-height: 3.9rem; }
    .column-target { font-size: .58rem; }
  }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; } }
`;

function cardName(card) {
  const suit = SUITS.find((item) => item.key === card.suit);
  return `${suit.name}の${RANK_LABELS[card.rank]}`;
}

function cardMarkup(card) {
  const suit = SUITS.find((item) => item.key === card.suit);
  const colorClass = suit.color === "red" ? "red" : "black";
  return `<span class="card-face ${colorClass}" aria-hidden="true"><span class="rank">${RANK_LABELS[card.rank]}</span><span class="suit">${suit.symbol}</span></span>`;
}

class FreecellGame extends HTMLElement {
  constructor() {
    super();
    this._game = null;
    this._initialGame = null;
    this._selection = null;
    this._status = "";
    this._handleClick = this._handleClick.bind(this);
  }

  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });

    // Shadow DOMに閉じ込めたスタイルとイベント委譲で、ゲームUIを1つの要素にまとめます。
    this.shadowRoot.addEventListener("click", this._handleClick);
    if (!this._game) this._startNewGame(false);
    this._render();
  }

  disconnectedCallback() {
    // 要素がページから外れたら、Shadow DOMに付けたリスナーも外します。
    this.shadowRoot?.removeEventListener("click", this._handleClick);
  }

  _startNewGame(showMessage = true) {
    this._game = createGame();
    this._initialGame = cloneGame(this._game);
    this._selection = null;
    this._status = showMessage
      ? "新しいゲームを配りました。移動するカードを選んでください。"
      : "カードを選び、移動先を選んでください。場札のカード列は空きセルと空列を使って移動します。";
  }

  _renderFreeCell(index) {
    const card = this._game.freeCells[index];
    const selected = this._selection?.zone === "freecell" && this._selection.index === index;
    const description = card ? `${cardName(card)}、カード` : "空き";
    return `<button class="pile ${card ? "pile--filled" : ""} ${selected ? "pile--selected" : ""}" type="button" data-zone="freecell" data-index="${index}" data-focus-key="freecell-${index}" aria-label="空きセル${index + 1}、${description}${selected ? "、選択中" : ""}" aria-pressed="${selected}">${card ? cardMarkup(card) : `<span class="pile-label">空き<br />${index + 1}</span>`}</button>`;
  }

  _renderFoundation(index, suit) {
    const cards = this._game.foundations[suit.key];
    const card = cards.at(-1);
    const description = card ? `${cardName(card)}、一番上` : "空";
    return `<button class="pile ${card ? "pile--filled" : ""}" type="button" data-zone="foundation" data-suit-index="${index}" data-focus-key="foundation-${index}" aria-label="${suit.name}の組札、${description}">${card ? cardMarkup(card) : `<span class="pile-label">${suit.symbol}<br />組札</span>`}</button>`;
  }

  _renderTableauColumn(column, columnIndex) {
    const selectedColumn = this._selection?.zone === "tableau" && this._selection.columnIndex === columnIndex;
    const cards = column
      .map((card, cardIndex) => {
        const selected = selectedColumn && cardIndex >= this._selection.cardIndex;
        return `<button class="card ${selected ? "card--selected" : ""}" type="button" data-zone="tableau" data-column-index="${columnIndex}" data-card-index="${cardIndex}" data-focus-key="tableau-card-${columnIndex}-${cardIndex}" aria-label="${cardName(card)}、場札の列${columnIndex + 1}${selected ? "、選択中" : ""}" aria-pressed="${selected}">${cardMarkup(card)}</button>`;
      })
      .join("");
    const isEmpty = column.length === 0;
    const targetLabel = isEmpty ? `空の列${columnIndex + 1}へ移動` : `場札の列${columnIndex + 1}へ移動`;
    return `<div class="column" role="group" aria-label="場札の列${columnIndex + 1}">${cards}<button class="column-target ${isEmpty ? "column-target--empty" : ""}" type="button" data-zone="tableau" data-column-index="${columnIndex}" data-focus-key="tableau-column-${columnIndex}" aria-label="${targetLabel}">${isEmpty ? `空の列<br />${columnIndex + 1}` : "この列へ"}</button></div>`;
  }

  _render() {
    if (!this.shadowRoot || !this._game) return;

    // 状態更新後も同じ操作位置へフォーカスを戻し、キーボードで手を続けやすくします。
    const focusedKey = this.shadowRoot.activeElement?.dataset.focusKey;

    this.shadowRoot.innerHTML = `
      <style>${GAME_STYLES}</style>
      <section class="game" aria-labelledby="freecell-title">
        <header class="header">
          <div>
            <p class="eyebrow">CARD GAME</p>
            <h1 id="freecell-title">フリーセル</h1>
            <p class="instructions">カードを選んでから移動先を選びます。場札は数字の降順・赤黒交互に重ね、エースから同じスートの組札を作ります。</p>
          </div>
        </header>
        <div class="toolbar" aria-label="ゲーム操作">
          <button class="action action--primary" type="button" data-action="new-game" data-focus-key="action-new-game">新しいゲーム</button>
          <button class="action" type="button" data-action="restart" data-focus-key="action-restart">この配りをやり直す</button>
          <button class="action" type="button" data-action="cancel" data-focus-key="action-cancel" ${this._selection ? "" : "disabled"}>選択を解除</button>
          <span class="move-count">手数: <strong>${this._game.moves}</strong></span>
        </div>
        <section class="piles" aria-label="空きセルと組札">
          <div class="pile-group"><h2>空きセル</h2><div class="pile-row">${this._game.freeCells.map((_, index) => this._renderFreeCell(index)).join("")}</div></div>
          <div class="pile-group"><h2>組札</h2><div class="pile-row">${SUITS.map((suit, index) => this._renderFoundation(index, suit)).join("")}</div></div>
        </section>
        <h2 class="tableau-heading">場札</h2>
        <section class="tableau" aria-label="場札">
          ${this._game.tableau.map((column, index) => this._renderTableauColumn(column, index)).join("")}
        </section>
        <p class="status" role="status" aria-live="polite">${this._status}</p>
      </section>
    `;

    if (focusedKey) {
      this.shadowRoot.querySelector(`[data-focus-key="${focusedKey}"]`)?.focus({ preventScroll: true });
    }
  }

  _selectSource(source) {
    if (!canSelectSource(this._game, source)) {
      this._status = "そのカード列は選べません。場札の列では数字の降順・赤黒交互を確認してください。";
      this._render();
      return;
    }

    this._selection = source;
    const card = source.zone === "freecell"
      ? this._game.freeCells[source.index]
      : this._game.tableau[source.columnIndex][source.cardIndex];
    this._status = `${cardName(card)}を含むカード${source.zone === "tableau" ? "列" : ""}を選びました。移動先を選んでください。`;
    this._render();
  }

  _moveSelection(destination) {
    const next = moveCards(this._game, this._selection, destination);
    if (next === this._game) {
      this._status = "その移動はできません。カードの順番、スート、空きセル・空列を確認してください。選択は解除されていません。";
      this._render();
      return;
    }

    this._game = next;
    this._selection = null;
    this._status = next.isWon
      ? `クリアです。${next.moves}手ですべてのカードを組札に移しました。`
      : `カードを移動しました。手数は${next.moves}手です。`;
    this._render();
  }

  _handleClick(event) {
    const button = event.target.closest("button");
    if (!button) return;

    if (button.dataset.action === "new-game") {
      this._startNewGame();
      this._render();
      return;
    }

    if (button.dataset.action === "restart") {
      this._game = cloneGame(this._initialGame);
      this._selection = null;
      this._status = "現在の配りを最初からやり直しました。";
      this._render();
      return;
    }

    if (button.dataset.action === "cancel") {
      const previousSelection = this._selection;
      this._selection = null;
      this._status = "カードの選択を解除しました。";
      const focusKey = previousSelection?.zone === "freecell"
        ? `freecell-${previousSelection.index}`
        : previousSelection
          ? `tableau-card-${previousSelection.columnIndex}-${previousSelection.cardIndex}`
          : null;
      this._render();
      if (focusKey) this.shadowRoot.querySelector(`[data-focus-key="${focusKey}"]`)?.focus({ preventScroll: true });
      return;
    }

    const zone = button.dataset.zone;
    if (zone === "tableau") {
      const columnIndex = Number(button.dataset.columnIndex);
      const cardIndex = button.dataset.cardIndex === undefined
        ? undefined
        : Number(button.dataset.cardIndex);

      if (!this._selection) {
        if (cardIndex === undefined) {
          this._status = "移動するカードを選んでから空の列を選んでください。";
          this._render();
        } else {
          this._selectSource({ zone, columnIndex, cardIndex });
        }
      } else if (
        this._selection.zone === "tableau" &&
        this._selection.columnIndex === columnIndex &&
        this._selection.cardIndex === cardIndex
      ) {
        this._selection = null;
        this._status = "カードの選択を解除しました。";
        this._render();
      } else {
        this._moveSelection({ zone, columnIndex });
      }
      return;
    }

    if (zone === "freecell") {
      const index = Number(button.dataset.index);
      if (!this._selection) {
        if (this._game.freeCells[index]) this._selectSource({ zone, index });
        else {
          this._status = "移動するカードを選んでください。";
          this._render();
        }
      } else if (this._selection.zone === "freecell" && this._selection.index === index) {
        this._selection = null;
        this._status = "カードの選択を解除しました。";
        this._render();
      } else {
        this._moveSelection({ zone, index });
      }
      return;
    }

    if (zone === "foundation") {
      if (this._selection) {
        this._moveSelection({ zone, suitIndex: Number(button.dataset.suitIndex) });
      } else {
        this._status = "組札へ移すカードを選んでください。";
        this._render();
      }
    }
  }
}

if (!customElements.get("freecell-game")) {
  customElements.define("freecell-game", FreecellGame);
}
