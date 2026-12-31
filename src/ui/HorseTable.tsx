// 戦績の表示で共通に使う計算
import type { HorseView } from "../game/types";

export const runsOf = (h: HorseView) => h.records.filter(r => r.status !== "scratch" && r.status !== "exclude");
export const placeText = (r: HorseView["records"][number]) => (r.place ?? (r.status === "fall" ? "落" : "止"));
export const placeClass = (p: number | null) => "sq " + (p && p <= 3 ? `r${p}` : "");
