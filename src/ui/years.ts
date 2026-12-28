// 史実の日程と戦績を、先に読んでおく（画面と、倍率を計算する裏の処理の両方で使う）
import { yearLoader } from "../game/data";
import { hasYear, loadYear } from "../game/koyomi";

/** base＝画面のアドレス。その年と次の年を用意する関数を返す */
export function yearsFrom(base: string): (year: number) => Promise<void> {
  const from = yearLoader(async path => {
    const r = await fetch(new URL(`data/${path}`, base));
    if (!r.ok) throw new Error(`${path} ${r.status}`);
    return r.json() as Promise<unknown>;
  });
  return async year => { for (const y of [year, year + 1]) if (!hasYear(y)) await loadYear(from, y); };
}
export const hasYears = (year: number): boolean => hasYear(year) && hasYear(year + 1);
