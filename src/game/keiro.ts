// 毛色（見た目と異名に使う）
import coats from "../data/coats.json";
import type { Horse } from "../core/types";
import { mix } from "./seed";

const COAT_RATE: [string, number][] = [["鹿毛", 0.47], ["栗毛", 0.72], ["黒鹿毛", 0.86], ["青鹿毛", 0.915], ["青毛", 0.925], ["栃栗毛", 0.93], ["芦毛", 1]];
/** 史実の馬の毛色（名馬・名牝・種牡馬）。調べて分からなかった馬は undefined */
export const shijitsuKeiro = (name: string): string | undefined => (coats as Record<string, string>)[name];
export function coatOf(h: Horse): string {
  const u = (mix(h.id, "coat") % 10007) / 10007;
  return ((h.kind === "legend" || h.id.startsWith("kai")) && shijitsuKeiro(h.name)) || COAT_RATE.find(c => u < c[1])![0];
}
