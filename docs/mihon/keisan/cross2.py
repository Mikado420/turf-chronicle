import collections,numpy as np
from ketto import S,tree
import blood
K=['speed','stamina','burst','guts','power'];J=['スピ','スタ','瞬発','根性','パワ']
dv=lambda h:np.array([S[h][k] for k in K])-np.mean([S[h][k] for k in K]);M=np.mean([dv(h) for h in S],axis=0)
C={h:blood.cross(tree(h,5)) for h in S}
for h in ('オルフェーヴル','エルコンドルパサー','ドゥラメンテ','エピファネイア','エフフォーリア','アーモンドアイ','デアリングタクト','ディープインパクト','ナリタブライアン'):print(h,C.get(h))
g=collections.defaultdict(list)
for h in S:
    for z in C[h]: g[z[0]].append(h)
print('クロスなし',sum(not C[h] for h in S))
for a,v in sorted(g.items(),key=lambda z:-len(z[1]))[:22]:
    d=np.mean([dv(h) for h in v],axis=0)-M
    print(a,len(v),' '.join(f'{j}{x:+.1f}' for j,x in zip(J,d)),'距離%d'%np.mean([(S[h]['min']+S[h]['max'])/2 for h in v]),sorted(v,key=lambda h:-S[h]['level'])[:4])
