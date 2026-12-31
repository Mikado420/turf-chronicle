import json,csv,numpy as np
S=json.load(open('dump/stat_before_tai.json'));J=json.load(open('/tmp/tai.json'));B=J['base'];H=np.array([S[h]['health'] for h in S]);mu,sg=H.mean(),H.std()
# 記事と戦績から個別に決めた馬 (若い,4歳から,根拠)
M={'イクイノックス':(54,68,'3歳は6週以上の間隔だけ。中3週は4歳秋が初めて'),'ジャスタウェイ':(56,70,'虚弱体質が改善し、間隔を詰められるように'),'タイムパラドックス':(58,79,'若いころ使えず、3度目の休養のあと体質が強化'),'スターリングローズ':(66,77,'体質の弱さが解消してから安定'),'ビービーガルダン':(56,68,'骨膜炎に悩み、4歳春から良化'),'モズアスコット':(60,75,'体質が弱くデビューが3歳6月'),'パフォーマプロミス':(52,62,'体質が弱くデビューが遅い。あとで強化'),'インティ':(54,63,'体質が弱く、時間をかけて育てた'),'グローリーヴェイズ':(53,60,'3歳は使い込めなかった'),'ツルマルツヨシ':(48,58,'出走と休養のくり返し'),'フィエロ':(56,70,'体質が弱くデビューが3歳夏'),'エイシンヒカリ':(56,67,'体質が弱くデビューが遅い'),'ノームコア':(54,62,'育成中から体質が弱い'),'ミッキースワロー':(58,67,'若いころ体質が弱い'),'ダークシャドウ':(56,66,'体質が弱く春に間に合わず'),'エフフォーリア':(57,61,'入厩当初は弱く、休むたびに丈夫に'),'サクラローレル':(58,61,'体質も脚元も弱い'),'アメリカンボス':(76,84,'丈夫になったと調教師'),'サクセスブロッケン':(58,66,'脚元の心配がなくなった'),'マリアライト':(60,69,'体質がしっかりせず2歳戦は見送り'),'エスポワールシチー':(77,82,'体が増えて丈夫に'),'シャフリヤール':(58,66,'3歳春は体質が弱く、疲労が大きかった'),'サクラバクシンオー':(62,67,'体質が弱く脚部不安'),'シンコウキング':(68,70,'体質が弱い'),'フサイチコンコルド':(48,50,'体質が弱く5戦だけ'),'ファレノプシス':(56,60,'幼いころから体質が弱い'),'アユサン':(50,54,'体質が弱い'),'キタサンブラック':(79,82,'頑丈な体で激しい調教に耐えた'),'アグネスデジタル':(79,79,'体質は丈夫'),'イクノディクタス':(86,91,'一度も故障せず、鉄の女'),'ヒルノダムール':(75,75,'体質は丈夫'),'ナランフレグ':(80,81,'体は丈夫'),'アドマイヤマーズ':(74,74,'けがをせず丈夫'),'ショウナンアデラ':(52,50,'丈夫ではなく脚元と相談'),'フジキセキ':(48,51,'屈腱炎で4戦')}
W=lambda c,z:(.45*c+.55*(mu+sg*max(-2.2,min(2.2,z))))
import re
from hanshoku import page,cl as clean
R=json.load(open('dump/runs3.json'));BAD={h for h in S if re.search('屈腱|骨折|繋靭帯|脚部不安|剥離|虚弱',clean(page(h)))};n=lambda h:len(R.get(h,[]))
out={}
for h in S:
    c=S[h]['health']
    if h in M: out[h]=(M[h][0],M[h][1],M[h][2]);continue
    y,a=B['y'].get(h),B['a'].get(h);cl=lambda v:int(round(max(c-9,min(c+9,v))))
    up=0 if (h in BAD or n(h)<9) else 9;dn=0 if (S[h]['birth']<1985 or n(h)<9 or (c>=80 and n(h)>=25)) else 9;cl=lambda v:int(round(max(c-dn,min(c+up,v))))
    A=cl(W(c,a)) if a is not None else (cl(W(c,y)) if y is not None else c);Y=(int(round(max(c-9,min(c+up,W(c,y))))) if S[h]['birth']>=1985 else c) if y is not None else A
    if Y>A: Y=A if a is not None and Y-A<4 else Y # 若いほうが丈夫なのは小さな差なら無視
    if Y>A: Y=A=int(round((Y+A)/2)) if a is None else A
    out[h]=(Y,A,'間隔から計算')
g=[h for h in out if out[h][1]-out[h][0]>=5];d=[abs(out[h][1]-S[h]['health']) for h in S]
A=np.array([v[1] for v in out.values()]);print('平均%.1f sd%.1f'%(A.mean(),A.std()),'5以上変わった',sum(x>=5 for x in d),'若いころ弱い馬',len(g))
q=lambda v:'とても丈夫' if v>=80 else '丈夫' if v>=74 else 'ふつう' if v>=66 else '弱い' if v>=60 else 'とても弱い'
import collections;print(collections.Counter(q(v[1]) for v in out.values()),collections.Counter(q(v[0]) for v in out.values()))
lv=lambda h:-S[h]['level']
print('主な馬');[print(h,S[h]['health'],'→',out[h][:2]) for h in sorted(S,key=lv)[:45]]
print('大きく上がった',[(h,S[h]['health'],out[h][1]) for h in sorted(S,key=lambda h:S[h]['health']-out[h][1])[:14]]);print('下がった',[(h,S[h]['health'],out[h][1]) for h in sorted(S,key=lambda h:out[h][1]-S[h]['health'])[:14]])
print('成長する馬',[(h,out[h][0],out[h][1]) for h in sorted(g,key=lv)][:40])
for h in S: S[h]['health'],S[h]['healthY']=out[h][1],out[h][0]
json.dump(S,open('dump/stat.json','w'),ensure_ascii=False)
O=json.load(open('dump/stat_before_tai.json'))
with open('体質の見直し一覧.csv','w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f);w.writerow(['馬名','前の値','3歳まで','4歳から','3歳までの体質','4歳からの体質','決め方'])
    for h in sorted(S,key=lv): w.writerow([h,O[h]['health'],out[h][0],out[h][1],q(out[h][0]),q(out[h][1]),out[h][2]])
