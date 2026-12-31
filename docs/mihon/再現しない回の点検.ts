// 再現しない回（寄せる補正なし）を48世代で走らせ、最後まで計算できるか、勝つ馬の内訳を数える
import { make, ALL } from "./demo";
const step = +(process.env.STEP ?? 1), off = +(process.env.OFF ?? 0), L = ALL.filter((_: any, i: number) => i % step === off); const out: any[] = []; let err = 0, nan = 0;
for (const r of L) try { const x = make(r, 11), a = [101, 102, 103].map(s => { const s2 = x.natural(s) as any, t = s2.time as number[]; if (t.some((v, i) => Number.isNaN(v))) nan++; return { o: (s2.order as number[]).slice(0, 3).map(i => x.nm[i]), n: s2.order.length, best: Math.min(...t.filter(v => v > 0)) }; }); out.push({ k: r.k[0] + r.k[3], g: r.g, n: r.n, H: r.H.map((h: any) => [h.h, h.o, h.s.reduce((p: number, q: number) => p + q, 0) / 5]), D: r.R.distance, a }); } catch (e) { err++; console.log(r.k.join("/"), String(e).slice(0, 100)); }
import fs from "fs"; fs.writeFileSync(`/tmp/nat${off}.json`, JSON.stringify(out)); console.log("レース", L.length, "失敗", err, "計算できない時計", nan);
