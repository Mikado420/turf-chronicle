// Cloudflare 用の組み立て：npm run web。画面を作る。声のスイッチ（CONFIG.koe）が入っていれば、実況の声（voice-data の枝）も取れれば入れる。なければ字幕だけで動く
import { execSync } from "node:child_process"; import { readFileSync } from "node:fs"; const sh = c => execSync(c, { stdio: "inherit" });
process.env.VITE_SERVER ??= "."; // この組み立てだけ、同じ所のサーバー（server/）につなぐ。空なら端末の中だけで動く
sh("npm run -s build");
const koe = /^\s*koe: true\b/m.test(readFileSync("src/config.ts", "utf8")); // 声のスイッチ
if (!koe) console.log("声は止めている（字幕だけ）"); else try { sh("git fetch -q --depth 1 origin voice-data && mkdir -p dist/voice && git archive FETCH_HEAD | tar -x -C dist/voice"); console.log("声を入れた"); } catch { console.log("声は入れていない（字幕だけ）"); }
