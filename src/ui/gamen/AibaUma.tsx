// 1頭の画面。上に馬の絵と名札を残し、下を 予定・成績・能力・体調・血統 で切り替える
import { Fragment, useState } from "react";
import type { RunRecord } from "../../core/types";
import type { HorseView, World } from "../../game/types";
import { Chijimu } from "../Chijimu";
import { kettoView, outlook, riders, titlesOf, type KettoNode, type YoteiRow } from "../miru";
import { dispatch } from "../store";
import { useTakasa } from "../takasa";
import { dayLabel } from "./aiba-bu";
import { ASHI, BAR, Bun, Erabu, Hi, Kaku, Kyori, Mato, Shirushi, courseText, kyoriOf, umaE } from "./aiba-wa";
import type { Yotei } from "./aiba-kumi";
import { youI } from "./AibaIchiran";
import type { View } from "./Aiba";
import { Chikara, chikaraIro } from "./bokujo/Chikara";
import { Dan } from "./Dan";
import { mitateFuda } from "./mitate";
import { Ashi } from "./YosoHyou";
import { YosoKekka } from "./YosoKekka";
import { CONFIG } from "../../config";

export const TABS = ["予定", "成績", "能力", "体調", "血統"] as const;
export interface UmaProps { world: World; horse: HorseView; y: Yotei; tab: number; onTab: (i: number) => void; go: (v: View) => void; onRow: (i: number) => void; /** 前後の馬へ（1頭だけなら無い） */ onMove?: (d: -1 | 1) => void }

export function UmaGamen({ world, horse: h, y, tab, onTab, go, onRow, onMove }: UmaProps) {
  const { tall, l, r } = useTakasa(), hh = Math.round(Math.min(214, Math.max(126, (tall - BAR - ASHI - 36) * 0.48 + (tall < 430 ? 0 : 6))));
  const [run, setRun] = useState<{ id: string; r: RunRecord } | null>(null);
  const text = outlook(world, h.id), { fuda } = mitateFuda(text, h.known ?? []), kyori = kyoriOf(text), [yo, iro] = youI(h), next = y.rows[0], body = tall - BAR - ASHI - hh - 36;
  const nori = riders(world, h.id, next?.race.id)?.rows.find(x => x.main)?.name;
  const baba = fuda[0], kuse = fuda.filter(([t]) => t !== baba?.[0] && !SEICHO.includes(t)), memo = [y.machi ? "" : "1年先まで組めます", chaku(h.records), nokori(h.starts), h.records.length ? `前走 ${h.records.at(-1)!.name}` : "まだ走っていません", "3代前まで"][tab];
  const kekka = run?.id === h.id ? run.r : null;
  return (
    <>
      <div className="ai-obi" style={{ height: hh }}>
        <div className="qim" style={{ left: -48 + (l - r) * 0.55, backgroundImage: `url(${umaE(h.coatName)})`, backgroundPosition: `50% ${hh < 150 ? 8 : 34}%` }} /><div className="qkage" />
        <div className="qhi1" style={{ left: l + 16 }}>
          <button type="button" className="ai-kin" onClick={() => go("imyo")}>{h.title ?? "異名を付ける"}</button>
          <div className="qmei"><Chijimu className="ai-gin">{h.name}</Chijimu></div><i className="qsen" />
          <dl><div><dt>性齢</dt><dd><b className={h.sex === "牝" ? "qme" : "qos"}>{h.sex}</b>{h.age} <small>{h.coatName}</small></dd></div><div><dt>戦績</dt><dd><b className="n">{h.starts}</b>戦<b className="n">{h.wins}</b>勝</dd></div><div><dt>賞金</dt><dd className="qkane"><b className="n">{h.earnings.toLocaleString("en-US")}</b>枚</dd></div></dl>
          <p>{next ? <><span className="ai-pl qkin">{y.susume ? "すすめ" : y.konshu ? "今週" : "次走"}</span><Chijimu>{`${dayLabel(next.week)}　${next.race.name}`}</Chijimu>{hh > 150 && nori && <small>{nori}</small>}</> : <span className="ai-pl">{h.paused ? "休止中" : "次走なし"}</span>}</p>
        </div>
        {onMove && <><button type="button" className="qya" style={{ left: l + 262 }} aria-label="前の馬" onClick={() => onMove(-1)}>‹</button><button type="button" className="qya" style={{ right: r + 224 }} aria-label="次の馬" onClick={() => onMove(1)}>›</button></>}
        <ul className="qmi" style={{ right: r + 14 }}>
          <li><small>距離</small>{kyori ? <><b className="n">{kyori[0]}〜{kyori[1]}</b>m</> : "－"}</li>
          <li><small>馬場</small>{baba && <span className={`ai-pl ${baba[0] === "ダート" ? "qda" : baba[0] === "芝" ? "qsi" : "qry"}`}>{baba[0]}</span>}</li>
          <li><small>脚質</small><Ashi style={h.style} />{h.style}</li>
          <li><small>癖</small>{kuse.length ? <Chijimu className="qku">{kuse.map(k => k[0]).join("・")}</Chijimu> : <span className="qmada">まだ分からない</span>}</li>
          <li><small>様子</small><b className={iro}>{yo}</b></li>
          <li><small>馬具</small>{h.gear ?? "なし"}</li>
        </ul>
      </div>
      <div className="ai-tab" style={{ paddingLeft: l + 8, paddingRight: r + 12 }}>{TABS.map((t, i) => <button type="button" key={t} className={i === tab ? "on" : ""} aria-pressed={i === tab} onClick={() => { setRun(null); onTab(i); }}>{t}</button>)}<span>{memo}</span></div>
      <div className="ai-pp" style={{ height: body }}>
        {tab === 0 ? <TYotei world={world} h={h} y={y} l={l} r={r} go={go} onRow={onRow} /> : tab === 1 ? <TSeiseki h={h} l={l} r={r} onRun={x => setRun({ id: h.id, r: x })} />
          : tab === 2 ? <TNoryoku h={h} text={text} fuda={fuda} kyori={kyori} high={body} l={l} r={r} /> : tab === 3 ? <TTaicho world={world} h={h} next={next} text={text} high={body} l={l} r={r} go={go} /> : <TKetto world={world} h={h} l={l} r={r} />}
      </div>
      {kekka && <div className="y-kami ai-kekka" style={{ left: 0, right: 0, paddingLeft: l, paddingRight: r }}><YosoKekka world={world} horse={h} run={kekka} entries={[]} full wide onClose={() => setRun(null)} /></div>}
    </>
  );
}

const SEICHO = ["まだ幼い", "成長中", "今が最盛期", "まだ伸びる", "勢いは下り坂"];
const hashitta = (rs: RunRecord[]) => rs.filter(r => r.status !== "scratch" && r.status !== "exclude");
/** 着度数。1着-2着-3着-それより下 */
const dosu = (rs: RunRecord[]): string => { const n = [0, 0, 0, 0]; for (const r of rs) n[r.place && r.place <= 3 ? r.place - 1 : 3]!++; return n.join("-"); };
const jusho = (r: RunRecord) => /^(G|Jpn)[123]$/.test(r.grade);
const chaku = (all: RunRecord[]): string => { const rs = hashitta(all); return rs.length ? `${dosu(rs)}　重賞 ${dosu(rs.filter(jusho))}` : "まだ走っていません"; };
const nokori = (n: number): string => { const t = CONFIG.ratingSteps[0]![0]; return n >= t ? "能力はすべて分かっています" : `あと${t - n}走で、はっきり分かる`; };

function TYotei({ world, h, y, l, r, go, onRow }: { world: World; h: HorseView; y: Yotei; l: number; r: number; go: (v: View) => void; onRow: (i: number) => void }) {
  const main = riders(world, h.id, y.rows[0]?.race.id)?.rows.find(x => x.main)?.name;
  return (
    <div className="ai-suberu">
      {h.kuzure?.map(k => <div key={k.name} className="ai-shi"><b>！</b><span><b>{k.name}</b>は予定から外れました。{k.why}</span></div>)}
      {h.ask && <div className="ai-shi qso" style={{ paddingLeft: l + 14, paddingRight: r + 10 }}><small>厩舎から</small><span>{h.ask.text}</span>{h.ask.weeks.map(n => <button type="button" key={n} onClick={() => dispatch({ type: "rest", horseId: h.id, weeks: n })}>{n ? `${n}週休ませる` : h.ask!.kind === "leg" ? "このまま走らせる" : "休ませない"}</button>)}</div>}
      {y.rows.map((x, i) => (
        <button type="button" key={x.race.id} className="ai-rr qyo" style={{ paddingRight: r + 12 }} onClick={() => onRow(i)}>
          <span className={`qhd${x.race.surface === "dirt" ? " qdirt" : ""}`} style={{ paddingLeft: l }}><Hi t={dayLabel(x.week)} /></span>
          <span className="qna"><Chijimu>{x.race.name}</Chijimu><Kaku g={x.race.grade} />{x.mato && <Mato />}</span>
          <span>{courseText(x.race)}</span>
          <Shirushi a={x.au} />
          <span className="qma">{x.gap === null ? <b className="qji">初出走</b> : <b className="n">中{x.gap}週</b>}{x.rest ? <span className="ai-kyu">休養 {x.rest}週</span> : x.warn ? <em>疲れが残りそう</em> : <small>{i ? "厩舎で調整" : y.konshu ? "今週出走" : y.susume ? "厩舎のすすめ" : "決まり"}</small>}</span>
          <span className={i || !main ? "qmitei" : ""}><Chijimu>{(!i && main) || "騎手 未定"}</Chijimu></span><u>›</u>
        </button>
      ))}
      {!y.rows.length && <div className="ai-nashi"><b>{y.machi ? "読み込んでいます" : h.paused ? "休止中です" : "予定がありません"}</b>{!y.machi && !h.paused && <span><button type="button" onClick={() => go("tasu")}>レースを足す</button><button type="button" onClick={() => go("rosen")}>路線から組む</button></span>}</div>}
    </div>
  );
}

const BABA = ["良", "稍", "重", "不"];
function TSeiseki({ h, l, r, onRun }: { h: HorseView; l: number; r: number; onRun: (r: RunRecord) => void }) {
  const rows = [...h.records].reverse(), rs = hashitta(h.records), hidari = new Set(CONFIG.tokusei.left);
  const kei: [string, RunRecord[]][] = [["全成績", rs], ["芝", rs.filter(x => x.surface === "turf")], ["ダート", rs.filter(x => x.surface === "dirt")], ["重賞", rs.filter(jusho)], ["右回り", rs.filter(x => x.course && !hidari.has(x.course))], ["左回り", rs.filter(x => x.course && hidari.has(x.course))]];
  if (!rows.length) return <div className="ai-nashi"><b>まだ走っていません</b></div>;
  return (
    <div className="ai-suberu">
      {rows.map(x => (
        <button type="button" key={`${x.year}-${x.week}`} className="ai-rr qse" style={{ paddingLeft: l + 10, paddingRight: r + 12 }} onClick={() => onRun(x)} aria-label={`${x.year}年 ${x.name}の結果`}>
          <b className={`qch qc${x.place && x.place <= 3 ? x.place : 0}`}>{x.place ?? (x.status === "scratch" ? "取" : x.status === "exclude" ? "除" : "止")}</b>
          <span className="qhi">{String(x.year).slice(2)}年 {dayLabel(x.week)}</span>
          <span className="qna"><Chijimu>{x.name}</Chijimu><Kaku g={x.grade} /></span>
          <span>{x.course ?? ""} {x.surface === "dirt" ? "ダ" : "芝"}{x.distance}m{x.going !== undefined ? `　${BABA[x.going]}` : ""}</span>
          <span>{x.pop ? <><b className="n">{x.pop}</b>番人気</> : "－"}</span>
          <span><Chijimu>{x.nori ?? "－"}</Chijimu></span>
          <span className="qg">{x.last3f ? <>上がり <b className="n">{x.last3f.toFixed(1)}</b></> : ""}</span>
          <b className={`n qsa${x.place === 1 ? " qka" : ""}`}>{x.place === 1 ? (x.beat ? `+${x.beat.toFixed(1)}` : "勝ち") : x.place ? x.margin.toFixed(1) : "－"}</b><u>›</u>
        </button>
      ))}
      <div className="ai-kei" style={{ paddingLeft: l + 10, paddingRight: r + 12 }}>{kei.map(([t, x]) => <span key={t}><small>{t}</small><b className="n">{dosu(x)}</b></span>)}</div>
    </div>
  );
}

const RYOKU = [["speed", "スピード"], ["stamina", "スタミナ"], ["burst", "瞬発力"], ["guts", "根性"], ["power", "パワー"]] as const, JI = "FEDCBAS";
/** 評価の文字を、確かな段と、ありえる一番上の段にする（"C〜E" → E, C） */
const dan = (v = "F"): [number, number] => { const [a, b = a] = v.split("〜"); return [Math.max(0, JI.indexOf(b!)), Math.max(0, JI.indexOf(a!))]; };

function TNoryoku({ h, text, fuda, kyori, high, l, r }: { h: HorseView; text: string; fuda: [string, string][]; kyori: [number, number] | null; high: number; l: number; r: number }) {
  const D = RYOKU.map(([k, t]) => [t, ...dan(h.rating?.[k])] as const), hikui = high < 150;
  return (
    <div className="ai-no" style={{ paddingLeft: l, paddingRight: r }}>
      <div className="qgo"><Gokaku D={D} R={Math.min(57, (high - (hikui ? 52 : 44)) / 1.86)} /></div>
      <div className="qbo">
        {D.map(([t, a, b]) => { const [iro, fuchi] = chikaraIro(t); return (
          <div key={t} role="img" aria-label={`${t} ${a === b ? JI[a] : `${JI[a]}以上、${JI[b]}まで`}`}>
            <Chikara x={t} s={24} /><b>{t}</b>
            <span className="ai-bar"><i style={{ width: `${((a + 1) / 7) * 100}%`, background: iro }} />{b > a ? <i style={{ left: `${((a + 1) / 7) * 100}%`, width: `${((b - a) / 7) * 100 + 6}%`, background: `linear-gradient(90deg, ${iro}, ${iro}00)` }} /> : <u style={{ left: `${((a + 1) / 7) * 100}%`, background: fuchi }} />}</span>
            <span className="qji"><Dan j={JI[a]!} s={hikui ? 24 : 29} />{[...JI.slice(a + 1, b + 1)].map(c => <Dan key={c} j={c} s={hikui ? 24 : 29} kari />)}</span>
          </div>
        ); })}
      </div>
      <div className="qmi">
        <small>調教師の見立て</small>{h.soshitsu ? <div className="qso"><Dan j={h.soshitsu.j} s={44} /><p><b>{h.soshitsu.t}</b><i>{h.soshitsu.toki}</i></p></div> : <p>{text}</p>}
        <span className="qfu">{fuda.map(([t, c]) => <i key={t} style={{ backgroundColor: c }}>{t}</i>)}<i style={{ backgroundColor: "#4a545f" }}>{h.style}</i></span>
        {!hikui && <p className="qhi">{(h.known ?? []).length ? "癖は、同じ条件で3走すると分かります" : "癖は、まだ分かっていません"}</p>}
      </div>
    </div>
  );
}

/** 五角形。確かな所は塗り、ありえる所は周りがぼんやり光る */
function Gokaku({ D, R }: { D: (readonly [string, number, number])[]; R: number }) {
  const P = (i: number, r: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [Math.cos(a) * r, Math.sin(a) * r] as const; }, pg = (f: (i: number) => number) => D.map((_, i) => P(i, R * f(i)).map(v => v.toFixed(1)).join(",")).join(" ");
  return (
    <svg viewBox={`${-R - 46} ${-R - 19} ${2 * R + 92} ${1.81 * R + 40}`} width={2 * R + 92} height={1.81 * R + 40} aria-hidden="true">
      <defs><filter id="ai-boke" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2" /></filter></defs>
      {[1, 0.75, 0.5, 0.25].map(q => <polygon key={q} points={pg(() => q)} fill={q === 1 ? "#fff" : "none"} fillOpacity=".6" stroke="#9aa5af" />)}
      {D.map((_, i) => <line key={i} x1="0" y1="0" x2={P(i, R)[0]} y2={P(i, R)[1]} stroke="#b5bec6" />)}
      {D.some(x => x[2] > x[1]) && <polygon points={pg(i => (D[i]![2] + 1) / 7)} fill="#8fa6bd" fillOpacity=".7" filter="url(#ai-boke)" />}
      <polygon points={pg(i => (D[i]![1] + 1) / 7)} fill="#5d7690" fillOpacity=".78" stroke="#34485c" strokeWidth="1.5" />
      {D.map(([t, a], i) => { const [x, y] = P(i, (R * (a + 1)) / 7); return <circle key={t} cx={x} cy={y} r="4.2" fill={chikaraIro(t)[0]} stroke="#fff" strokeWidth="1.5" />; })}
      {D.map(([t], i) => { const [x, y] = P(i, R + 13); return <text key={t} x={x + [0, 10, 4, -4, -10][i]!} y={y + [2, -6, 8, 8, -6][i]!} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#171c26">{t}</text>; })}
    </svg>
  );
}

function TTaicho({ world, h, next, text, high, l, r, go }: { world: World; h: HorseView; next?: YoteiRow; text: string; high: number; l: number; r: number; go: (v: View) => void }) {
  const abs = world.year * 52 + world.week, wait = h.restUntil ? h.restUntil - abs : 0, t = h.yousu?.tsukare ?? "－", wa = t === "少しある" || t === "たまっている";
  return (
    <div className="ai-ta" style={{ paddingLeft: l, paddingRight: r }}>
      <div className="qsu">
        <p><small>疲れ</small><b className={wa ? "qwa" : "qyo"}>{t}</b></p>
        <p><small>脚元</small><b className={h.yousu?.ashi ? "qwa" : "qyo"}>{h.yousu?.ashi ? "不安がある" : "不安なし"}</b></p>
        <p><small>馬体重</small><span><b className="n">{h.body}</b>kg <i className={h.bodyDiff > 0 ? "qfu" : "qhe"}>{h.bodyDiff > 0 ? "+" : ""}{h.bodyDiff}</i></span></p>
      </div>
      <div className="qgu"><small>馬体重の動き</small><Taiju h={h} abs={abs} next={next} H={high - 24} W={844 - l - r - 200 - 224 - 20} /></div>
      <div className="qki"><small>厩舎から</small><p>{h.report}{high > 150 && text}</p><button type="button" onClick={() => go("kyuyo")}>{h.paused ? "休止から戻す" : wait > 0 ? `休み あと${wait}週` : "休ませる"}</button></div>
    </div>
  );
}

/** 走ったときの馬体重の線 */
function Taiju({ h, abs, next, H, W }: { h: HorseView; abs: number; next?: YoteiRow; H: number; W: number }) {
  const all = hashitta(h.records).filter(x => x.body).slice(-10).map(x => ({ at: x.year * 52 + x.week, v: x.body! }));
  if (!all.length) return <p className="qmada">走ると、ここに線が出ます</p>;
  const pts = [...all, ...(abs > all.at(-1)!.at ? [{ at: abs, v: h.body }] : [])], end = Math.max(abs + 4, next ? abs + Math.min(next.ahead, 26) : 0), from = Math.min(pts[0]!.at, end - 16);
  const lo = Math.min(...pts.map(p => p.v)) - 4, hi = Math.max(...pts.map(p => p.v)) + 6, X = (a: number) => 38 + ((a - from) / (end - from || 1)) * (W - 62), Y = (v: number) => 14 + (1 - (v - lo) / (hi - lo)) * (H - 40), nx = next && next.ahead <= 26 ? X(abs + next.ahead) : null;
  const tsuki: { x: number; t: string }[] = [];
  for (let a = Math.ceil(from); a <= end; a++) { const d = dayLabel(((a - 1) % 52) + 1), x = X(a); if (/月1週/.test(d) && x > 44 && x < W - 16 && (!tsuki.length || x - tsuki.at(-1)!.x > 34)) tsuki.push({ x, t: d.split("月")[0] + "月" }); }
  const near = pts.map((p, i) => i === pts.length - 1 || X(pts[i + 1]!.at) - X(p.at) > 24);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="馬体重の動き">
      <rect x="38" y="4" width={W - 48} height={H - 26} fill="#fff" fillOpacity=".62" />
      {[lo + 4, Math.round((lo + hi) / 2), hi - 6].filter((v, i, s) => !i || v - s[i - 1]! > 2).map(v => <g key={v}><line x1="38" x2={W - 10} y1={Y(v)} y2={Y(v)} stroke="#c3cad1" /><text x="33" y={Y(v) + 4} textAnchor="end" fontSize="13" className="n" fill="#4b5661">{v}</text></g>)}
      {tsuki.map(m => <text key={m.x} x={m.x} y={H - 6} textAnchor="middle" fontSize="12" fontWeight="700" fill="#4b5661">{m.t}</text>)}
      <polyline points={pts.map(p => `${X(p.at)},${Y(p.v)}`).join(" ")} fill="none" stroke="#2d8a4b" strokeWidth="2.5" />
      {pts.map((p, i) => <g key={p.at}><circle cx={X(p.at)} cy={Y(p.v)} r="4" fill={i >= all.length ? "#e09a1c" : "#2d8a4b"} stroke="#fff" strokeWidth="1.5" />{near[i] && <text x={X(p.at)} y={Y(p.v) - 8} textAnchor="middle" fontSize="13.5" className="n" fill="#171c26">{p.v}</text>}</g>)}
      {nx !== null && <><line x1={nx} x2={nx} y1="4" y2={H - 22} stroke="#b1141b" strokeWidth="2" /><text x={nx > W - 44 ? nx - 4 : nx + 4} y={H - 28} textAnchor={nx > W - 44 ? "end" : "start"} fontSize="12" fontWeight="700" fill="#b1141b">次走</text></>}
    </svg>
  );
}

const Masu = ({ x, m, g }: { x?: KettoNode; m: boolean; g: number }) => <div className={`${m ? "qma" : "qfe"} qg${g}`}><Chijimu>{x?.name || "記録なし"}</Chijimu></div>;
const Han = ({ x, m }: { x?: KettoNode; m: boolean }) => (
  <div className={x?.s || x?.d ? "" : "qoya"}>
    <Masu x={x} m={m} g={1} />
    {(x?.s || x?.d) && [x.s, x.d].map((y, i) => <Fragment key={i}><Masu x={y} m={!i} g={2} /><Masu x={y?.s} m g={3} /><Masu x={y?.d} m={false} g={3} /></Fragment>)}
  </div>
);
function TKetto({ world, h, l, r }: { world: World; h: HorseView; l: number; r: number }) {
  const k = kettoView(world, h.id);
  return <div className="ai-ke" style={{ paddingLeft: l + 10, paddingRight: r + 10 }}>{k ? <><Han x={k.s ?? (h.sire ? { name: h.sire, fuda: [] } : undefined)} m /><Han x={k.d} m={false} /></> : <p>読み込んでいます</p>}</div>;
}

/** 異名を付ける引き出しの中身 */
export function Imyo({ world, horse, picked, onPick }: { world: World; horse: HorseView; picked?: string; onPick: (n: string) => void }) {
  const t = titlesOf(world, horse.id);
  return <>{!t.rows.length && <Bun>まだ異名はありません。大きなレースを勝つなど、決まった走りをすると手に入ります。</Bun>}{t.rows.map(x => <Erabu key={x.name} on={x.name === picked} onClick={() => onPick(x.name)}><span className="qfuta"><b>{x.name}</b><small>{x.cond}</small></span><i className={`ai-re qr${x.rare}`} /></Erabu>)}</>;
}
