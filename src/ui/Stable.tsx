// 牧場から馬を迎える画面（愛馬がいないときと、枠が空いたとき）
import { ownerAt } from "../game/owner";
import type { World } from "../game/types";
import { stableView } from "../game/view";
import { dayLabel } from "./gamen/aiba-bu";
import type { Page } from "./gamen/Aiba";
import { Ranch } from "./Ranch";

export function Stable({ world, onPage }: { world: World; onPage: (p: Page | null) => void }) {
  const me = ownerAt(world);
  return (
    <div className="ph s6">
      <div className="A" style={{ height: 36, gap: 12 }}>
        <div className="w">
          <span onClick={() => onPage(null)}>予想</span>
          <span className="on" onClick={() => onPage({ view: "home" })}>愛馬</span>
        </div>
        <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 500, whiteSpace: "nowrap" }}>{dayLabel(world.week)}</span>
        <span className="t">手持ち<b>{me.medals.toLocaleString()}枚</b></span>
      </div>
      <Ranch world={world} owned={stableView(world).length} onBought={id => onPage({ view: "home", horseId: id })} />
    </div>
  );
}
