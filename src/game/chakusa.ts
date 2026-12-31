// 着差の言葉。秒の差を、馬身やハナ・クビにする
import { CONFIG } from "../config";

const M = CONFIG.margins, saki = (sec: number): number => 2 + Math.floor((sec - M[M.length - 1]![0]) / CONFIG.marginStep + 1e-9);
/** 前の馬との秒差を着差の文字にする */
export function marginText(sec: number): string {
  const m = M.find(x => sec < x[0]), n = saki(sec);
  return m ? m[1] : n > CONFIG.marginMax ? "大差" : String(n);
}
/** 戦績の着差（勝ち馬との差。勝ったときは2着につけた差）。タイム差なしの記録は、ハナ・アタマ・クビの区別が残っていないのでクビにする */
export function bashin(sec: number): string {
  const m = sec === 0 ? "クビ" : M.find(x => sec < x[0])?.[1];
  return m ?? String(saki(sec));
}
