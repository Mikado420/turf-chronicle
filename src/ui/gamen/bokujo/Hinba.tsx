// 繁殖牝馬を増やす：牧場で買う・名牝を借りる（持っている牝馬は Haha.tsx）
import { useMemo, useState } from "react";
import { CONFIG } from "../../../config";
import { coatOf, coltView, foalBook, kettoView, mareView, mares as famous, ranchMareView } from "../../miru";
import type { Mare } from "../../../game/hanshoku";
import { free } from "../../../game/owner";
import { monthAt } from "../../../game/koyomi";
import { IRO, tariru } from "../../../game/teitetsu";
import type { World } from "../../../game/types";
import { Chijimu } from "../../Chijimu";
import { dispatch, useStore } from "../../store";
import { iruText, TeiMoti } from "../../Teitetsu";
import { BOKU_TABS, bokuTab, Confirm, num, owner, type Ask, type BP } from "./parts";
import { Waku } from "./Seisan";
import { Chikaras, Kuwashiku, UMU, zanText } from "./Kuwashiku";
import { Dan2, Hoshi, Ne, Satei, Tsuyosa, Uma2 } from "./Uri";

type Tab = "ranch" | "meihin";
/** 牧場の牝馬の種類：札の言葉と色 */
const KIND: Record<string, [string, string]> = { 現役: ["現役を引退", "#1d5fa8"], 子: ["お腹に子", "#b23a6c"], 海外: ["海外から", "#6a3a94"], 活躍: ["子が活躍", "#8d6414"], 未出走: ["未出走", "#5b6670"] };
const KINDS = ["現役", "子", "海外"] as const, MONTH = CONFIG.bokujo.breedMonth;

export function Hinba({ world, left, go, tab }: BP & { tab: Tab }) {
  const me = owner(world), ranch = ranchMareView(world), all = useMemo(() => famous(world, foalBook(world)), [world]);
  useStore();
  const [sel, setSel] = useState(""), [ku, setKu] = useState(false), [kind, setKind] = useState(""), [dan, setDan] = useState(-1), [yasui, setYasui] = useState(false), [ask, setAsk] = useState<Ask | null>(null);
  const sort = <T,>(a: T[], f: (x: T) => number) => [...a].sort((p, q) => (yasui ? f(p) - f(q) : f(q) - f(p)));
  const uri = sort(ranch.filter(m => !kind || m.kind === kind), m => m.price), kari = sort(all.filter(m => dan < 0 || m.dan === dan), m => m.dan * 100 + m.g1.length);
  const x = tab === "ranch" ? uri.find(m => m.id === sel) ?? uri[0] : undefined, y = tab === "meihin" ? kari.find(m => m.id === sel) ?? kari[0] : undefined;
  const full = mareView(world).length >= CONFIG.stable.mares, crowded = coltView(world).length + (me.plans?.length ?? 0) >= CONFIG.bokujo.colts;
  const why = x ? (full ? "繁殖牝馬は6頭までです" : x.ko && crowded ? "これ以上は若駒を待たせられません" : free(me) < x.price ? "メダルが足りません" : !tariru(me, x.iru) ? "銅の蹄鉄が足りません" : "") : "";
  const erabu = () => { setSel(""); setKu(false); }, pick = (v: Tab | "hinba") => { erabu(); go(v); };
  /** 選んでいる牝馬をもう一度押すと、くわしい板 */
  const osu = (id: string, on: boolean) => { setSel(id); setKu(on); };
  const G = { gridTemplateColumns: "38px 158px 82px 108px 88px 48px 104px minmax(0, 1fr)" }, K = { gridTemplateColumns: "38px 164px 32px 38px 182px 48px 76px minmax(0, 1fr)" };
  const umare = monthAt(world.week) >= MONTH ? "来年4月" : "今年4月";
  return (
    <Waku title="牧場" head={<TeiMoti world={world} />} tabs={BOKU_TABS} tab={0} onTab={bokuTab(go)} onBack={() => (ku ? setKu(false) : go("top"))} left={left} medals={me.medals} narabi
      why={why || (x ? <><span>{ku ? "牧場の牝馬は、1月に入れ替わる" : `${x.bms ? `母の父 ${x.bms}　` : ""}${x.ko ? `${umare}に、${x.ko}の子が生まれる` : ""}`}</span><span>{ku ? "" : "もう一度押すと、くわしく見られる"}</span></> : y ? <><span>1年に1人だけ借りられる。重なったら抽選</span><span>{ku ? "" : "もう一度押すと、くわしく見られる"}</span></> : "")}
      foot={x ? <button type="button" className="aka" disabled={!!why} onClick={() => setAsk({ text: <><b>{x.name}を{num(x.price)}枚{iruText(x.iru)}で買う</b><span className="f12 g">{x.ko ? `${umare}に、${x.ko}の子も生まれます` : `種付けは${MONTH}月です`}</span></>, ok: "買う", run: () => { dispatch({ type: "buyMare", id: x.id }); erabu(); } })}>買う　{num(x.price)}枚{iruText(x.iru)}</button>
        : y && <button type="button" className="aka" onClick={() => go("haigo", y.id)}>配合を組む　{num(y.rent)}枚{iruText(y.iru)}</button>}>
      <div className="k-migi">
        <div className="u-chips">
          <button type="button" onClick={() => pick("hinba")}>持っている<small>{mareView(world).length}頭</small></button>
          <button type="button" className={tab === "ranch" ? "on" : ""} onClick={() => pick("ranch")}>牧場で買う<small>{ranch.length}頭</small></button>
          <button type="button" className={tab === "meihin" ? "on" : ""} onClick={() => pick("meihin")}>名牝を借りる<small>{all.length}頭</small></button>
          {tab === "ranch" ? KINDS.map(k => <button type="button" key={k} className={`sub${kind === k ? " on" : ""}`} aria-pressed={kind === k} onClick={() => { setKind(kind === k ? "" : k); erabu(); }}>{KIND[k]![0]}</button>)
            : [3, 2, 1, 0].map(d => <button type="button" key={d} className={`sub${dan === d ? " on" : ""}`} aria-pressed={dan === d} onClick={() => { setDan(dan === d ? -1 : d); erabu(); }}>{IRO[d]}</button>)}
          <button type="button" className="sub" onClick={() => { setYasui(!yasui); erabu(); }}>{yasui ? "安い順" : "高い順"}</button>
        </div>
        <div className="u-hyo">
          {tab === "ranch" ? <>
            <div className="u-r th" style={G}><span /><span>馬・父</span><span>種類</span><span>成績</span><span>母の実績</span><span>力</span><span>お腹の子の父</span><span className="ne">値段</span></div>
            <div className="k-suberu">{uri.map(m => { const [a, b] = m.rec.split("　"); return (
              <button type="button" key={m.id} className={`u-r${m === x ? " on" : ""}`} style={G} aria-pressed={m === x} onClick={() => osu(m.id, m === x)}>
                <Uma2 coat={m.coat} name={m.name} sub={`${m.age}歳　父 ${m.sire || "不明"}`} /><span className="u-fu" style={{ background: KIND[m.kind]?.[1] }}>{KIND[m.kind]?.[0]}</span><Dan2 a={b || a} b={b ? a : ""} /><Hoshi n={m.hoshi} /><Tsuyosa up={m.up} /><Chijimu>{m.ko ? <b>{m.ko}</b> : "なし"}</Chijimu>
                <Ne n={m.price} iru={m.iru} ok={tariru(me, m.iru)} />
              </button>); })}
              {!uri.length && <p className="k-none">いまは売っている牝馬がいません</p>}</div>
          </> : <>
            <div className="u-r th" style={K}><span /><span>母・父</span><span>査定</span><span>種類</span><span>史実の成績・子</span><span>力</span><span>借りられる年</span><span className="ne">借り賃</span></div>
            <div className="k-suberu">{kari.map(m => (
              <button type="button" key={m.id} className={`u-r${m === y ? " on" : ""}`} style={K} aria-pressed={m === y} onClick={() => osu(m.id, m === y)}>
                <Uma2 coat={coatOf(world, m.id)} name={m.name} sub={`父 ${m.sire || "不明"}`} /><Satei dan={m.dan} /><span>{m.tag}</span><Dan2 a={m.g1.length ? `子のGⅠ馬 ${m.g1.length}頭` : m.tag === "繁殖" ? "子はまだ活躍していない" : "自分の成績で選ばれた"} b={m.g1.slice(0, 2).join("、")} />
                <Tsuyosa up={m.up} /><span>{m.to}年まで</span><Ne n={m.rent} iru={m.iru} ok={tariru(me, m.iru)} />
              </button>))}
              {!kari.length && <p className="k-none">{all.length ? "この査定の牝馬はいません" : "読み込んでいます"}</p>}</div>
          </>}
          {ku && x && <Kuwashiku world={world} name={x.name} fuda={<span className="u-fu" style={{ background: KIND[x.kind]?.[1] }}>{KIND[x.kind]?.[0]}</span>} sub={`${x.age}歳　${x.coat}`} coat={x.coat} onClose={() => setKu(false)} dam={x.id}
            say={x.ko ? `${umare}に、${x.ko}の子が生まれる` : `種付けは${MONTH}月。子は翌年の4月に生まれる`} price={x.price} iru={x.iru} ok={tariru(me, x.iru)} zan={zanText(free(me), x.price)} itsu={UMU}
            rows={[["成績", <b><Chijimu>{x.rec.replace("　", "、") || "不明"}</Chijimu></b>], ["母の実績", <Hoshi n={x.hoshi} />], ["お腹の子", x.ko ? <b><Chijimu>{x.ko}の子</Chijimu></b> : "なし"], ["伝わる力", <Chikaras up={x.up} />], ["売るとき", <><b className="n">{num(x.sell)}枚</b></>]]}
            chi={[["父", x.sire, { id: x.oya?.[0] }], ["母", x.haha, ""], ["母の父", x.bms, { id: x.oya?.[1] }]]} />}
          {ku && y && <Meihin world={world} m={y} ok={tariru(me, y.iru)} zan={zanText(free(me), y.rent)} onClose={() => setKu(false)} />}
        </div>
      </div>
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Waku>
  );
}

/** 名牝のくわしい板。母と母の父の名前は、血統から */
function Meihin({ world, m, ok, zan, onClose }: { world: World; m: Mare; ok: boolean; zan: string; onClose: () => void }) {
  const k = kettoView(world, m.id), b = k?.baba;
  return <Kuwashiku world={world} name={m.name} fuda={<><Satei dan={m.dan} /><span className="u-fu" style={{ background: "#5b6670" }}>{m.tag}</span></>} coat={coatOf(world, m.id)} onClose={onClose} dam={m.id} price={m.rent} iru={m.iru} ok={ok} zan={zan.replace("買うと", "借りると")} itsu={`${MONTH}月に種付け、来年4月に生まれる`}
    say="1年だけ借りて、好きな父を付ける。種付け料は別にかかる" rows={[["実績", <b>{m.g1.length ? `子のGⅠ馬 ${m.g1.length}頭` : m.tag === "繁殖" ? "子はまだ活躍していない" : m.tag === "名牝" ? "子が重賞を勝った" : "自分の成績で選ばれた"}</b>], m.g1.length > 0 && ["GⅠ馬の子", <Chijimu><b>{m.g1.slice(0, 3).join("、")}</b></Chijimu>], ["伝わる力", <Chikaras up={m.up} />],
      b && ["馬場・距離", <><u className={`k-ba ${b.dirt === "◎" && b.turf !== "◎" ? "d" : "t"}`}>{b.dirt === "◎" && b.turf !== "◎" ? "ダ" : "芝"}</u><b className="n">{Math.max(1000, b.min)}〜{b.max}m</b></>], ["借りられる", <b>{m.to}年まで</b>]]}
    chi={[["父", m.sire, k?.s?.s ? `その父 ${k.s.s.name}` : ""], ["母", k?.d?.name ?? (k ? "" : "調べています"), ""], ["母の父", k?.d?.s?.name ?? (k ? "" : "調べています"), ""]]} />;
}
