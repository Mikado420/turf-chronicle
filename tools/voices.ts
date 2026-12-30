// 作る声の一覧。文や馬名を変えたら作り直す：npx vite-node tools/voices.ts > voice/list.json
import { UNITS, allLines } from "../src/game/voices";
console.log(`{"units":${JSON.stringify(UNITS)},\n"lines":[\n${allLines().map(l => JSON.stringify([l.id, l.hot ? 1 : 0, l.kind, l.text, ...(l.kana ? [l.kana, l.moras] : [])])).join(",\n")}\n]}`);
