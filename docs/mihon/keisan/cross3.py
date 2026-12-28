import collections,json,numpy as np
from ketto import S,tree
import blood
K=['speed','stamina','burst','guts','power'];J=['スピ','スタ','瞬発','根性','パワ']
h0=next(iter(S));print(list(S[h0].items())[:40])
T={h:tree(h,5) for h in S};C={h:blood.cross(T[h]) for h in S}
yr=lambda h:next((S[h][k] for k in('born','birth','year','by') if k in S[h]),None)
dv=lambda h:np.array([S[h][k] for k in K])-np.mean([S[h][k] for k in K])
dist=lambda h:(S[h]['min']+S[h]['max'])/2
dec=lambda h:(yr(h) or 0)//10
E=collections.defaultdict(list)
for h in S:E[dec(h)].append(h)
BM={d:np.mean([dv(h) for h in v],axis=0) for d,v in E.items()};BD={d:np.mean([dist(h) for h in v]) for d,v in E.items()}
BT={d:np.mean([S[h]['dirt']>S[h]['turf'] for h in v]) for d,v in E.items()}
print({d:len(v) for d,v in E.items()})
g=collections.defaultdict(list);D=collections.defaultdict(list)
for h in S:
    for z in C[h]:g[z[0]].append((h,z))
    for a in set(T[h].values()):
        if a:D[a].append(h)
def st(v):
    X=np.array([dv(h)-BM[dec(h)] for h in v]);m=X.mean(0);t=m/(X.std(0,ddof=1)/len(v)**.5+1e-9)
    return ' '.join(f'{j}{a:+.1f}{"*" if abs(b)>2 else ""}' for j,a,b in zip(J,m,t))+' 距離%+d ダ%+d%%'%(np.mean([dist(h)-BD[dec(h)] for h in v]),100*np.mean([(S[h]['dirt']>S[h]['turf'])-BT[dec(h)] for h in v]))
for a,v in sorted(g.items(),key=lambda z:-len(z[1])):
    if len(v)<4: continue
    ys=[yr(h) for h,_ in v if yr(h)]
    hv=[h for h,_ in v];de=collections.Counter('薄' if z[3]<18.7 else '奇' if z[3]<18.8 else '濃' for _,z in v)
    print(f'■{a} {len(v)}頭 {dict(de)} 年{(int(np.percentile(ys,10)),int(np.percentile(ys,90))) if ys else ""}\n  クロス {st(hv)}\n  5代内{len(D[a])} {st(D[a])}\n ',[(h,f"{z[1]}×{z[2]}") for h,z in sorted(v,key=lambda q:-S[q[0]]['level'])[:6]])
print('@@時代別')
for lo,hi in((1970,1989),(1990,2004),(2005,2025)):
    hs=[h for h in S if lo<=(yr(h) or 0)<=hi];c=collections.Counter(z[0] for h in hs for z in C[h]);print(lo,hi,len(hs),[(a,n,round(100*n/len(hs))) for a,n in c.most_common(12)])
print('頭ごとのクロスの数',collections.Counter(len(C[h]) for h in S))
print('濃い',[(h,z[0],f'{z[1]}×{z[2]}',z[3]) for h in S for z in C[h] if z[3]>18.8])
