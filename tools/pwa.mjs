// ビルドの最後に、そろえる物の一覧と版の番号を入れた dist/sw.js を作る（vite.config.ts から呼ぶ）
import { createHash } from "node:crypto"; import fs from "node:fs"; import path from "node:path";
export function pwa(built) {
  let out = "dist";
  return {
    name: "turf-pwa", apply: "build", configResolved(c) { out = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
      const files = walk(out).map(f => path.relative(out, f).split(path.sep).join("/")).filter(f => f !== "sw.js" && f !== "_headers" && !/\.(woff2?|map)$|^\.|^(data|gamen|tv|voice)\//.test(f)).sort();
      const src = fs.readFileSync("src/pwa/sw.js", "utf8"), h = createHash("sha256").update(src).update(built); for (const f of files) h.update(f).update(fs.readFileSync(path.join(out, f)));
      fs.writeFileSync(path.join(out, "sw.js"), src.replace("__VERSION__", h.digest("hex").slice(0, 12)).replace("__FILES__", JSON.stringify(files)));
    },
  };
}
