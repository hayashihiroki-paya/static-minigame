//go:build js && wasm

// wasmコマンドはGoのルールとブラウザーのJavaScriptをつなぐ境界です。
// 操作を受け取りJSON状態を返す関数だけを公開し、HTML・Canvas描画・キー入力はJavaScriptに任せます。
package main

import (
	"encoding/json"
	"syscall/js"

	"static-minigame/falling-blocks/game"
)

var currentGame *game.Game

// callbacksは、ページから呼び出される間にjs.Funcが回収されないよう保持します。
// GoのWebAssemblyランタイムでは、登録した関数も参照を持ち続ける必要があります。
var callbacks []js.Func

func main() {
	api := js.Global().Get("Object").New()
	register(api, "newGame", func(args []js.Value) {
		seed := int64(1)
		if len(args) > 0 && args[0].Type() == js.TypeNumber {
			seed = int64(args[0].Float())
		}
		currentGame = game.NewGame(seed)
	})
	register(api, "move", func(args []js.Value) {
		if currentGame != nil && len(args) > 0 && args[0].Type() == js.TypeNumber {
			currentGame.Move(args[0].Int())
		}
	})
	register(api, "softDrop", func([]js.Value) {
		if currentGame != nil {
			currentGame.SoftDrop()
		}
	})
	register(api, "rotate", func([]js.Value) {
		if currentGame != nil {
			currentGame.Rotate()
		}
	})
	register(api, "advance", func(args []js.Value) {
		if currentGame != nil && len(args) > 0 && args[0].Type() == js.TypeNumber {
			currentGame.Advance(args[0].Int())
		}
	})
	register(api, "state", func([]js.Value) {})

	js.Global().Set("fallingBlocks", api)
	// ページ側がGoランタイム起動前に登録した一度限りの関数で準備完了を知らせます。
	// 毎フレームグローバル変数を探す代わりに、起動時だけ通知します。
	js.Global().Call("fallingBlocksReady")
	select {}
}

// registerはルール操作をJavaScriptコールバックに包み、操作のたびにJSON状態を返します。
// 境界形式を統一することで、画面側は常に同じ方法で状態を読み取れます。
func register(api js.Value, name string, action func([]js.Value)) {
	callback := js.FuncOf(func(_ js.Value, args []js.Value) any {
		action(args)
		return snapshotJSON()
	})
	callbacks = append(callbacks, callback)
	api.Set(name, callback)
}

// snapshotJSONは型付きの盤面状態を画面描画用にJSONへ変換します。
// JSONを使うとGoの変更可能なメモリーを直接JavaScriptへ共有せずに済みます。
func snapshotJSON() string {
	if currentGame == nil {
		return `{"board":[],"active":null,"score":0,"linesCleared":0,"gameOver":true}`
	}
	encoded, err := json.Marshal(currentGame.State())
	if err != nil {
		// 状態には固定配列と整数だけを含むため通常は失敗しませんが、空の応答を返さないための保険です。
		return `{"board":[],"active":null,"score":0,"linesCleared":0,"gameOver":true}`
	}
	return string(encoded)
}
