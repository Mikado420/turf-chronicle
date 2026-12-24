import { expect, test } from "vitest";
import { apply } from "../src/game/game";
import { pack, unpack } from "../src/ui/backup";
import { playWeek, start } from "../tools/player";

test("記録を保存して読み込むと、同じ続きになる", async () => {
  let world = start(5);
  for (let k = 0; k < 3; k++) world = playWeek(world, "何もしない");
  const text = await pack(world), back = await unpack(text + "\n");
  expect(back).toEqual(JSON.parse(JSON.stringify(world)));
  expect(back).toEqual(world); // 書き出しで落ちる値がない
  expect(apply(back, { type: "close" })).toEqual(apply(world, { type: "close" }));
  expect(text).not.toContain("peak");
}, 60000);

test("違うファイル、壊れたファイル、足りないファイルは読み込まない", async () => {
  const world = start(5), text = await pack(world);
  await expect(unpack("こんにちは")).rejects.toThrow("記録ではありません");
  await expect(unpack(text.slice(0, -400))).rejects.toThrow("壊れている");
  await expect(unpack(text.slice(0, 900) + "AAAA" + text.slice(904))).rejects.toThrow("壊れている");
  for (const key of ["horses", "owners", "races", "log"] as const) await expect(unpack(await pack({ ...world, [key]: undefined } as never))).rejects.toThrow("足りない");
}, 60000);
