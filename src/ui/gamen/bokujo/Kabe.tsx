// 事務所の壁：これまでに見た演出を額で並べる。まだの物は空の額と手がかりだけ。演出の名前が出るのはここだけ
import { useState } from "react";
import { chiisai, Engi, type Ban } from "../../Engi";
import { kabeView } from "../../miru";
import { owner, type BP } from "./parts";
import { Waku } from "./Seisan";

export function Kabe({ world, left, go }: BP) {
  const list = kabeView(world), mita = list.filter(g => g.p).length, [engi, setEngi] = useState<Ban | null>(null);
  return (
    <Waku title="事務所の壁" onBack={() => go("top")} left={left} medals={owner(world).medals} narabi foot={null} why={mita < list.length ? "牧場長「空の額も、いいものですよ。楽しみが残っていますから」" : "牧場長「もう、掛ける所がありません」"}>
      <div className="kb">
        <p>額 <b className="n">{mita}</b>／{list.length}枚</p>
        <div className="kb-narabi">{list.map(g => g.p
          ? <button type="button" key={g.id} data-oto="mekuru" onClick={() => setEngi({ p: g.p!, name: g.uma ?? "" })}><i style={chiisai(g.p)} /><b>{g.name}</b><small>{g.uma}</small></button>
          : <div key={g.id}><i className="kara" /><small>{g.te}…</small></div>)}</div>
      </div>
      {engi && <Engi again list={[engi]} onClose={() => setEngi(null)} />}
    </Waku>
  );
}
