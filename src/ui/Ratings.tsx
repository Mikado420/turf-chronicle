// 能力の評価5つ（幅つき）
import type { HorseView } from "../game/types";

const ITEMS = [["speed", "スピード"], ["stamina", "スタミナ"], ["burst", "瞬発力"], ["guts", "根性"], ["power", "パワー"]] as const;

export function Ratings({ rating }: { rating: HorseView["rating"] }) {
  return (
    <div className="ab4 ab5">
      {ITEMS.map(([k, label]) => <span key={k}><i>{label}</i><b style={{ fontSize: 14, lineHeight: "24px" }}>{rating?.[k] ?? "-"}</b></span>)}
    </div>
  );
}
