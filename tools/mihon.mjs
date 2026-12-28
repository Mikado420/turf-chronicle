// 新しい見た目の見本を撮る：npm run mihon -- [名前…]（空なら全部）→ .shots/見本-名前.png（844×390）
import { chromium } from "playwright"; import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const dirs = ["src/ui/mihon", "public/gamen", "public/tv"], type = { ".html": "text/html", ".js": "text/javascript", ".txt": "text/plain" };
const srv = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split("?")[0]).replace(/^\/$/, "/index.html"), f = dirs.map(d => path.join(d, path.normalize(p))).find(f => fs.existsSync(f)); if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": type[path.extname(f)] ?? "application/octet-stream" }); r.end(fs.readFileSync(f)); }).listen(0);
const CHROME = process.env.CHROMIUM || process.env.CHROME_PATH, b = await chromium.launch(CHROME ? { executablePath: CHROME } : {}), g = await b.newPage({ viewport: { width: 844, height: 390 }, reducedMotion: "reduce" });
await g.goto(`http://127.0.0.1:${srv.address().port}/`); await g.waitForFunction("window.ok===1", null, { timeout: 60000 }); const all = await g.evaluate("Object.keys(APP.V)"), L = process.argv.slice(2).length ? process.argv.slice(2) : all; fs.mkdirSync(".shots", { recursive: true });
for (const k of L) { if (!all.includes(k)) { console.log("ない：" + k + "　ある名前：" + all.join(" ")); continue; } await g.evaluate(k => APP.go(k), k); await g.waitForFunction(k => APP.cur === k && !APP.busy, k); await g.waitForTimeout(250); await g.screenshot({ path: `.shots/見本-${k}.png` }); }
console.log(".shots/見本-*.png", L.length + "枚"); await b.close(); srv.close();
