import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";

// dotnet publishの出力にはwwwrootフォルダーが含まれます。
// GitHub Pagesなどの静的ホストへ置けるよう、その中身だけをゲームの配信先へコピーします。
const publishDirectory = path.resolve("artifacts/peg-solitaire/wwwroot");
const publicDirectory = path.resolve("dist/games/peg-solitaire");

// 古いビルドにだけ存在したファイルが残らないよう、コピー前に出力先を作り直します。
await rm(publicDirectory, { recursive: true, force: true });
await mkdir(publicDirectory, { recursive: true });
await cp(publishDirectory, publicDirectory, { recursive: true });

console.log("ペグ・ソリティアの静的ファイルを " + path.relative(process.cwd(), publicDirectory) + " に出力しました。");
