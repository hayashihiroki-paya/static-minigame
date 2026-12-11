import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";

const publishDirectory = path.resolve("artifacts/battleship/wwwroot");
const publicDirectory = path.resolve("dist/games/battleship");

// GitHub Pages等の静的ホストにはwwwrootの中身を配置し、ASP.NETサーバーは使いません。
await rm(publicDirectory, { recursive: true, force: true });
await mkdir(publicDirectory, { recursive: true });
await cp(publishDirectory, publicDirectory, { recursive: true });

console.log("海戦ゲームの静的ファイルを " + path.relative(process.cwd(), publicDirectory) + " に出力しました。");
