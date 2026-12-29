// 設定の画面。音、愛馬の名前の声、画質、引き継ぎ（Hikitsugi.tsx）、使った音声・音源・書体、記録の管理
import { useEffect, useRef, useState } from "react";
import { CONFIG } from "../../config";
import { ownerAt } from "../../game/owner";
import type { World } from "../../game/types";
import { give, pack, unpack } from "../backup";
import { Gamen, Ita, Kin } from "../bu";
import { weekLabel } from "../format";
import { setSound, useSound } from "../sound/audio";
import { oto } from "../sound/oto";
import { reset, restore } from "../store";
import { BUILT, pauseUpdates } from "../update";
import type { Net } from "../tsunagu";
import { Hikitsugi } from "./Hikitsugi";
import { Seg } from "./Kiroku";

const CREDITS = [...(CONFIG.koe ? [["実況の声", "VOICEVOX:玄野武宏"]] : []),["楽器の音源", "VSCO 2 CE"], ["音楽の素材", "甘茶の音楽工房"], ["書体", "M PLUS 1p、Barlow Condensed、Michroma、Noto Sans JP"]];
const logOf = (world: World): string => JSON.stringify({ seed: world.seed, year: world.year, week: world.week, log: world.log }, null, 2);
const who = (w: World) => `${ownerAt(w).name}　${weekLabel(w.year, w.week)}　手持ち ${ownerAt(w).medals.toLocaleString()}枚`;
const STEP = CONFIG.koe ? 37 : 44; // 音量の行の間。声を出す版は、下に欄が増える
const mid = { justifyContent: "center", padding: 0 } as const;
type Sheet = { kind: "credit" | "data" | "reset" | "hikitsugi" } | { kind: "load"; found: World } | null;

export function Settei({ world, net, first, close }: { world: World | null; net?: Net; first?: "hikitsugi"; close: () => void }) {
  const sound = useSound(), started = !!world?.owners.length;
  const [sheet, setSheet] = useState<Sheet>(first ? { kind: first } : null), [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { pauseUpdates(true); return () => pauseUpdates(false); }, []); // ファイルを選ぶ間に、読み直さない
  const save = () => {
    setMessage("");
    pack(world!).then(t => give(`turf-chronicle-${weekLabel(world!.year, world!.week).match(/\d+/g)!.join("-")}.txt`, t)).catch(() => setMessage("保存できませんでした"));
  };
  const pick = (f: File | undefined) => {
    setMessage("");
    if (f) f.text().then(unpack).then(found => setSheet({ kind: "load", found })).catch((e: Error) => setMessage(e.message));
  };
  const rows = [["音楽", sound.music, (n: number) => ({ music: n })], ["効果音", sound.se, (n: number) => ({ se: n })], ["実況", sound.voice, (n: number) => ({ voice: n })], ["歓声と足音", sound.crowd, (n: number) => ({ crowd: n, hoof: n })]] as const;
  const shown = rows.filter(([label]) => CONFIG.koe || label !== "実況");
  const button = (x: number, y: number, w: number, text: string, onClick: () => void, disabled?: boolean) =>
    <Ita x={x} y={y} w={w} h={34} style={{ ...mid, fontSize: 13, opacity: disabled ? .45 : 1 }} disabled={disabled} onClick={onClick}>{text}</Ita>;
  return (
    <Gamen bg="./gamen/bg_yoso.jpg" title={sheet?.kind === "hikitsugi" ? "引き継ぎ" : "設定"} titleW={156} onBack={sheet && !first ? () => setSheet(null) : close}>
      {sheet?.kind === "hikitsugi" ? net && <Hikitsugi net={net} onMoved={close} /> : sheet?.kind === "credit" ? <Ita x={172} y={80} w={500} h={250} style={{ display: "block", padding: "14px 24px" }}>
        <div className="f12 g">使った{CONFIG.koe && "音声・"}音源・書体</div>
        {CREDITS.map(([k, v]) => <div key={k} style={{ display: "flex", justifyContent: "space-between", lineHeight: "40px", borderBottom: "1px solid rgba(255,255,255,.2)" }}><span className="f12 g">{k}</span><b>{v}</b></div>)}
      </Ita> : sheet?.kind === "data" ? <>
        {button(272, 100, 300, "記録を保存する", save, !started)}
        {button(272, 144, 300, "記録を読み込む", () => file.current!.click())}
        {button(272, 188, 300, "遊んだ結果をJSONで書き出す", () => void give("turf-chronicle-log.json", logOf(world!)), !started)}
        {button(272, 232, 300, "最初からやり直す", () => setSheet({ kind: "reset" }), !started)}
        <Ita x={172} y={290} w={500} h={46} style={{ ...mid, fontSize: 12 }}>{message || `別の端末へ続きを移せます　この版：${BUILT}`}</Ita>
      </> : sheet ? <>
        <Ita x={172} y={110} w={500} h={120} style={{ display: "block", padding: "16px 24px", lineHeight: "26px" }}>
          {sheet.kind === "load" ? <><b>この記録を読み込みますか。</b><div>{who(sheet.found)}</div>{started && <div className="f12 g">今の記録は消えます：{who(world!)}</div>}</> : <b>今の記録はすべて消えます。やり直しますか。</b>}
        </Ita>
        {button(272, 246, 140, "やめる", () => setSheet({ kind: "data" }))}
        <Kin thin x={432} y={246} w={140} h={34} style={mid} onClick={() => void (sheet.kind === "load" ? restore(sheet.found) : reset()).then(close)}>{sheet.kind === "load" ? "読み込む" : "やり直す"}</Kin>
      </> : <>
        <Ita x={44} y={60} w={376} h={28} style={{ padding: "0 16px" }}><b>音の大きさ</b></Ita>
        {shown.map(([label, value, patch], i) => <div key={label}>
          <Ita x={44} y={94 + i * STEP} w={130} h={34} style={{ padding: "0 14px", fontSize: 13 }}>{label}</Ita>
          <Seg items={[["0", "切"], ["1", "小"], ["2", "中"], ["3", "大"]]} on={String(value)} x={184} y={94 + i * STEP} w={54} h={34} oto="none" onPick={v => { setSound({ ...patch(Number(v)), mute: false }); oto("kimeru"); }} />
        </div>)}
        {CONFIG.koe && <>
        <Ita x={44} y={242} w={376} h={28} style={{ padding: "0 16px" }}><b>愛馬の名前の声</b></Ita>
        <Ita x={44} y={276} w={130} h={34} style={{ padding: "0 14px", fontSize: 13 }}>合成の声で呼ぶ</Ita>
        <Seg items={[["0", "しない"], ["1", "する"]]} on={sound.names ? "1" : "0"} x={184} y={276} w={115} h={34} onPick={v => setSound({ names: v === "1" })} />
        <Ita x={44} y={316} w={376} h={30} style={{ padding: "0 14px", fontSize: 11 }}>名前だけを外部の音声サービス（tts.quest）に送って作る</Ita>
        <Ita x={44} y={352} w={130} h={30} style={{ padding: "0 14px", fontSize: 13 }}>実況の出し方</Ita>
        <Seg items={[["both", "両方"], ["text", "字幕"], ["voice", "声"]]} on={sound.jikkyo} x={184} y={352} w={76} h={30} onPick={v => setSound({ jikkyo: v as typeof sound.jikkyo })} />
        </>}

        <Ita x={440} y={60} w={360} h={28} style={{ padding: "0 16px" }}><b>画質</b></Ita>
        <Seg items={[["auto", "自動"], ["light", "軽い"], ["high", "高画質"]]} on={sound.quality} x={440} y={94} w={116} h={34} onPick={v => setSound({ quality: v as typeof sound.quality })} />
        <Ita x={440} y={134} w={360} h={28} style={{ padding: "0 14px", fontSize: 11 }}>自動は、動きがなめらかになるように調整する</Ita>
        <Ita x={440} y={176} w={360} h={28} style={{ padding: "0 16px" }}><b>引き継ぎ</b><span className="f12 g sp">{net ? "機種を替えるときに使う" : "この版では「記録の保存」で移します"}</span></Ita>
        {button(440, 210, 177, "コードを見る", () => setSheet({ kind: "hikitsugi" }), !net)}
        {button(623, 210, 177, "コードを入れる", () => setSheet({ kind: "hikitsugi" }), !net)}
        <Ita x={440} y={260} w={360} h={28} style={{ padding: "0 16px" }}><b>このゲームについて</b></Ita>
        {button(440, 294, 360, `使った${CONFIG.koe ? "音声・" : ""}音源・書体　»`,() => setSheet({ kind: "credit" }))}
        {!net && button(440, 334, 360, "記録の保存・やり直し", () => setSheet({ kind: "data" }))}
      </>}
      <input ref={file} type="file" accept=".txt,text/plain" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = ""; }} />
    </Gamen>
  );
}
