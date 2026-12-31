// 配合：母を左に置き、ほしい子で絞って父を選ぶ。くわしくは 配合評価・血統表・子の成績
import { useMemo, useState } from "react";
import { CONFIG } from "../../../config";
import { coatOf, foalBook, haigoView, kettoView, koView, mareView, mares as famous, stallions, type HaigoView, type Stallion } from "../../miru";
import { monthAt } from "../../../game/koyomi";
import { free, waiting } from "../../../game/owner";
import { IRO, tariru } from "../../../game/teitetsu";
import type { Iru } from "../../../game/types";
import { iruText } from "../../Teitetsu";
import { dispatch, useStore } from "../../store";
import { Aisho, AISHO } from "./Aisho";
import { Confirm, num, owner, type Ask, type BP } from "./parts";
import { Baba, Hyo, Ko, Tokui, Uma, Waku } from "./Seisan";
import { Chijimu } from "../../Chijimu";

const TABS = ["おすすめ", "名馬", "海外", "友達の馬"] as const, MIRU = ["配合評価", "血統表", "子の成績"] as const;
const MARKS = AISHO.map(([m]) => m), MONTH = CONFIG.bokujo.breedMonth, YASUI = 3000;
/** 距離の分け方（見込みの真ん中がこの長さより短い） */
const KYORI: [string, number, number][] = [["短", 0, 1500], ["マイル", 1500, 1800], ["中", 1800, 2200], ["長", 2200, Infinity]];
const HOSHI = { baba: ["芝", "ダート"], kyori: KYORI.map(([k]) => k), chikara: ["スピード", "スタミナ", "瞬発力", "根性", "パワー"], ryo: [`${num(YASUI)}枚まで`] };
type Hoshi = Partial<Record<keyof typeof HOSHI, string>>;
type Sort = "mark" | "stakes" | "fee";
interface X { s: Stallion; v: HaigoView }

const fits = ({ s, v }: X, h: Hoshi): boolean => {
  const k = KYORI.find(([n]) => n === h.kyori), m = (v.ko.min + v.ko.max) / 2;
  return (!h.baba || (h.baba === "芝" ? v.ko.turf : v.ko.dirt) === "◎") && (!k || (m >= k[1] && m < k[2])) && (!h.chikara || v.ko.up.includes(h.chikara)) && (!h.ryo || s.fee <= YASUI);
};
const by: Record<Sort, (a: X, b: X) => number> = {
  mark: (a, b) => MARKS.indexOf(a.v.mark) - MARKS.indexOf(b.v.mark) || b.v.stakes - a.v.stakes || a.s.fee - b.s.fee,
  stakes: (a, b) => b.v.stakes - a.v.stakes || MARKS.indexOf(a.v.mark) - MARKS.indexOf(b.v.mark), fee: (a, b) => a.s.fee - b.s.fee || MARKS.indexOf(a.v.mark) - MARKS.indexOf(b.v.mark),
};

export function Haigo({ world, left, go, dam: first }: BP & { dam?: string }) {
  const me = owner(world);
  useStore();
  const book = useMemo(() => foalBook(world), [world]), studs = stallions(world, book), rented = famous(world, book);
  // 持っている牝馬のあとに、選んで来た名牝
  const dams = [...mareView(world).map(m => ({ id: m.id, name: m.name, sub: `${m.age}歳`, rent: 0, iru: undefined as Iru | undefined })), ...rented.filter(m => m.id === first).map(m => ({ id: m.id, name: m.name, sub: m.tag, rent: m.rent, iru: m.iru as Iru | undefined }))];
  const [at, setAt] = useState(() => Math.max(0, dams.findIndex(d => d.id === first)));
  const [tab, setTab] = useState(0), [hoshi, setHoshi] = useState<Hoshi>({}), [sort, setSort] = useState<Sort>("mark"), [sel, setSel] = useState(""), [miru, setMiru] = useState(-1), [ask, setAsk] = useState<Ask | null>(null);
  const dam = dams[at % Math.max(1, dams.length)];

  const views = dam && studs.length ? haigoView(world, studs[0]!.id, dam.id, book, studs) : undefined; // つないだときは、ここで1回だけ聞く
  const all = useMemo((): X[] => {
    if (!dam || !views) return [];
    const pool = studs.filter(s => tab === 1 ? s.kind === "名馬" : tab === 2 ? s.kind === "海外" || s.kind === "日本" : tab === 3 ? s.kind === "愛馬" && s.ownerId !== me.id : true);
    return pool.map(s => ({ s, v: haigoView(world, s.id, dam.id, book, studs) })).filter((x): x is X => !!x.v);
  }, [world, dam?.id, tab, views, studs.length]);
  const list = useMemo(() => all.filter(x => fits(x, hoshi)).sort(by[sort]), [all, hoshi, sort]);
  const x = list.find(a => a.s.id === sel) ?? list[0], no = x ? list.indexOf(x) : 0;

  const planned = !!dam && (me.plans ?? []).some(p => p.dam === dam.id && p.year === world.year);
  const cost = x && dam ? (x.s.ownerId === me.id ? 0 : x.s.fee) + dam.rent : 0;
  const why = !dam ? "繁殖牝馬がいません" : !x ? "" : monthAt(world.week) !== MONTH ? `種付けは${MONTH}月です` : planned ? "今年の相手は決まっています"
    : waiting(me) >= CONFIG.bokujo.colts ? "これ以上は若駒を待たせられません" : free(me) < cost ? "メダルが足りません" : dam && !tariru(me, dam.iru) ? `${IRO[dam.iru![0]]}の蹄鉄が足りません` : "";
  const kids = (id: string) => book.of(id).length + (me.colts ?? []).filter(c => c.horse.damId === id).length;
  const move = (d: -1 | 1) => setAt((at + d + dams.length) % dams.length), next = (d: -1 | 1) => setSel(list[(no + d + list.length) % list.length]!.s.id);
  const haha = dam && <Uma iro="haha" role="母" note={dam.rent ? <>{dam.sub}　借り賃 <b className="n">{num(dam.rent)}</b>枚{iruText(dam.iru)}</> : `${dam.sub}　${kids(dam.id) ? `子${kids(dam.id)}頭` : "子はまだ"}`} name={dam.name} keiro={coatOf(world, dam.id)} ketto={kettoView(world, dam.id)} sub="得意は分かりません" onMove={dams.length > 1 ? move : undefined} />;
  const yes = <button type="button" className="aka" disabled={!!why || !x} onClick={() => x && dam && setAsk({ text: <><b>{dam.name}に{x.s.name}を種付けする</b><span className="f12 g">{num(cost)}枚{iruText(dam.iru)}{dam.rent ? "（借り賃こみ。重なったら抽選）" : ""}</span></>, ok: "種付けする", run: () => dispatch({ type: "breed", sire: x.s.id, dam: dam.id }) })}>この配合にする　<b className="n">{num(cost)}</b>枚</button>;

  if (miru >= 0 && x && dam) {
    const ketto = kettoView(world, x.s.id), v = x.v;
    return (
      <Waku title="配合" head={<span className="k-head">相性 <Aisho m={v.mark} s={24} /></span>} tabs={MIRU} tab={miru} onTab={setMiru} onBack={() => setMiru(-1)} left={left} medals={me.medals} why={why}
        foot={<><button type="button" onClick={() => setMiru(-1)}>父の一覧</button>{yes}</>}>
        <div className="k-hidari">
          <Uma iro="chichi" role="父" note={<>種付け料 <b className="n">{num(x.s.fee)}</b>枚</>} name={x.s.name} keiro={coatOf(world, x.s.id)} ketto={ketto} sub="得意は分かりません" onMove={list.length > 1 ? next : undefined} />
          {haha}
        </div>
        <div className="k-migi">
          {miru === 0 && <Hyoka v={v} />}
          {miru === 1 && <><Hyo top={ketto} aka={v.kasanari} /><Hyo top={kettoView(world, dam.id)} aka={v.kasanari} /></>}
          {miru === 2 && <><Ko name={x.s.name} ko={koView(world, x.s.id)} /><Ko name={dam.name} ko={koView(world, dam.id)} chichi /></>}
        </div>
        {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
      </Waku>
    );
  }
  const pick = (k: keyof Hoshi, v: string) => setHoshi({ ...hoshi, [k]: hoshi[k] === v ? undefined : v });
  const chips = (k: keyof Hoshi, label: string) => <div role="group" aria-label={label}><span>{label}</span>{HOSHI[k].map(v => <button type="button" key={v} className={hoshi[k] === v ? "on" : ""} aria-pressed={hoshi[k] === v} onClick={() => pick(k, v)}>{k === "chikara" ? <Tokui list={[v]} ji s={20} /> : v}</button>)}</div>;
  const th = (k: Sort, label: string) => <button type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{label}{sort === k ? "▾" : ""}</button>;
  return (
    <Waku title="父を選ぶ" tabs={TABS} tab={tab} onTab={setTab} onBack={() => go("top")} left={left} medals={me.medals} why={why}
      foot={<><button type="button" disabled={!x} onClick={() => setMiru(1)}>血統表・子の成績</button>{yes}</>}>
      <div className="k-hidari">
        {haha ?? <div className="k-fuda"><p className="k-none">繁殖牝馬がいません</p></div>}
        <div className="k-fuda k-mikata"><h4>相性の見かた</h4>{AISHO.map(([m, t]) => <p key={m}><Aisho m={m} s={23} />{t}</p>)}</div>
      </div>
      <div className="k-migi"><div className="k-kami">
        <div className="k-hoshi">{chips("baba", "馬場")}{chips("kyori", "距離")}{chips("ryo", "料金")}{chips("chikara", "伸ばす力")}</div>
        <div className="k-r th">{th("mark", "相性")}<span className="l">父</span><span className="l">生まれる子の見込み</span>{th("stakes", "重賞馬")}{th("fee", "種付け料")}</div>
        <div className="k-suberu">
          {list.map(a => (
            <button type="button" key={a.s.id} className={`k-r${a === x ? " on" : ""}`} aria-pressed={a === x} onClick={() => (a === x ? setMiru(0) : setSel(a.s.id))}>
              <Aisho m={a.v.mark} /><b className="l"><Chijimu>{a.s.name}</Chijimu></b>
              <span className="k-mi"><Baba {...a.v.ko} /><i className="n">{a.v.ko.min}〜{a.v.ko.max}</i><Tokui list={a.v.ko.up} /></span>
              <span className="n">{a.v.stakes ? `${a.v.stakes}頭` : "－"}</span><b className="n ryo">{num(a.s.fee)}</b>
            </button>
          ))}
          {!list.length && <p className="k-none">{!dam ? "まず、牧場で繁殖牝馬を買ってください" : !views ? "読み込んでいます" : all.length ? "条件に合う父がいません" : "まだいません"}</p>}
        </div>
        <p className="k-su">{all.length}頭{list.length < all.length ? `のうち、条件に合う${list.length}頭` : ""}　選んだ父をもう一度押すと、くわしく見られます</p>
      </div></div>
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Waku>
  );
}

const KOTOBA: Record<HaigoView["mark"], string> = { "★": "めったにない、すばらしい配合です。", "◎": "とても良い配合です。", "○": "良い配合です。", "▲": "ふつうの配合です。", "△": "血が近すぎます。" };

/** 配合評価：相性・危険・子の見込みと、4つの決め手 */
function Hyoka({ v }: { v: HaigoView }) {
  return (
    <div className="k-kami">
      <div className="k-ue">
        <div><small>相性</small><Aisho m={v.mark} s={44} /></div>
        <div><small>危険</small><b className={`ki${v.danger ? " ng" : ""}`}>{v.danger || "なし"}</b></div>
        <div><small>生まれる子の見込み</small><p><Baba {...v.ko} /><b className="n">{v.ko.min}〜{v.ko.max}m</b></p><p><Tokui list={v.ko.up} ji s={24} /></p></div>
      </div>
      <div className="k-km th"><b>決め手</b><span>見る馬</span><span>効果</span><i /></div>
      {v.kimete.map(k => <div key={k.name} className={`k-km${k.on ? " on" : k.name === "インブリード" && v.mark === "△" ? " ng" : ""}`}><b>{k.name}</b><span>{k.who}</span><span><Tokui list={k.up} ji s={22} />{k.what}</span><i>{k.on ? "✓" : "－"}</i></div>)}
      <div className="k-hito"><em>牧場長</em><p>{KOTOBA[v.mark]}{v.say}です。{v.danger === "気性が荒い" ? "気性は荒くなりやすいです。" : v.danger ? "体が弱くなりやすいです。" : ""}</p></div>
    </div>
  );
}
