package game

import (
	"reflect"
	"testing"
)

// TestEveryShapeHasFourUniqueCellsは描画と衝突判定に共用する形状表を調べます。
// 座標の重複があると、形が4マス未満に見えるためです。
func TestEveryShapeHasFourUniqueCells(t *testing.T) {
	t.Parallel()
	for kind, rotations := range pieceRotations {
		for rotation, cells := range rotations {
			seen := map[Cell]bool{}
			for _, cell := range cells {
				if cell.X < 0 || cell.X >= 4 || cell.Y < 0 || cell.Y >= 4 {
					t.Fatalf("shape %d rotation %d has out-of-range cell %+v", kind, rotation, cell)
				}
				if seen[cell] {
					t.Fatalf("shape %d rotation %d repeats cell %+v", kind, rotation, cell)
				}
				seen[cell] = true
			}
			if len(seen) != 4 {
				t.Fatalf("shape %d rotation %d has %d unique cells; want 4", kind, rotation, len(seen))
			}
		}
	}
}

// TestSeedProducesRepeatablePiecesは壁時計に依存せず、同じシードから
// 同じブロックと操作結果を再現できることを確認します。
func TestSeedProducesRepeatablePieces(t *testing.T) {
	t.Parallel()
	first := NewGame(1234)
	second := NewGame(1234)
	if !reflect.DeepEqual(first.State(), second.State()) {
		t.Fatal("games with the same seed started with different states")
	}
	for range 20 {
		first.SoftDrop()
		second.SoftDrop()
		if !reflect.DeepEqual(first.State(), second.State()) {
			t.Fatal("games with the same seed diverged after equal input")
		}
	}
}

// TestMoveStopsAtWallsは移動が壁に拒否されたとき、x座標が変化しないことを確認します。
func TestMoveStopsAtWalls(t *testing.T) {
	t.Parallel()
	game := NewGame(1)
	game.active = Piece{Kind: KindI, X: 3, Y: 0}
	for game.Move(-1) {
	}
	leftmost := game.active.X
	if game.Move(-1) {
		t.Fatal("move beyond the left wall was accepted")
	}
	if game.active.X != leftmost {
		t.Fatalf("blocked move changed x to %d; want %d", game.active.X, leftmost)
	}
	for game.Move(1) {
	}
	rightmost := game.active.X
	if game.Move(1) {
		t.Fatal("move beyond the right wall was accepted")
	}
	if game.active.X != rightmost {
		t.Fatalf("blocked move changed x to %d; want %d", game.active.X, rightmost)
	}
}

// TestMoveRejectsLockedCellsは積み上がったマスに重なる移動を拒否し、
// 壁と同じく操作中の位置を元のままに保つことを確認します。
func TestMoveRejectsLockedCells(t *testing.T) {
	t.Parallel()
	game := NewGame(2)
	game.active = Piece{Kind: KindI, X: 3, Y: 0}
	game.board[1][7] = 1
	if !game.canPlace(game.active) {
		t.Fatal("test setup piece should fit before moving")
	}
	if game.Move(1) {
		t.Fatal("move overlapping a locked cell was accepted")
	}
	if game.active.X != 3 {
		t.Fatalf("blocked move changed x to %d; want 3", game.active.X)
	}
}

// TestRotationRejectsOccupiedDestinationは回転先が壁を越える場合に、
// 途中まで回転せず以前の向きを保つことを確認します。
func TestRotationRejectsOccupiedDestination(t *testing.T) {
	t.Parallel()
	game := NewGame(1)
	game.active = Piece{Kind: KindI, X: 7, Y: 0, Rotation: 1}
	if !game.canPlace(game.active) {
		t.Fatal("test setup vertical I piece should fit next to the right wall")
	}
	if game.Rotate() {
		t.Fatal("rotation outside the right wall was accepted")
	}
	if game.active.Rotation != 1 {
		t.Fatalf("rejected rotation changed to %d; want 1", game.active.Rotation)
	}
}

// TestRotationCyclesThroughFourOrientationsは時計回りの回転が4回で
// 元の向きへ戻ることを確認し、操作の状態遷移を検証します。
func TestRotationCyclesThroughFourOrientations(t *testing.T) {
	t.Parallel()
	game := NewGame(4)
	game.active = Piece{Kind: KindT, X: 3, Y: 0}
	for expected := 1; expected <= 4; expected++ {
		if !game.Rotate() {
			t.Fatalf("rotation %d was rejected in an empty center area", expected)
		}
		if game.active.Rotation != expected%4 {
			t.Fatalf("rotation = %d after turn %d; want %d", game.active.Rotation, expected, expected%4)
		}
	}
}

// TestGravityUsesElapsedMillisecondsは500msの直前と境界で落下時刻を確認します。
func TestGravityUsesElapsedMilliseconds(t *testing.T) {
	t.Parallel()
	game := NewGame(22)
	startY := game.active.Y
	game.Advance(499)
	if game.active.Y != startY {
		t.Fatalf("piece fell before the interval: y=%d, want %d", game.active.Y, startY)
	}
	game.Advance(1)
	if game.active.Y != startY+1 {
		t.Fatalf("piece did not fall at the interval: y=%d, want %d", game.active.Y, startY+1)
	}
	game.Advance(-500)
	if game.active.Y != startY+1 {
		t.Fatal("negative elapsed time moved the piece")
	}
}

// TestClearingRowsAwardsScoreは1〜4行を同時に消したときの得点を確認します。
// 固定する形以外のマスを埋めて、狙った消去条件を直接作ります。
func TestClearingRowsAwardsScore(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name       string
		piece      Piece
		rows       []int
		wantScore  int
	}{
		{
			name:      "one row",
			piece:     Piece{Kind: KindI, X: 3, Y: 18},
			rows:      []int{19},
			wantScore: 100,
		},
		{
			name:      "two rows",
			piece:     Piece{Kind: KindO, X: 3, Y: 18},
			rows:      []int{18, 19},
			wantScore: 300,
		},
		{
			name:      "three rows",
			piece:     Piece{Kind: KindT, X: 3, Y: 15, Rotation: 1},
			rows:      []int{15, 16, 17},
			wantScore: 500,
		},
		{
			name:      "four rows",
			piece:     Piece{Kind: KindI, X: 2, Y: 16, Rotation: 1},
			rows:      []int{16, 17, 18, 19},
			wantScore: 800,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			game := NewGame(3)
			game.active = test.piece
			game.hasActive = true
			for _, row := range test.rows {
				for column := range BoardWidth {
					game.board[row][column] = 1
				}
				for _, cell := range pieceRotations[test.piece.Kind][test.piece.Rotation] {
					if test.piece.Y+cell.Y == row {
						game.board[row][test.piece.X+cell.X] = 0
					}
				}
			}

			game.lockPiece()
			state := game.State()
			if state.Score != test.wantScore {
				t.Fatalf("score = %d; want %d", state.Score, test.wantScore)
			}
			if state.LinesCleared != len(test.rows) {
				t.Fatalf("cleared lines = %d; want %d", state.LinesCleared, len(test.rows))
			}
			for row, cells := range state.Board {
				for column, cell := range cells {
					if cell != 0 {
						t.Fatalf("board cell [%d][%d] = %d after clearing; want empty", row, column, cell)
					}
				}
			}
		})
	}
}

// TestLockedPieceSpawnsNextPieceは衝突した形が盤面に残り、
// 次の形が操作可能な状態で出現することを確認します。
func TestLockedPieceSpawnsNextPiece(t *testing.T) {
	t.Parallel()
	game := NewGame(9)
	game.active = Piece{Kind: KindO, X: 3, Y: 18}
	game.hasActive = true
	game.SoftDrop()
	if !game.hasActive {
		t.Fatal("game did not spawn the next piece after locking")
	}
	lockedCells := 0
	for _, row := range game.board {
		for _, cell := range row {
			if cell != 0 {
				lockedCells++
			}
		}
	}
	if lockedCells != 4 {
		t.Fatalf("locked cells = %d; want 4", lockedCells)
	}
}

// TestBlockedSpawnEndsGameは前の形が正常に固定された後でも、
// 次の形の出現場所がふさがれていれば終了することを確認します。
func TestBlockedSpawnEndsGame(t *testing.T) {
	t.Parallel()
	game := NewGame(13)
	// 一行すべては埋めず、通常の出現位置だけをふさいで行消去を避けます。
	for column := 3; column <= 6; column++ {
		game.board[1][column] = 1
	}
	game.active = Piece{Kind: KindO, X: 3, Y: 18}
	game.hasActive = true
	game.lockPiece()
	if !game.gameOver || game.hasActive {
		t.Fatal("blocked spawn did not end the game")
	}
	if game.State().Active != nil {
		t.Fatal("game-over snapshot still includes an active piece")
	}
}
