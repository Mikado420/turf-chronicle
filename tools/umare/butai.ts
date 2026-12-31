import { openScene as scene } from "../src/ui/scenes";
import { weekView, tapeOf } from "../src/ui/miru";
import { replay } from "../src/game/replay";
import { tvRace } from "../src/game/chukei";
import { monthOf, RACES } from "../src/core/calendar";
import { ownerAt } from "../src/game/owner";
import { stageHorse, tv } from "../src/ui/stage3d";
void tapeOf;
export async function race(id: string, going?: number) {
  history.replaceState(null, "", `?scene=レース&race=${id}`);
  const w = scene("レース")!.world!, i = w.races.length - 1, wk = w.races[i]!, view = weekView(w)[i]!, r = replay(wk)!, rep = tvRace(w, view, r), m = await tv(), me = ownerAt(w);
  return m.open({ rep, race: view.race, month: monthOf(view.race), going: going ?? view.going, quality: "high", onLost: () => console.error("lost"), width: 844,
    horses: r.alive.map(k => stageHorse(view.entries[k]!, view.entries.length, me)), info: { en: "X", no: "第11競走", mark: 1 } });
}
export const races = () => RACES.map(r => [r.id, r.name, r.course, r.distance, r.grade, r.surface, r.direction, r.week]);
(window as unknown as { __perf: unknown }).__perf = { race, races };
const B64 = async (b: Blob) => { const a = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
(window as any).__uma = async (o: any, L: any, month = 4) => { const m: any = await tv(); if (!(window as any).__yonda) { await m.haikei({ kind: "boku", month, coats: ["鹿毛", "栗毛"] }); (window as any).__yonda = 1; }
  const [{ shot, bare }, { LIGHT }, { setMonth }, H, { sodatsu }, { hidePost }] = await Promise.all([import("../src/race3d/tv/basho.js"), import("../src/race3d/tv/mae.js"), import("../src/race3d/tv/kisetsu.js"), import("../src/race3d/tv/haikei"), import("../src/race3d/tv/karada.js"), import("../src/race3d/tv/naoshi.js")]) as any;
  const CK = (window as any).CK, keep = { ...LIGHT[o.where] }; Object.assign(LIGHT[o.where], L); CK.out.width = 1688; CK.out.height = 780;
  setMonth(month); H.base(CK.st, month); CK.st.lv = 0; CK.st.px = 0; CK.st.setPixels(2); hidePost(CK.st); bare(true);
  try { shot({ season: 0, lot: { no: "", a: "", b: "" }, ...o }); } finally { for (const h of CK.st.H) sodatsu(CK.st, h, 0); bare(false); Object.assign(LIGHT[o.where], keep); }
  return B64(await new Promise<Blob>(f => CK.out.toBlob(f, "image/png"))); };
