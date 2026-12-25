// 使い方：node tools/abilities.mjs 1500　5つの能力を1つずつ10上げ、条件ごとの「3着以内の増え方」と、能力どうしの似かたを出す
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads"; import { cpus } from "node:os";
const DIR = process.env.SIM || new URL("../src/core/sim/", import.meta.url).href;
const t = (course, distance, track, o = {}) => ({ course, surface: "turf", distance, track, ...o });
const CO = [["芝1200", t("中山", 1200, "outer"), 0], ["芝1600", t("阪神", 1600, "outer"), 0], ["芝2000", t("中京", 2000, "single"), 0], ["芝2400", t("東京", 2400, "single"), 0], ["芝3200", t("京都", 3200, "outer"), 0], ["遅い流れ", t("東京", 1800, "single"), .035], ["速い流れ", t("東京", 1800, "single"), -.03], ["ダート", t("東京", 1600, "single", { surface: "dirt" }), 0], ["不良", t("中山", 2000, "inner", { going: 3 }), 0]];
const K = ["speed", "stamina", "burst", "guts", "power"], JP = ["スピード", "スタミナ", "瞬発力", "根性", "パワー"], N = +process.argv[2] || workerData?.N || 1000;
async function rate(keys) { const { prepare, simulate, rng } = await import(DIR + "race-sim.js"), { field } = await import(DIR + "field.js");
  return CO.map(([, R, sl]) => { let w = 0; for (let i = 0; i < N; i++) { const h = field(rng(i + 1), 14, R); h[0].pref = [.6, 1.2, 1.8][i % 3]; h[0].stats = { ...h[0].stats }; for (const k of keys) h[0].stats[k] += 10; const p = prepare(h, R); p.slackMean += sl; const r = simulate(p, i); if (r.order.indexOf(0) < 3) w++; } return w / N; }); }
if (!isMainThread) parentPort.postMessage(await rate(workerData.keys));
else { const jobs = [[], ...K.map(k => [k]), K], out = []; let next = 0; const n = Math.max(1, cpus().length);
  await Promise.all(Array.from({ length: n }, async () => { while (next < jobs.length) { const j = next++; out[j] = await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { keys: jobs[j], N } }); w.on("message", ok); w.on("error", no); }); } }));
  const lg = x => Math.log(x / (1 - x)), G = out.slice(1).map(a => a.map((x, i) => lg(x) - lg(out[0][i]))), pc = a => a.map(x => (x * 100).toFixed(0).padStart(3)).join(" ");
  console.log("条件", CO.map(c => c[0]).join(" ")); console.log("素".padEnd(5, "　"), pc(out[0])); JP.forEach((s, i) => console.log(s.padEnd(5, "　"), pc(out[i + 1]), " 差", G[i].map(x => x.toFixed(2)).join(" "), " 平均", (G[i].reduce((a, b) => a + b) / 9).toFixed(2))); console.log("全部　　　", pc(out[6]), " 平均", (G[5].reduce((a, b) => a + b) / 9).toFixed(2));
  const cos = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0) / Math.hypot(...a) / Math.hypot(...b), L = []; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) L.push([JP[i] + "×" + JP[j], cos(G[i], G[j])]);
  console.log("似かた", L.map(([a, x]) => a + " " + x.toFixed(2)).join("  "), " 平均", (L.reduce((s, x) => s + x[1], 0) / 10).toFixed(2)); }
