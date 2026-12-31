# CMの最後の一言：1976〜2023年の全GⅠ・JpnⅠで、主役と一言を決めてみる
import json,collections as C,datetime as dt
W='/home/claude/work/'
R=json.load(open(W+'s8/dump/runs3.json'));S=json.load(open(W+'dump8/sched48g.json'));F=json.load(open(W+'dump8/final.json'));GU=json.load(open(W+'gaikoku/guest.json'))
RC={r['name']:r for r in json.load(open('/home/claude/tc/turf-chronicle/src/data/races.json'))}
G1=[r['name'] for r in sorted(RC.values(),key=lambda r:r['week']) if r['grade'].endswith('1')]
SI={c:p for p,v in json.load(open(W+'gaikoku/sires.json')).items() for c in v}
JP=set('札幌 函館 福島 新潟 東京 中山 中京 京都 阪神 小倉 大井 川崎 船橋 浦和 盛岡 水沢 門別 旭川 帯広 金沢 笠松 名古屋 園田 姫路 高知 佐賀 荒尾 上山 新潟 三条 益田 福山 中津 宇都宮 足利 高崎 札幌 岩見沢 北見 春木 紀三井寺'.split())
def wk(r):
    if r.get('G') in RC:return RC[r['G']]['week']
    return min(52,(dt.date(r['y'],r['m'],min(28,r.get('d') or 1)).timetuple().tm_yday+3)//7+1)
H={h:sorted([{**r,'k':r['y']*52+wk(r)} for r in v if r.get('m')],key=lambda r:(r['k'],r['m'],r.get('d') or 0)) for h,v in R.items()}
RUN=C.defaultdict(list)                      # ゲームで走るレース
for k,v in S.items():
    y,n=k.split('|')
    if n in RC:
        for h,o in v:RUN[h].append((int(y)*52+RC[n]['week'],n))
G18=json.load(open(W+'gaikoku/runs18.json'))
for h,v in G18.items():H[h]=sorted([{**r,'k':r['y']*52+wk(r)} for r in v],key=lambda r:r['k'])
isg=lambda r:r.get('G') in G1
# 引退を先に発表していたと思われる馬（Claudeの知識で作った仮の表。1頭ずつ確かめてから使う【未確認】）
ANN={(1977,'有馬記念'):'トウショウボーイ',(1988,'有馬記念'):'タマモクロス',(1990,'有馬記念'):'オグリキャップ',(1998,'有馬記念'):'エアグルーヴ',(1999,'有馬記念'):'スペシャルウィーク',(2000,'有馬記念'):'キングヘイロー',(2001,'有馬記念'):'テイエムオペラオー メイショウドトウ',(2002,'有馬記念'):'ナリタトップロード',(2003,'有馬記念'):'シンボリクリスエス',(2005,'有馬記念'):'ゼンノロブロイ タップダンスシチー',(2006,'有馬記念'):'ディープインパクト',(2007,'有馬記念'):'ダイワメジャー',(2008,'有馬記念'):'メイショウサムソン',(2009,'有馬記念'):'マツリダゴッホ',(2011,'有馬記念'):'ブエナビスタ',(2013,'有馬記念'):'オルフェーヴル',(2014,'有馬記念'):'ジェンティルドンナ ジャスタウェイ',(2015,'有馬記念'):'ゴールドシップ',(2016,'有馬記念'):'マリアライト',(2017,'有馬記念'):'キタサンブラック',(2018,'有馬記念'):'サトノダイヤモンド',(2019,'有馬記念'):'リスグラシュー レイデオロ アルアイン',(2020,'ジャパンC'):'アーモンドアイ',(2020,'有馬記念'):'ラッキーライラック',(2021,'マイルチャンピオンシップ'):'グランアレグリア',(2021,'ジャパンC'):'コントレイル',(2021,'有馬記念'):'クロノジェネシス',(2023,'有馬記念'):'タイトルホルダー'}
BIG={'日本ダービー':3,'有馬記念':3,'ジャパンC':3,'天皇賞（秋）':2.5,'天皇賞（春）':2.5}
TRI=[('皐月賞','日本ダービー','菊花賞'),('桜花賞','オークス','秋華賞'),('羽田盃','東京ダービー','ジャパンダートクラシック')]
def info(h,y,n):
    k=y*52+RC[n]['week'];A=[r for r in H.get(h,[]) if r['k']<k];ok=[r for r in A if isinstance(r['o'],int)];return k,ok,[r for r in ok if r['o']==1]
def story(h,y,n,field):
    """(点,種類)の一覧。レースの前に分かっていることだけを使う"""
    k,A,wn=info(h,y,n);f=F.get(h) or GU.get(h);age=y-f['birth'];g=[r for r in wn if isg(r)];ty={r['G'] for r in g if r['y']==y};o=[];un=len(A)>=3 and len(wn)==len(A)
    for a,b,c in TRI:
        if n==c and {a,b}<=ty:o.append((100,'無敗で三冠へ' if un else '三冠へ'))
        if n==b and a in ty:o.append((86,'無敗で二冠へ' if un else '二冠へ'))
    if n=='有馬記念' and {'天皇賞（秋）','ジャパンC'}<=ty:o.append((96,'秋の三冠へ'))
    if n=='宝塚記念' and {'大阪杯','天皇賞（春）'}<=ty and y>=2017:o.append((96,'春の三冠へ'))
    st=0
    while any(r['G']==n and r['y']==y-1-st for r in g):st+=1
    if st>=2:o.append((94,'3連覇へ'))
    elif st==1:o.append((80,'連覇へ'))
    last=max(RUN[h])[0]==k if RUN[h] else False
    if last and h in ANN.get((y,n),'').split():o.append((99,'最後のレース'))
    if un and g:o.append((84,'無敗'))
    elif un and len(A)>=3:o.append((58,'無敗'))
    if A and g and age>=4 and k-A[-1]['k']>=26 and n!='川崎記念':o.append((76,'復帰'))
    s2=[r for r in A if isg(r) and r['o']==2]
    if not g and len(s2)>=3:o.append((78,'悲願'))
    p=[r for r in A if r.get('G')==n and r['y']==y-1]
    if p and p[0]['o']==2:o.append((72,'去年の雪辱'))
    s=SI.get(h)
    if s in H and any(r.get('G')==n and r['o']==1 for r in H[s]):o.append((68,'父が勝ったレース'))
    q=0
    for r in reversed(A):
        if r['o']!=1:break
        q+=1
    if q>=5 and not un:o.append((77,'連勝'))
    if h in GU:o.append((66,'海外から'))
    if f['sex']=='牝' and g and RC[n]['sex']!='female' and age>=3 and n not in('桜花賞','オークス','秋華賞') and RC[n]['age']!='3':o.append((60,'牝馬の挑戦'))
    if age==3 and g and RC[n]['age']=='3+' and not any(RC.get(r.get('G'),{}).get('age') in('3+','4+') for r in A):o.append((64,'年上に挑む'))
    if len(g)>=1:
        for z in field:
            if z!=h:
                kz,Az,wz=info(z,y,n)
                if any(isg(r) for r in wz):
                    B={(r['y'],r['m'],r.get('d')):r['o'] for r in Az};m=[(r['o'],B[(r['y'],r['m'],r.get('d'))]) for r in A if (r['y'],r['m'],r.get('d')) in B]
                    a=sum(x<w for x,w in m)
                    if len(m)>=4 and a*2==len(m) or len(m)>=3 and abs(2*a-len(m))==1 and all(min(x)<=3 for x in m):o.append((81 if len(g)>1 and sum(map(isg,wz))>1 else 70,'宿敵との決着'));break
    pw=sum(BIG.get(r['G'],2) for r in g)+.5*len([r for r in wn if r.get('G') and not isg(r)])+.05*len(wn)
    return [(a+min(pw,9)*1.6,t) for a,t in o],pw
def now(h,y,n):
    """いまの勢い：今年と去年の勝ちを重く、古い勝ちを軽く数える（5頭を選ぶときだけ使う）"""
    k,A,w=info(h,y,n);f=lambda r:1.5 if k-r['k']<=52 else .7 if k-r['k']<=104 else .3
    return sum((BIG.get(r['G'],2) if isg(r) else .5 if r.get('G') else .05)*f(r) for r in w)
def pick(y,n):
    L=[h for h,o in S.get(f'{y}|{n}',[]) if h in H];c=[]
    for h in L:
        o,pw=story(h,y,n,L);c.append((max([x for x,_ in o],default=0)*.05+now(h,y,n),h,sorted(o,reverse=True),pw))
    c.sort(reverse=True);top=c[:5];best=sorted([(a,t,h) for _,h,o,_ in top for a,t in o],reverse=True);return top,best,len(L)
LN={'無敗で三冠へ':['負けないまま、最後の冠へ。','三つ目も、負けないまま。'],'三冠へ':['残る冠は、あとひとつ。','三つ目の冠を、獲りに来た。'],'秋の三冠へ':['秋を、ひとり占めにする。'],'春の三冠へ':['春を、ひとり占めにする。'],'3連覇へ':['三年続けて、王者でいるために。'],'最後のレース':['これが、最後のレース。'],'無敗で二冠へ':['負けを知らずに、ふたつ目へ。','無敗のまま、頂点へ。'],'二冠へ':['ふたつ目の冠へ。','もう一度、いちばん前へ。'],'無敗':['まだ、負けを知らない。','負けたことが、一度もない。'],
'宿敵との決着':['決着は、ここでつける。','この相手だけには、譲れない。'],'連覇へ':['王座は、まだ譲らない。','同じ場所で、もう一度。','去年の王者が、ここにいる。'],'悲願':['あと一歩が、まだ届かない。'],'連勝':['{}連勝で、ここへ来た。','ここまで、{}連勝。'],'復帰':['{}ぶりに、帰ってきた。','{}の空白を、越えて。'],'去年の雪辱':['去年の二着を、忘れない。'],'父が勝ったレース':['父が勝った、この場所で。'],'海外から':['海を越えて、ここまで来た。'],'年上に挑む':['年上の壁を、越えていけ。'],'牝馬の挑戦':['相手が誰でも、前へ。']}
RL=dict(q.split('|') for q in open('race37.txt').read().split('\n') if q)
def line(t,h,y,n,used):
    k,A,w=info(h,y,n)
    if t=='連勝':
        q=0
        for r in reversed(A):
            if r['o']!=1:break
            q+=1
        return next((l.format(q) for l in LN[t] if l not in used),None)
    if t=='復帰':
        m=round((k-A[-1]['k'])/52*12);w='一年' if 11<=m<=14 else f'{m}か月' if m<11 else '一年半' if m<21 else '二年';return next((l.format(w) for l in LN[t] if l not in used),None)
    return next((l for l in LN[t] if l not in used),None)
def year(y,th=60):
    used=set();o={}
    for n in G1:
        t,b,l=pick(y,n);r=None
        for a,s,h in b:
            if a<th:break
            q=line(s,h,y,n,used)
            if q:r=(s,h,q);break
        r=r or ('レース',t[0][1] if t else None,RL[n]);used.add(next((l for l in LN.get(r[0],[]) if '{' in l and l.split('{}')[1] in r[2]),r[2]));o[n]=(*r,[h for _,h,_,_ in t],l)
    return o
if __name__=='__main__':
    assert set(RL)==set(G1),set(G1)^set(RL)
    A={f'{y}|{n}':v for y in range(1976,2024) for n,v in year(y).items()};json.dump(A,open('out.json','w'),ensure_ascii=False)
    c=C.Counter(v[0] for v in A.values());print(len(A),c.most_common());print('名馬あり',C.Counter(v[0]=='レース' for v in A.values() if v[4]),'頭数',C.Counter(min(5,v[4]) for v in A.values()))
    print(max(map(len,[l for v in LN.values() for l in v]+list(RL.values()))))
    J=[n for n in G1 if RC[n]['grade']=='G1'];print('GIのみ頭数',C.Counter(min(5,v[4]) for k,v in A.items() if k.split('|')[1] in J))
    rl=C.Counter(k.split('|')[1] for k,v in A.items() if v[0]=='レース');print(rl.most_common());print('同じ年の重なり',sum(len(q)-len(set(q)) for y in range(1976,2024) for q in [[v[2] for k,v in A.items() if k.startswith(str(y))]]))
    for k in '1984|菊花賞 1990|有馬記念 1992|天皇賞（春） 1993|有馬記念 1995|ジャパンC 1997|天皇賞（秋） 1998|日本ダービー 1998|天皇賞（秋） 1998|有馬記念 1999|宝塚記念 1999|有馬記念 2001|日本ダービー 2004|有馬記念 2005|菊花賞 2006|有馬記念 2008|天皇賞（秋） 2011|日本ダービー 2015|宝塚記念 2020|菊花賞 2020|ジャパンC 2023|ジャパンC'.split():print(k,A[k])
    for t in LN:print(t,c[t],[(k,v[1],v[2]) for k,v in A.items() if v[0]==t][::max(1,c[t]//6)][:7])
