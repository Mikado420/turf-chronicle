// Cloudflare 用の組み立て：npm run web。画面を作り、実況の声（voice-data の枝）が取れれば入れる。取れなければ字幕だけで動く
import { execSync } from "node:child_process"; const sh = c => execSync(c, { stdio: "inherit" });
sh("npm run -s build"); try { sh("git fetch -q --depth 1 origin voice-data && mkdir -p dist/voice && git archive FETCH_HEAD | tar -x -C dist/voice"); console.log("声を入れた"); } catch { console.log("声は入れていない（字幕だけ）"); }
