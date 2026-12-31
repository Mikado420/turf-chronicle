// 1日1回の丸ごとの控えと、控えから戻すこと。置き場（KV）は外から渡す
import { CONFIG } from "../src/config";
import { newStage } from "./susumu";
import type { Meta, Saved } from "./store";

export interface Box { get(key: string): Promise<string | null>; put(key: string, text: string): Promise<void>; list(prefix: string): Promise<string[]>; del(key: string): Promise<void> }

/** 新しいものを keep 個だけ残す。名前は日付や時刻なので、文字の順が古い順になる */
async function trim(box: Box, prefix: string, keep: number): Promise<void> {
  const keys = (await box.list(prefix)).sort();
  for (const key of keys.slice(0, Math.max(0, keys.length - keep))) await box.del(key);
}

/** その日の控えを置く（main/2026-12-29） */
export async function keepDay(box: Box, room: string, day: string, saved: Saved): Promise<void> {
  await box.put(`${room}/${day}`, JSON.stringify(saved));
  await trim(box, `${room}/`, CONFIG.server.keep);
}

/** 今の人の鍵とコードを、控えの馬主に当てる。同じ番号で同じ名前なら今のもの、いなければ控えのもの */
function members(now: Saved, old: Saved): Meta["members"] {
  return old.meta.members.map((m, no) => {
    const same = now.world.owners[no]?.name === old.world.owners[no]?.name ? now.meta.members[no] : undefined;
    return { ...m, acts: [], ...(same && { key: same.key, code: same.code }) };
  });
}

/** 控えに戻す。その前に、今の状態を別の名前で残す（残せなければ戻さない）。order は "main/2026-12-29"、同じ日にもう一度なら "main/2026-12-29#2" */
export async function takeBack(box: Box, room: string, order: string, now: Saved, at: number): Promise<Saved> {
  const key = order.split("#")[0]!;
  if (!key.startsWith(`${room}/`)) throw new Error(`控えの名前が違います：${key}`);
  const text = await box.get(key);
  if (!text) throw new Error(`控えがありません：${key}`);
  const old = JSON.parse(text) as Saved;
  if (old.world?.version !== 2 || !old.meta?.members) throw new Error(`控えが読めません：${key}`);
  await box.put(`${room}-mae/${new Date(at).toISOString()}`, JSON.stringify(now));
  await trim(box, `${room}-mae/`, 3);
  const { salt, tries, joins, day } = now.meta;
  return { world: old.world, meta: { ...old.meta, salt, tries, joins, ...(day && { day }), members: members(now, old), stage: newStage(old.world, at), restored: order } };
}
