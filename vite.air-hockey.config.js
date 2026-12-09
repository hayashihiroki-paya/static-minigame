import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Matter.jsはエアホッケー単体の出力に含め、一覧ページの初期読込へ追加しません。
export default defineConfig({
  root: fileURLToPath(new URL("./src/games/air-hockey/", import.meta.url)),
  base: "./",
  build: {
    outDir: fileURLToPath(new URL("./dist/games/air-hockey/", import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      input: fileURLToPath(new URL("./src/games/air-hockey/index.html", import.meta.url)),
      output: {
        entryFileNames: "assets/[name].js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
