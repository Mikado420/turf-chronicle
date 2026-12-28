// 名付け：カタカナ2〜9文字。あとから変えられない
import { useState } from "react";
import { CONFIG } from "../../config";
import { Aka, Gamen, Gin, Ita } from "../bu";
import { useSound } from "../sound/audio";
import { useStore } from "../store";

export interface NazukeProps {
  /** 「ミナトハナの2歳　牝」 */ horse: string;
  /** 同じ名前の馬がいるか */ used: (name: string) => boolean;
  medals: number; /** 迎えるのに払う枚数（払い終わった馬には無い） */ price?: number;
  onBack: () => void; onDone: (name: string) => void;
}

export function Nazuke({ horse, used, medals, price, onBack, onDone }: NazukeProps) {
  const [name, setName] = useState("");
  const { error } = useStore(), { names } = useSound();
  const valid = /^[ァ-ヴー]{2,9}$/.test(name), same = used(name);
  const wrong = same ? "同じ名前の馬がいます" : name && !valid ? "カタカナ2〜9文字で入れてください" : error;
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 6 }}>
      <Gamen bg="./gamen/bg_nazuke.jpg" title="名前を付ける" titleW={206} onBack={onBack} medals={medals}>
        <Ita x={456} y={118} w={388} h={28} line={0} style={{ paddingLeft: 16 }}>{horse}{price !== undefined && <span className="f12 sp" style={{ marginRight: 44 }}>{price.toLocaleString("en-US")}枚</span>}</Ita>
        <Gin x={470} y={152} w={330} h={60} style={{ padding: "0 18px" }}>
          <input className="f26" aria-label="馬の名前" value={name} maxLength={9} onChange={e => setName(e.target.value)} />
          <span className="f12 sp" style={{ color: "#3c4652" }}>{name.length} / 9文字</span>
        </Gin>
        <Ita x={456} y={220} w={388} h={28} line={0} style={{ paddingLeft: 16 }}><span className="f12" style={{ color: wrong ? "#ff9a8a" : undefined }}>{wrong || "カタカナ2〜9文字。あとから変えられません"}</span></Ita>
        <Aka x={470} y={272} w={374} h={48} disabled={!valid || same} onClick={() => onDone(name)}>この名前にする</Aka>
        {CONFIG.koe && names && <Ita x={456} y={334} w={388} h={38} line={0} style={{ paddingLeft: 16, whiteSpace: "normal" }}><span className="f12" style={{ lineHeight: "16px" }}>実況で呼ぶ声を作るため、名前だけを外部のサービス（tts.quest）に送ります。設定でやめられます</span></Ita>}
      </Gamen>
    </div>
  );
}
