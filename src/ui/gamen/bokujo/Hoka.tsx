// 施設と、引退した愛馬
import { useState } from "react";
import { CONFIG } from "../../../config";
import { coatOf, retiredView } from "../../../game/bokujo-gamen";
import { free } from "../../../game/owner";
import { FACILITIES, type Facility } from "../../../game/types";
import { Aka, Ita, Tile, Wa } from "../../bu";
import type { EName } from "../../bu/e";
import { faceOf } from "../../bu/keiro";
import { dispatch, useStore } from "../../store";
import { Row } from "../aiba-bu";
import { Confirm, Mai, num, owner, Screen, Telop, useBasho, type Ask, type BP } from "./parts";

const F = CONFIG.bokujo.facility;
const INFO: Record<Facility, { icon: EName; text: [string, string]; now: (lv: number) => string }> = {
  ウォーキングマシン: { icon: "wa", text: ["休養の疲れが", "早く抜ける"], now: lv => `${Math.round((F.walk[lv]! - 1) * 10)}割早い` },
  診療所: { icon: "juji", text: ["ケガの休養が", "短くなる"], now: lv => `${F.clinic[lv]}週短い` },
  放牧地: { icon: "saku", text: ["体の弱い若駒が", "丈夫になりやすい"], now: lv => `${F.pasture[lv]}倍` },
  育成厩舎: { icon: "koya", text: ["牧場長の見立てが", "外れにくい"], now: lv => `外れは${Math.round(1 / F.miss[lv]!)}回に1回` },
  繁殖厩舎: { icon: "ko", text: ["並ぶ繁殖牝馬が", "増える"], now: lv => `${CONFIG.bokujo.mare.count[lv]}頭まで` },
};

export function Shisetsu({ world, left, go }: BP) {
  const me = owner(world);
  useStore();
  const [ask, setAsk] = useState<Ask | null>(null);
  return (
    <Screen bg="./gamen/bgb_boku.jpg" kurai title="施設" sub="馬の能力は変わらない" titleW={276} onBack={() => go("top")} medals={me.medals} left={left}>
      {FACILITIES.map((f, i) => {
        const lv = me.facilities[f], x = 44 + i * 152.6;
        return (
          <Ita key={f} x={x} y={78} w={145} h={292} m={lv ? "kin" : undefined} className="kfac">
            <b>{f}</b><span className="kpips">{[1, 2].map(n => <i key={n} className={lv >= n ? "on" : ""} />)}</span>
            <span className="f12 g kdesc">{INFO[f].text[0]}<br />{INFO[f].text[1]}</span>
            <span className={lv ? "f16" : "f12 g"} style={lv ? { color: "#f3d27c" } : undefined}>{lv ? `いま　${INFO[f].now(lv)}` : "まだない"}</span>
          </Ita>
        );
      })}
      {FACILITIES.map((f, i) => <Wa key={f} x={44 + i * 152.6 + 48} y={56} r={49} d={INFO[f].icon} m={me.facilities[f] ? "kin" : undefined} />)}
      {FACILITIES.map((f, i) => {
        const lv = me.facilities[f], x = 44 + i * 152.6 + 9, cost = F.cost[lv];
        const run = () => setAsk({ text: <b>{f}を{num(cost!)}枚で{lv ? "広げる" : "建てる"}</b>, ok: lv ? "広げる" : "建てる", run: () => dispatch({ type: "build", facility: f }) });
        const off = cost !== undefined && free(me) < cost;
        const label = cost !== undefined && <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", lineHeight: "17px", fontSize: 14 }}>{lv ? "広げる" : "建てる"}<Mai n={cost} s={19} /></span>;
        if (cost === undefined) return <Ita key={f} x={x} y={312} w={127} h={44} line={0} className="kmid"><b>ここまで</b></Ita>;
        return lv || off
          ? <Tile key={f} x={x} y={312} w={127} h={44} iro="#38424e" disabled={off} onClick={run}>{label}</Tile>
          : <Aka key={f} x={x} y={312} w={127} h={44} go={false} onClick={run}>{label}</Aka>;
      })}
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Screen>
  );
}

export function Intai({ world, left, go }: BP) {
  const me = owner(world), list = retiredView(world);
  const [sel, setSel] = useState(0), [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(list.length / 4)), shown = list.slice((page % pages) * 4, (page % pages) * 4 + 4);
  const x = shown[sel] ?? shown[0];
  const coat = x ? coatOf(world, x.id) : "鹿毛", face = x && faceOf(coat), bg = useBasho("./gamen/bg_intai.jpg", world, "intai", coat);
  const stats: [string, number | undefined, string][] = x ? [["種付け料", x.fee, "枚"], ["今年の産駒", x.covered, "頭"], ["子ども", x.foals, "頭"], ["子の重賞馬", x.stakes, "頭"]] : [];
  return (
    <Screen bg={bg} title="引退した愛馬" titleW={214} onBack={() => go("top")} medals={me.medals} left={left}>
      {shown.map((h, i) => (
        <Row key={h.id} on={h.id === x?.id} x={470} y={58 + i * 56} w={330} h={48} className="kline" onClick={() => setSel(i)}>
          <b style={{ fontSize: 16 }}>{h.name}</b><span className="f12">{h.starts}戦{h.wins}勝{h.g1 ? `　GⅠ ${h.g1}勝` : ""}</span><span className="sp f12">{h.role}</span>
        </Row>
      ))}
      {pages > 1 && <Tile x={400} y={58} w={60} h={30} iro="#38424e" onClick={() => { setPage((page + 1) % pages); setSel(0); }}>次へ</Tile>}
      {x && <Ita x={470} y={296} w={330} h={78} line={0} />}
      {stats.map(([label, n, unit], i) => (
        <Ita key={label} x={474 + i * 81} y={302} w={78} h={66} line={0} className="kmid">
          <span className="f12">{label}</span><span><b className="n" style={{ fontSize: 24 }}>{n === undefined ? "−" : num(n)}</b><span className="f12">{n === undefined ? "" : unit}</span></span>
        </Ita>
      ))}
      {x && <Telop name={x.name} right={`${x.age}歳　${x.role}${x.years ? ` ${x.years}年目` : ""}`} under={`${x.starts}戦${x.wins}勝${x.g1 ? `　GⅠ ${x.g1}勝` : ""}`} im={face!.im} src={face!.src} />}
      {!x && <Ita x={470} y={58} w={330} h={48} className="asub">引退した愛馬はいません</Ita>}
    </Screen>
  );
}
