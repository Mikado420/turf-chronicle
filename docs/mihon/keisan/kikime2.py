# 選び方ごとの効き目の平均（実際の騎手・調教師と、名馬に取られる分を入れる）→ GⅠを勝つ割合
import json,random,collections,re
from kikime import *
O=json.load(open('hito_all.json'));NO=json.load(open('dump8/nori48.json'));FU=json.load(open('dump8/full48.json'))
Lp=lambda v:3 if v>=90 else 2 if v>=80 else 1 if v>=70 else 0
JK=[(x['n'],x['ja'],x['jb'],[Lp(v) for v in x['st']],x['k']) for x in O['騎手']];TR=[(x['n'],x['ja'],x['jb'],[Lp(v) for v in x['st']],x['k']) for x in O['調教師']]
RND=random.Random(3)
def horse():
    d=RND.random()<.35;st=RND.choice(['逃げ','先行','先行','差し','差し','追込']);ds=RND.choice([1200,1600,2000,2400]);return d,st,ds,RND.random()<.5
def fitJ(x,h,g):   # 騎手：腕前＋合う項目（0〜3ずつ）。GⅠは合う項目を大舞台と平均。得意が合うか
    s=x[3];d,st,ds,f=h;q=s[3] if d else s[1] if st in('逃げ','先行') else s[2]
    if g==1:q=(q+s[4])/2
    k=x[4];ok=k==st or (k=='ダート' and d) or (not d and k=={1200:'短距離',1600:'マイル',2000:'中距離',2400:'長距離'}[ds]) or (k=='牝馬' and f)
    return s[0]+q,ok
def fitT(x,h):
    s=x[3];d,st,ds,f=h;q=s[3] if d else s[1] if ds<=1600 else s[2];k=x[4]
    return s[0]+q,(k=='ダート' and d) or (not d and k=={1200:'短距離',1600:'マイル',2000:'中距離',2400:'長距離'}[ds]) or (k=='牝馬' and f),s[4]
RACE=collections.defaultdict(list)
for x in FU:
    k=f"{x['k'][0]}|{x['k'][3]}"
    if k in NO:RACE[int(str(x['g'])[-1]) if str(x['g'])[-1:] in '123' else 3].append((x['k'][0],set(NO[k].values())))
def mean(U):   # U: (騎手の1点, 得意, コンビ最大, 調教師の1点, 得意, 仕上げの1点)
    uj,uk,uc,ut,uq,us=U;R={}
    for pol in('気にしない','すすめのまま','いちばん良い人'):
        D={}
        for g in(0,3,2,1):
            v=[]
            for _ in range(3000):
                y,busy=RND.choice(RACE[g]) if g else (RND.randint(1978,2023),set());h=horse()
                A=[x for x in JK if x[1]<=y<=x[2] and x[0] not in busy];e=lambda x:(lambda a:uj*a[0]+uk*a[1])(fitJ(x,h,g))
                if pol=='気にしない':v.append(e(RND.choice(A))+uc*.2)
                elif pol=='すすめのまま':
                    B=[x for x in A if fitJ(x,h,g)[1]] or A;v.append(e(max(RND.sample(B,min(3,len(B))),key=e))+uc*.6)   # 得意の合う3人から
                else:v.append(max(map(e,A))+uc*.5)
            D[g]=float(np.mean(v))
        T=[];S=[]
        for _ in range(3000):
            y=RND.randint(1978,2023);h=horse();A=[x for x in TR if x[1]<=y<=x[2]];e=lambda x:(lambda a:ut*a[0]+uq*a[1])(fitT(x,h))
            if pol=='気にしない':x=RND.choice(A)
            elif pol=='すすめのまま':B=[x for x in A if fitT(x,h)[1]] or A;x=max(RND.sample(B,min(3,len(B))),key=e)
            else:x=max(A,key=e)
            T.append(e(x));S.append(us*x[3][4])
        R[pol]=(D,float(np.mean(T)),float(np.mean(S)))
    return R
s2=inspect.getsource(aiba_h.career);s2=rp(s2,'END=None):','END=None,DD=None):');s2=rp(s2,'perf=x+7.84*rng.standard_normal()','perf=x+DD[g]+7.84*rng.standard_normal()')
n3=dict(aiba_h.__dict__);exec(s2,n3);c3=n3['career']
def run(a):
    key,mu,DD,T,N=a;rng=np.random.default_rng(5);R=[]
    for _ in range(N):
        n=rng.choice(list(W5),p=list(W5.values()));g='ある' if rng.random()<.3 else 'なし'
        R.append(c3(rng,mu+4*rng.standard_normal(),train=3+T,TP=P5[n,g],END=rng.choice([6,7,8,9],p=[.2,.3,.3,.2]),DD=DD))
    m=lambda c:100*float(np.mean([bool(c(A)) for A in R]));X=[x for A in R for x in A]
    return key,round(m(lambda A:any(x['g1'] and x['wins'] for x in A)),1),round(100*float(np.mean([x['wins'] for x in X])),1)
PLAN={'小':(.1,.15,.15,.07,.15,.05),'中':(.2,.3,.3,.13,.3,.1),'大':(.35,.5,.5,.22,.5,.17)}
if __name__=='__main__':
    J=[];
    for n,U in PLAN.items():
        M=mean(U);D0,T0,S0=M['すすめのまま']
        print(n,{p:({g:round(v,2) for g,v in D.items()},round(T,2),round(S,2)) for p,(D,T,S) in M.items()})
        for p,(D,T,S) in M.items():
            for c,mu in(('3,000枚',SD[3000]),('15,000枚',SD[15000]),('最高の配合',PG[4])):
                J.append(((n,p,c),mu,{g:D[g]-D0[g]+((S-S0) if g==1 else 0) for g in D},T-T0,8000))
    with Pool(2) as p:R=list(p.imap(run,J))
    json.dump([[*r[0],r[1],r[2]] for r in R],open('kikime.json','w'),ensure_ascii=False)
    for r in R:print(*r)
