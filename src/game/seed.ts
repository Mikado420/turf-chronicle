import { rng } from "../core/sim";
/** 数や文字を混ぜて、独立した乱数の種を作る */
export function mix(...parts: (number | string)[]): number {
  let h = 2166136261;
  for (const c of parts.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
export const seeded = (...parts: (number | string)[]) => rng(mix(...parts));
/** 通しの週（lastRun・restUntil の単位） */
export const absWeek = (w: { year: number; week: number }) => w.year * 52 + w.week;
/** 割合の表から位置を1つ選ぶ */
export function pickIndex(p: number[], r: () => number): number {
  let x = r() * p.reduce((a, b) => a + b, 0);
  for (let i = 0; i < p.length; i++) if ((x -= p[i]!) < 0) return i;
  return p.findIndex(v => v > 0);
}
export function shuffle<T>(a: T[], r: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
