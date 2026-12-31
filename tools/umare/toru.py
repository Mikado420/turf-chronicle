import asyncio,sys,base64,os
from playwright.async_api import async_playwright
def S(cam,at,w,h,**k): return dict(where='boku',horses=h,cam=cam,at=at,w=w,dof='win',tuft=.9,**k)
C=['鹿毛','黒鹿毛','栗毛','芦毛','白毛']
M=lambda c,x,z,yaw=2.95:dict(i=0,x=x,z=z,yaw=yaw,age=60,coat=c)
K=lambda c,x,z,yaw=2.7,i=1,age=1.5,ph=.6,**k:dict(i=i,x=x,z=z,yaw=yaw,age=age,coat=c,ph=ph,**k)
AK=dict(season=2,month=10); HI=dict(sun=[-.55,.5,.6],c=[3.2,2.7,2.0]); KU=dict(sun=[-.2,.8,.4],c=[1.1,1.15,1.25],sky=[.55,.6,.66],hor=[.55,.6,.66],fog=.003); AH=dict(sun=[-.55,.42,.6],c=[3.6,2.7,1.8]); FU=dict(season=3,month=1)
L=[]
for k in range(3):
    c=C[k]; L.append((f'sakura-{k}',S([.2,.95,.2],[-.75,.85,-5],3.7,[K(c,.25,-4.8,2.45)]),dict(sun=[-.55,.42,.6],c=[3.4,2.7,1.9])))
    for m in range(4):
        d=C[m]
        L+=[(f'soba-{m}{k}',S([-.3,1.05,2.2],[-.35,1.15,-5],5.4,[M(d,1.15,-5.7),K(c,.35,-4.5,2.95)]),HI),(f'yowai-{m}{k}',S([-.3,1.05,2.4],[-.3,1.15,-5],5.4,[M(d,.95,-4.7,2.95),K(c,1.0,-5.9,2.9)]),KU),
        (f'genki-{m}{k}',S([-.4,1.2,4.2],[-.2,1.25,-5.5],8.0,[M(d,3.0,-7.2,.3),K(c,.7,-4.6,2.5,v=4,ph=.2)]),HI),(f'ottori-{m}{k}',S([-.3,.95,2.6],[-.4,1.2,-5],6.0,[M(d,1.5,-5.8),K(c,.0,-4.6,2.85)]),dict(sun=[-.7,.28,.4],c=[3.6,2.2,1.1],sky=[.55,.5,.55],hor=[.9,.66,.45],fog=.0008))]
for k in range(5):
    c=C[k]; b=dict(born='鹿毛') if c=='芦毛' else {}
    if k<4: L.append((f'aki-{k}',S([-.3,1.0,2.6],[-.4,1.05,-5],5.0,[K(c,.5,-4.8,2.7,1,6,.4,**b)],**AK),HI))
    L+=[(f'haru-{k}',S([-.3,1.05,2.6],[-.45,1.15,-5],5.4,[K(c,.6,-4.8,2.8,1,12,.3)]),HI),
    (f'sento-{k}',S([-.2,.9,4.6],[.1,1.2,-5],9.2,[K(c,-2.0,-4.6,3.05,1,18,.35,v=15),K('鹿毛',1.5,-6.0,3.05,0,18,.75,v=15),K('栗毛',3.6,-5.2,3.05,2,18,.1,v=15)],**AK),AH),
    (f'kogarashi-{k}',S([-.2,.8,2.8],[-.55,1.15,-5],5.8,[K(c,.75,-4.7,3.05,1,18,.35,v=16)],**AK),dict(sun=[-.5,.45,.65],c=[4.0,3.0,2.0])),
    (f'ame-{k}',S([-.2,.8,3.4],[-.3,1.1,-5],6.6,[K(c,.6,-4.7,3.05,1,18,.6,v=13)],**AK),dict(sun=[-.2,.8,.4],c=[.9,1.0,1.15],sky=[.5,.56,.62],hor=[.45,.5,.55],fog=.004)),
    (f'natsu-{k}',S([-.3,1.0,2.0],[-.55,1.15,-5],4.6,[K(c,.35,-4.7,3.0,1,18,.3)],**AK),dict(sun=[-.5,.45,.65],c=[4.0,3.1,2.1])),
    (f'yuki-{k}',S([-.4,1.0,2.4],[-.5,1.15,-5],5.0,[K(c,.45,-4.7,2.6,1,21,.3)],**FU),{}),
    (f'nakama-{k}',S([-.3,1.15,3.4],[-.2,1.15,-5],7.0,[K(c,.6,-4.6,2.8,1,18,.3),K('栗毛',2.4,-6.0,2.4,0,18,.6),K('黒鹿毛',-1.6,-7.2,.5,2,18,.1)],**AK),HI),
    (f'ushiro-{k}',S([-.2,.9,4.6],[.1,1.2,-5],9.2,[K(c,2.6,-4.6,3.05,1,18,.35,v=13),K('鹿毛',-.6,-6.0,3.05,0,18,.75,v=13),K('黒鹿毛',-2.6,-5.2,3.05,2,18,.1,v=13)],**AK),HI),
    (f'osoi-{k}',S([-.3,1.0,2.6],[-.5,1.15,-5],5.4,[K(c,.7,-4.8,2.75,1,18,.3)],**AK),dict(sun=[-.6,.30,-.5],c=[2.6,2.1,1.6],sky=[.62,.66,.74],hor=[.80,.80,.82],fog=.010)),
    (f'fuyu-{k}',S([-.4,1.05,2.8],[-.4,1.15,-5],5.8,[K(c,.9,-4.7,2.9,1,21,.3)],**FU),{})]
L=[x for x in L if not os.path.exists(f'/home/claude/w/mj/raw/{x[0]}.png')]
async def main():
    n,N=int(sys.argv[1]),int(sys.argv[2]); q=L[n::N]; print(len(q),flush=True)
    async with async_playwright() as pw:
        b=await pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); p=await b.new_page(viewport={'width':844,'height':390}); p.set_default_timeout(600000); p.on('pageerror',lambda e:print('ERR',str(e)[:300]))
        await p.goto('http://localhost:5175/?scene=予想'); await p.wait_for_selector('body[data-scene]',state='attached'); await p.evaluate("import('/tools/_perf.ts')"); await p.evaluate("async()=>{const S=await __perf.race('r055');S.seek(3);S.step(16);S.close()}")
        for n,o,l in q: open(f'/home/claude/w/mj/raw/{n}.png','wb').write(base64.b64decode(await p.evaluate("([o,l])=>__uma(o,l,o.month||4)",[o,l]))); print(n,flush=True)
        await b.close(); print('OWARI')
asyncio.run(main())
