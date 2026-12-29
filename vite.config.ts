import { defineConfig } from "vitest/config"; import react from "@vitejs/plugin-react"; import { pwa } from "./tools/pwa.mjs";
// 版の表示（日本時間）。設定の画面に出す
const built = process.env.BUILT || new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date());
export default defineConfig({ plugins: [react(), pwa(built)], base: "./", define: { __BUILT__: JSON.stringify(built) }, test: { include: ["tests/**/*.test.ts"], setupFiles: ["tools/files.ts"], testTimeout: 20_000 } });
