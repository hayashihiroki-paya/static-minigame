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

        // 実際の下移動キーを繰り返し、盤面が埋まったときの終了状態と案内を確かめます。
        let gameOverState = JSON.parse(api.state());
        for (let drop = 0; drop < 1000 && !gameOverState.gameOver; drop += 1) {
          gameWindow.document.dispatchEvent(new gameWindow.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
          gameOverState = JSON.parse(api.state());
        }
        const gameOverAnnounced = gameOverState.gameOver
          && gameWindow.document.querySelector("#game-feedback").textContent.includes("ゲームオーバー");

        // 終了後の再開操作は画面側のイベント処理なので、Goのルールテストとは別にボタンを押して確認します。
        gameWindow.document.querySelector("#restart-button").click();
        const restartedState = JSON.parse(api.state());
        const restartButtonWorked = restartedState.active !== null
          && restartedState.score === 0
          && restartedState.linesCleared === 0
          && !restartedState.gameOver
          && gameWindow.document.querySelector("#game-feedback").textContent.includes("新しいゲームを開始しました");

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
          gameOverAnnounced,
          restartButtonWorked,
          narrowViewportFits: gameWindow.document.documentElement.scrollWidth <= gameWindow.innerWidth,
          canvasHasAccessibleName: Boolean(board.getAttribute("aria-label")),
        };

        if (result.home.requestsGoWasm) throw new Error("ホーム画面でGoランタイムまたはWASMを読み込んでいます。");
        if (result.game.wasmRequests !== 1 || result.game.runtimeRequests !== 1) throw new Error("WASMまたはGoランタイムの要求数が1件ではありません。");
        if (!result.keyboardMovedLeft) throw new Error("キーボードの左移動を確認できません。");
        if (!result.keyboardRotated) throw new Error("キーボードの回転を確認できません。");
        if (!result.onScreenButtonMovedDown) throw new Error("画面上の下移動ボタンを確認できません。");
        if (!result.gameOverAnnounced) throw new Error("ゲームオーバー状態と画面の案内を確認できません。");
        if (!result.restartButtonWorked) throw new Error("最初から遊ぶボタンがゲームを再開できません。");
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
  "--remote-debugging-address=127.0.0.1",
  "--remote-debugging-port=0",
  "--remote-allow-origins=*",
  `--user-data-dir=${browserProfile}`,
  "about:blank",
], { stdio: ["ignore", "pipe", "pipe"], detached: process.platform !== "win32" });

// Linux版Chromeは複数の子プロセスを起動するため、親だけでなく同じプロセスグループを終了します。
// 子プロセスがプロファイルを書き込み中のまま一時ディレクトリを削除すると、CIが失敗します。
function signalBrowserGroup(signal) {
  if (!browser.pid) return;
  if (process.platform === "win32") {
    if (browser.exitCode === null) browser.kill(signal);
    return;
  }
  try {
    process.kill(-browser.pid, signal);
  } catch (error) {
    if (error.code !== "ESRCH") throw error;
  }
}

function browserGroupExists() {
  if (!browser.pid) return false;
  if (process.platform === "win32") return browser.exitCode === null;
  try {
    process.kill(-browser.pid, 0);
    return true;
  } catch (error) {
    if (error.code === "ESRCH") return false;
    throw error;
  }
}

let browserErrors = "";
browser.stderr.setEncoding("utf8").on("data", (chunk) => { browserErrors = (browserErrors + chunk).slice(-4000); });
let spawnError = null;
browser.once("error", (error) => { spawnError = error; });
let devToolsSocket = null;

try {
  // Chromeが選んだデバッグ用ポートを起動後にファイルから読み取ります。
  const activePortPath = path.join(browserProfile, "DevToolsActivePort");
  let debugPort = "";
  const startupDeadline = Date.now() + 15000;
  while (!debugPort && Date.now() < startupDeadline) {
    if (spawnError) throw spawnError;
    try {
      [debugPort] = (await readFile(activePortPath, "utf8")).split(/\r?\n/);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  if (!debugPort) throw new Error(`Chrome DevToolsが起動しませんでした。\n${browserErrors}`);

  // DevToolsの新規タブを作り、以降の画面操作と結果取得に同じ接続を使います。
  const targetResponse = await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: "PUT" });
  if (!targetResponse.ok) {
    throw new Error(`Chrome DevToolsのタブを作れませんでした: ${targetResponse.status} ${await targetResponse.text()}`);
  }
  const target = await targetResponse.json();
  devToolsSocket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    devToolsSocket.addEventListener("open", resolve, { once: true });
    devToolsSocket.addEventListener("error", reject, { once: true });
  });

  let nextCommandId = 0;
  const pendingCommands = new Map();
  devToolsSocket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const pending = pendingCommands.get(message.id);
    if (!pending) return;
    clearTimeout(pending.timeout);
    pendingCommands.delete(message.id);
    if (message.error) pending.reject(new Error(message.error.message));
    else pending.resolve(message.result);
  });

  // Chrome DevTools Protocolは要求IDで応答を対応付けるため、同じ接続で複数操作を安全に行えます。
  function sendCommand(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++nextCommandId;
      const timeout = setTimeout(() => {
        pendingCommands.delete(id);
        reject(new Error(`Chrome DevToolsの応答がありません: ${method}`));
      }, 10000);
      pendingCommands.set(id, { resolve, reject, timeout });
      devToolsSocket.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const response = await sendCommand("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (response.exceptionDetails) {
      throw new Error(response.exceptionDetails.text ?? "ブラウザー内の確認コードで例外が発生しました。");
    }
    return response.result.value;
  }

  await sendCommand("Page.enable");
  await sendCommand("Runtime.enable");
  await sendCommand("Page.navigate", { url: `http://127.0.0.1:${port}/__falling-blocks-check__` });

  // 非同期のWASM起動が終わるまでDevToolsからDOMの結果属性を定期的に読みます。
  let encodedResult = null;
  const resultDeadline = Date.now() + 25000;
  while (!encodedResult && Date.now() < resultDeadline) {
    encodedResult = await evaluate("document.documentElement.getAttribute('data-falling-blocks-result')");
    if (!encodedResult) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!encodedResult) {
    const pageState = await evaluate("document.documentElement.outerHTML");
    throw new Error(`ブラウザー確認の結果がありません。\n要求: ${serverRequests.join(", ")}\nDOM: ${String(pageState).slice(-2500)}\nChrome: ${browserErrors}`);
  }
  const result = JSON.parse(decodeURIComponent(encodedResult));
  assert.ok(!result.error, result.error ?? "ブラウザー確認に失敗しました。");
  console.log("落ち物パズルのブラウザー確認と計測:");
  console.log(JSON.stringify(result, null, 2));
} finally {
  devToolsSocket?.close();
  signalBrowserGroup("SIGTERM");
  const shutdownDeadline = Date.now() + 2000;
  while (browserGroupExists() && Date.now() < shutdownDeadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (browserGroupExists()) signalBrowserGroup("SIGKILL");
  if (browser.exitCode === null && browser.signalCode === null) {
    await Promise.race([
      new Promise((resolve) => browser.once("exit", resolve)),
      new Promise((resolve) => setTimeout(resolve, 1000)),
    ]);
  }
  await new Promise((resolve) => server.close(resolve));
  await rm(browserProfile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
