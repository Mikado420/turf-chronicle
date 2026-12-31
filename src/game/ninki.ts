// 史実の人気とオッズ。名馬は、強さがどうであっても、実際のレースに近い人気と倍率にし、そこへゲームの中の直近5走の評価を混ぜる（どちらもユーザーの指示）。
// 倍率だけに使い、レースの結果には使わない。愛馬は自分の評価（hyoka.ts）のまま割り込む
import { CONFIG } from "../config";
import type { SaigenHorse } from "./data";
import { planOf } from "./koyomi";
import type { WeekRace, World } from "./types";

// 重賞16頭での、1番人気から18番人気までのふつうの倍率（名馬の戦績表から）
const CURVE = [2.4, 4.5, 6.3, 8.8, 11.6, 15, 19, 25, 33, 43, 57, 75, 100, 130, 170, 220, 270, 330];
/** 人気の順位ごとの、ふつうの単勝の倍率。頭数で少し変わる */
const usual = (rank: number, n: number): number => {
  const c = CURVE, at = rank * (16 / Math.max(8, n)) ** 0.25 - 1, i = Math.min(c.length - 2, Math.max(0, Math.floor(at)));
  return c[i]! * (c[i + 1]! / c[i]!) ** Math.max(0, at - i);
};

/** 人気の順位ごとの票の割合。分かっている順位（倍率があればその倍率）を動かさず、間はふつうの形で埋める。合計は1 */
export function wariai(n: number, known: { p: number; od?: number }[]): number[] {
  const base = Array.from({ length: n }, (_, i) => 1 / usual(i + 1, n)), fix = new Map(known.filter(k => k.p >= 1 && k.p <= n && k.od).map(k => [k.p - 1, 0.8 / k.od!]));
  const all = [...fix.values()].reduce((a, b) => a + b, 0), left = n - fix.size, cap = left ? 1 - Math.min(0.5, 0.012 * left) : 1;
  if (all > cap || !left) for (const [i, v] of fix) fix.set(i, (v / all) * cap); // 古い記録などで、合計が多すぎるとき
  // 上と下の分かっている順位を追い越さない範囲で、残りの票を分ける
  const hi = base.slice(), lo = base.slice();
  for (let i = 0, v = 1; i < n; i++) { v = fix.get(i) ?? v; hi[i] = v; }
  for (let i = n - 1, v = 1e-5; i >= 0; i--) { v = fix.get(i) ?? v; lo[i] = v; }
  const make = (k: number) => base.map((b, i) => fix.get(i) ?? Math.min(hi[i]!, Math.max(lo[i]!, b * k))), sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  let a = 1e-4, b = 1e4;
  for (let i = 0; i < 60; i++) { const k = Math.sqrt(a * b); if (sum(make(k)) < 1) a = k; else b = k; }
  const out = make(b), total = sum(out);
  return out.map((v, i) => v * (1 - 1e-6 * i) / total); // 同じ割合が並んでも、順位の順にする
}

/** 今週のレースの、史実の出走馬 */
const pastOf = (w: WeekRace, world: World): SaigenHorse[] => planOf(world.year).races.get(w.race.id)?.past?.H ?? [];

/** 名馬の出る史実のレースなら、直近5走の評価から出した勝つ割合（base）に、史実の人気を合わせる関数。ほかは undefined。mix=評価を混ぜる重さ（0なら史実のまま） */
export function ninkiOf(w: WeekRace, world: World, mix: number = CONFIG.hyoka.mix): ((base: number[]) => number[]) | undefined {
  const H = pastOf(w, world), kind = w.entries.map(e => world.horses[e.horseId]!.kind), at = new Map<number, SaigenHorse>();
  w.entries.forEach((e, i) => { const h = kind[i] === "legend" ? H.find(x => x.id === e.horseId) : undefined; if (h && h.p >= 1) at.set(i, h); });
  if (!at.size) return;
  return base => {
    const own = kind.map((k, i) => (k === "player" ? base[i]! : 0)), rest = 1 - own.reduce((a, b) => a + b, 0);
    const others = base.map((_, i) => i).filter(i => kind[i] !== "player" && !at.has(i)).sort((a, b) => base[b]! - base[a]! || a - b);
    const ps = new Set([...at.values()].map(h => h.p)), n = Math.max(w.entries.length - own.filter(Boolean).length, ...ps);
    const v = wariai(n, H.filter(h => h.p >= 1)), free = v.map((_, i) => i + 1).filter(p => !ps.has(p)); // 名馬のいない順位は、残りの馬が評価の高い順に入る
    const out = own.slice();
    for (const [i, h] of at) out[i] = v[h.p - 1]!;
    others.forEach((i, k) => { out[i] = v[(free[k] ?? n) - 1]!; });
    for (let i = 0; i < out.length; i++) if (kind[i] !== "player") out[i] = out[i]! ** (1 - mix) * Math.max(1e-6, base[i]!) ** mix;
    const total = out.reduce((a, x, i) => a + (kind[i] === "player" ? 0 : x), 0);
    return out.map((x, i) => (kind[i] === "player" ? x : (x / total) * rest));
  };
}
