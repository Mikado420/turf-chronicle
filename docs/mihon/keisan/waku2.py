# 走らせる馬の枠が1頭→6頭に増える条件を比べる
from kane4 import *
Pn=P4['D']
def ge(v,T):return 1+sum(v>=t-1e-9 for t in T)
RULE={
'勝ち数':lambda y,w,js,g,e:ge(w,(1,3,6,12,20)),
'大きなレース':lambda y,w,js,g,e:1+(js>=1-1e-9)+(js>=3-1e-9)+(g>=1-1e-9)+(g>=3-1e-9)+(g>=6-1e-9),
'獲得賞金':lambda y,w,js,g,e:ge(e,(1000,5000,15000,35000,70000)),
'年数':lambda y,w,js,g,e:min(6,1+y),
}
def run(rng,rule,way,Y=20):
    m=3000;act=[];pipe=[];js=g1=w=e=0.;N=[];A=[];W=[];G=[];rng2=rng
    def buy(y,mu,c,d):
        nonlocal m;m-=c;pipe.append((y+d,draw(rng,mu)))
    buy(0,LVs(3000)-.7,2500,0)
    for y in range(Y):
        m+=2400;act+=[p for p in pipe if p[0]<=y];pipe=[p for p in pipe if p[0]>y]
        for s,r in act:
            v=r[0].get(y-s,0);m+=v;e+=v;q=r[1]+1;g1+=r[2]/q;js+=r[3]/q;w+=r[5]/q
        A.append(len(act));act=[a for a in act if y-a[0]<a[1][1]]
        n=rule(y,w,js,g1,e);N.append(n);k=0
        # 今すぐ空いている枠は牧場の2歳、先の枠はセリか配合で埋める
        def soon(d):return sum(1 for a in act if y+d-a[0]<=a[1][1])+sum(1 for p in pipe if p[0]<=y+d)
        if way=='セリ':
            while soon(1)<n and k<3:
                q=[p for p in S if p<=m*.7]
                if q:buy(y,Pn['seri'][q[-1]],q[-1],1)
                elif m>=1000:buy(y,LVs(max(500,min(3000,m*.7)))-.7,min(3000,m*.7),1)
                else:break
                k+=1
        else:
            while soon(2)<n and k<3:
                ok=[i for i in range(5) if Pn['cost'][i]<=m*.7 and (i!=2 or g1>=1)]
                if not ok:break
                buy(y,PG[ok[-1]],Pn['cost'][ok[-1]],2);k+=1
            if soon(1)<n and m>=3000:buy(y,LVs(1000 if m<6000 else 3000)-.7,1000 if m<6000 else 3000,1)
        m=max(m,500);W.append(m);G.append(g1)
    return N,A,W,G
def job(a):
    nm,way=a;rng=np.random.default_rng(3);R=[run(rng,RULE[nm],way) for _ in range(1500)];N=np.array([r[0] for r in R]);o=[]
    for k in range(2,7):
        t=np.array([next((i+1 for i,v in enumerate(x) if v>=k),99) for x in N]);o.append((k,int(np.median(t)),int(np.percentile(t,90)),round(100*np.mean(t<99))))
    f=lambda j,ys:[round(float(np.median([r[j][y-1] for r in R])),1) for y in ys]
    return nm,way,'(枠,ふつうの人の年,遅い人の年,20年で届く%)',o,'走る頭数',f(1,(3,5,10,20)),'手持ち',f(2,(5,10,20)),'GⅠ',f(3,(10,20))
if __name__=='__main__':
    with Pool(2) as p:
        for r in p.imap(job,[(n,w) for n in RULE for w in('セリ','配合')]):print(*r,flush=True)
