// 使い方：npm run toshi　→ /?auto=1 を開き、1998年10月〜1999年12月を画面で通す。止まる、誤りが出る、画面に誤りの文が出たら不合格
import { chromium } from "playwright"; import { spawn } from "node:child_process";
const PORT = 5174, URL_ = `http://localhost:${PORT}`, CHROME = process.env.CHROMIUM || process.env.CHROME_PATH, STUCK = 60000, LIMIT = Number(process.argv[2] ?? 570) * 1000;
const sleep = ms => new Promise(r => setTimeout(r, ms)), up = () => fetch(URL_).then(r => r.ok).catch(() => false);
const dev = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
let code = 1; const err = [], t0 = Date.now(), weeks = new Set(), seen = new Set(), pages = new Map();
try {
  for (let i = 0; i < 80 && !(await up()); i++) await sleep(250);
  const b = await chromium.launch({ ...(CHROME ? { executablePath: CHROME } : {}), args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  p.on("console", m => { if (m.type() === "error") err.push(m.text()); }); p.on("pageerror", e => err.push(e.message));
  p.on("response", r => { if (r.status() >= 400) err.push(`${r.status()} ${r.url()}`); });
  await p.goto(`${URL_}/?auto=1`);
  let at = "", since = Date.now();
  for (;;) {
    await sleep(250);
    const s = await p.evaluate(() => ({ at: document.body.dataset.auto ?? "", err: document.querySelector(".err")?.textContent || (document.querySelector(".stage")?.innerText.match(/.*(NaN|undefined|null|\[object).*/)?.[0] ?? ""), pages: [...document.querySelectorAll(".stage [aria-label$=戻る], .stage .cm, .stage canvas")].map(e => e.getAttribute("aria-label") ?? (e.closest(".cm") ? "CM" : "中継")) }));
    if (s.err && !seen.has(s.err)) { seen.add(s.err); err.push(`${s.at} 画面の文：${s.err}`); }
    for (const x of s.pages) pages.set(x, (pages.get(x) ?? 0) + 1);
    if (s.at !== at) { at = s.at; since = Date.now(); if (at !== "done") weeks.add(at.split("-").slice(0, 2).join("-")); }
    if (at === "done") { code = err.length ? 1 : 0; break; }
    if (Date.now() - since > STUCK || Date.now() - t0 > LIMIT) { console.log("止まった所：", at || "始まり", (await p.evaluate(() => document.querySelector(".stage")?.innerText ?? "")).replace(/\s+/g, " ").slice(0, 300)); break; }
  }
  await b.close();
} catch (e) { console.log(e.message.split("\n")[0]); } finally { dev.kill(); }
console.log(`${weeks.size}週　${Math.round((Date.now() - t0) / 1000)}秒　誤り${err.length}　見た所：${[...pages.keys()].join("、")}`); for (const e of [...new Set(err)].slice(0, 10)) console.log("・" + e.slice(0, 400));
process.exit(code);
