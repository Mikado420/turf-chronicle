// 中継の見本ページを組み立てる：node tools/tvdemo.mjs → .tvdemo/（8レースのデータは tools/tvdemo/ にあれば入る）
import { build } from "vite"; import fs from "node:fs"; const R = process.cwd();
await build({ configFile: false, root: R + "/src/race3d/tv/demo", base: "./", publicDir: R + "/public/tv", logLevel: "warn", build: { outDir: R + "/.tvdemo", emptyOutDir: true, target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 4000, modulePreload: false } });
if (fs.existsSync("tools/tvdemo")) for (const f of fs.readdirSync("tools/tvdemo")) fs.copyFileSync("tools/tvdemo/" + f, ".tvdemo/" + f);
