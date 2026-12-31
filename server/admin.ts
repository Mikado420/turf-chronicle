// 運営用の /admin：通報を読む、名前を変える、参加を止める・戻す。鍵は Cloudflare の秘密の値 ADMIN_KAGI（コードには書かない）
import { CONFIG } from "../src/config";
import { ownerNameError, tidyName } from "./join";
import type { Saved } from "./store";

export interface AdminMsg { op: "list" | "rename" | "stop" | "resume"; no?: number; name?: string }

/** 操作して、今の一覧を返す。断るときは error */
export function adminAct({ world, meta }: Saved, m: AdminMsg) {
  const member = m.no !== undefined ? meta.members[m.no] : undefined, owner = m.no !== undefined ? world.owners[m.no] : undefined;
  let error = "";
  if (m.op !== "list") {
    if (!member || !owner) error = "その番号の人はいません";
    else if (m.op === "stop") member.stop = true;
    else if (m.op === "resume") delete member.stop;
    else if (m.op === "rename") {
      const name = tidyName(String(m.name ?? ""));
      if (name !== owner.name) error = ownerNameError(world, name) ?? "";
      if (!error) owner.name = name;
    }
  }
  return {
    error,
    owners: world.owners.map((o, no) => ({ no, name: o.name, stop: !!meta.members[no]?.stop, koto: Object.values(meta.members[no]?.koto ?? {}).slice(-CONFIG.server.acts) })),
    reports: [...(meta.tsuho ?? [])].reverse(),
  };
}

export const ADMIN_PAGE = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>運営</title>
<style>body{font:14px sans-serif;margin:16px}input,button{font:inherit;padding:4px 8px}li{margin:6px 0}</style>
<h1>運営</h1><input id="k" type="password" placeholder="鍵" autocomplete="off"> <button id="b">開く</button><p id="e"></p>
<h2>通報</h2><ul id="r"></ul><h2>参加者</h2><ul id="o"></ul>
<script>
const $=id=>document.getElementById(id), li=(ul,t)=>{const x=document.createElement("li");x.textContent=t+" ";$(ul).append(x);return x};
const btn=(x,t,f)=>{const b=document.createElement("button");b.textContent=t;b.onclick=f;x.append(b)};
async function send(m){
  const res=await fetch("admin",{method:"POST",headers:{authorization:"Bearer "+encodeURIComponent($("k").value)},body:JSON.stringify(m)});
  if(!res.ok){$("e").textContent=res.status===401?"鍵が違います":"できませんでした";return}
  const d=await res.json();$("e").textContent=d.error;$("r").replaceChildren();$("o").replaceChildren();
  const name=n=>d.owners[n]?d.owners[n].name:"?";
  for(const r of d.reports)li("r",new Date(r.at).toLocaleString("ja-JP")+"　"+name(r.from)+" → "+name(r.no)+"　"+r.text);
  for(const o of d.owners){const x=li("o",o.name+(o.stop?"（停止中）":"")+"　"+o.koto.join(" / "));
    btn(x,"名前を変える",()=>{const n=prompt("新しい名前",o.name);if(n)send({op:"rename",no:o.no,name:n})});
    btn(x,o.stop?"停止を解く":"参加を止める",()=>{if(confirm(o.name))send({op:o.stop?"resume":"stop",no:o.no})})}
}
$("b").onclick=()=>send({op:"list"});
</script></html>`;
