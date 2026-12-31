import json,re,collections,numpy as np
from ketto import S,PG,PK,par
from hanshoku import cl
O=json.load(open('dump/hanshoku_raw.json'));R=json.load(open('dump/runs3.json'))
kid=collections.defaultdict(list)
for h in S:
    if h in par:
        for i in(0,1):
            if par[h][i] in S: kid[par[h][i]].append((S[h]['birth']-1,h))
ST=r'(?:引退(?!後|し(?:た後|たあと))|退い|用途変更|抹消|廃用|供用(?:を|が|は)?(?:停止|中止|終了)|終)'
FIX={'アブクマポーロ':(2005,'記事'),'カシュウチカラ':(1997,'産駒表'),'ハーディービジョン':(1985,'記事'),'タップダンスシチー':(2011,'記事'),'シャフリヤール':(None,'現役'),'ケイティブレイブ':(None,'現役')}
res={}
from hanshoku import page as pg
NO={'フジノマッケンオー':'種牡馬登録のみ','ハヤヤッコ':'種牡馬にならず','メルシーステージ':'種牡馬登録のみ','ショウナンマイティ':'種牡馬登録のみ','パッシングショット':'子がいない'}
YES={'マスターフェンサー','アヴェンチュラ','ウィルソンテソーロ'}
def cat(h):
    p=pg(h);return bool(re.search(r'\[\[Category:[^\]|]*供用種牡馬',p)),bool(re.search(r'\[\[Category:現役中に死亡した競走馬',p))
def mare(h,last):
    p=re.sub(r'<!--.*?-->|<ref[^>]*?/>|<ref.*?</ref>','',pg(h),flags=re.S);y=bool(re.search(r'=\s*(?:主な)?(?:繁殖成績|繁殖入り後|繁殖牝馬時代)',p) or re.search(r'繁殖牝馬(?:\]\])?(?:と(?:な(?:る|っ|り)|して(?:供用|繋養|けい養))|に)|繁殖(?:馬と|入りする|入りが|入りし)',cl(p)))
    m=re.search(r'=\s*(?:繁殖成績|主な産駒|産駒(?:一覧)?)\s*=+(.*?)(?:\n==[^=]|\Z)',p,re.S);f=[]
    if m:
        for a in re.findall(r'(?:^|[|\[])\s*((?:19|20)\d\d)年?(?:産)?(?:\]\])?\s*(?=\||\n|$|<)',cl(m[1]),re.M):
            if last<int(a)<=2027: f.append(int(a))
    return y,(min(f),max(f)) if f else None
def why(h,o):
    p=cl(pg(h))
    if cat(h)[1]: return '繁殖に上がっていない'
    if re.search('種牡馬(?:に|と)?(?:は|も)?(?:なれ|なら|なること(?:は|が|も)?(?:でき|出来|なく|不可)|のオファーが?は?な|としてのオファーは?が?な)|種牡馬入り(?:は|が|する)?(?:こと)?(?:は|も)?(?:見送|実現せ|せず|なかっ)|乗馬|乗用馬|誘導馬|功労馬|研修馬|馬術|余生|実習馬|当て馬|故郷の[^。]{0,12}牧場で過ご',p): return '種牡馬にならず' if o['male'] else '引退後が書かれていない'
    if o['last']>=2025: return '引退の記述がない'
    return '引退後が書かれていない'
for h,o in O.items():
    lm=max([(r['y'],r.get('m') or 6) for r in R.get(h,[]) if r.get('y')] or [(o['last'],12)]);s=lm[0]+(0 if lm[1]<=2 else 1)
    k=[y for y,_ in kid[h]]
    if o['geld'] and not o['il']: res[h]=dict(k='なし',why='せん馬');continue
    ex=[z for z,x in o['exp'] if re.search(ST,x) and not re.search('予定|場合|時点で後継|以上の',x)]
    yes=o['il'] or bool(k) or bool(ex) or (o['n']>=3 and o['hd'])
    if o['d'] and o['d']<=s-(0 if k or o['il'] else -0) and not k and not o['il']: yes=False
    c,dead=cat(h)
    if o['male']: yes=(yes or c or h in YES)
    else:
        y2,f2=mare(h,o['last']);yes=yes or y2 or h in YES
        if f2: o['foal']=(min(f2[0],(o['foal'] or f2)[0]),max(f2[1],(o['foal'] or f2)[1]))
    if dead and not c and not k and not o['foal']: yes=False
    if h in NO: res[h]=dict(k='なし',why=NO[h]);continue
    if not yes: res[h]=dict(k='なし',why=why(h,o));continue
    if k: s=min(s,min(k))
    if ex: e,w=ex[-1],'記事'
    elif o['foal'] and not o['male']: e,w=o['foal'][1]-1,'産駒表'
    elif o['d']: e,w=o['d'],'生涯'
    elif o['b']>=2005: e,w=None,'現役'
    else: e,w=None,'不明'
    if e and w=='産駒表' and not o['d'] and e>=2021 and o['b']>=2005: e,w=None,'現役'
    if e and k and max(k)>e: e,w=max(k),w+'＋子'
    if w=='生涯': e=min(e,o['b']+(25 if o['male'] else 20))
    if h in FIX: e,w=FIX[h]
    if e and e<s: e=s
    res[h]=dict(k='あり',s=s,e=e,w=w,n=(e-s+1) if e else None)
for h in res: res[h]['male']=O[h]['male'];res[h]['b']=O[h]['b']
json.dump(res,open('dump/hanshoku.json','w'),ensure_ascii=False)
for sx,nm in((True,'牡'),(False,'牝')):
    v={h:o for h,o in res.items() if o['male']==sx};y=[o for o in v.values() if o['k']=='あり']
    print(nm,len(v),'繁殖あり',len(y),collections.Counter(o['w'] for o in y),'なし',collections.Counter(o['why'] for o in v.values() if o['k']=='なし'))
    n=[o['n'] for o in y if o['n']];print('  年数',np.percentile(n,[10,25,50,75,90]).tolist(),'20年以上%.0f%%'%(100*np.mean(np.array(n)>=20)))
    a=[o['e']-o['b'] for o in y if o['e']];print('  終わりの年齢',np.percentile(a,[10,50,90]).tolist())
    print('  同時に使える数',{t:sum(o['s']<=t<=(o['e'] or (9999 if o['w']=='現役' else o['b']+20)) for o in y) for t in(1985,1995,2005,2015,2025)})
bad=[(h,res[h]['s'],res[h]['e'],y) for h in kid for y,_ in kid[h] if res[h]['k']=='あり' and res[h]['e'] and y>res[h]['e']];print('子の生まれ年と合わない',len(bad))
print('長い',sorted([(o['n'],h) for h,o in res.items() if o.get('n')],reverse=True)[:14])
lv=lambda h:S[h]['level']
print('短い名馬',[(h,o['n'],o['s'],o['e'],o['w']) for h,o in sorted(res.items(),key=lambda z:-lv(z[0])) if o.get('n') and o['n']<=5][:25])
print('なしの名馬',[(h,o['why'],O[h]['n']) for h,o in sorted(res.items(),key=lambda z:-lv(z[0])) if o['k']=='なし'][:45])
print('不明',[h for h,o in sorted(res.items(),key=lambda z:-lv(z[0])) if o.get('w')=='不明'])
for h in ['ディープインパクト','ステイゴールド','クロフネ','トウカイテイオー','メジロマックイーン','オグリキャップ','テイエムオペラオー','シンボリルドルフ','キングカメハメハ','スペシャルウィーク','サクラバクシンオー','ハーツクライ','ミスターシービー','ツインターボ','エアグルーヴ','ウオッカ','ビワハイジ','ナリタブライアン','エルコンドルパサー']: print(h,res.get(h))

import csv
W={'記事':'記事に明記','産駒表':'最後の子から','生涯':'記事の年から（25歳・20歳まで）','現役':'今も現役','不明':'終わりが不明'}
with open('名馬の繁殖期間.csv','w',encoding='utf-8-sig',newline='') as f:
    c=csv.writer(f);c.writerow(['馬名','性','生まれ','始まり','終わり','年数','決め方'])
    for h,o in sorted(res.items(),key=lambda z:(z[1]['b'],z[0])):
        sx='牡' if o['male'] else '牝'
        if o['k']=='なし': c.writerow([h,sx,o['b'],'','','',o['why']])
        else: c.writerow([h,sx,o['b'],o['s'],o['e'] or '',o['n'] or '',W[o['w'].split('＋')[0]]])
