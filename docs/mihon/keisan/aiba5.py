from aiba3 import *
P1=lambda x:x['P']==1
Q1=[('大歓声が苦手','GⅠで3回、8着以下',cnt(g1,bad(8),3)),('右回りが苦手','右回りで6回、10着以下',cnt(Rr,bad(10),6)),('負け癖','6走続けて6着以下',seq(al,bad(6),6)),('人気を裏切る','1番人気で3回、10着以下',cnt(P1,bad(10),3))]
Q2=[('小回りが苦手','小回りで2回、10着以下',cnt(sm,bad(10),2)),('左回りが苦手','左回りで6回、6着以下',cnt(L_,bad(6),6)),('初コースが苦手','初めての競馬場で3回続けて8着以下',seq(new,bad(8),3)),('夏場が苦手','6〜8月に2回続けて10着以下',seq(su,bad(10),2)),('冬場が苦手','12〜2月に2回続けて10着以下',seq(wi,bad(10),2)),('休み明けが苦手','休み明けで3回、6着以下',cnt(lay,bad(6),3)),('遠征が苦手','遠征先の重賞で2回続けて10着以下',seq(far,bad(10),2)),('出遅れ癖','5走のうち3走で出遅れる',nr(5,3))]
if __name__=='__main__':
    C=make(8000,21);P={};f=lambda c:100*np.mean([bool(c(A)) for A in C])
    for L in(R1,R2,Q1,Q2):
        for n,c,q in L:v=f(q);P[n]=int(round(v));print(n,c,round(v,1))
        print('-')
    print('予備',{k:round(f(c),1) for k,c in {'右4続8':seq(Rr,bad(8),4),'右5続6':seq(Rr,bad(6),5),'負5続7':seq(al,bad(7),5),'負4続9':seq(al,bad(9),4),'人4回8':cnt(P1,bad(8),4),'人5続4':seq(P1,bad(4),5),'人2続10':seq(P1,bad(10),2),'左3続8':seq(L_,bad(8),3),'小4回4':cnt(sm,bad(4),4)}.items()})
    json.dump(P,open('/tmp/res5.json','w'),ensure_ascii=False)
    v=[(sum(bool(q(A)) for *_,q in R1+R2),sum(bool(q(A)) for *_,q in Q1+Q2),any(js(x) and w(x) for x in A),any(g1(x) and w(x) for x in A)) for A in C]
    for pb in(1,.5,1/3):
        for nm,s in(('全',v),('重賞なし',[x for x in v if not x[2]]),('重賞',[x for x in v if x[2] and not x[3]]),('GⅠ',[x for x in v if x[3]])):
            g=np.array([x[0] for x in s]);b=np.random.default_rng(1).binomial([x[1] for x in s],pb);print(round(pb,2),nm,'良',round(np.minimum(g,5).mean(),2),'悪',round(b.mean(),2),'悪3以上',round(100*np.mean(b>=3)))
