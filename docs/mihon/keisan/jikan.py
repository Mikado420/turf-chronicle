# 1年にかかる時間（分）。企画書02の見込みに、愛馬の準備5分と6頭の出走を足す
import json
RUN={1:5.5,3:15,6:29} # 年の出走。6頭は waku_sim の約29回、ほかは比例
def wk(n):return 52*(1-(1-1/52)**n)
def tot(n,own_g=300,own_c=300,auto=False,g1dig=False):
    w=wk(n);G,N=29,23;s=w/52;js=.5 # 愛馬の出走の半分が重賞
    prep=(G*(1-s)*120+N*(1-s)*(5 if auto else 30)+w*(js*own_g+(1-js)*own_c))/60
    vote=(52-(N*(1-s) if auto else 0))*5/60;res=(52-(N*(1-s) if auto else 0))*20/60
    og=n*.2 # 愛馬がGⅠに出る回数
    g=(og*124+(37-og)*(45 if g1dig else 124))/60;d=(N*(s if auto else 1)*35+(n-og)*35)/60
    return prep+vote+res+g+d+8 # セリは下見5分＋3分
P={'今の決まり':{},'2 静かな週は自動':dict(own_c=90,auto=True),'3 GⅠも短く':dict(own_c=90,auto=True,g1dig=True)}
f=lambda m:f'{int(m//60)}時間{int(round(m%60,-1)) if round(m%60,-1)<60 else 60:02d}分'
R={k:[tot(RUN[n],**v) for n in(1,3,6)] for k,v in P.items()}
if __name__=='__main__':
    for k,v in R.items():print(k,[(round(x),f(x)) for x in v])
    print('出走のある週',{n:round(wk(r),1) for n,r in RUN.items()})
