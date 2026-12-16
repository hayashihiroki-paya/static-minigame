import { access, cp, mkdir, rm, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";

const sourceDirectory = path.resolve("src/games/falling-blocks");
const outputDirectory = path.resolve("dist/games/falling-blocks");
const wasmOutput = path.join(outputDirectory, "falling-blocks.wasm");

// ブラウザーの配信先は静的ファイルだけを提供するため、訪問者の端末ではなく
// ビルド時にGoコンパイラーを使ってゲーム本体をWebAssemblyへ変換します。
const goVersion = execFileSync("go", ["version"], { encoding: "utf8" }).trim();
const goRoot = execFileSync("go", ["env", "GOROOT"], { encoding: "utf8" }).trim();
const environment = { ...process.env, GOOS: "js", GOARCH: "wasm" };

// Goのバージョンによってランタイムの場所がmisc/wasmからlib/wasmへ移っています。
// 両方を順に調べることで、SDKのディレクトリ配置の違いを吸収します。
const runtimeCandidates = [
  path.join(goRoot, "lib", "wasm", "wasm_exec.js"),
  path.join(goRoot, "misc", "wasm", "wasm_exec.js"),
];
let runtimePath;
for (const candidate of runtimeCandidates) {
  try {
    await access(candidate);
    runtimePath = candidate;
    break;
  } catch {
    // 既知の別の場所も調べてから、SDKの配置エラーとして報告します。
  }
}
if (!runtimePath) {
  throw new Error(`Goの wasm_exec.js が見つかりません。GOROOT: ${goRoot}`);
}

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
execFileSync("go", ["build", "-trimpath", "-o", wasmOutput, "./cmd/wasm"], {
  cwd: sourceDirectory,
  env: environment,
  stdio: "inherit",
});

// HTML・JavaScript・CSSとSDKランタイムを同じ出力先へ置きます。
// 相対URLにすることで、GitHub Pagesのリポジトリ配下パスでも読み込めます。
for (const filename of ["index.html", "main.js", "style.css"]) {
  await cp(path.join(sourceDirectory, filename), path.join(outputDirectory, filename));
}
await cp(runtimePath, path.join(outputDirectory, "wasm_exec.js"));
await cp(path.join(goRoot, "LICENSE"), path.join(outputDirectory, "GO-LICENSE.txt"));

const wasmBytes = (await stat(wasmOutput)).size;
const runtimeBytes = (await stat(path.join(outputDirectory, "wasm_exec.js"))).size;
const pageAssetNames = ["index.html", "main.js", "style.css", "falling-blocks.wasm", "wasm_exec.js"];
let pageAssetBytes = 0;
for (const filename of pageAssetNames) {
  pageAssetBytes += (await stat(path.join(outputDirectory, filename))).size;
}
console.log(`Go: ${goVersion}`);
console.log(`WebAssembly: ${wasmBytes} bytes; wasm_exec.js: ${runtimeBytes} bytes.`);
console.log(`ゲーム起動時に読み込む静的ファイル: ${pageAssetBytes} bytes (未圧縮)。`);
console.log(`静的ゲームページを ${path.relative(process.cwd(), outputDirectory)} に出力しました。`);
