// 繁殖牝馬を増やす：牧場で買う・名牝を借りる（持っている牝馬は Haha.tsx）
import { useMemo, useState } from "react";
import { CONFIG } from "../../../config";
import { coatOf, coltView, foalBook, haigoView, mareView, mares as famous, ranchMareView, stallions } from "../../miru";
import { free } from "../../../game/owner";
import { monthAt } from "../../../game/koyomi";
import { AISHO } from "../../../game/haigo";
import { IRO, tariru } from "../../../game/teitetsu";
import { Chijimu } from "../../Chijimu";
import { dispatch, useStore } from "../../store";
import { iruText, TeiMoti } from "../../Teitetsu";
import { BOKU_TABS, bokuTab, Confirm, num, owner, type Ask, type BP } from "./parts";
import { Waku } from "./Seisan";
import { Dan2, Hoshi, Ne, Satei, Tsuyosa, Uma2 } from "./Uri";

type Tab = "ranch" | "meihin";
/** 牧場の牝馬の種類：札の言葉と色 */
const KIND: Record<string, [string, string]> = { 現役: ["現役を引退", "#1d5fa8"], 子: ["お腹に子", "#b23a6c"], 海外: ["海外から", "#6a3a94"], 活躍: ["子が活躍", "#8d6414"], 未出走: ["未出走", "#5b6670"] };
const KINDS = ["現役", "子", "海外"] as const, MONTH = CONFIG.bokujo.breedMonth;

export function Hinba({ world, left, go, tab }: BP & { tab: Tab }) {
  const me = owner(world), ranch = ranchMareView(world), all = useMemo(() => famous(world, foalBook(world)), [world]);
  useStore();
  const [sel, setSel] = useState(""), [kind, setKind] = useState(""), [dan, setDan] = useState(-1), [yasui, setYasui] = useState(false), [ask, setAsk] = useState<Ask | null>(null);
  const sort = <T,>(a: T[], f: (x: T) => number) => [...a].sort((p, q) => (yasui ? f(p) - f(q) : f(q) - f(p)));
  const uri = sort(ranch.filter(m => !kind || m.kind === kind), m => m.price), kari = sort(all.filter(m => dan < 0 || m.dan === dan), m => m.dan * 100 + m.g1.length);
  const x = tab === "ranch" ? uri.find(m => m.id === sel) ?? uri[0] : undefined, y = tab === "meihin" ? kari.find(m => m.id === sel) ?? kari[0] : undefined;
  const full = mareView(world).length >= CONFIG.stable.mares, crowded = coltView(world).length + (me.plans?.length ?? 0) >= CONFIG.bokujo.colts;
  const why = x ? (full ? "繁殖牝馬は6頭までです" : x.ko && crowded ? "これ以上は若駒を待たせられません" : free(me) < x.price ? "メダルが足りません" : !tariru(me, x.iru) ? "銅の蹄鉄が足りません" : "") : "";
  const pick = (v: Tab | "hinba") => { setSel(""); go(v); };
  const G = { gridTemplateColumns: "38px 160px 84px 104px 92px 50px 118px minmax(0, 1fr)" }, K = { gridTemplateColumns: "38px 168px 32px 44px 196px 50px 82px minmax(0, 1fr)" };
  // 選んだ牝馬と相性の良い父（2頭まで）。つないでいるときは、サーバーに1回だけ聞く
  const book = useMemo(() => foalBook(world), [world]), studs = stallions(world, book), first = x && studs[0] ? haigoView(world, studs[0].id, x.id, book, studs) : undefined;
  const aite = useMemo(() => (x && first ? studs.filter(s => s.ownerId !== me.id).flatMap(s => { const v = haigoView(world, s.id, x.id, book, studs); return v ? [{ s, v }] : []; }).sort((a, b) => AISHO.indexOf(a.v.mark) - AISHO.indexOf(b.v.mark) || b.v.stakes - a.v.stakes).slice(0, 2) : []), [world, x?.id, !!first]);
  const umare = monthAt(world.week) >= MONTH ? "来年4月" : "今年4月";
  return (
    <Waku title="牧場" head={<TeiMoti world={world} />} tabs={BOKU_TABS} tab={0} onTab={bokuTab(go)} onBack={() => go("top")} left={left} medals={me.medals} narabi
      why={why || (x ? <><span>母の父 {x.bms || "不明"}{x.ko && `　${umare}に、${x.ko}の子が生まれる`}</span><span>{aite.length ? `相性の良い父　${aite.map(q => `${q.v.mark}${q.s.name}`).join("　")}` : "相性を調べています"}</span></> : y ? `1年に1人だけ借りられる。重なったら抽選` : "")}
      foot={x ? <button type="button" className="aka" disabled={!!why} onClick={() => setAsk({ text: <><b>{x.name}を{num(x.price)}枚{iruText(x.iru)}で買う</b><span className="f12 g">{x.ko ? `${umare}に、${x.ko}の子も生まれます` : `種付けは${MONTH}月です`}</span></>, ok: "買う", run: () => { dispatch({ type: "buyMare", id: x.id }); setSel(""); } })}>買う　{num(x.price)}枚{iruText(x.iru)}</button>
        : y && <button type="button" className="aka" onClick={() => go("haigo", y.id)}>配合を組む　{num(y.rent)}枚{iruText(y.iru)}</button>}>
      <div className="k-migi">
        <div className="u-chips">
          <button type="button" onClick={() => pick("hinba")}>持っている<small>{mareView(world).length}頭</small></button>
          <button type="button" className={tab === "ranch" ? "on" : ""} onClick={() => pick("ranch")}>牧場で買う<small>{ranch.length}頭</small></button>
          <button type="button" className={tab === "meihin" ? "on" : ""} onClick={() => pick("meihin")}>名牝を借りる<small>{all.length}頭</small></button>
          {tab === "ranch" ? KINDS.map(k => <button type="button" key={k} className={`sub${kind === k ? " on" : ""}`} aria-pressed={kind === k} onClick={() => { setKind(kind === k ? "" : k); setSel(""); }}>{KIND[k]![0]}</button>)
            : [3, 2, 1, 0].map(d => <button type="button" key={d} className={`sub${dan === d ? " on" : ""}`} aria-pressed={dan === d} onClick={() => { setDan(dan === d ? -1 : d); setSel(""); }}>{IRO[d]}</button>)}
          <button type="button" className="sub" onClick={() => setYasui(!yasui)}>{yasui ? "安い順" : "高い順"}</button>
        </div>
        <div className="u-hyo">
          {tab === "ranch" ? <>
            <div className="u-r th" style={G}><span /><span>馬・父</span><span>種類</span><span>成績</span><span>母の実績</span><span>力</span><span>お腹の子の父</span><span className="ne">値段</span></div>
            <div className="k-suberu">{uri.map(m => { const [a, b] = m.rec.split("　"); return (
              <button type="button" key={m.id} className={`u-r${m === x ? " on" : ""}`} style={G} aria-pressed={m === x} onClick={() => setSel(m.id)}>
                <Uma2 coat={m.coat} name={m.name} sub={`${m.age}歳　父 ${m.sire || "不明"}`} /><span className="u-fu" style={{ background: KIND[m.kind]?.[1] }}>{KIND[m.kind]?.[0]}</span><Dan2 a={b || a} b={b ? a : ""} /><Hoshi n={m.hoshi} /><Tsuyosa up={m.up} /><Chijimu>{m.ko ? <b>{m.ko}</b> : "なし"}</Chijimu>
                <Ne n={m.price} iru={m.iru} ok={tariru(me, m.iru)} />
              </button>); })}
              {!uri.length && <p className="k-none">いまは売っている牝馬がいません</p>}</div>
          </> : <>
            <div className="u-r th" style={K}><span /><span>母・父</span><span>査定</span><span>種類</span><span>史実の成績・子</span><span>力</span><span>借りられる年</span><span className="ne">借り賃</span></div>
            <div className="k-suberu">{kari.map(m => (
              <button type="button" key={m.id} className={`u-r${m === y ? " on" : ""}`} style={K} aria-pressed={m === y} onClick={() => setSel(m.id)}>
                <Uma2 coat={coatOf(world, m.id)} name={m.name} sub={`父 ${m.sire || "不明"}`} /><Satei dan={m.dan} /><span>{m.tag}</span><Dan2 a={m.g1.length ? `子のGⅠ馬 ${m.g1.length}頭` : m.tag === "繁殖" ? "子はまだ活躍していない" : "自分の成績で選ばれた"} b={m.g1.slice(0, 2).join("、")} />
                <Tsuyosa up={m.up} /><span>{m.to}年まで</span><Ne n={m.rent} iru={m.iru} ok={tariru(me, m.iru)} />
              </button>))}
              {!kari.length && <p className="k-none">{all.length ? "この査定の牝馬はいません" : "読み込んでいます"}</p>}</div>
          </>}
        </div>
      </div>
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Waku>
  );
}
