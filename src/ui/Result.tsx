// 結果の画面の行き来。愛馬が出た週は「愛馬の結果」→「今週の結果」→「レースの結果」
import { useState } from "react";
import type { World } from "../game/types";
import { Kirikae } from "./bu";
import { Kekka, ownRuns } from "./gamen/Kekka";
import { KekkaRace } from "./gamen/KekkaRace";
import { Shukan } from "./gamen/Shukan";

/** race=そのレースの結果から開く、page=今週の結果から開く（場面の指定用） */
export interface ResultStart { race?: number; page?: "week" }

export function Result({ world, start, onNext }: { world: World; start?: ResultStart; /** もう次の週に進んでいるとき、閉じる */ onNext?: () => void }) {
  const [page, setPage] = useState<"own" | "week">(start?.page === "week" || !ownRuns(world).length ? "week" : "own");
  const [race, setRace] = useState<number | null>(start?.race ?? null);
  return (
    <Kirikae id={race !== null ? "kekka-race" : page === "own" ? "kekka" : "shukan"}>
      {race !== null ? <KekkaRace world={world} index={race} onBack={() => setRace(null)} />
        : page === "own" ? <Kekka world={world} onRace={setRace} onNext={() => setPage("week")} />
        : <Shukan world={world} onRace={setRace} onNext={onNext} />}
    </Kirikae>
  );
}
