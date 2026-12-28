import json,re
from collections import Counter,defaultdict
from lst import T
R=json.load(open('../s8/dump/runs3.json'));FF=json.load(open('../dump8/final.json'))
races=json.load(open('../../tc/turf-chronicle/src/data/races.json'))
G1N={x['name'] for x in races if x['grade'].endswith('1')};GRN={x['name'] for x in races}
OLD={x['name'] for x in races if x['grade'].endswith('1') and x['age']=='3+'};HIN={x['name'] for x in races if x['sex']=='female'}
JRA=set('札幌 函館 福島 新潟 東京 中山 中京 京都 阪神 小倉'.split());NAR=set('大井 川崎 船橋 浦和 盛岡 水沢 門別 旭川 帯広 金沢 笠松 名古屋 園田 姫路 高知 佐賀 荒尾 宇都宮 足利 高崎 上山 福山'.split());JP=JRA|NAR
def run(b):
    k=m=0
    for q in b:k=k+1 if q else 0;m=max(m,k)
    return m
isg1=lambda x:x.get('G') in G1N
gr=lambda x:bool(x.get('G')) or bool(re.search('^(G|Jpn)(I|II|III|1|2|3)$',x.get('g') or ''))
import datetime as dt
def day(x):
    try:return dt.date(x['y'],x['m'],x['d'])
    except Exception:return None
def env(h):
    A=[x for x in R[h] if isinstance(x.get('o'),int)]
    for x in A:x['mg']=x.get('mg');x['d']=x.get('d') or 1;x['ds']=x.get('ds') or 0
    W=[x for x in A if x['o']==1];g1=[x for x in W if isg1(x)];g=defaultdict(set)
    for x in W:
        if x.get('G'):g[x['G']].add(x['y'])
    G=lambda n:n in g and n in G1N
    def rep(n,one):
        return any((not one or k in G1N) and (any(all(y+i in v for i in range(n)) for y in v) if one else len(v)>=n) for k,v in g.items())
    sy=lambda *a:bool(set.intersection(*[g.get(q,set()) for q in a]))
    nset=lambda *a:sum(bool(g.get(q)) for q in a)
    def pre(f):
        for x in A:
            if x['o']!=1:return False
            if f(x):return True
        return False
    def fst(f):
        for i,x in enumerate(A):
            if x['o']==1 and f(x):return i
        return -1
    def kai():return any(all(y['o']==1 and not gr(y) for y in A[i:i+3]) and len(A)>i+3 and A[i+3]['o']==1 and gr(A[i+3]) for i in range(len(A)))
    def ten():
        for a,b in zip(A,A[1:]):
            if a['sf']!=b['sf'] and {a['sf'],b['sf']}=={'芝','ダ'}:return b['o']==1
        return False
    C=lambda t,n=3:sum(x['t']==t for x in W)>=n
    def natsu():return run([x['o']==1 and x['m'] in(6,7,8) for x in A])>=3
    def hig():
        k=0
        for x in A:
            if isg1(x):
                k+=1
                if x['o']==1:return k>=6
        return False
    def ren(n):
        k=0
        for x in A:
            if x['o']==1:
                if k>=n:return True
                k=0
            else:k+=1
        return False
    def aida():
        q=[day(x) for x in W];return any(a and b and (b-a).days>=730 for a,b in zip(q,q[1:]))
    def maitsuki(n):
        s={x['y']*12+x['m'] for x in A};return any(all(m+i in s for i in range(n)) for m in s)
    def nen(n):
        s={x['y'] for x in W};return any(all(y+i in s for i in range(n)) for y in s)
    def kyu(n):
        return any(day(a) and day(b) and (day(b)-day(a)).days>=n and b['o']==1 for a,b in zip(A,A[1:]))
    def yoko():
        for i,x in enumerate(A):
            if x['o']==x['n']:return any(isg1(y) and y['o']==1 for y in A[i+1:])
        return False
    e=dict(globals());e.update(locals());e['F']=FF[h];return e
L=[];cat=''
for l in T.strip().split('\n'):
    if l[0]=='#':cat=l[1:];continue
    n,f,c,t,q=l.split('|');L.append(dict(cat=cat,n=n,f=f,c=c,t=int(t),q=q))
if __name__=='__main__':
    H=[h for h in R if h in FF and len([x for x in R[h] if isinstance(x.get('o'),int)])>=3]
    E={h:env(h) for h in H};nw={h:len(E[h]['W']) for h in H};K=[h for h in H if nw[h]<=4]
    got=Counter();gk=Counter()
    for r in L:
        if r['q']=='0':r['p']=None;continue
        co=compile(r['q'],r['n'],'eval');v={h:bool(eval(co,E[h])) for h in H}
        r['p']=round(100*sum(v.values())/len(H),1);r['k']=round(100*sum(v[h] for h in K)/len(K),1);r['ex']=[h for h in sorted(H,key=lambda h:-FF[h]['level']) if v[h]][:4]
        for h in H:got[h]+=v[h]
    print(len(L),'数えられた',sum(r['p'] is not None for r in L),'馬',len(H),len(K))
    print('平均',sum(got.values())/len(H),'4勝以下',sum(got[h] for h in K)/len(K),'0個',sum(got[h]==0 for h in H),sum(got[h]==0 for h in K))
    for r in L:
        if r['p'] is not None:print(r['cat'][:5],r['n'],r['t'],r['p'],r['k'],r['ex'][:3])
    for r in L:
        if r['p'] is not None:
            a=.35*r['p']+.65*r['k'];m=0 if a>=9 else 1 if a>=3.2 else 2 if a>=.7 else 3
            if r['cat']=='大きなレースを勝った':m=2
            if r['cat'] in('競馬場',):m=r['t'] if r['t'] in(1,3) else 2
            if r['n'] in('直千の矢','短距離一筋','砂一筋の職人','待ちわびた初勝利','夢を追った馬','愛された挑戦者'):m=min(m,1)
            if r['n'] in('世紀の大番狂わせ','花道を飾った王者','冠を重ねた者','牡馬を退けた女傑','古馬を退けた新星','未勝利からの王者','最下位からの頂','独壇場の主役','逆襲の王者','遅れてきた王者','無敗の王者','早咲きの大輪'):m=max(m,2)
            if r['n']=='殿堂の星':m=2
            if r['n'] in '重賞の主役 無敗の重賞馬 大舞台の顔なじみ 大穴の使者 重賞の穴男 土つかずの新鋭 たたき上げの重賞馬 雑草の意地 二年越しの美酒 鉄壁の掲示板 圧勝の使い手'.split():m=max(m,1)
            r['m']=m
        else:r['m']=r['t']
    print(Counter(r['m'] for r in L));print({c:len([1 for r in L if r['cat']==c]) for c in dict.fromkeys(r['cat'] for r in L)})
    for m in range(4):print(m,' '.join(r['n'] for r in L if r['m']==m))
    N=json.load(open('../futa/kettei3.json'));TK='右回り巧者 大舞台に強い リピーター 勢いに乗る 東京巧者 刺客 大駆け 小回り巧者 左回り巧者 外枠に強い 内枠に強い 休み明けに強い 冬場に強い 遠征に強い 巻き返し 堅実派 夏場に強い ロケットスタート 馬群を割る'.split()
    print('名馬と同じ',[(r['n'],[h for h in N if N[h]==r['n']]) for r in L if r['n'] in N.values()],'特性と同じ',[r['n'] for r in L if r['n'] in TK],'重なり',[a for a,c in Counter(r['n'] for r in L).items() if c>1],'長い',[r['n'] for r in L if len(r['n'])>11])
    sys_=__import__('sys');sys_.path.insert(0,'../futa')
    print('現在形?',[r['n'] for r in L if re.search('[くすつぬむるぐぶう](?=[一-龥ァ-ヴ])',r['n'])])
    bg=lambda s:{s[i:i+3] for i in range(len(s)-2)}
    for r in L:
        for h,v in N.items():
            if len(bg(r['n'])&bg(v))>=max(2,.5*min(len(bg(r['n'])),len(bg(v)))):print('似',r['n'],h,v)
    json.dump([{k:v for k,v in r.items() if k!='q'} for r in L],open('lst.json','w'),ensure_ascii=False)
