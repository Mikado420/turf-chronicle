# 本番：1つの演出につき、場所だけ・主役に寄る・最後の場面の3枚と、主役の形（毛色を変えるための型）
import os; from sc4 import *; import sc2,sc4
SEL=dict(a1='a1_1',a3='a3_2',a4='a4_3',a7='a7_1',a9='a9_2',a10='a10_2',a12='a12_2',a17='a17_1',a20='a20_1',a22='a22_2',a23='a23_1',a24='a24_1',a25='a25_3',a26='a26_3',b5='b5_3',b6='b6_1',b8='b8_1',b19='b19_1',b24='b24_1')
JIB=dict(a1=1,a3=1,a4=0,a6=1,a7=0,a9=0,a10=1,a12=0,a17=1,a22=0,a24=1,a25=1,a26=0,b1=0,b2=0,b3=0,b5=1,b6=1,b8=0,b10=0,b11=0,b18=0,b19=1,b24=0)
FAST=os.environ.get('FAST'); DO=os.environ.get('DO','123k') # 描く場面。k=型も
KESU=dict(a7=('mabo','kehi','hi'),b11=('shi','tobi'),b24=('tobi','shibuki','hamon','shizuku','hane','shi')) # 場面1で消す物の材質
YORI=dict(b8=1.12,a20=1.15,a23=1.3,a2=1.2,a7=1.22,a9=1.18,a12=1.22,a17=1.2) # 場面2の寄り方（ほかは1.34）
def yoseru(u,v,s,u2=.5,v2=.5):
    """同じ場所から、画面の (u,v) が (u2,v2) に来るように s 倍に寄る"""
    c=bpy.context.scene.camera.data; A=780/1688; sx,sy=c.shift_x,c.shift_y; c.lens*=s; c.shift_x=(u-.5+sx)*s-(u2-.5); c.shift_y=((.5-v)*A+sy)*s-(.5-v2)*A
def kata(n):
    """主役だけを白く、ほかを黒く描く"""
    S=bpy.context.scene; W=D.materials.new('kw'); K=D.materials.new('kk')
    for m,c in((W,1),(K,0)): m.use_nodes=True; m.node_tree.nodes.clear(); e=N(m,'Emission'); e.inputs[0].default_value=(c,c,c,1); L(m,e.outputs[0],N(m,'OutputMaterial').inputs[0])
    me=set(sc2.OBU[JI[0]]); bk=[]; IR={}; MOTO={}
    def iro(m): # 同じ材質の、光を抜いた元の色だけを出す
        if m is None: return K
        if m.name not in IR:
            c=m.copy(); nt=c.node_tree; b=next((q for q in nt.nodes if q.type=='BSDF_PRINCIPLED'),None); e=nt.nodes.new('ShaderNodeEmission'); g=nt.nodes.new('ShaderNodeGamma'); g.inputs[1].default_value=1/2.2; nt.links.new(g.outputs[0],e.inputs[0]); i=b and b.inputs['Base Color']
            if i is None: pass
            elif i.is_linked: nt.links.new(i.links[0].from_socket,g.inputs[0])
            else: g.inputs[0].default_value=i.default_value
            for o in [q for q in nt.nodes if q.type=='OUTPUT_MATERIAL']:
                [nt.links.remove(l) for p in o.inputs for l in list(p.links)]; nt.links.new(e.outputs[0],o.inputs[0])
            IR[m.name]=c
        return IR[m.name]
    for o in D.objects:
        if not hasattr(o.data,'materials'): continue
        vol=o.name.startswith('fog') or any(m and m.node_tree and any(q.type in('VOLUME_PRINCIPLED','VOLUME_SCATTER') for q in m.node_tree.nodes) for m in o.data.materials); bk.append((o,MOTO.setdefault(o.data.as_pointer(),[m for m in o.data.materials]),o.hide_render)); # 同じ形を使い回す物（木など）は、はじめの材質を1度だけ覚える
        if vol: o.hide_render=True; continue
        for i in range(len(o.data.materials)): o.data.materials[i]=W if o in me else K
        if not len(o.data.materials): o.data.materials.append(W if o in me else K)
    bg=[q for q in S.world.node_tree.nodes if q.type=='BACKGROUND']; st=[q.inputs[1].default_value for q in bg]; lk=[(l.from_socket,l.to_socket) for q in bg for l in q.inputs[1].links]; [S.world.node_tree.links.remove(l) for q in bg for l in list(q.inputs[1].links)]; [setattr(q.inputs[1],'default_value',0) for q in bg]
    v=S.view_settings; z=(v.view_transform,v.look,v.exposure,S.cycles.samples,S.cycles.use_denoising); v.view_transform='Raw'; v.look='None'; v.exposure=0; S.cycles.samples=12; S.cycles.use_denoising=False; S.render.filepath=W3+f'm/{n}.png'; bpy.ops.render.render(write_still=True)
    for o,ms,h in bk:
        if o in me:
            for i,m in enumerate(ms): o.data.materials[i]=iro(m)
    S.cycles.samples=24; S.render.filepath=W3+f'm/{n}-iro.png'; bpy.ops.render.render(write_still=True)
    v.view_transform,v.look,v.exposure,S.cycles.samples,S.cycles.use_denoising=z
    for o,ms,h in bk:
        o.hide_render=h
        for i,m in enumerate(ms): o.data.materials[i]=m
        if not ms: o.data.materials.clear()
    [setattr(q.inputs[1],'default_value',a) for q,a in zip(bg,st)]; [S.world.node_tree.links.new(a,b) for a,b in lk]
def go(k):
    t=time.time(); n=SEL.get(k,k); S=None
    lib.KE_=1.; R.seed(7); UM.clear(); HO.clear(); OB.clear(); FU.clear(); sc2.OBU.clear(); sc2.JI[0]=JIB.get(k); globals()['JI']=sc2.JI; reset(); g=V[n]() if n in V else getattr(sc2,k)(); S=bpy.context.scene
    fit=g.pop('fit',FIT.get(k)); me=g.pop('me',ME.get(k)); me=(.27,me[1]) if k=='b8' else me; w=awase([UM[i] for i in fit[0]],fit[1]) if fit and fit[1] else ''; g.pop('ato',lambda:0)(); me and akarusa([UM[i] for i in me[1]],me[0],n)
    k in('b19','a22','b24') and [(setattr(q.inputs['Roughness'],'default_value',.75),setattr(q.inputs['Specular IOR Level'],'default_value',.03)) for m in D.materials if m.name.split('.')[0]=='ke' for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED']
    if k not in('a2','b2','b7','b11','b18'):
        sp=(0,.06,.75) if k in('a17','b8') else (0,.38,.44)
        for m in D.materials:
            if m.name.split('.')[0] in(('uma','sanke','ke') if k in('a17','b8') else ('uma','sanke')):
                for q in m.node_tree.nodes:
                    if q.type=='BSDF_PRINCIPLED':
                        for v,x in zip(('Sheen Weight','Specular IOR Level','Roughness'),sp):
                            if not q.inputs[v].is_linked: q.inputs[v].default_value=x
    for m in D.materials: m.cycles.emission_sampling='NONE'
    post=g.pop('post',None); t1=time.time(); ji=JIB.get(k); z=S.cycles.samples; c=S.camera.data; c0=(c.lens,c.shift_x,c.shift_y)
    def egaku(no,pct,smp,**q):
        S.render.resolution_percentage=pct; S.cycles.samples=min(z,smp)
        if str(no) not in DO: return
        dasu(f'{k}-{no}'); post and no==3 and atode(f'{k}-{no}',post); glow(f'{k}-{no}',**{**g,**q})
    if UM: x,y=waku([UM[ji if ji is not None else dict(a23=1).get(k,0)]]); u,v=float(x.min()+x.max())/2,float(y.min()+y.max())/2
    else: u,v=.5,.5
    P3,S3,P1,S1=(36,6,26,4) if FAST else (72,16,50,8)
    egaku(3,P3,S3); ji is not None and 'k' in DO and kata(f'{k}-3')
    s2=YORI.get(k,1.34); h=.5/s2; yoseru(max(h,min(1-h,u)),max(.52/s2,min(1-.48/s2,v)),s2,.5,.52); d0=c.dof.use_dof; c.dof.use_dof=d0 and k!='a12'; egaku(2,P1,S1,exp=.74,sat=.82); ji is not None and ('2' in DO or 'k' in DO) and kata(f'{k}-2'); c.dof.use_dof=d0
    c.lens,c.shift_x,c.shift_y=c0; s=-1 if u>.5 else 1
    if UM: [setattr(o,'hide_render',True) for o in OB]; [setattr(o,'hide_render',True) for o in D.objects if o.name.split('.')[0] in('me','hl','hitomi3','hitomi','mek','tobi','hibana')]
    [setattr(o,'hide_render',True) for o in D.objects if any(m and m.name.split('.')[0] in KESU.get(k,('mabo',)) for m in getattr(o.data,'materials',[]) or [])]
    if k=='b24': print('ざいしつ',sorted({m.name.split('.')[0]+'/'+o.name.split('.')[0] for o in D.objects if not o.hide_render for m in (getattr(o.data,'materials',None) or []) if m})); [setattr(o,'hide_render',True) for o in D.objects if re.match(r'tobi|shibuki|hane|hamon|shizuku|wa\b|tama|awa',o.name)]
    yoseru(.5+s*.10 if UM else .42,.44,1.26); egaku(1,P1,S1,exp=.66,sat=.74); print(k,w,'組む',round(t1-t),'描く',round(time.time()-t1),flush=True)
if __name__=='__main__':
    os.makedirs(W3+'m',exist_ok=True)
    for k in sys.argv[1:]:
        try: go(k)
        except Exception: import traceback; print(k,'ERR',traceback.format_exc()[-700:],flush=True)
