import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";

const repositoryRoot = process.cwd();
const chrome = process.env.CHROME_BIN ?? "google-chrome";

// 確認ページから実際のホーム画面を開き、カードをクリックしてゲームへ移動します。
// 同一オリジンで操作するため、利用者のブラウザーと同じ読み込み経路を検査できます。
const harness = `<!doctype html>
<html lang="ja">
<head><meta charset="utf-8"><title>落ち物パズルのブラウザーチェック</title></head>
<body>
  <iframe id="app" title="ゲーム確認用ページ" width="320" height="800" src="/static-minigame/"></iframe>
  <script>
    const frame = document.querySelector("#app");
    let phase = "home";
    let homeMetrics;
    let homeClickTime;
    let completed = false;

    function measure(windowObject) {
      const resources = windowObject.performance.getEntriesByType("resource");
      const navigation = windowObject.performance.getEntriesByType("navigation");
      return {
        transferBytes: [...navigation, ...resources].reduce((sum, entry) => sum + entry.transferSize, 0),
        resources: resources.map((entry) => entry.name),
      };
    }

    function finish(result) {
      if (completed) return;
      completed = true;
      document.documentElement.setAttribute("data-falling-blocks-result", encodeURIComponent(JSON.stringify(result)));
    }

    function fail(message) {
      finish({ error: message });
    }

    frame.addEventListener("load", () => {
      if (phase !== "home") return;
      try {
        const home = frame.contentWindow;
        homeMetrics = measure(home);
        phase = "game";
        const link = home.document.querySelector('a[href="./dist/games/falling-blocks/"]');
        if (!link) throw new Error("ホーム画面に落ち物パズルのリンクがありません。");
        homeClickTime = home.performance.timeOrigin + home.performance.now();
        link.click();
      } catch (error) {
        fail(error.message);
      }
    });

    const poll = window.setInterval(() => {
      if (completed || phase !== "game") return;
      try {
        const gameWindow = frame.contentWindow;
        if (!gameWindow.fallingBlocks) return;
        const interactiveMark = gameWindow.performance.getEntriesByName("falling-blocks-interactive")[0];
        if (!interactiveMark) return;

        const board = gameWindow.document.querySelector("#game-board");
        const api = gameWindow.fallingBlocks;
        const beforeLeft = JSON.parse(api.state()).active.cells;
        gameWindow.document.dispatchEvent(new gameWindow.KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
        const afterLeft = JSON.parse(api.state()).active.cells;
        const keyboardMovedLeft = beforeLeft.every((cell, index) =>
          afterLeft[index].x === cell.x - 1 && afterLeft[index].y === cell.y,
        );

        const beforeRotation = JSON.parse(api.state()).active.rotation;
        gameWindow.document.dispatchEvent(new gameWindow.KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
        const afterRotation = JSON.parse(api.state()).active.rotation;
        const keyboardRotated = afterRotation === (beforeRotation + 1) % 4;

        const beforeButton = JSON.parse(api.state()).active.cells;
        gameWindow.document.querySelector('[data-action="down"]').click();
        const afterButton = JSON.parse(api.state()).active.cells;
        const buttonMovedDown = beforeButton.every((cell, index) =>
          afterButton[index].x === cell.x && afterButton[index].y === cell.y + 1,
        );

        const resourceMetrics = measure(gameWindow);
        const gameResources = resourceMetrics.resources;
        const result = {
          browser: navigator.userAgent,
          home: {
            transferBytes: homeMetrics.transferBytes,
            requestsGoWasm: homeMetrics.resources.some((url) => /wasm_exec|falling-blocks\\.wasm/.test(url)),
          },
          game: {
            transferBytes: resourceMetrics.transferBytes,
            interactiveMs: Math.round(interactiveMark.startTime * 100) / 100,
            clickToInteractiveMs: Math.round((gameWindow.performance.timeOrigin + interactiveMark.startTime - homeClickTime) * 100) / 100,
            wasmRequests: gameResources.filter((url) => url.endsWith("falling-blocks.wasm")).length,
            runtimeRequests: gameResources.filter((url) => url.endsWith("wasm_exec.js")).length,
          },
          keyboardMovedLeft,
          keyboardRotated,
          onScreenButtonMovedDown: buttonMovedDown,
          narrowViewportFits: gameWindow.document.documentElement.scrollWidth <= gameWindow.innerWidth,
          canvasHasAccessibleName: Boolean(board.getAttribute("aria-label")),
        };

        if (result.home.requestsGoWasm) throw new Error("ホーム画面でGoランタイムまたはWASMを読み込んでいます。");
        if (result.game.wasmRequests !== 1 || result.game.runtimeRequests !== 1) throw new Error("WASMまたはGoランタイムの要求数が1件ではありません。");
        if (!result.keyboardMovedLeft) throw new Error("キーボードの左移動を確認できません。");
        if (!result.keyboardRotated) throw new Error("キーボードの回転を確認できません。");
        if (!result.onScreenButtonMovedDown) throw new Error("画面上の下移動ボタンを確認できません。");
        if (!result.narrowViewportFits) throw new Error("320px幅で横スクロールが発生しています。");
        if (!result.canvasHasAccessibleName) throw new Error("Canvasのアクセシブル名がありません。");
        finish(result);
      } catch (error) {
        fail(error.message);
      }
    }, 25);

    window.setTimeout(() => {
      if (!completed) fail("ブラウザー確認が15秒以内に完了しませんでした。");
      window.clearInterval(poll);
    }, 15000);
  </script>
</body>
</html>`;

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};
const serverRequests = [];

// GitHub Pagesのリポジトリ配下URLをローカルで再現しつつ、
// チェックアウトされたリポジトリ内のファイルだけを配信します。
const server = createServer(async (request, response) => {
  try {
    const requestPath = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    serverRequests.push(requestPath);
    if (requestPath === "/__falling-blocks-check__") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      response.end(harness);
      return;
    }

    const repositoryPath = requestPath.startsWith("/static-minigame/")
      ? requestPath.slice("/static-minigame".length)
      : requestPath;
    const safePath = repositoryPath === "/"
      ? "/index.html"
      : repositoryPath.endsWith("/")
        ? `${repositoryPath}index.html`
        : repositoryPath;
    const filePath = path.resolve(repositoryRoot, `.${safePath}`);
    if (!filePath.startsWith(`${repositoryRoot}${path.sep}`)) {
      response.writeHead(403);
      response.end();
      return;
    }

    const contents = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(filePath)] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(contents);
  } catch {
    response.writeHead(404);
    response.end();
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const browserProfile = path.join(os.tmpdir(), `falling-blocks-browser-${process.pid}`);
const browser = spawn(chrome, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--disable-dev-shm-usage",
  "--no-first-run",
  `--user-data-dir=${browserProfile}`,
  "--timeout=22000",
  "--dump-dom",
  `http://127.0.0.1:${port}/__falling-blocks-check__`,
], { stdio: ["ignore", "pipe", "pipe"] });

let browserOutput = "";
let browserErrors = "";
browser.stdout.setEncoding("utf8").on("data", (chunk) => { browserOutput += chunk; });
browser.stderr.setEncoding("utf8").on("data", (chunk) => { browserErrors = (browserErrors + chunk).slice(-4000); });

try {
  const exitCode = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      browser.kill("SIGKILL");
      reject(new Error("Chromeの確認が時間切れになりました。"));
    }, 30000);
    browser.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    browser.once("exit", (code) => {
      clearTimeout(timeout);
      resolve(code);
    });
  });
  if (exitCode !== 0) throw new Error(`Chromeが終了コード${exitCode}で停止しました。\n${browserErrors}`);

  const encodedResult = browserOutput.match(/data-falling-blocks-result="([^"]+)"/)?.[1];
  assert.ok(
    encodedResult,
    `ブラウザー確認の結果がありません。\n要求: ${serverRequests.join(", ")}\nDOM: ${browserOutput.slice(-2500)}\nChrome: ${browserErrors}`,
  );
  const result = JSON.parse(decodeURIComponent(encodedResult));
  assert.ok(!result.error, result.error ?? "ブラウザー確認に失敗しました。");
  console.log("落ち物パズルのブラウザー確認と計測:");
  console.log(JSON.stringify(result, null, 2));
} finally {
  browser.kill("SIGKILL");
  await new Promise((resolve) => server.close(resolve));
  await rm(browserProfile, { recursive: true, force: true });
}
