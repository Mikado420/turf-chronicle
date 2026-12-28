// 牧場：2歳と1歳を3頭ずつ。2歳は名前を付けて迎え、1歳は入厩のときに名付ける
import { useState } from "react";
import { coltView } from "../game/bokujo-view";
import { monthAt } from "../game/koyomi";
import { free, ownerAt, slotsOf } from "../game/owner";
import { marketWeeks } from "../game/stable";
import type { World } from "../game/types";
import { marketView } from "../game/view";
import { runsOf } from "./HorseTable";
import { Ratings } from "./Ratings";
import { useSound } from "./sound/audio";
import { dispatch, useStore } from "./store";

export function Ranch({ world, owned, onBought }: { world: World; owned: number; onBought: (id: string) => void }) {
  const me = ownerAt(world), colts = coltView(world), full = owned + colts.filter(c => c.name).length >= slotsOf(me);
  const [age, setAge] = useState(2), offers = marketView(world);
  const [buying, setBuying] = useState<number>(), [naming, setNaming] = useState<string>();
  const nameless = colts.find(c => !c.name && c.ready);
  const [name, setName] = useState("");
  const { error } = useStore(), { names } = useSound();
  const valid = /^[ァ-ヴー]{2,9}$/.test(name), used = Object.values(world.horses).some(h => h.name === name);
  const offer = buying === undefined ? undefined : offers[buying];
  const needsName = naming !== undefined || offer?.age === 2;
  const close = () => { setBuying(undefined); setNaming(undefined); };
  const buy = () => {
    const id = naming ?? offer!.id, joins = naming !== undefined || (offer!.age === 2 && monthAt(world.week) >= 6);
    if (naming !== undefined) dispatch({ type: "name", id: naming, name });
    else dispatch({ type: "buy", offer: buying!, name: needsName ? name : "" });
    close();
    if (joins) onBought(id);
  };
  return (
    <div style={{ position: "absolute", top: 36, left: 0, right: 0, bottom: 0, padding: "9px var(--R) 0 var(--L)", background: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 12.5, height: 22 }}>
        <b style={{ fontSize: 15 }}>牧場から迎える</b>　所有 {owned}/{slotsOf(me)}頭
        {[2, 1].map(a => <button key={a} className={age === a ? "btn rd" : "btn wh"} style={{ width: "auto", height: 22, padding: "0 12px", marginLeft: 8 }} onClick={() => setAge(a)}>{a}歳</button>)}
        {colts.length > 0 && <span style={{ marginLeft: 10 }}>入厩待ち {colts.length}頭</span>}
        {nameless && <button className="btn wh" disabled={full} style={{ width: "auto", height: 22, padding: "0 12px", marginLeft: 6 }} onClick={() => { setNaming(nameless.id); setName(""); }}>名前を付けて入厩</button>}
        <span style={{ marginLeft: "auto", color: "#555" }}>{marketWeeks(world)}週後に入れ替わる</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginTop: 7 }}>
        {offers.map((h, i) => h.age === age && (
          <div key={h.id} style={{ border: "1px solid #ccc", borderRadius: 4, overflow: "hidden", display: "flex", flexDirection: "column", height: 300 }}>
            <div style={{ height: 92, background: `url(./horse-${h.coat}.jpg) center 40%/cover`, flex: "none" }} />
            <div style={{ padding: "7px 9px 9px", display: "flex", flexDirection: "column", flex: 1 }}>
              <div><a style={{ fontSize: 14.5 }}>{h.sire}の{h.age}歳</a><span style={{ fontSize: 12, marginLeft: 5 }}>{h.sex}</span></div>
              <div style={{ fontSize: 11.5, color: "#444", lineHeight: "17px", margin: "1px 0 5px" }}>父 {h.sire}　{runsOf(h).length ? `${runsOf(h).length}戦${h.wins}勝` : "まだ走っていない"}</div>
              <Ratings rating={h.rating} />
              <div style={{ fontSize: 12, lineHeight: "17px", marginTop: 6 }}>「{h.opinion}」</div>
              <div style={{ marginTop: "auto", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 12 }}><b style={{ fontSize: 19 }}>{h.price!.toLocaleString()}</b> 枚</span>
                <button className="btn rd" disabled={(h.age === 2 && full) || free(me) < h.price!} style={{ width: "auto", height: 32, padding: "0 22px" }} onClick={() => { setBuying(i); setName(""); }}>迎える</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {(offer || naming !== undefined) && (
        <div className="dialog">
          <div>
            <b>{offer ? `${offer.sire}の${offer.age}歳を迎える` : `${nameless?.sire ?? ""}の子を入厩させる`}</b>
            {needsName ? <>
              <div style={{ fontSize: 12 }}>馬の名前（カタカナ2〜9文字）</div>
              <input aria-label="馬の名前" value={name} maxLength={9} autoFocus onChange={e => setName(e.target.value)} style={{ width: "100%", boxSizing: "border-box", fontSize: 16, padding: "4px 8px" }} />
              <div style={{ fontSize: 12, height: 20, color: "#c8323c" }}>{used ? "同じ名前の馬がいます" : name && !valid ? "カタカナ2〜9文字で入れてください" : error}</div>
              {names && <div style={{ fontSize: 11, lineHeight: "15px", color: "#555", marginTop: 2 }}>実況で呼ぶ声を作るため、名前だけを外部のサービス（tts.quest）に送ります。設定でやめられます</div>}
            </> : <div style={{ fontSize: 12, margin: "4px 0" }}>入厩は翌年の6月。名前は入厩のときに付けます</div>}
            <div className="two">
              <button className="btn wh" onClick={close}>やめる</button>
              <button className="btn rd" disabled={needsName && (!valid || used)} onClick={buy}>{offer ? `${offer.price!.toLocaleString()}枚で迎える` : "入厩させる"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
