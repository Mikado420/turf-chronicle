/** 競馬界の写しを作る。中身は JSON と同じ形だけなので、文字は写さず共有する（structuredClone は途中で全部の文字の写しを作り、サーバーのメモリを圧迫する） */
export function utsusu<T>(x: T): T {
  if (typeof x !== "object" || x === null) return x;
  if (Array.isArray(x)) { const out = new Array<unknown>(x.length); for (let i = 0; i < x.length; i++) out[i] = utsusu(x[i]); return out as T; }
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(x)) out[k] = utsusu((x as Record<string, unknown>)[k]);
  return out as T;
}
