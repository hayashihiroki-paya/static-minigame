//go:build !js || !wasm

package main

// ネイティブ環境で `go test ./...` が全パッケージを扱えるようにする空の入口です。
// ブラウザー用の本体はjs/wasmターゲットでのみ選択されます。
func main() {}
