import { rm } from "node:fs/promises";
import path from "node:path";

const publishDirectory = path.resolve("artifacts/battleship");

// dotnet publishは以前の出力ファイルを残す場合があります。古いハッシュ名のWASMが混ざらないよう、発行前に消します。
await rm(publishDirectory, { recursive: true, force: true });
