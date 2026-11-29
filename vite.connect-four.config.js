import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

// 四目並べのVue単一ファイルコンポーネントだけにVueコンパイルを適用します。
export default defineConfig({
  root: fileURLToPath(new URL("./src/games/connect-four/", import.meta.url)),
  base: "./",
  plugins: [vue({ configFile: false })],
  build: {
    outDir: fileURLToPath(new URL("./dist/games/connect-four/", import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // 静的配布物をCIで再生成して確認できるよう、出力先を固定します。
        entryFileNames: "assets/[name].js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
