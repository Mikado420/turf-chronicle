import base64,time,sys,os,subprocess,math
from playwright.sync_api import sync_playwright as PW
from clips2 import K2
mode=sys.argv[1];only=sys.argv[2].split(',') if len(sys.argv)>2 else list(K2)
lerp=lambda a,b,t:[lerp(x,y,t) for x,y in zip(a,b)] if isinstance(a,list) else a+(b-a)*t
OV={'3':dict(name='メジロブライト')}
v=subprocess.Popen(['node','node_modules/vite/bin/vite.js','--config','vite.config.mjs'],stdout=open('/tmp/vite.log','w'),stderr=subprocess.STDOUT);time.sleep(4);T0=time.time()
def cam(k,t,i):
    n,sp,rc,tm,hs,c0,c1,hh=K2[k];q={a:(c0[a] if a in('h','free') else lerp(c0[a],c1[a],t)) for a in c0}
    if hh:
        w=q['w']*.007;q['at']=[q['at'][0]+w*(math.sin(i*.21)+.5*math.sin(i*.53+1)),q['at'][1]+w*.8*(math.sin(i*.27+2)+.5*math.sin(i*.61)),q['at'][2]]
    return q
try:
  with PW() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page(viewport={'width':900,'height':500});g.on('pageerror',lambda e:print('ERR',e))
    g.goto('http://localhost:5199/');g.wait_for_function('window.ready',timeout=120000)
    for k in only:
        n,sp,rc,tm,hs,c0,c1,hh=K2[k];d=f'fr/{k}';os.makedirs(d,exist_ok=True)
        if mode=='film' and len(os.listdir(d))>=n:continue
        gate=hs is None
        if gate:hs=[[2500,1.6+i*1.15,.1] for i in range(12)]
        g.evaluate('o=>{window.acc=0;setup(o)}',dict(race=rc,time=tm,hs=hs,rel=1,ov=OV))
        if gate:g.evaluate('()=>{go(1/30,null,3,"gate");window.acc=9}')
        else:g.evaluate('c=>go(1/30,c,4)',cam(k,0,0))
        if mode!='film':
            m=n//2;g.evaluate('([d,c])=>go(d,c,1)',[sp/30*m,None if gate else cam(k,.5,m)]) if not gate else [g.evaluate('()=>go(1/30,null,1,"gate")') for _ in range(m)]
        for i in (range(n) if mode=='film' else [n//2]):
            u=g.evaluate('([d,c,s])=>go(d,c,1,s)',[sp/30,None if gate else cam(k,i/(n-1),i),'gate' if gate else 'win']);open(f'{d}/{i:03d}.jpg' if mode=='film' else f'/tmp/t_{k}.jpg','wb').write(base64.b64decode(u.split(',')[1]))
        print(k,n,round(time.time()-T0),flush=True)
    b.close()
finally:v.terminate()
if mode!='film':
    import cv2,numpy as np
    I=[]
    for k in only:m=cv2.resize(cv2.imread(f'/tmp/t_{k}.jpg'),(480,222));cv2.putText(m,k,(8,26),0,.8,(255,255,255),2);I.append(m)
    while len(I)%3:I.append(I[0]*0)
    cv2.imwrite('/tmp/sheet.jpg',np.vstack([np.hstack(I[i:i+3]) for i in range(0,len(I),3)]))
