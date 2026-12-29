// 友達の画面。左＝一緒の競馬界の人（押して登録）。右＝今週の重賞の、みんなの◎と友達の◎・馬券・成績
import { useState } from "react";
import type { World } from "../../game/types";
import { weekView } from "../../game/view";
import { Gamen, Ita, Kami, Kin } from "../bu";
import { Hitokoto } from "../Hitokoto";
import { online, useStore } from "../store";

const row = { display: "flex", alignItems: "center", gap: 6, height: 40, borderBottom: "1px solid #cdd3d9" } as const;
const chip = { border: "1px solid #8a939d", borderRadius: 4, background: "#fff", color: "#171c26", font: "inherit", fontSize: 14, padding: "0 12px", minHeight: 34, flex: "none" } as const;
const scroll = { position: "absolute", inset: 0, overflowY: "auto", padding: "4px 10px", color: "#171c26", fontSize: 13 } as const;
const pct = (v: number | null) => (v === null ? "-" : `${Math.round(v * 100)}%`);

export function Tomodachi({ world, onBack }: { world: World; onBack: () => void }) {
  const { net } = useStore(), tomo = net?.tomo, races = weekView(world);
  const [at, setAt] = useState(races.length - 1), [said, setSaid] = useState("");
  const view = races[at], id = view?.race.id ?? "";
  const names = net?.names ?? [], me = net?.no ?? -1;
  const people = names.map((name, no) => ({ name, no })).filter(p => p.no !== me)
    .sort((a, b) => Number(tomo?.add.includes(b.no) ?? false) - Number(tomo?.add.includes(a.no) ?? false));
  const horse = (i: number) => view?.entries[i]?.horse.name ?? "";
  const minna = Object.entries(tomo?.minna[id] ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const share = async () => {
    const url = `${location.origin}${location.pathname}?tomo=${tomo!.shotai}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else { await navigator.clipboard.writeText(url); setSaid("招待のリンクを写しました"); }
    } catch { setSaid(url); }
  };
  const report = (no: number) => { online()?.tomo({ op: "report", no }); setSaid(`${names[no]}さんを運営へ知らせました`); };

  return (
    <Gamen bg="./gamen/bg_yoso.jpg" title="友達" onBack={onBack}>
      <Kami x={44} y={62} w={300} h={260}>
        <div style={scroll}>
          {people.map(p => {
            const added = tomo?.add.includes(p.no), friend = tomo?.friends.includes(p.no);
            return (
              <div key={p.no} style={row}>
                <button type="button" style={{ ...chip, flex: 1, textAlign: "left", background: friend ? "#fbeab4" : "#fff" }} aria-pressed={!!added} onClick={() => online()?.tomo({ op: added ? "remove" : "add", no: p.no })}>
                  <b>{p.name}</b>　{friend ? "友達" : added ? "登録待ち" : "押して登録"}
                </button>
                <button type="button" style={chip} onClick={() => report(p.no)}>通報</button>
              </div>
            );
          })}
          {!people.length && <div style={{ padding: 10 }}>ほかの人はまだいません</div>}
        </div>
      </Kami>
      {tomo && (tomo.shotai
        ? <Kin x={44} y={330} w={300} h={42} onClick={() => void share()} label="招待のリンクを送る"><b className="t" style={{ fontSize: 16, width: "100%", textAlign: "center" }}>招待のリンクを送る</b></Kin>
        : <Kin x={44} y={330} w={300} h={42} onClick={() => online()?.tomo({ op: "link" })} label="招待のリンクを作る"><b className="t" style={{ fontSize: 16, width: "100%", textAlign: "center" }}>招待のリンクを作る</b></Kin>)}
      {said && <Ita x={44} y={374} w={800} h={16} line={0} style={{ fontSize: 12, padding: "0 10px" }}><span className="cut">{said}</span></Ita>}
      {view && <Ita x={356} y={62} w={488} h={34} line={0} style={{ padding: "0 8px", gap: 8 }}>
        <button type="button" style={chip} disabled={at <= 0} onClick={() => setAt(at - 1)} aria-label="前のレース">‹</button>
        <b className="cut" style={{ flex: 1, textAlign: "center" }}>{view.race.name}</b>
        <button type="button" style={chip} disabled={at >= races.length - 1} onClick={() => setAt(at + 1)} aria-label="次のレース">›</button>
      </Ita>}
      <Kami x={356} y={100} w={488} h={272}>
        <div style={scroll}>
          <div style={{ ...row, height: "auto", minHeight: 40, flexWrap: "wrap", rowGap: 0, columnGap: 12 }}><b>みんなの◎</b>{minna.length ? minna.map(([i, n]) => <span key={i} style={{ whiteSpace: "nowrap" }}>{horse(+i)} {n}人</span>) : <span>まだありません</span>}</div>
          {tomo?.fuda.map(f => {
            const honmei = Object.entries(f.marks[id] ?? {}).find(([, m]) => m === "◎"), bets = f.bets[id] ?? [];
            return (
              <div key={f.no} style={row}>
                <b className="cut" style={{ width: 90, flex: "none" }}>{f.no === me ? "自分" : names[f.no]}</b>
                <span className="cut" style={{ flex: 1 }}>◎ {honmei ? horse(+honmei[0]) : "-"}</span>
                <span style={{ flex: "none" }}>馬券 {bets.reduce((a, b) => a + b.amount, 0).toLocaleString()}枚</span>
                <span style={{ width: 74, flex: "none", textAlign: "right" }}>回収 {pct(f.rate)}</span>
              </div>
            );
          })}
          {id && <Hitokoto k={`y:${world.year}:${id}`} />}
        </div>
      </Kami>
    </Gamen>
  );
}
