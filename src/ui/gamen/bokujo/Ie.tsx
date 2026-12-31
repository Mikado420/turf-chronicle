// 牧場の入口：母ごとに、今年の種付け・当歳・1歳・2歳を横に並べた表
import type { ReactNode } from "react";
import { CONFIG } from "../../../config";
import { coatOf, foalBook, kettoView, kyusha, mareView, retiredView, waitingView } from "../../miru";
import { monthAt } from "../../../game/koyomi";
import { useStore } from "../../store";
import { tanetsuke } from "./Haha";
import { owner, type BP } from "./parts";
import { Kao, Waku } from "./Seisan";
import { canEnter, yotei } from "./Waka";
import { Chijimu } from "../../Chijimu";

type Colt = ReturnType<typeof waitingView>[number];
const B = CONFIG.bokujo, TABS = ["生産", "馬を買う", "セリ", "施設"] as const;

export function Ie({ world, left, go, onBack }: BP & { onBack: () => void }) {
  const me = owner(world), mares = mareView(world), colts = waitingView(world), month = monthAt(world.week), book = foalBook(world);
  useStore();
  const damOf = (c: Colt) => me.colts?.find(a => a.horse.id === c.id)?.horse.damId, mine = new Set(mares.map(m => m.id));
  const plans = me.plans ?? [], rent = plans.filter(p => !mine.has(p.dam)), others = colts.filter(c => !mine.has(damOf(c) ?? ""));
  const waku = kyusha(world);
  const young = (list: Colt[], none = "なし") => {
    if (!list.length) return <div className="k-ta nashi">{none}</div>;
    return (
      <div className={`k-wa${list.length > 1 ? " takusan" : ""}`}>{list.map(c => {
        const hot = canEnter(c, world.year, month) || (month === 5 && world.year >= c.year);
        return (
          <button type="button" key={c.id} className={hot ? "hot" : ""} onClick={() => go("waka", c.id)}>
            <Kao keiro={c.coatName} w={list.length > 1 ? 34 : 44} h={list.length > 1 ? 36 : 56} />
            <div><b className={c.sex === "牡" ? "osu_" : "mesu"}>{c.name || `${c.age ? `${c.age}歳` : "当歳"}　${c.sex}`}</b>{list.length < 3 && <small><Chijimu>{`父 ${c.sire}`}</Chijimu></small>}<small className={hot ? "hot" : ""}>{waku.full && !c.name && canEnter(c, world.year, month) ? "厩舎の空き待ち" : yotei(c, world.year, month)}</small></div>
          </button>
        );
      })}</div>
    );
  };
  const age = (list: Colt[], n: number) => list.filter(c => (n === 2 ? c.age >= 2 : c.age === n));
  const row = (id: string): ReactNode => {
    const m = mares.find(a => a.id === id)!, t = tanetsuke(world, id), own = colts.filter(c => damOf(c) === id), kids = book.of(id), won = kids.filter(k => k.g > 0).length, wait = plans.some(p => p.dam === id && p.year === world.year - 1);
    return (
      <div key={id} className="k-ie">
        <button type="button" className="k-ha" onClick={() => go("hinba", id)}>
          <Kao keiro={coatOf(world, id)} w={56} h={70} />
          <div><b>{m.name}</b><small><Chijimu>{`父 ${kettoView(world, id)?.s?.name ?? "不明"}`}</Chijimu></small><small className="ko">{m.age}歳　{kids.length + own.length ? `子${kids.length + own.length}頭　${won ? `重賞馬${won}頭` : ""}` : "子はまだ"}</small></div>
        </button>
        <div className={`k-ta${t.todo ? " ima" : t.sire ? "" : " nashi"}`}>
          {t.todo ? <><button type="button" className="k-bt aka" onClick={() => go("haigo", id)}>相手を選ぶ</button><small>{t.text}</small></> : t.sire ? <><b className="ok">✓ 決まり</b><b>父 {t.sire}</b><small>{t.text}</small></> : t.text}
        </div>
        {young(age(own, 0), wait ? "4月に誕生" : "なし")}{young(age(own, 1))}{young(age(own, 2))}
      </div>
    );
  };
  return (
    <Waku title="牧場" tabs={TABS} tab={0} onTab={i => (i === 1 ? go("kau") : i === 2 ? go("shitami") : i === 3 && go("shisetsu"))} onBack={onBack} left={left} medals={me.medals} narabi why={`厩舎 ${waku.now}／${waku.max}頭　繁殖牝馬 ${mares.length}／${CONFIG.stable.mares}頭`}
      foot={<><button type="button" onClick={() => go("ranch")}>牝馬を買う</button><button type="button" onClick={() => go("meihin")}>名牝を借りる</button><button type="button" disabled={!retiredView(world).length} onClick={() => go("intai")}>引退した愛馬</button></>}>
      <div className="k-kami">
        <div className="k-ie th">
          <span>母</span>
          {([["今年の種付け", `${B.breedMonth}月`, month === B.breedMonth], ["当歳", `${B.birthMonth}月に誕生`, month === B.birthMonth], ["1歳", `${B.seri.month}月 セリに出せる`, month === B.seri.month], ["2歳", "6月から入厩", month === 6]] as const).map(([a, b, now]) => <span key={a} className={now ? "ima" : ""}>{a}<small>{b}{now ? "　いま" : ""}</small></span>)}
        </div>
        <div className="k-suberu">
          {mares.map(m => row(m.id))}
          {rent.map(p => <div key={`${p.dam}${p.year}`} className="k-ie"><div className="k-ha"><div><b>{kettoView(world, p.dam)?.name ?? "借りた牝馬"}</b><small>1年だけ借りた牝馬</small></div></div>{p.year === world.year ? <div className="k-ta"><b className="ok">✓ 決まり</b><b>父 {p.name}</b><small>来年4月に誕生</small></div> : <div className="k-ta nashi">なし</div>}<div className="k-ta nashi">{p.year < world.year ? "4月に誕生" : "なし"}</div><div className="k-ta nashi">なし</div><div className="k-ta nashi">なし</div></div>)}
          {(others.length > 0 || !mares.length) && <div className="k-ie"><div className="k-ha"><div><b>{mares.length ? "ほかの若駒" : "繁殖牝馬はいません"}</b><small>{mares.length ? "買った馬・母がいない馬" : "下の「牝馬を買う」から"}</small></div></div><div className="k-ta nashi" />{young(age(others, 0))}{young(age(others, 1))}{young(age(others, 2))}</div>}
        </div>
      </div>
    </Waku>
  );
}
