// 自動進行の合否と記録。AIの判断を使わないので、ここではトークンを使わない
import { execSync, spawnSync } from "node:child_process"; import { createHash } from "node:crypto"; import fs from "node:fs";
const S = ".auto.json", [cmd, arg = ""] = process.argv.slice(2), num = arg.match(/^\d{1,2}$/) ? arg.padStart(2, "0") : "";
const T = { // 第2段階。01〜07（第1段階）は済み。指示書は docs/第1段階/
  "11": { by: "core", files: ["src/game/data.ts", "tests/type2.test.ts"], run: ["build", "sim -- 1"] },
  "12": { by: "core", files: ["tests/koyomi.test.ts"], run: ["build", "sim -- 3"] },
  "13": { by: "core", files: ["tests/saigen.test.ts", "tools/saigen.ts"], run: ["build", "sim -- 1"] },
  "14": { by: "core", files: ["tests/ikusei.test.ts"], run: ["build", "sim -- 1"] },
  "15": { by: "build", files: ["src/game/tokusei.ts", "src/game/imyo.ts", "tests/tokusei.test.ts", "tests/imyo.test.ts"], run: ["build"] },
  "16": { by: "build", files: ["src/game/hito.ts", "tests/hito.test.ts"], run: ["build"] },
  "17": { by: "core", files: ["src/game/haigo.ts", "tests/haigo.test.ts", "tools/haigo.ts"], run: ["build"] },
  "18": { by: "build", files: ["tests/bokujo.test.ts"], run: ["build", "sim -- 1"] },
  "19": { by: "build", files: ["tests/baken.test.ts"], run: ["build"] },
  "20": { by: "kensan", files: ["tools/kensan.ts"], run: ["build", "sim -- 1"], note: "検算" },
  "21": { by: "gamen", files: ["src/ui/bu.css", "src/ui/gamen/Home.tsx"], run: ["build"], scenes: ["準備", "準備-馬なし"] },
  "22": { by: "build", files: [], run: ["build"], scenes: ["最初", "登録", "名付け", "準備", "観戦の選択", "観戦の選択-7レース"] },
  "23": { by: "build", files: [], run: ["build"], scenes: ["予想", "予想-買い目", "予想-組み合わせ", "予想-取消"] },
  "24": { by: "build", files: ["src/game/news.ts"], run: ["build"], scenes: ["結果-愛馬", "結果", "結果-レース", "ニュース"] },
  "25": { by: "build", files: [], run: ["build"], scenes: ["愛馬", "愛馬-次走", "愛馬-日程", "愛馬-騎手", "愛馬-指示", "愛馬-馬具", "愛馬-スキル", "愛馬-異名", "愛馬-成績", "愛馬-休養", "愛馬-騎手を探す"] },
  "26": { by: "build", files: [], run: ["build"], scenes: ["牧場", "牧場-買う", "牧場-若駒", "牧場-入厩", "牧場-繁殖牝馬", "牧場-牝馬を買う", "牧場-名牝", "牧場-配合", "牧場-下見", "牧場-セリ", "牧場-施設", "牧場-引退"] },
  "27": { by: "small", files: [], run: ["build"], scenes: ["記録", "記録-殿堂", "記録-表彰", "記録-予想", "設定"] },
  "28": { by: "gamen", files: ["src/race3d/tv/index.ts"], run: ["build"], scenes: ["中継-発走前", "中継-レース", "中継-ゴール", "中継-雨"] },
  "29": { by: "build", files: ["tests/jikkyo.test.ts"], run: ["build"] },
  "30": { by: "gamen", files: ["tests/cm.test.ts"], run: ["build"], scenes: ["CM"] },
  "31": { by: "review", files: [], run: ["build", "sim -- 3 player"], scenes: ["最初", "準備", "予想", "結果", "愛馬", "牧場", "中継-レース"], note: "総点検2" },
  "32": { by: "server", files: ["server/README.md", "wrangler.jsonc", "tests/server.test.ts"], run: ["build"] },
  "33": { by: "server", files: ["tests/online.test.ts"], run: ["build"], scenes: ["留守中", "引き継ぎ"] },
  "34": { by: "build", files: ["tests/minna.test.ts"], run: ["build"], scenes: ["友達"] },
  "35": { by: "review", files: [], run: ["build", "sim -- 1 player"], scenes: ["最初", "準備", "予想", "結果", "愛馬", "牧場", "友達"], note: "総点検3" },
};
const sh = (c, o = {}) => execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28, ...o }).trim(), ok = c => { try { sh(c); return true; } catch { return false; } };
const hash = f => createHash("sha256").update(fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n")).digest("hex").slice(0, 16), LOCK = ["tests/data.test.ts", "tests/sim.test.ts"];
const load = () => JSON.parse(fs.readFileSync(S, "utf8")), save = s => fs.writeFileSync(S, JSON.stringify(s, null, 1) + "\n"), file = n => "tasks/" + fs.readdirSync("tasks").find(f => f.startsWith(n));
const commit = m => { sh("git add -A ."); if (ok("git diff --cached --quiet -- .")) return; const id = ok("git config user.email") ? "" : '-c user.name="turf-chronicle" -c user.email="auto@localhost" '; sh(`git ${id}commit -q -m "${m}" -- .`); };
const push = done => { if (process.env.CLAUDE_CODE_REMOTE !== "true" || !ok("git remote get-url origin")) return ""; for (let i = 0; i < 3; i++) if (ok("git push -q -u origin HEAD")) { if (done) ok("git push -q origin HEAD:dai2"); return ""; } return "（GitHubへの保存に失敗。git push -u origin HEAD を一度だけ試す）"; }; // クラウドでは作業場所が消えることがあるので、その都度 GitHub に残す
const dirty = () => sh("git status --porcelain -- .").split("\n").filter(x => x && !x.includes(S)).length > 0;
function setup() { // 初回だけ：部品を入れ、git と画面の確認用ブラウザを用意する
  if (!fs.existsSync("node_modules/vite")) { try { sh("npm ci --no-audit --no-fund"); } catch (e) { console.log("止まった：部品を入れられません（npm ci）。ネットワークを確かめてください\n" + String(e.stderr).slice(-400)); process.exit(1); } }
  if (!ok("git rev-parse --is-inside-work-tree")) sh("git init -q");
  if (!fs.existsSync(S)) { const s = { done: [], lock: Object.fromEntries(LOCK.map(f => [f, hash(f)])), fails: {}, browser: false }; if (!ok("npx --no-install tsc --noEmit")) { console.log("止まった：最初の状態で型の確認が通りません"); process.exit(1); } s.browser = browser(); save(s); commit("はじめ"); } else { const s = load(), b = browser(); if (b !== s.browser) { s.browser = b; save(s); } }
}
function browser() { const t = `import("playwright").then(async({chromium})=>{const b=await chromium.launch((process.env.CHROMIUM||process.env.CHROME_PATH)?{executablePath:process.env.CHROMIUM||process.env.CHROME_PATH}:{});await b.close()}).catch(()=>process.exit(1))`, go = () => spawnSync("node", ["-e", t]).status === 0; if (go()) return true; ok("npx --no-install playwright install chromium"); return go(); }
const npm = a => { const r = spawnSync("npm", ["run", "-s", ...a.split(" ")], { encoding: "utf8", maxBuffer: 1 << 28, shell: process.platform === "win32" }); return { ok: r.status === 0, out: (r.stdout + r.stderr).trim() }; };
const cut = (s, n = 25) => s.replace(/\x1b\[[0-9;]*m/g, "").split("\n").filter(x => x.trim()).slice(-n).map(x => x.slice(0, 200)).join("\n");
const walk = d => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(d + "/" + e.name) : [d + "/" + e.name])) : []);
const find = (dirs, ext, re) => dirs.flatMap(walk).filter(f => ext.test(f)).flatMap(f => fs.readFileSync(f, "utf8").split("\n").flatMap((l, i) => (re.test(l.replace(/\/\/.*$/, "")) ? [`${f}:${i + 1}`] : [])));

if (cmd === "next") {
  setup(); const s = load(), n = Object.keys(T).find(k => !s.done.includes(k)); if (!n || (num && n > num)) { console.log("終わり"); process.exit(0); }
  const half = s.fails[n]; if (half >= 3) { s.fails[n] = 0; save(s); }
  console.log(`${n} / ${T[n].by} / ${file(n)} をやって。${dirty() || half ? "前回の途中から。まず git status と git log --stat -3 を見て、残りだけを進める。" : ""}${s.browser ? "" : "ブラウザが使えないので look は呼ばず、画面は型とテストだけで確かめる。"}`);
} else if (cmd === "gate" && T[num]) {
  const s = load(), t = T[num], ng = [], memo = [], n = num;
  for (const f of t.files) if (!fs.existsSync(f)) ng.push(`ファイルがない：${f}`);
  for (const f in s.lock) if (!fs.existsSync(f) || hash(f) !== s.lock[f]) ng.push(`${f} が変わっている。元に戻し、コードのほうを直す`);
  const a = find(["src/core", "src/game"], /\.tsx?$/, /Math\.random|Date\.now|new Date/); if (a.length) ng.push("src/core・src/game で Math.random か Date を使っている：" + a.slice(0, 5).join(" "));
  const b = find(["src/ui/gamen", "src/ui"], /\.tsx$/, /\.(peak|traits|wave|fatigue|trained|growth|kodashi|healthYoung|sodashi)\b/); if (b.length) ng.push("画面で隠す値を使っている（渡す所で言葉に変える）：" + b.slice(0, 5).join(" "));
  const d = find(["src/ui"], /\.(tsx|css)$/, /["'(`]\/(horse-|title|gamen\/|tv\/|data\/)/); if (d.length) ng.push("絵やデータの場所が / から始まっている（./ にする）：" + d.slice(0, 5).join(" "));
  const c = find(["tests"], /\.test\.ts$/, /\b(test|it|describe)\.(skip|only|todo)\b/); if (c.length) ng.push("飛ばしているテストがある：" + c.join(" "));
  if (t.note && !fs.readFileSync("NOTES.md", "utf8").includes(t.note)) ng.push(`NOTES.md に「${t.note}」の結果がない`);
  if (!ng.length) { const r = npm("check"); if (!r.ok) ng.push("npm run check が通らない\n" + cut(r.out)); }
  if (!ng.length) for (const x of t.run) { const r = npm(x); if (!r.ok) ng.push(`npm run ${x} が通らない\n` + cut(r.out)); }
  if (!ng.length && t.scenes && s.browser) for (const x of t.scenes) { const r = npm(`shot -- ${x} /?scene=${encodeURIComponent(x)}`); if (!r.ok) ng.push(`画面「${x}」：` + cut(r.out, 6)); else if (/はみ出し/.test(r.out)) memo.push(`${x} ${r.out.split("はみ出し")[1].slice(0, 60)}`); }
  if (ng.length) { s.fails[n] = (s.fails[n] || 0) + 1; save(s); if (process.env.CLAUDE_CODE_REMOTE === "true") { commit(`${n} 途中`); push(); } console.log(`不合格（${s.fails[n]}回目） ${file(n)}\n- ` + ng.join("\n- ")); process.exit(0); }
  s.done.push(n); (s.log ||= []).push({ n, fails: s.fails[n] || 0, memo }); save(s); commit(`${n} ${file(n).slice(9, -3)}`); console.log("合格" + push(true));
} else if (cmd === "stop" && T[num]) { console.log(`止まった：${file(num)} が3回続けて不合格。途中のコードは残してある。/auto で同じ作業からやり直せる`);
} else if (cmd === "report") { const s = load(); console.log(Object.keys(T).filter((k, i, A) => s.done.includes(k) ? A.indexOf(k) >= A.filter(q => s.done.includes(q)).length - 6 : i === A.findIndex(q => !s.done.includes(q))).map(k => { const l = (s.log || []).find(x => x.n === k); return l ? `済 ${file(k).slice(6, -3)}${l.fails ? `（やり直し${l.fails}回）` : ""}${l.memo.length ? " はみ出しの疑い：" + l.memo.join("、") : ""}` : `まだ ${file(k).slice(6, -3)}`; }).join("\n")); if (!s.browser) console.log("ブラウザが使えず、画面は見ていない"); console.log("判断の記録（最後の8行）\n" + fs.readFileSync("NOTES.md", "utf8").trim().split("\n").slice(-8).map(x => x.slice(0, 160)).join("\n"));
} else { console.log("使い方：node tools/auto.mjs next [止める番号] | gate 番号 | stop 番号 | report"); process.exit(1); }
