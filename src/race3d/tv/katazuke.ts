// 片づけ：前のレースで使い、いまの舞台にはもう無い形と絵を捨てる（部品には捨てる所が無いので、ここでまとめて行う）
type Trash = { dispose(): void };
/** three の型は入れていないので、使う所だけ書く */
export interface Node3d extends Trash { geometry?: Trash; material?: object | object[]; customDepthMaterial?: object; isInstancedMesh?: boolean; traverse(f: (o: Node3d) => void): void }
let held = new Set<Trash>();

function inUse(root: Node3d): Set<Trash> {
  const all = new Set<Trash>(), tex = (v: unknown) => { if (v && (v as { isTexture?: boolean }).isTexture) all.add(v as Trash); };
  root.traverse(o => {
    if (!o.geometry) return;
    all.add(o.geometry); if (o.isInstancedMesh) all.add(o);
    for (const q of [o.material, o.customDepthMaterial].flat()) {
      if (!q) continue; Object.values(q).forEach(tex);
      const u = (q as { uniforms?: Record<string, { value: unknown }> }).uniforms; if (u) for (const x of Object.values(u)) tex(x?.value);
    }
  });
  return all;
}

/** いま舞台にある物を覚える */
export function keep(root: Node3d) { for (const x of inUse(root)) held.add(x); }
/** 覚えた物のうち、もう舞台に無い物を捨てる。あとでまた使われても、描くときに作り直される */
export function sweep(root: Node3d) { const now = inUse(root); for (const x of held) if (!now.has(x)) x.dispose(); held = now; }
