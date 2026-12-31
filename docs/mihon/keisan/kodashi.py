import io,contextlib,json,numpy as np
with contextlib.redirect_stdout(io.StringIO()):
    from tane2 import *
Z=json.load(open('tane2.json'));H=Z['H'];K={t['n']:t for t in json.load(open('kyoyo.json'))};A=json.load(open('tane.json'))['海外'];J={a[0]:a for a in Z['J']}
A['ファルブラヴ']=['アイムユアーズ']
def val(v):return sum(1 if C[h] else .5 for h in v)
X={}
for h in F:
    if F[h]['sex']=='牡' and H[h]['k']=='あり':
        e=H[h]['e'] or 2023;y=max(0,min(e,2018)-max(H[h]['s'],1973)+1);y=min(y,15);X[h]=(val(D.get(h,[])),y,'名馬')
for n,t in K.items():X[n]=(val(A.get(n,[])),min(15,max(1,min(t['z'],2018)-max(t['a'],1973)+1)),'海外')
for n,(_,a,z,f) in J.items():X[n]=(val(D[n]),min(15,max(1,min(z,2018)-max(a,1973)+1)),'日本')
m=sum(v for v,y,_ in X.values())/sum(y for v,y,_ in X.values());print('平均 1年あたり',round(m,3))
B=5 # 縮める強さ（年）
r={n:(v+m*B)/(y+B)/m for n,(v,y,_) in X.items()}
T=lambda q:5 if q>=6 else 4 if q>=2.4 else 3 if q>=.55 else 2 if q>=.33 else 1
tier={n:(T(q) if X[n][1]>=3 or X[n][0]>0 else 0) for n,q in r.items()}
if __name__=='__main__':
    print(collections.Counter(tier.values()))
    for t in (5,4):print(t,[(n,round(r[n],1)) for n in sorted(r,key=lambda n:-r[n]) if tier[n]==t])
    for t in (3,2,1):print(t,[(n,round(r[n],2),X[n][:2]) for n in sorted((n for n in r if tier[n]==t and n in F),key=lambda n:-F[n]['level'])[:28]])
