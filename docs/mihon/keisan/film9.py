# 長くした版のカット。1頭あたり約5〜6.6秒ぶん
from film8 import *
import film8
from clips2 import K2
from film7 import OV7,TX7,S7
HV['4']['coat']='黒鹿毛'   # ツルマルツヨシは黒鹿毛
def tx(rc,m):return dict(TX,course='京都',state='',rows=[],time='',f4='',f3='',info=dict(head='京都 第11競走',name=rc,grade='GI' if rc=='菊花賞' else 'GII',cond=f'芝{m}m　右',foot='オッズは見本'))
def k2(k,n,sp=None,hs=None):q=K2[k];return (n,sp or q[1],q[2],q[3],hs or q[4],q[5],q[6],None,OV7)
def s8(k,n,sp,hs=None):q=S8[k];return (n,sp,q[2],q[3],hs or q[4],q[5],q[6],tx(q[2],3000 if q[2]=='菊花賞' else 2400),HV)
S9={'h_d2':k2('d2',68,.5),'h_d3':(56,.45,)+S7['d3n'][2:7]+(TX7,OV7),'h_d4':k2('d4',80,.34),'h_d5':(56,.25)+S7['d5n'][2:7]+(None,OV7),
'h_d7':k2('d7',82,.375,pk(13,{0:(-1.2,5,17.2),1:(1.2,7.2,16.7),2:(60,8,16)},gap=11)),'h_d8':k2('d8',74,.45),'h_d9':k2('d9',128,.26),
'h_e1':s8('e1',74,.5),'h_e2':s8('e2',93,.39,pkk(13,{3:(-1.6,6.0,17.2),2:(2.0,8.2,16.8),4:(60,5,16)},gap=7)),'h_e3':s8('e3',74,.5),'h_e4':s8('e4',93,.315)}
def cam_(c0,c1,t,i):
    q={a:(c0[a] if a in('h','free') else [x+(y-x)*t for x,y in zip(c0[a],c1[a])] if isinstance(c0[a],list) else c0[a]+(c1[a]-c0[a])*t) for a in c0};w=q['w']*.006;q['at']=[q['at'][0]+w*(math.sin(i*.21)+.5*math.sin(i*.53+1)),q['at'][1]+w*.8*(math.sin(i*.27+2)+.5*math.sin(i*.61)),q['at'][2]];return q
if __name__=='__main__':
    only=sys.argv[1].split(',') if len(sys.argv)>1 else list(S9)+['h_g14'];v=serve();T0=time.time()
    try:
      with PW() as p:
        b,g=boot(p)
        for k in only:
            d='fr/'+k;os.makedirs(d,exist_ok=True)
            if k=='h_g14':
                gatecam.rowN=row5;n=14;cm=cam(n);begin(g,n,cm);t=-.45
                for i in range(168):
                    r=1 if t<.235 else max(.036,1-(t-.235)/.02);t+=r/30;open(f'{d}/{i:03d}.jpg','wb').write(step(g,n,cm,t,r/30))
                print(k,round(time.time()-T0),flush=True);continue
            n,sp,rc,tm,hs,c0,c1,text,ov=S9[k]
            if len(os.listdir(d))>=n:continue
            g.evaluate('o=>{window.acc=0;oldp();setup(o)}',dict(race=rc,time=tm,hs=hs,rel=1,ov=ov))
            if text:g.evaluate('o=>parts(o)',dict(d1=1.6,n=12,text=text));g.evaluate('v=>live(v)',dict(h=c0['h'],p=[12,9,34],at=[-1.2,1.3,0],w=13))
            g.evaluate('c=>go(1/30,c,4)',cam_(c0,c1,0,0))
            for i in range(n):open(f'{d}/{i:03d}.jpg','wb').write(base64.b64decode(g.evaluate('([d,c])=>go(d,c,1)',[sp/30,cam_(c0,c1,i/(n-1),i)]).split(',')[1]))
            print(k,round(time.time()-T0),flush=True)
        b.close()
    finally:v.terminate()
print('done',flush=True)
