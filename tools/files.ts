// @ts-nocheck
// public/data のファイルを読む（テストと道具用）
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { yearLoader } from "../src/game/data";
import { readBy } from "../src/game/koyomi";

export const years = yearLoader(async (path: string): Promise<unknown> => JSON.parse(await readFile(`public/data/${path}`, "utf8")));
readBy(path => JSON.parse(readFileSync(`public/data/${path}`, "utf8"))); // 読みこむだけで、名馬の暦が使えるようになる
