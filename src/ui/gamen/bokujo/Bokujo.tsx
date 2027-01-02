// 牧場の入口と、画面の切り替え
import { useState } from "react";
import { waitingView } from "../../miru";
import { monthAt } from "../../../game/koyomi";
import type { World } from "../../../game/types";
import { Kirikae } from "../../bu";
import { Haha } from "./Haha";
import { Haigo } from "./Haigo";
import { Hinba } from "./Hinba";
import { Intai, Shisetsu } from "./Hoka";
import { Ie } from "./Ie";
import { Kabe } from "./Kabe";
import { Kau } from "./Kau";
import { Nyukyu } from "./Nyukyu";
import type { BokuView, BP } from "./parts";
import { Seri, Shitami } from "./Seri";
import { Waka } from "./Waka";

export function Bokujo({ world, left, page, onBack, aiba }: { world: World; left: number; page?: BokuView; onBack: () => void; aiba: BP["aiba"] }) {
  const [view, setView] = useState<BokuView>(() => page ?? (waitingView(world).some(c => !c.name && world.year >= c.year && monthAt(world.week) >= 6) ? "nyukyu" : "top"));
  const [dam, setDam] = useState<string>();
  const p: BP = { world, left, go: (v, id) => { setDam(id); setView(v); }, aiba };
  const body = view === "kau" ? <Kau {...p} />
    : view === "waka" ? <Waka {...p} uma={dam} />
    : view === "nyukyu" ? <Nyukyu {...p} />
    : view === "hinba" ? <Haha {...p} uma={dam} />
    : view === "ranch" || view === "meihin" ? <Hinba {...p} tab={view} />
    : view === "haigo" ? <Haigo {...p} dam={dam} />
    : view === "shitami" ? <Shitami {...p} />
    : view === "seri" ? <Seri {...p} />
    : view === "shisetsu" ? <Shisetsu {...p} />
    : view === "kabe" ? <Kabe {...p} />
    : view === "intai" ? <Intai {...p} />
    : <Ie {...p} onBack={onBack} />;
  return <Kirikae id={view === "ranch" || view === "meihin" ? "hinba" : view}>{body}</Kirikae>;
}
