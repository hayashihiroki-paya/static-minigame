import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";

// dotnet publishの成果物にはwwwrootが含まれるため、その中身を静的ホスト用の場所へコピーします。
const publishDirectory = path.resolve("artifacts/blackjack/wwwroot");
const publicDirectory = path.resolve("dist/games/blackjack");

// 以前の公開物にだけ存在したファイルが残らないよう、コピー前に出力先を作り直します。
await rm(publicDirectory, { recursive: true, force: true });
await mkdir(publicDirectory, { recursive: true });
await cp(publishDirectory, publicDirectory, { recursive: true });

console.log("ブラックジャックの静的ファイルを " + path.relative(process.cwd(), publicDirectory) + " に出力しました。");
