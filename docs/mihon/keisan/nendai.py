# 年度代表馬の数え方を、実際の48年と比べる（2026-12-27）。R=実際の年度代表馬
import json,collections
R=dict(zip(range(1976,2024),"トウショウボーイ テンポイント カネミノブ グリーングラス ホウヨウボーイ ホウヨウボーイ ヒカリデュール ミスターシービー シンボリルドルフ シンボリルドルフ ダイナガリバー サクラスターオー タマモクロス イナリワン オグリキャップ トウカイテイオー ミホノブルボン ビワハヤヒデ ナリタブライアン マヤノトップガン サクラローレル エアグルーヴ タイキシャトル エルコンドルパサー テイエムオペラオー ジャングルポケット シンボリクリスエス シンボリクリスエス ゼンノロブロイ ディープインパクト ディープインパクト アドマイヤムーン ウオッカ ウオッカ ブエナビスタ オルフェーヴル ジェンティルドンナ ロードカナロア ジャスタウェイ モーリス キタサンブラック キタサンブラック アーモンドアイ リスグラシュー アーモンドアイ エフフォーリア イクイノックス イクイノックス".split()))
I={x['name']:x for x in json.load(open('tc/turf-chronicle/src/data/races.json'))}
CE='東京 中山 京都 阪神 中京 新潟 福島 小倉 札幌 函館'.split();LOC='大井 川崎 船橋 浦和 盛岡 水沢 門別 園田 姫路 名古屋 笠松 金沢 高知 佐賀'.split()
s=json.load(open('work/dump8/sched48g.json'));runs=json.load(open('work/s8/dump/runs3.json'))
D={y:collections.defaultdict(lambda:dict(c=0,l=0,o=0,m=0,w=0,b=0,all=0)) for y in R}
SH=[1,.4,.25,.15,.1]
for k,v in s.items():
    y,n=k.split('|');y=int(y)
    if y not in R or n not in I:continue
    q=I[n];lo=q['course'] in LOC;g=q['grade'] in('G1','Jpn1')
    for h,o in v:
        if not isinstance(o,int):continue
        d=D[y][h]
        if o<=5:
            d['all']+=q['prize1']*SH[o-1]
            if not lo:d['m']+=q['prize1']*SH[o-1]
        if o==1 and g:d['l' if lo else 'c']+=1;d['w']+=0 if lo else q['prize1']
        if o==2 and g and not lo:d['b']+=1
SEA=collections.Counter()
for h,v in runs.items():
    for x in v:
        if x['o']==1 and x.get('g') in('GI','G1') and x['t'] not in CE+LOC and x['y'] in R:D[x['y']][h]['o']+=1
rules={'今':lambda d:(d['c']+d['l'],d['all']),'B 中央＋海外の勝ち数、並んだら賞金':lambda d:(d['c']+d['o'],d['m'])}
for V in (10000,15000,20000,25000,30000):rules[f'E 勝った中央・海外GⅠの賞金の合計（海外{V}）']=lambda d,V=V:(d['w']+V*d['o'],d['m'])
for V in (15000,20000,25000):rules[f'F 中央で得た賞金＋海外{V}']=lambda d,V=V:(d['m']+V*d['o'],)
if __name__=='__main__':
    for n,f in rules.items():
        W={y:max(D[y],key=lambda h:f(D[y][h])) for y in R};bad=[(y,W[y],R[y]) for y in R if W[y]!=R[y]]
        print(n,48-len(bad),'/48',bad if n[0] in 'EF' and '20000' in n else '')
