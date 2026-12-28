// @ts-nocheck
// public/data のファイルを読む（テストと道具用）
import { readFile } from "node:fs/promises";
import { yearLoader } from "../src/game/data";

export const years = yearLoader(async (path: string): Promise<unknown> => JSON.parse(await readFile(`public/data/${path}`, "utf8")));
