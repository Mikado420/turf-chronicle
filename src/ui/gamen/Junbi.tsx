// 準備の週：準備の画面から、予想・愛馬・僕の牧場へ行き来する
import { useEffect, useState } from "react";
import type { World } from "../../game/types";
import { Kirikae } from "../bu";
import { prepSec } from "../miru";
import { useNokori } from "../otoban";
import { dispatch, online, useStore } from "../store";
import { Aiba, matomari, type Page } from "./Aiba";
import { shuOf, useJido, type Drafts } from "./aiba-kumi";
import { Bokujo } from "./bokujo/Bokujo";
import { Home, type Yukisaki } from "./Home";
import { News } from "./News";
import { Tomodachi } from "./Tomodachi";
import { Yoso, type ForecastStart } from "./Yoso";
import { Kiroku } from "./Kiroku";

export function Junbi({ world, start: first }: { world: World; start?: ForecastStart }) {
  const { net } = useStore(), [secs, setLeft] = useState(() => first?.left ?? prepSec(world)), [own] = useState(() => Date.now() + secs * 1000);
  const drafts = useState<Drafts>(() => ({ shu: shuOf(world), d: {} })); // 愛馬への、まだ伝えていない返事
  const imaTsutaeru = useJido(world, drafts);
  const [tomo, setTomo] = useState(!!first?.tomo);
  const [start, setStart] = useState<ForecastStart | null>(first && !first.tomo ? first : null), deadline = net ? net.until : own; // つないでいるときの時間は、サーバーが決める
  const left = deadline === undefined ? Infinity : secs; // 期限なし（つないでいて1人だけ）は Infinity で、「残り」を出さない
  useEffect(() => {
    if (deadline === undefined) return;
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250);
    return () => clearInterval(id);
  }, [deadline]);
  // 時間が来たら締め切る。ほかの画面にいる間は、戻ってから
  useEffect(() => { if (!net && left === 0 && !start && world.owners[0]) { imaTsutaeru(); dispatch({ type: "close" }); } }, [left, start]);
  useNokori(left, !!net?.done || !!net?.kansen);
  const heads = Object.values(world.horses).filter(h => h.ownerId === world.owners[0]?.id && !h.retired).length, owned = heads > 0;
  const go = (to: Yukisaki, horseId?: string) => {
    if (to === "junbi") { imaTsutaeru(); if (net?.done) online()?.ready(false); else dispatch({ type: "close" }); }
    else if (to === "yoso") setStart({});
    else if (to === "aiba") setStart({ page: horseId ? { view: heads > 1 ? "home" : "uma", horseId } : { view: "ranch" } });
    else if (to === "boku") setStart({ page: { view: "ranch" } });
    else if (to === "news") setStart({ news: true });
    else if (to === "kiroku") setStart({ kiroku: "seiha" });
    else if (to === "tomo") setTomo(true);
  };
  const open = (p: Page | null) => setStart(p ? { page: p } : null);
  if (tomo) return <Kirikae id="tomo"><Tomodachi world={world} onBack={() => setTomo(false)} /></Kirikae>;
  if (start?.page &&(start.page.view === "ranch" || !owned)) return <Bokujo world={world} left={left} page={start.page.boku} onBack={() => setStart(null)} aiba={(horseId, view) => open({ view: view ?? "uma", horseId })} />;
  if (start?.page) return <Kirikae id={`aiba-${matomari(start.page.view)}`}><Aiba kioku={drafts} world={world} page={start.page} left={left} onPage={open} onBack={() => setStart(null)} /></Kirikae>;
  return (
    <Kirikae id={start ? (start.kiroku ? "kiroku" : start.news ? "news" : "yoso") : "home"}>
      {start?.kiroku ? <Kiroku world={world} tab={start.kiroku} onBack={() => setStart(null)} /> : start?.news ? <News world={world} left={left} onBack={() => setStart(null)} /> : start ? <Yoso world={world} left={left} start={start} onBack={() => setStart(null)} /> : <Home world={world} left={left} miru={!!net?.kansen} done={!!net?.done} friends={net?.others} tomo={!!net?.tomo} onGo={go} />}
    </Kirikae>
  );
}
