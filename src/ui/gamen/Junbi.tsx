// 準備の週：準備の画面から、予想・愛馬・僕の牧場へ行き来する
import { useEffect, useState } from "react";
import { prepSec } from "../../game/owner";
import type { World } from "../../game/types";
import { Kirikae } from "../bu";
import { dispatch } from "../store";
import { Aiba, type Page } from "./Aiba";
import { Bokujo } from "./bokujo/Bokujo";
import { Home, type Yukisaki } from "./Home";
import { News } from "./News";
import { Yoso, type ForecastStart } from "./Yoso";
import { Kiroku } from "./Kiroku";

export function Junbi({ world, start: first }: { world: World; start?: ForecastStart }) {
  const [left, setLeft] = useState(() => first?.left ?? prepSec(world)), [deadline] = useState(() => Date.now() + left * 1000);
  const [start, setStart] = useState<ForecastStart | null>(first ?? null);
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250);
    return () => clearInterval(id);
  }, [deadline]);
  // 時間が来たら締め切る。ただし馬も若駒もいないうちは、買うまで待つ。ほかの画面にいる間は、戻ってから
  useEffect(() => { if (left === 0 && !start && (world.owners[0]?.colts?.length || Object.values(world.horses).some(h => h.ownerId === world.owners[0]?.id))) dispatch({ type: "close" }); }, [left, start]);
  const go = (to: Yukisaki, horseId?: string) => {
    if (to === "junbi") dispatch({ type: "close" });
    else if (to === "yoso") setStart({});
    else if (to === "aiba") setStart({ page: horseId ? { view: "home", horseId } : { view: "ranch" } });
    else if (to === "boku") setStart({ page: { view: "ranch" } });
    else if (to === "news") setStart({ news: true });
    else if (to === "kiroku") setStart({ kiroku: "seiha" });
  };
  const owned = Object.values(world.horses).some(h => h.ownerId === world.owners[0]?.id && !h.retired);
  const open = (p: Page | null) => setStart(p ? { page: p } : null);
  if (start?.page && (start.page.view === "ranch" || !owned)) return <Bokujo world={world} left={left} page={start.page.boku} onBack={() => setStart(null)} aiba={horseId => open({ view: "home", horseId })} />;
  if (start?.page) return <Kirikae id="aiba"><Aiba world={world} page={start.page} left={left} onPage={open} onBack={() => setStart(null)} /></Kirikae>;
  return (
    <Kirikae id={start ? (start.kiroku ? "kiroku" : start.news ? "news" : "yoso") : "home"}>
      {start?.kiroku ? <Kiroku world={world} tab={start.kiroku} onBack={() => setStart(null)} /> : start?.news ? <News world={world} left={left} onBack={() => setStart(null)} /> : start ? <Yoso world={world} left={left} start={start} onBack={() => setStart(null)} /> : <Home world={world} left={left} onGo={go} />}
    </Kirikae>
  );
}
