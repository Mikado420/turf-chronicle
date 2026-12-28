import collections
import keito
from ketto import tree
par=keito.par
def cross(t,n=5):
    """父側と母側の両方に出る祖先。(名前, 近い代の父側, 母側, 血の割合%)。同じ馬を通ってくる分は数えない"""
    A=collections.defaultdict(list);B=collections.defaultdict(list)
    for k,v in t.items():
        if v and len(k)<=n: (A if k[0]=='f' else B)[v].append(k)
    both=set(A)&set(B);o=[]
    for x in both:
        # 1つ下の馬も両側に出る経路は、その馬の分として数える
        a=[k for k in A[x] if t.get(k[:-1]) not in both];b=[k for k in B[x] if t.get(k[:-1]) not in both]
        if not a and not b: continue
        a=a or A[x];b=b or B[x];o.append((x,min(map(len,A[x])),min(map(len,B[x])),sum(.5**len(k) for k in A[x]+B[x])*100,len(a)+len(b)))
    return sorted(o,key=lambda z:-z[3])
if __name__=='__main__':
    from ketto import S,inbr
    print(cross(tree('オルフェーヴル',5)));import re
    ok=n=0;mir=[]
    for h in S:
        c=cross(tree(h,5))
        m=[z for z in c if abs(z[3]-18.75)<.01]
        if m: mir.append((h,m[0][0]))
        q=re.search(r'([^\d×、]+?)[ 　]*(\d)\s*[×x]\s*(\d)',inbr.get(h,''))
        if q and int(q[2])+int(q[3])<=9: n+=1;ok+=any({z[1],z[2]}=={int(q[2]),int(q[3])} for z in c)
    print('記事のインブリードと一致',ok,'/',n);print('奇跡の血量',len(mir),[m for m in mir if S[m[0]]['level']>77])
