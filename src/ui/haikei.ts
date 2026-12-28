// 背景の絵。中継を1回見たあとは、いまの馬と季節で1枚描いて使い回す。それまでと「軽い」と3Dが使えないときは、元の絵のまま
import { useEffect, useState } from "react";
import type { Haikei } from "../race3d/tv";
import { soundConfig } from "./sound/audio";
import { tv, tvUsed, want3d } from "./stage3d";

const WAIT = 700, KEEP = 8; // 出てくる動きが終わるまで待つ（ミリ秒）、取っておく枚数
const made = new Map<string, string>();
let line: Promise<unknown> = Promise.resolve();

async function draw(key: string, o: Haikei): Promise<string | null> {
  if (made.has(key)) return made.get(key)!;
  const url = await (await tv()).haikei(o);
  if (url) { made.set(key, url); const old = [...made][0]!; if (made.size > KEEP) { URL.revokeObjectURL(old[1]); made.delete(old[0]); } }
  return url;
}

/** bg＝元の絵。o が同じ中身なら同じ絵を使う */
export function useHaikei(bg: string, o: Haikei | null): string {
  const use = !!o && tvUsed() && want3d() && soundConfig().quality !== "light", key = use ? JSON.stringify(o) : "";
  const [got, set] = useState<[string, string] | null>(null);
  useEffect(() => {
    if (!key || made.has(key)) return;
    let live = true;
    const id = setTimeout(() => {
      line = line.then(() => (live ? draw(key, o!) : null)).then(url => { if (live && url) set([key, url]); }).catch(e => { console.warn("背景を描けなかった", e); });
    }, WAIT);
    return () => { live = false; clearTimeout(id); };
  }, [key]);
  return (key && made.get(key)) || (got?.[0] === key ? got[1] : bg);
}
