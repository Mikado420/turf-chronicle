// 準備の画面と、そこから開く画面のつなぎ。新しい画面ができるまで、行き先は今ある画面を開く
import { useEffect, useState } from "react";
import { prepSec } from "../../game/owner";
import type { World } from "../../game/types";
import { Kirikae } from "../bu";
import { Forecast, type ForecastStart } from "../Forecast";
import { dispatch } from "../store";
import { Home, type Yukisaki } from "./Home";

export function Junbi({ world, weekSec }: { world: World; weekSec: number }) {
  const [left, setLeft] = useState(() => prepSec(world)), [deadline] = useState(() => Date.now() + left * 1000);
  const [start, setStart] = useState<ForecastStart | null>(null);
  useEffect(() => {
    if (start) return; // 開いた先の画面が、残りを引き継いで数える
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250);
    return () => clearInterval(id);
  }, [deadline, start]);
  // 1頭も持たないうちは締め切れない（game.ts の "close"）ので、時間が来ても閉じない
  useEffect(() => { if (left === 0 && !start && (world.owners[0]?.colts?.length || Object.values(world.horses).some(h => h.ownerId === world.owners[0]?.id))) dispatch({ type: "close" }); }, [left, start]);
  const go = (to: Yukisaki, horseId?: string) => {
    if (to === "junbi") dispatch({ type: "close" });
    else if (to === "yoso") setStart({ left });
    else if (to === "aiba") setStart({ left, page: horseId ? { view: "home", horseId } : { view: "ranch" } });
    else if (to === "boku") setStart({ left, page: { view: "ranch" } });
  };
  return <Kirikae id={start ? "yoso" : "home"}>{start ? <Forecast world={world} weekSec={weekSec} start={start} /> : <Home world={world} left={left} onGo={go} />}</Kirikae>;
}
