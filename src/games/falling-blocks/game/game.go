// Package gameはブラウザーに依存しない落ち物パズルのルールを持ちます。
// 画面から切り離すことで、同じルールをPC上のテストとページ用WebAssemblyの両方で使えます。
package game

import "math/rand"

const (
	// BoardWidthとBoardHeightは盤面の幅と高さをマス数で表します。
	BoardWidth  = 10
	BoardHeight = 20

	// gravityIntervalMsは落下間隔です。経過時間を呼び出し側から受け取るため、
	// テストでは実時間を待たずにゲーム時計を進められます。
	gravityIntervalMs = 500
)

// Kindは形状の識別番号です。0から始めることで回転表や表示ラベルの添字としても使えます。
type Kind uint8

const (
	KindI Kind = iota
	KindO
	KindT
	KindS
	KindZ
	KindJ
	KindL
)

// Cellは操作中のブロック左上から一つのマスまでの相対位置です。
type Cell struct {
	X int `json:"x"`
	Y int `json:"y"`
}

// Pieceは形状と位置を持ちます。Rotationは0から3までの向きを表します。
type Piece struct {
	Kind     Kind
	X        int
	Y        int
	Rotation int
}

// SnapshotはJavaScript描画側が必要とする読み取り用の状態です。
// 盤面を値としてコピーするため、画面側からゲームの状態を変更できません。
type Snapshot struct {
	Board            [BoardHeight][BoardWidth]uint8 `json:"board"`
	Active           *PieceSnapshot                 `json:"active"`
	Score            int                            `json:"score"`
	LinesCleared     int                            `json:"linesCleared"`
	GameOver         bool                           `json:"gameOver"`
}

// PieceSnapshotは絶対座標のマスを持ち、JavaScript側で回転表を重複実装せずに済みます。
type PieceSnapshot struct {
	Kind     int    `json:"kind"`
	Rotation int    `json:"rotation"`
	Cells    []Cell `json:"cells"`
}

// pieceRotationsは7種類それぞれの4方向を明示した座標表です。
// 小さな表にすることで回転の形を読み取りやすくし、JavaScript側との二重実装を防ぎます。
var pieceRotations = [7][4][4]Cell{
	{ // Iミノは4マスの直線です。各向きを4×4の共通枠に置き、回転後も基準位置を保ちます。
		{{0, 1}, {1, 1}, {2, 1}, {3, 1}},
		{{2, 0}, {2, 1}, {2, 2}, {2, 3}},
		{{0, 2}, {1, 2}, {2, 2}, {3, 2}},
		{{1, 0}, {1, 1}, {1, 2}, {1, 3}},
	},
	{ // Oミノは正方形なので、4方向とも同じ4マスを使います。種類ごとのAPIをそろえるため回転状態は進めます。
		{{1, 0}, {2, 0}, {1, 1}, {2, 1}},
		{{1, 0}, {2, 0}, {1, 1}, {2, 1}},
		{{1, 0}, {2, 0}, {1, 1}, {2, 1}},
		{{1, 0}, {2, 0}, {1, 1}, {2, 1}},
	},
	{ // Tミノは中央のマスと3方向の腕でできています。向きごとに座標を並べ、描画と衝突判定で同じ形を共有します。
		{{1, 0}, {0, 1}, {1, 1}, {2, 1}},
		{{1, 0}, {1, 1}, {2, 1}, {1, 2}},
		{{0, 1}, {1, 1}, {2, 1}, {1, 2}},
		{{1, 0}, {0, 1}, {1, 1}, {1, 2}},
	},
	{ // Sミノは上下にずれた2組のマスです。回転形を表として持ち、基準点を毎回変換する処理を避けます。
		{{1, 0}, {2, 0}, {0, 1}, {1, 1}},
		{{1, 0}, {1, 1}, {2, 1}, {2, 2}},
		{{1, 1}, {2, 1}, {0, 2}, {1, 2}},
		{{0, 0}, {0, 1}, {1, 1}, {1, 2}},
	},
	{ // ZミノはSミノを左右反転した形です。Sと同様に4方向を列挙して、両者の差を読み取りやすくします。
		{{0, 0}, {1, 0}, {1, 1}, {2, 1}},
		{{2, 0}, {1, 1}, {2, 1}, {1, 2}},
		{{0, 1}, {1, 1}, {1, 2}, {2, 2}},
		{{1, 0}, {0, 1}, {1, 1}, {0, 2}},
	},
	{ // Jミノは3マスの辺に左側の1マスが付く形です。上下左右の座標を固定表にして、回転を決定的にします。
		{{0, 0}, {0, 1}, {1, 1}, {2, 1}},
		{{1, 0}, {2, 0}, {1, 1}, {1, 2}},
		{{0, 1}, {1, 1}, {2, 1}, {2, 2}},
		{{1, 0}, {1, 1}, {0, 2}, {1, 2}},
	},
	{ // LミノはJミノの左右反転です。形の表を独立させることで、左右の回転位置を目で比べられます。
		{{2, 0}, {0, 1}, {1, 1}, {2, 1}},
		{{1, 0}, {1, 1}, {1, 2}, {2, 2}},
		{{0, 1}, {1, 1}, {2, 1}, {0, 2}},
		{{0, 0}, {1, 0}, {1, 1}, {1, 2}},
	},
}

// Gameは変更可能なルール状態をすべて所有し、描画側へはSnapshotだけを渡します。
type Game struct {
	board        [BoardHeight][BoardWidth]uint8
	active       Piece
	hasActive    bool
	score        int
	linesCleared int
	gameOver     bool
	fallElapsed  int
	random       *rand.Rand
}

// NewGameはシードから再現できる乱数列を作り、新しい盤面を開始します。
// テストでは同じブロック順を再現し、通常プレイでは別のシードを渡せます。
func NewGame(seed int64) *Game {
	game := &Game{random: rand.New(rand.NewSource(seed))}
	game.spawnPiece()
	return game
}

// Moveは移動先が盤面に収まる場合に限り、操作中の形を左右へ一マス動かします。
// falseを返すことで、壁や積み上がりに阻まれた操作を判別できます。
func (game *Game) Move(dx int) bool {
	if !game.hasActive || (dx != -1 && dx != 1) {
		return false
	}
	candidate := game.active
	candidate.X += dx
	if !game.canPlace(candidate) {
		return false
	}
	game.active = candidate
	return true
}

// Rotateは操作中の形を時計回りに回します。初版では壁際の補正移動を省き、
// 衝突判定を単純に保ってテストしやすくしています。
func (game *Game) Rotate() bool {
	if !game.hasActive {
		return false
	}
	candidate := game.active
	candidate.Rotation = (candidate.Rotation + 1) % 4
	if !game.canPlace(candidate) {
		return false
	}
	game.active = candidate
	return true
}

// SoftDropは一段下げ、下がふさがっている場合は盤面へ固定します。
// 自動落下の時計とは分け、ユーザー操作で一段だけ動かせるようにします。
func (game *Game) SoftDrop() bool {
	if !game.hasActive {
		return false
	}
	candidate := game.active
	candidate.Y++
	if game.canPlace(candidate) {
		game.active = candidate
		return true
	}
	game.lockPiece()
	return false
}

// Advanceは経過ミリ秒を蓄積し、一定間隔ごとに自動落下を行います。
// フレーム数ではなく時間で判定するため、30fpsと120fpsで落下速度が変わりません。
func (game *Game) Advance(elapsedMs int) {
	if elapsedMs <= 0 || game.gameOver {
		return
	}
	game.fallElapsed += elapsedMs
	for game.fallElapsed >= gravityIntervalMs && !game.gameOver {
		game.fallElapsed -= gravityIntervalMs
		game.SoftDrop()
	}
}

// Stateは表示に必要な盤面と操作中の形のコピーを返します。
func (game *Game) State() Snapshot {
	state := Snapshot{
		Board:        game.board,
		Score:        game.score,
		LinesCleared: game.linesCleared,
		GameOver:     game.gameOver,
	}
	if game.hasActive {
		cells := make([]Cell, 0, 4)
		for _, offset := range pieceRotations[game.active.Kind][game.active.Rotation] {
			cells = append(cells, Cell{X: game.active.X + offset.X, Y: game.active.Y + offset.Y})
		}
		state.Active = &PieceSnapshot{
			Kind:     int(game.active.Kind),
			Rotation: game.active.Rotation,
			Cells:    cells,
		}
	}
	return state
}

// canPlaceは壁・床・固定済みブロックとの衝突を調べ、ゲーム状態は変更しません。
// 盤面上端より上のマスは許可し、出現位置も同じ判定で確認できるようにします。
func (game *Game) canPlace(piece Piece) bool {
	for _, offset := range pieceRotations[piece.Kind][piece.Rotation] {
		x := piece.X + offset.X
		y := piece.Y + offset.Y
		if x < 0 || x >= BoardWidth || y >= BoardHeight {
			return false
		}
		if y >= 0 && game.board[y][x] != 0 {
			return false
		}
	}
	return true
}

// spawnPieceはシード付き乱数から形を選び、出現位置の衝突を調べます。
func (game *Game) spawnPiece() {
	game.active = Piece{Kind: Kind(game.random.Intn(len(pieceRotations))), X: 3, Y: 0}
	game.hasActive = true
	if !game.canPlace(game.active) {
		game.hasActive = false
		game.gameOver = true
	}
}

// lockPieceは操作中のマスを盤面に固定し、行消去と得点を処理して次の形を出します。
func (game *Game) lockPiece() {
	if !game.hasActive {
		return
	}
	for _, offset := range pieceRotations[game.active.Kind][game.active.Rotation] {
		x := game.active.X + offset.X
		y := game.active.Y + offset.Y
		if y < 0 {
			game.hasActive = false
			game.gameOver = true
			return
		}
		game.board[y][x] = uint8(game.active.Kind) + 1
	}
	game.hasActive = false

	cleared := game.clearFullRows()
	game.linesCleared += cleared
	// 複数行を同時に消すほど高得点になる配点表です。
	scoreByLines := [...]int{0, 100, 300, 500, 800}
	if cleared > 0 && cleared < len(scoreByLines) {
		game.score += scoreByLines[cleared]
	}
	game.spawnPiece()
}

// clearFullRowsは消えなかった行を順番を保って下へ詰めます。
// 下端から書き込むことで、まだ読んでいない行を上書きしません。
func (game *Game) clearFullRows() int {
	destination := BoardHeight - 1
	cleared := 0
	for source := BoardHeight - 1; source >= 0; source-- {
		full := true
		for _, cell := range game.board[source] {
			if cell == 0 {
				full = false
				break
			}
		}
		if full {
			cleared++
			continue
		}
		game.board[destination] = game.board[source]
		destination--
	}
	for destination >= 0 {
		game.board[destination] = [BoardWidth]uint8{}
		destination--
	}
	return cleared
}
