// 使い方：npm run shot -- 名前 "/?scene=名前" "押す文字|次に押す文字"　→ .shots/名前.png（844×390）。開発サーバーは、なければ自分で動かして閉じる
import { chromium } from "playwright"; import { spawn } from "node:child_process"; import fs from "node:fs";
const [name = "shot", path = "/", click = ""] = process.argv.slice(2), URL_ = process.env.URL || "http://localhost:5173", up = () => fetch(URL_).then(r => r.ok).catch(() => false), CHROME = process.env.CHROMIUM || process.env.CHROME_PATH; let dev = null;
if (!(await up())) { dev = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", "5173", "--strictPort"], { stdio: "ignore" }); for (let i = 0; i < 60 && !(await up()); i++) await new Promise(r => setTimeout(r, 250)); }
let code = 0; try {
  const b = await chromium.launch(CHROME ? { executablePath: CHROME } : {}), p = await b.newPage({ viewport: { width: 844, height: 390 } }), err = []; p.on("pageerror", e => err.push(e.message)); p.on("console", m => m.type() === "error" && err.push(m.text()));
  await p.goto(URL_ + path); const want = new URL(URL_ + path).searchParams.get("scene"); if (want) await p.waitForFunction(w => document.body.dataset.scene === w, want, { timeout: 12000 }).catch(() => err.push(`場面「${want}」が開かない（body の data-scene が付いていない）`)); await p.waitForTimeout(600);
  for (const c of click.split("|").filter(Boolean)) { await p.getByText(c, { exact: false }).first().click({ timeout: 5000 }); await p.waitForTimeout(250); }
  const over = await p.evaluate(() => [...document.querySelectorAll("button,a,td,b,span,p,h1,h2")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === "hidden")); }).slice(0, 5).map(e => e.textContent.slice(0, 20)));
  fs.mkdirSync(".shots", { recursive: true }); await p.screenshot({ path: `.shots/${name}.png` }); await b.close(); console.log(`.shots/${name}.png`, err.length ? "エラー: " + err.slice(0, 5).join(" / ") : "エラーなし", over.length ? "はみ出し: " + over.join(" / ") : ""); code = err.length ? 1 : 0;
} catch (e) { console.log("撮れない: " + e.message.split("\n")[0]); code = 1; } finally { dev?.kill(); } process.exit(code);
