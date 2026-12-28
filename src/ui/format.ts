// 画面で共通に使う、言葉と番号の変換
import { racesOfWeek } from "../core/calendar";
import type { Race } from "../core/types";
import { calendarOf } from "../game/koyomi";
import { monthAt } from "../game/week";

/** 枠番（n は 1 からの馬番、size は頭数） */
export function frame(n: number, size: number): number {
  if (size <= 8) return n;
  const base = Math.floor(size / 8), small = 8 - (size % 8);
  return n <= small * base ? Math.ceil(n / base) : small + Math.ceil((n - small * base) / (base + 1));
}
export const gradeLabel = (g: string): string => g.replace(/^G(\d)$/, (_, n) => "G" + "I".repeat(+n)).replace(/^Jpn(\d)$/, (_, n) => "Jpn" + "I".repeat(+n));
export const gradeClass = (g: string): string => "gI" + (g.endsWith("2") ? " gII" : g.endsWith("3") ? " gIII" : "");
export const directionLabel = (d: string): string => (d === "left" ? "左" : d === "right" ? "右" : d);
export const surfaceLabel = (s: Race["surface"]): string => (s === "turf" ? "芝" : "ダ");
export const GOING = ["良", "稍重", "重", "不良"];

/** 実際の年。2周目からは、何周目かも付ける */
export function yearLabel(year: number): string {
  const at = calendarOf(year);
  return `${at.lap > 1 ? `${at.lap}周目` : ""}${at.year}年`;
}
export function weekLabel(year: number, week: number): string {
  const month = monthAt(week);
  let k = 1;
  while (week - k >= 1 && monthAt(week - k) === month) k++;
  return `${yearLabel(year)} ${month}月${k}週`;
}
export const gradedOf = (week: number) => racesOfWeek(week);
export const clock = (sec: number): string => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
