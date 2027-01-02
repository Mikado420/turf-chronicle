# 若駒の演出の絵を Blender（Cycles）で描くための部品。座標はゲームの3D（x右 y上 z手前）で書き、ここで Blender の向きに直す
import bpy,bmesh,json,math,os,random,base64,numpy as np
from mathutils import Vector,Matrix,noise
A='/home/claude/turf-chronicle/src/race3d/assets/'; W3='/home/claude/w/b3/'
D=bpy.data; V3=lambda x,y,z:(x,-z,y)
def srgb(h): c=[int(h[i:i+2],16)/255 for i in(1,3,5)]; return tuple((v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v in c)+(1,)
def col(c): return srgb(c) if isinstance(c,str) else tuple(c)+((1,) if len(c)==3 else ())
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.render.resolution_x,s.render.resolution_y=1688,780; s.cycles.samples=int(os.environ.get('SMP',72)); s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'; s.cycles.max_bounces=6; s.cycles.transparent_max_bounces=24; s.cycles.volume_bounces=0; s.cycles.caustics_reflective=s.cycles.caustics_refractive=False; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.render.image_settings.file_format='PNG'; s.cycles.sample_clamp_indirect=6; s.render.film_transparent=False
    if os.environ.get('PCT'): s.render.resolution_percentage=int(os.environ['PCT'])
    return s
# ---- 材質
def mat(name,c=(.5,.5,.5),ro=.6,**k):
    m=D.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=col(c); b.inputs['Roughness'].default_value=ro
    for a,v in k.items():
        n={'metal':'Metallic','spec':'Specular IOR Level','coat':'Coat Weight','sheen':'Sheen Weight','sss':'Subsurface Weight','trans':'Transmission Weight','alpha':'Alpha','ior':'IOR','em':'Emission Strength','ec':'Emission Color','coatr':'Coat Roughness','sheenr':'Sheen Roughness'}[a]; b.inputs[n].default_value=col(v) if a=='ec' else v
    return m
def N(m,t,**k):
    n=m.node_tree.nodes.new('ShaderNode'+t)
    for a,v in k.items():
        if a.startswith('i_'): n.inputs[int(a[2:]) if a[2:].isdigit() else a[2:].replace('_',' ')].default_value=v
        else: setattr(n,a,v)
    return n
def L(m,a,b): m.node_tree.links.new(a,b)
B_=lambda m:m.node_tree.nodes['Principled BSDF']
def mura(m,scale,c0,c1,detail=6,coord='Object',lo=.35,hi=.65,bump=0,bs=None,dist=.02):
    """むらのある色と、細かい凹凸"""
    t=N(m,'TexCoord'); n=N(m,'TexNoise',i_Scale=scale,i_Detail=detail); r=N(m,'ValToRGB'); r.color_ramp.elements[0].position=lo; r.color_ramp.elements[1].position=hi; r.color_ramp.elements[0].color=col(c0); r.color_ramp.elements[1].color=col(c1); L(m,t.outputs[coord],n.inputs['Vector']); L(m,n.outputs[0],r.inputs[0]); L(m,r.outputs[0],B_(m).inputs['Base Color'])
    if bump: q=N(m,'TexNoise',i_Scale=bs or scale*4,i_Detail=8); L(m,t.outputs[coord],q.inputs['Vector']); b=N(m,'Bump',i_Strength=bump,i_Distance=dist); L(m,q.outputs[0],b.inputs['Height']); L(m,b.outputs[0],B_(m).inputs['Normal'])
    return m
def obj(name,me,m=None,loc=(0,0,0)):
    o=D.objects.new(name,me); bpy.context.scene.collection.objects.link(o); o.location=V3(*loc)
    if m: me.materials.append(m)
    return o
def mesh(name,v,f,m=None,smooth=True,uv=None):
    me=D.meshes.new(name); me.from_pydata([V3(*p) for p in v],[],f); me.update(); o=obj(name,me,m)
    if smooth: me.shade_smooth()
    return o
def box(x0,x1,y0,y1,z0,z1,m,bev=.01,name='box'):
    o=mesh(name,[(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,False)
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=2
    return o
def tube(P,r,m,name='tube',res=8):
    """折れ線に沿った管。r は数か、点ごとの太さ"""
    c=D.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=res//2; c.use_fill_caps=True; s=c.splines.new('NURBS' if len(P)>3 else 'POLY'); s.points.add(len(P)-1); R=r if hasattr(r,'__len__') else [r]*len(P)
    for p,q,w in zip(s.points,P,R): p.co=V3(*q)+(1,); p.radius=w
    if len(P)>3: s.use_endpoint_u=True; s.order_u=4
    return obj(name,c,m)
def lathe(P,m,seg=48,loc=(0,0,0),name='lathe'):
    v=[(r*math.cos(a),y,r*math.sin(a)) for r,y in P for a in [2*math.pi*i/seg for i in range(seg)]]; n=len(P); f=[(i*seg+j,(i+1)*seg+j,(i+1)*seg+(j+1)%seg,i*seg+(j+1)%seg) for i in range(n-1) for j in range(seg)]; o=mesh(name,v,f,m); o.location=V3(*loc); return o
# ---- カメラ・光・空
def cam(ps,at,w,dof=None,fst=2.8,asp=1688/780,up=.055):
    c=D.cameras.new('c'); o=D.objects.new('c',c); bpy.context.scene.collection.objects.link(o); p,a=Vector(V3(*ps)),Vector(V3(*at)); d=(a-p).length; o.location=p; o.rotation_euler=(a-p).to_track_quat('-Z','Y').to_euler(); c.sensor_width=36; c.lens=36*d/w; c.shift_y=-up; c.clip_end=9000; c.clip_start=.02; bpy.context.scene.camera=o
    if dof: c.dof.use_dof=True; c.dof.focus_distance=(Vector(V3(*dof))-p).length; c.dof.aperture_fstop=fst
    return o
def sun(d,e,c=(1,.9,.75),ang=1.,name='sun'):
    """d=光の来るほうの向き（ゲームの座標）"""
    l=D.lights.new(name,'SUN'); l.energy=e; l.color=c[:3]; l.angle=math.radians(ang); o=D.objects.new(name,l); bpy.context.scene.collection.objects.link(o); o.rotation_euler=Vector(V3(*d)).to_track_quat('Z','Y').to_euler(); return o
def lamp(p,e,c=(1,.7,.4),r=.08,name='lamp'):
    l=D.lights.new(name,'POINT'); l.energy=e; l.color=c[:3]; l.shadow_soft_size=r; o=D.objects.new(name,l); bpy.context.scene.collection.objects.link(o); o.location=V3(*p); return o
def area(p,at,e,c,w,h=None,name='area'):
    l=D.lights.new(name,'AREA'); l.energy=e; l.color=c[:3]; l.shape='RECTANGLE'; l.size=w; l.size_y=h or w; o=D.objects.new(name,l); bpy.context.scene.collection.objects.link(o); o.location=V3(*p); o.rotation_euler=(Vector(V3(*at))-o.location).to_track_quat('-Z','Y').to_euler(); o.visible_glossy=False; o.visible_camera=False; return o
def world(stops,strength=1.,stars=0,img=None,haze=None):
    """空の色。stops=[(高さ -1..1, 色)]。stars=星の明るさ"""
    w=D.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; m=w; t=w.node_tree; bg=t.nodes['Background']; tc=t.nodes.new('ShaderNodeTexCoord'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sp.inputs[0]); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; t.links.new(sp.outputs[2],mr.inputs[0]); r=t.nodes.new('ShaderNodeValToRGB'); t.links.new(mr.outputs[0],r.inputs[0]); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for q,(h,c) in zip(e,stops): q.position=(h+1)/2; q.color=col(c)
    out=r.outputs[0]
    if stars:
        for sc,th,k in((420,.08,1.),(190,.05,2.2),(70,.022,6.)):
            vo=t.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=sc; t.links.new(tc.outputs['Generated'],vo.inputs['Vector']); a=t.nodes.new('ShaderNodeMapRange'); a.inputs[1].default_value=th; a.inputs[2].default_value=0; t.links.new(vo.outputs['Distance'],a.inputs[0]); wn=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(vo.outputs['Color'],wn.inputs[0]); pw=t.nodes.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=5; t.links.new(wn.outputs[0],pw.inputs[0]); mu=t.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; t.links.new(a.outputs[0],mu.inputs[0]); t.links.new(pw.outputs[0],mu.inputs[1]); m2=t.nodes.new('ShaderNodeMath'); m2.operation='MULTIPLY'; m2.inputs[1].default_value=k*stars; t.links.new(mu.outputs[0],m2.inputs[0]); ad=t.nodes.new('ShaderNodeMix'); ad.data_type='RGBA'; ad.blend_type='ADD'; ad.inputs[0].default_value=1; t.links.new(out,ad.inputs[6]); t.links.new(m2.outputs[0],ad.inputs[7]); out=ad.outputs[2]
    t.links.new(out,bg.inputs[0]); bg.inputs[1].default_value=strength; w['out']=1; return w
def kumo(w,c,c2,sc=.9,lo=.48,hi=.72,seed=0,k=1.,st=(1,2.2)):
    """空に雲を足す。c=明るい所、c2=陰"""
    t=w.node_tree; bg=t.nodes['Background']; src=bg.inputs[0].links[0].from_socket; n=lambda a,**q:[x:=t.nodes.new('ShaderNode'+a),[setattr(x,i,v) for i,v in q.items()]][0]; tc=n('TexCoord'); sp=n('SeparateXYZ'); t.links.new(tc.outputs['Generated'],sp.inputs[0]); z=n('Math',operation='MAXIMUM'); z.inputs[1].default_value=.02; t.links.new(sp.outputs[2],z.inputs[0]); z2=n('Math',operation='ADD'); z2.inputs[1].default_value=.10; t.links.new(z.outputs[0],z2.inputs[0]); cm=n('CombineXYZ'); 
    for i in(0,1): d=n('Math',operation='DIVIDE'); t.links.new(sp.outputs[i],d.inputs[0]); t.links.new(z2.outputs[0],d.inputs[1]); t.links.new(d.outputs[0],cm.inputs[i])
    cm.inputs[2].default_value=seed; mp=n('Mapping'); mp.inputs['Scale'].default_value=(st[0],st[1],1); t.links.new(cm.outputs[0],mp.inputs[0]); a=n('TexNoise'); a.inputs['Scale'].default_value=sc; a.inputs['Detail'].default_value=9; a.inputs['Roughness'].default_value=.58; a.inputs['Distortion'].default_value=.35; t.links.new(mp.outputs[0],a.inputs['Vector']); m=n('MapRange',interpolation_type='SMOOTHSTEP'); m.inputs[1].default_value=lo; m.inputs[2].default_value=hi; m.inputs[4].default_value=k; t.links.new(a.outputs[0],m.inputs[0]); fa=n('MapRange'); fa.inputs[1].default_value=-.01; fa.inputs[2].default_value=.10; t.links.new(sp.outputs[2],fa.inputs[0]); mu=n('Math',operation='MULTIPLY'); t.links.new(m.outputs[0],mu.inputs[0]); t.links.new(fa.outputs[0],mu.inputs[1]); mp2=n('Mapping'); mp2.inputs['Scale'].default_value=(st[0],st[1],1); mp2.inputs['Location'].default_value=(.10,.14,0); t.links.new(cm.outputs[0],mp2.inputs[0]); b=n('TexNoise'); [b.inputs[i].__setattr__('default_value',a.inputs[i].default_value) for i in('Scale','Detail','Roughness','Distortion')]; t.links.new(mp2.outputs[0],b.inputs['Vector']); su=n('Math',operation='SUBTRACT'); t.links.new(a.outputs[0],su.inputs[0]); t.links.new(b.outputs[0],su.inputs[1]); mr=n('MapRange'); mr.inputs[1].default_value=-.10; mr.inputs[2].default_value=.12; t.links.new(su.outputs[0],mr.inputs[0]); cc=n('Mix',data_type='RGBA'); cc.inputs[6].default_value=col(c2); cc.inputs[7].default_value=col(c); t.links.new(mr.outputs[0],cc.inputs[0]); x=n('Mix',data_type='RGBA'); t.links.new(mu.outputs[0],x.inputs[0]); t.links.new(src,x.inputs[6]); t.links.new(cc.outputs[2],x.inputs[7]); t.links.new(x.outputs[2],bg.inputs[0]); return w
def hi(w,d,c=(1,.8,.5),k=30.,big=.5,sz=.9995):
    """空に太陽と、まわりの光"""
    t=w.node_tree; bg=t.nodes['Background']; src=bg.inputs[0].links[0].from_socket; tc=t.nodes.new('ShaderNodeTexCoord'); v=t.nodes.new('ShaderNodeVectorMath'); v.operation='DOT_PRODUCT'; v.inputs[1].default_value=Vector(V3(*d)).normalized(); nz=t.nodes.new('ShaderNodeVectorMath'); nz.operation='NORMALIZE'; t.links.new(tc.outputs['Generated'],nz.inputs[0]); t.links.new(nz.outputs[0],v.inputs[0]); out=src
    for lo,hi_,p,kk in((sz,sz+(1-sz)*.35,1,k),(.965,1,4,big*3),(.60,1,3,big)):
        m=t.nodes.new('ShaderNodeMapRange'); m.inputs[1].default_value=lo; m.inputs[2].default_value=hi_; t.links.new(v.outputs['Value'],m.inputs[0]); q=t.nodes.new('ShaderNodeMath'); q.operation='POWER'; q.inputs[1].default_value=p; t.links.new(m.outputs[0],q.inputs[0]); e=t.nodes.new('ShaderNodeVectorMath'); e.operation='SCALE'; e.inputs[0].default_value=tuple(x*kk for x in c[:3]); t.links.new(q.outputs[0],e.inputs['Scale']); a=t.nodes.new('ShaderNodeMix'); a.data_type='RGBA'; a.blend_type='ADD'; a.inputs[0].default_value=1; t.links.new(out,a.inputs[6]); t.links.new(e.outputs[0],a.inputs[7]); out=a.outputs[2]
    t.links.new(out,bg.inputs[0]); return w
def sora_e(path,strength=1.):
    """空を、正距円筒の絵で張る"""
    w=D.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=D.images.load(path); e.image.colorspace_settings.name='Linear Rec.709'; t.links.new(e.outputs[0],t.nodes['Background'].inputs[0]); t.nodes['Background'].inputs[1].default_value=strength; return w
def kiri(dens,c=(1,1,1),h=None,an=.3,name='fog',bx=(-60,60,0,12,-120,10)):
    """霧。h を渡すと、上ほど薄い"""
    m=D.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); v=t.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Color'].default_value=col(c); v.inputs['Density'].default_value=dens; v.inputs['Anisotropy'].default_value=an; t.links.new(v.outputs[0],o.inputs[1])
    if h:
        g=t.nodes.new('ShaderNodeNewGeometry'); s=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'],s.inputs[0]); q=t.nodes.new('ShaderNodeMapRange'); q.inputs[1].default_value=0; q.inputs[2].default_value=h; q.inputs[3].default_value=dens; q.inputs[4].default_value=0; n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.45; n.inputs['Detail'].default_value=4; t.links.new(g.outputs['Position'],n.inputs['Vector']); r=t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.35; r.inputs[2].default_value=.7; r.inputs[3].default_value=.25; r.inputs[4].default_value=1.6; t.links.new(n.outputs[0],r.inputs[0]); k=t.nodes.new('ShaderNodeMath'); k.operation='MULTIPLY'; t.links.new(s.outputs[2],q.inputs[0]); t.links.new(q.outputs[0],k.inputs[0]); t.links.new(r.outputs[0],k.inputs[1]); t.links.new(k.outputs[0],v.inputs['Density'])
    b=box(*bx,m,0,name); bpy.context.scene.cycles.volume_step_rate=3; return b
# ---- 馬
J=json.load(open(A+'horse-model.json')); BUF=base64.b64decode(J['b64']); BN=[b[0] for b in J['bones']]; BI={n:i for i,n in enumerate(BN)}
def arr(k):
    q=J['meshes'][k]; n=q['n']; g=lambda t,o,c:np.frombuffer(BUF,t,n*c,o).reshape(n,c).astype(np.float64); return dict(p=g('<i2',q['p'],4)[:,:3]/32767*2.5,uv=g('<u2',q['uv'],2)/65535,a=g('u1',q['a'],4)/255,si=np.frombuffer(BUF,'u1',n*4,q['si']).reshape(n,4).astype(int),sw=g('u1',q['sw'],4)/255,f=np.frombuffer(BUF,'<u2',q['t']*3,q['f']).reshape(-1,3).astype(int))
MS={k:arr(k) for k in('body0','hair0','gear0','jock0')}
CC=['鹿毛','黒鹿毛','青鹿毛','青毛','栗毛','栃栗毛','芦毛','白毛']; _J={}
def _yomu(n):
    if n not in _J: _J[n]=json.load(open(W3+f'h/{n}.json'))
    return _J[n]
def hone(name,i): 
    if isinstance(name,tuple):
        a,g,k,x,z,yaw,c=name; q=next(q for q in _yomu(f'p_{a}{g}')['h'] if q['i']==k); a2={'R':'A'}.get(a,a); pal=np.array(next(q for q in _yomu(f'c_{a2}')['h'] if q['i']==CC.index(c))['pal']).reshape(12,4).copy(); pal[7:11]=np.array(q['pal']).reshape(12,4)[7:11]; 
        if a=='R': pal[7:9]=[list(col(SILK[i%4][0])[:3])+[0],list(col(SILK[i%4][1])[:3])+[0]]; pal[9][:3]=col(SILK[i%4][2])[:3]
        pal[9][3]=np.array(next(q for q in _yomu(f'c_{a2}')['h'] if q['i']==CC.index(c))['pal']).reshape(12,4)[9][3] if a!='R' else 0
        B=np.array(q['bt']).reshape(-1,3,4).copy(); B[:,2,3]+=1705; t=math.radians(yaw); Q=np.array([[math.cos(t),0,math.sin(t)],[0,1,0],[-math.sin(t),0,math.cos(t)]]); B[:,:,:3]=Q@B[:,:,:3]; B[:,:,3]=B[:,:,3]@Q.T+np.array([x,0,z]); return B,pal,dict(v=0 if g=='s' else 1.6 if g=='w' else 15,i=i)
    return hone0(name,i)
SILK=[('#1f4fc4','#f4f4f4','#f4f4f4'),('#c8343c','#f2cb1d','#d8303a'),('#2c7a4b','#f4f4f4','#1f4fc4'),('#f2cb1d','#151515','#f2cb1d')]
def atama(name,x=1.25,y=1.75,z=0,i=0,mage=(),mv=(0,0,0)):
    """頭の上の点が、いまどこにあるか（1.40,1.515 口、1.215,1.855 額、1.19,1.79,±.095 目）"""
    B,_,_=hone(name,i); B=B.copy(); [mageru(B,*q) for q in mage]; M=B[BI['head']]; return M[:,:3]@np.array([x,y,z])+M[:,3]+np.array(mv)
def hone0(name,i): 
    j=json.load(open(W3+f'h/{name}.json')); q=next(x for x in j['h'] if x['i']==i); o=next(x for x in j['o']['horses'] if x['i']==i); B=np.array(q['bt']).reshape(-1,3,4).copy(); B[:,2,3]+=1700; return B,np.array(q['pal']).reshape(12,4),o
KIDS={n:[b[0] for b in J['bones'] if b[1]==i] for i,n in enumerate(BN)}
def sue(n): return [n]+[y for x in KIDS[n] for y in sue(x)]
def mageru(B,n,deg,yaw=0,side=None):
    """関節 n から先を、体の向きに対して上下に deg 度・左右に yaw 度まげる（下がプラス）"""
    p=J['bones'][BI[n]][2]; M=B[BI[n]]; c=M[:,:3]@np.array(p)+M[:,3]; R0=M[:,:3]; ax=R0[:,2]/np.linalg.norm(R0[:,2]); up=np.array([0,1,0.]); Q=np.array(Matrix.Rotation(math.radians(-deg),3,Vector(ax)))@np.eye(3); Q=np.array(Matrix.Rotation(math.radians(yaw),3,Vector(up)))@Q
    for m in sue(n): i=BI[m]; B[i,:,:3]=Q@B[i,:,:3]; B[i,:,3]=Q@(B[i,:,3]-c)+c
    return B
def skin(m,B): P=np.c_[m['p'],np.ones(len(m['p']))]; M=(B[m['si']]*m['sw'][:,:,None,None]).sum(1); return np.einsum('nij,nj->ni',M,P)
from PIL import Image as PI
T2=np.asarray(PI.open(A+'t2.webp').convert('RGB')).astype(np.float64)/255; T1=np.asarray(PI.open(A+'t1.webp').convert('RGB')).astype(np.float64)/255
def samp(T,uv): h,w=T.shape[:2]; x,y=np.clip(uv[:,0]*w-.5,0,w-1.001),np.clip(uv[:,1]*h-.5,0,h-1.001); i,j=x.astype(int),y.astype(int); a,b=(x-i)[:,None],(y-j)[:,None]; i1,j1=np.minimum(i+1,w-1),np.minimum(j+1,h-1); return (T[j,i]*(1-a)+T[j,i1]*a)*(1-b)+(T[j1,i]*(1-a)+T[j1,i1]*a)*b
SM=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def noi(P,s,seed=0): return np.array([noise.noise(Vector((p[0]*s+seed,p[1]*s,p[2]*s))) for p in P])*.5+.5
def iro(R,uv,pal,sh=None,seed=0):
    """毛色の計算（ゲームの horses.js の coat と同じ考え方）。R=もとの体での位置"""
    k=samp(T2,uv); a,b,m,q,s=pal[0],pal[1],pal[2],pal[3],pal[4]; n1,n2,n3=noi(R,7,seed),noi(R*np.array([1,4,1]),9,seed+5),noi(R,16,seed+9); w=np.clip(k[:,1]*b[3]+(n1-.5)*.35*b[3],0,1)[:,None]; c=a[:3]*(1-w)+b[:3]*w; c=c*(1+(n2-.5)*.30)[:,None]; dp=(SM(.52,.66,n3)*q[2]*SM(.7,1.1,R[:,1]))[:,None]; c=c*(1-dp)+(c*1.55+.03)*dp; lg=1-SM(.55,.95,R[:,1]); d=np.clip(k[:,0]*m[3]+lg*q[2]*.35,0,1)[:,None]; c=c*(1-d)+m[:3]*d
    sh=sh or {}; az=np.abs(R[:,2]); e=R[:,:2]-[1.115,1.955]; S=(e@[.6428,-.7660])/1.055; Hh=(e@[.7660,.6428])/1.055; st=sh.get('star',0); sp_=sh.get('stripe',0); v_=seed*2.3+.7; es=(S-.135)/(.032*max(st,1)*np.where((S>.135)&(sp_>0),3.1,1.2)); az=np.abs(R[:,2]-.007*math.sin(v_*3)-.007*np.sin(S*10+v_*5)*SM(.16,.3,S)); me_=1+.26*np.sin(S*15+v_*7)+.16*np.sin(S*34+v_*3); wd=np.maximum(max(st,0)*np.clip(1-es*es,0,None)**.7*.031*(.78 if sp_>0 else 1)*(1+.12*np.sin(S*60+v_*9)),me_*np.maximum(sp_*SM(.07,.19,S)*np.sqrt(1-SM(.40,.55,S)),sh.get('hana',0)*SM(.32,.45,S)*np.sqrt(1-SM(.5,.6,S)))); W_=np.array([.46,.435,.40]); f=(R[:,0]>1)&(Hh>.015)
    t=SM(-.005,.005,wd-az+(n1-.5)*.012)*f*(wd>.004)
    if st<0: RR=-.036*st; p=np.c_[S-.135,R[:,2]]; t=np.maximum(t,SM(-.004,.004,RR-np.linalg.norm(p,axis=1))*SM(-.004,.004,np.linalg.norm(p-RR*np.array([-.12,.468]),axis=1)-RR*.9)*f)
    sk=sh.get('socks',[0,0,0,0]); z=np.where(R[:,0]>0,np.where(R[:,2]<0,sk[0],sk[1]),np.where(R[:,2]<0,sk[2],sk[3])); t=np.maximum(t,SM(-.012,.012,z-R[:,1]+(n1-.5)*.03)*(z>.05)*(R[:,1]<.75)); c=c*(1-t[:,None])+W_*t[:,None]
    ao=samp(T1,uv)[:,2]; ao=np.where(R[:,1]>.5,.12+.88*ao**1.7,.45+.55*ao); c=c*ao[:,None]; hf=(SM(.30,.36,k[:,2])*(R[:,1]<.16))[:,None]; c=c*(1-hf)+np.array([.085,.066,.050])*hf; eye=SM(.42,.60,k[:,2])*(R[:,1]>1); return c,eye
def tex(name,arr_,cs='Non-Color'):
    if name in D.images: return D.images[name]
    h,w=arr_.shape[:2]; i=D.images.new(name,w,h,float_buffer=True); i.colorspace_settings.name=cs; i.pixels.foreach_set(np.dstack([arr_[::-1],np.ones((h,w))]).astype(np.float32).ravel()); i.update(); return i
def uma_mat(wet=0,yg=0):
    m=D.materials.new('uma'); m.use_nodes=True; b=B_(m); a=N(m,'VertexColor',layer_name='iro'); n1=T1.copy(); n1[...,1]=1-n1[...,1]; n1[...,2]=1; im=N(m,'TexImage'); im.image=tex('t1n',n1); nm=N(m,'NormalMap',i_Strength=1.05*(1-yg*.5)); L(m,im.outputs[0],nm.inputs[1]); tc=N(m,'TexCoord'); mp=N(m,'Mapping'); mp.inputs['Scale'].default_value=(1,3.2,1); at=N(m,'Attribute',attribute_name='R'); L(m,at.outputs['Vector'],mp.inputs[0]); no=N(m,'TexNoise',i_Scale=95,i_Detail=5); L(m,mp.outputs[0],no.inputs['Vector']); bu=N(m,'Bump',i_Strength=.22,i_Distance=.006); L(m,no.outputs[0],bu.inputs['Height']); L(m,nm.outputs[0],bu.inputs['Normal']); L(m,bu.outputs[0],b.inputs['Normal']); mr=N(m,'MapRange'); mr.inputs[3].default_value=.80; mr.inputs[4].default_value=1.18; L(m,no.outputs[0],mr.inputs[0]); mu=N(m,'Mix',data_type='RGBA',blend_type='MULTIPLY'); mu.inputs[0].default_value=1; L(m,a.outputs[0],mu.inputs[6]); L(m,mr.outputs[0],mu.inputs[7]); L(m,mu.outputs[2],b.inputs['Base Color'])
    i2=N(m,'TexImage'); i2.image=tex('t2',T2); sp=N(m,'SeparateColor'); L(m,i2.outputs[0],sp.inputs[0]); ey=N(m,'MapRange'); ey.inputs[1].default_value=.52; ey.inputs[2].default_value=.66; L(m,sp.outputs[2],ey.inputs[0]); r=N(m,'Mix',data_type='FLOAT'); r.inputs[2].default_value=.62-.30*wet+.1*yg; r.inputs[3].default_value=.04; L(m,ey.outputs[0],r.inputs[0]); L(m,r.outputs[0],b.inputs['Roughness']); b.inputs['Specular IOR Level'].default_value=.22+.25*wet; b.inputs['Sheen Weight'].default_value=.10; b.inputs['Sheen Roughness'].default_value=.4; b.inputs['Coat Weight'].default_value=.3*wet; b.inputs['Coat Roughness'].default_value=.28; return m
def uma(name,i=0,mv=(0,0,0),sh=None,hair=1.,mage=(),sub=2,wet=0,hoko=1,seed=0,tint=None,fur=300000,nabi=None):
    """馬1頭。name=骨のファイル、mv=ずらす量、sh=白い模様、mage=[(関節,度,左右)]"""
    B,pal,o=hone(name,i); B=B.copy()
    for q in mage: mageru(B,*q)
    yg=float(pal[6][3]); m=MS['body0']; P=skin(m,B)+np.array(mv); me=D.meshes.new('uma'); me.from_pydata([V3(*p) for p in P],[],m['f'].tolist()); uv=me.uv_layers.new(name='UVMap'); f=m['f'].ravel(); u=m['uv'][f].copy(); u[:,1]=1-u[:,1]; uv.data.foreach_set('uv',u.ravel()); at=me.attributes.new('R','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',m['p'].ravel()); ob=obj('uma',me); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0006); bm.to_mesh(me); bm.free(); s=ob.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub; s.boundary_smooth='PRESERVE_CORNERS'; dg=bpy.context.evaluated_depsgraph_get(); m2=D.meshes.new_from_object(ob.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); ob.modifiers.clear(); ob.data=m2; n=len(m2.vertices); R=np.zeros(n*3); m2.attributes['R'].data.foreach_get('vector',R); R=R.reshape(-1,3); vi=np.zeros(len(m2.loops),int); m2.loops.foreach_get('vertex_index',vi); lu=np.zeros(len(vi)*2); m2.uv_layers[0].data.foreach_get('uv',lu); lu=lu.reshape(-1,2); q=np.zeros((n,2)); q[vi]=lu; q[:,1]=1-q[:,1]; c,ey=iro(R,q,pal,sh,seed or i*3.1)
    if tint is not None: c=c*np.array(tint)
    c=c*(1-ey[:,None])+np.array([.010,.006,.004])*ey[:,None]; ca=m2.color_attributes.new('iro','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.c_[np.clip(c,0,1),np.ones(n)].ravel()); m2.shade_smooth(); m2.materials.append(uma_mat(wet,yg)); ke(B,pal,mv,hair,seed or i,(min(1,float(o.get('v') or 0)/12) if nabi is None else nabi)); fur and sanke(m2,c,ey,R,B,int(fur),1+.9*yg)
    return ob,B
def ke(B,pal,mv,k,seed,nabi=0):
    """たてがみと尾を、1本ずつの毛の束にする"""
    m=MS['hair0']; P=skin(m,B)+np.array(mv); R=m['p']; cut=float(pal[9][3]) or 1.; r=np.random.default_rng(int(seed*7+3)); V=[];rad=[]; F=m['f']; par=list(range(len(R)))
    def fi(x):
        while par[x]!=x: par[x]=par[par[x]]; x=par[x]
        return x
    for t in F: a=fi(t[0]); par[fi(t[1])]=a; par[fi(t[2])]=a
    G={}
    for v in range(len(R)): G.setdefault(fi(v),[]).append(v)
    for g in G.values():
        g=np.array(g); h=m['a'][g,2]; lv=np.round(h,2); U=np.unique(lv)
        if len(U)<2: continue
        tail=R[g,0].mean()<0; c=(.5+.5*cut) if tail else cut; rows=[(u,g[lv==u]) for u in U]
        if min(len(x[1]) for x in rows)<2: continue
        for _ in range(int((90 if tail else 80)*k)):
            w=r.random(); off=r.normal(size=3)*(.030 if tail else .016); L_=[]; ln=c*(r.uniform(.72,1.05) if tail else r.uniform(.7,1.9)); sd=1 if r.random()<.86 else -1; gv=(0 if tail else r.uniform(.3,1.))*c
            for u,x in rows:
                o_=x[np.argsort(m['uv'][x,0])]; L_.append((u,P[o_[0]]*(1-w)+P[o_[-1]]*w+off*(.25+u)))
            us=np.array([a for a,_ in L_]); Q=np.array([b for _,b in L_]); ts=np.linspace(0,ln,9); C_=np.c_[[np.interp(np.minimum(ts,us[-1]),us,Q[:,j])+np.maximum(ts-us[-1],0)*(Q[-1,j]-Q[0,j])/max(us[-1]-us[0],.1) for j in range(3)]].T; zx=B[BI['neck2']][:,2]/np.linalg.norm(B[BI['neck2']][:,2]); C_=C_+((ts/max(ts[-1],.01))**1.3*gv*.11)[:,None]*zx*sd-((ts/max(ts[-1],.01))**2*gv*.09)[:,None]*np.array([0,1,0])-((ts/max(ts[-1],.01))**1.4*nabi*(.16 if tail else .20)*r.uniform(.6,1.2)*c)[:,None]*(B[BI['spine']][:,0]/np.linalg.norm(B[BI['spine']][:,0])); V.append(C_+np.cumsum(r.normal(size=(9,3)),0)*.0022); rad.append(np.linspace(1,.18,9)*(.0019 if tail else .0016))
    if not V: return
    hc=D.hair_curves.new('ke'); hc.add_curves([9]*len(V)); X=np.concatenate(V); X=np.c_[X[:,0],-X[:,2],X[:,1]]; hc.points.foreach_set('position',X.ravel()); hc.points.foreach_set('radius',np.concatenate(rad)); o=D.objects.new('ke',hc); bpy.context.scene.collection.objects.link(o); mt=D.materials.new('ke'); mt.use_nodes=True; t=mt.node_tree; t.nodes.clear(); out=t.nodes.new('ShaderNodeOutputMaterial'); b=t.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value=tuple(np.clip(pal[6][:3]*1.15,0,1))+(1,); b.inputs['Roughness'].default_value=.38; b.inputs['Specular IOR Level'].default_value=.6; t.links.new(b.outputs[0],out.inputs[0]); hc.materials.append(mt); return o
KE_=1.
def sanke(me,c,ey,R,B,num,ln):
    """体の短い毛。頭から尾へ、上から下へ流れる"""
    n=len(me.loop_triangles) or (me.calc_loop_triangles() or len(me.loop_triangles)); T=np.zeros(n*3,int); me.loop_triangles.foreach_get('vertices',T); T=T.reshape(-1,3); P=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); Nn=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('normal',Nn); Nn=Nn.reshape(-1,3); a,b,d=P[T[:,0]],P[T[:,1]],P[T[:,2]]; ar=np.linalg.norm(np.cross(b-a,d-a),axis=1); hn=((R[T].mean(1)[:,:2]-[1.115,1.955])@np.array([.6428,-.7660])/1.055)*(R[T].mean(1)[:,0]>1.05); ar=ar*np.where(ey[T].max(1)>.05,0,1)*np.where(hn>.36,.12,1)*np.where(R[T].mean(1)[:,1]<.14,0,1); rg=np.random.default_rng(5); t=rg.choice(n,num,p=ar/ar.sum()); u,v=rg.random(num),rg.random(num); k=u+v>1; u[k],v[k]=1-u[k],1-v[k]; w=np.c_[1-u-v,u,v]; I=lambda X:(X[T[t]]*w[:,:,None]).sum(1); p,nn,rr,cc=I(P),I(Nn),I(R),I(c); nn/=np.linalg.norm(nn,axis=1)[:,None]
    M=B[BI['spine']][:,:3]; tA=SM(.82,1.14,rr[:,0]+.05*np.sin(rr[:,1]*23))[:,None]; tL=(1-SM(.72,1.12,rr[:,1]))[:,None]; f=(np.array([-1,-.42,0])*(1-tL)+np.array([-.12,-1,0])*tL)*(1-tA)+np.array([.55,-.75,0])*tA; tA,tL=tA[:,0],tL[:,0]; f=f@M.T; f=np.c_[f[:,0],-f[:,2],f[:,1]]; f-=nn*(f*nn).sum(1)[:,None]; f/=np.linalg.norm(f,axis=1)[:,None]+1e-6; f+=rg.normal(size=f.shape)*.07; l=(.0062*KE_*ln*((1-.25*(1-SM(.45,.95,rr[:,1])))*(1-tA)+.55*tA)*rg.uniform(.6,1.2,num))[:,None]; X=np.stack([p-nn*.0006,p+f*l*.55+nn*l*.10,p+f*l+nn*l*.12],1).reshape(-1,3); hc=D.hair_curves.new('sanke'); hc.add_curves([3]*num); hc.points.foreach_set('position',X.ravel()); hc.points.foreach_set('radius',np.tile([.00050,.00042,.00008],num)); at=hc.attributes.new('iro','FLOAT_COLOR','CURVE'); at.data.foreach_set('color',np.c_[np.clip(cc*rg.uniform(.86,1.14,num)[:,None]*.92,0,1),np.ones(num)].ravel()); o=D.objects.new('sanke',hc); bpy.context.scene.collection.objects.link(o); m=mat('sanke',ro=.36,spec=.45); q=N(m,'Attribute',attribute_name='iro'); L(m,q.outputs[0],B_(m).inputs['Base Color']); hc.materials.append(m)
# ---- 地面
def jime(m,x0,x1,z0,z1,n=160,amp=.05,sc=.35,f=None,name='ji'):
    """起伏のある地面。f(x,z) を足す"""
    X=np.linspace(x0,x1,n); k=max(8,int(n*(z1-z0)/(x1-x0))); k=min(k,420); Z=z1+(z0-z1)*np.linspace(0,1,k)**1.7; v=[(x,amp*(noise.fractal(Vector((x*sc,z*sc,0)),1,2,4))+(f(x,z) if f else 0),z) for z in Z for x in X]; return mesh(name,v,[(i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j) for i in range(k-1) for j in range(n-1)],m)
def kusa(hf,x0,x1,z0,z1,num,h=.10,c=((.055,.11,.016),(.15,.22,.04),(.34,.30,.12)),seed=1,yoke=None,w=.0022,kaze=.3):
    """本物の草の葉。yoke=[(x,z,半径)] には生やさない"""
    r=np.random.default_rng(seed); x=r.uniform(x0,x1,num); z=z1-(z1-z0)*r.random(num)**1.55
    for a,b,q in yoke or []: k=np.hypot(x-a,z-b)>q*r.uniform(.5,1,len(x)); x,z=x[k],z[k]
    n=len(x); H=h*r.uniform(.45,1.25,n)*(.7+.6*np.array([noise.noise(Vector((a*.9,b*.9,3)))*.5+.5 for a,b in zip(x,z)])); g=r.uniform(0,6.28,n); l=H*r.uniform(.15,.75,n); y=np.array([hf(a,b) for a,b in zip(x,z)]); T=np.linspace(0,1,4); dx,dz=np.cos(g)*l-kaze*H,np.sin(g)*l; P=np.stack([np.c_[x+dx*t*t,y+H*(t-.25*t*t*(l/H)),z+dz*t*t] for t in T],1).reshape(-1,3); hc=D.hair_curves.new('kusa'); hc.add_curves([4]*n); hc.points.foreach_set('position',np.c_[P[:,0],-P[:,2],P[:,1]].ravel()); sc=(1+np.clip((z1-z)/12,0,5)); hc.points.foreach_set('radius',(np.array([1,.85,.55,.08])[None]*(w*r.uniform(.7,1.3,n)*sc)[:,None]).ravel()); o=D.objects.new('kusa',hc); bpy.context.scene.collection.objects.link(o)
    a=hc.attributes.new('k','FLOAT','CURVE'); a.data.foreach_set('value',r.random(n)); m=D.materials.new('kusa'); m.use_nodes=True; b=B_(m); at=N(m,'Attribute',attribute_name='k'); rp=N(m,'ValToRGB'); e_=rp.color_ramp.elements; e_[0].color=col(c[0]); e_[1].color=col(c[-1]); (len(c)>2) and setattr(e_.new(.84),'color',col(c[1])); L(m,at.outputs['Fac'],rp.inputs[0]); L(m,rp.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.45; b.inputs['Subsurface Weight'].default_value=0; tr=N(m,'BsdfTranslucent'); L(m,rp.outputs[0],tr.inputs[0]); mx=N(m,'MixShader'); mx.inputs[0].default_value=.35; L(m,b.outputs[0],mx.inputs[1]); L(m,tr.outputs[0],mx.inputs[2]); L(m,mx.outputs[0],m.node_tree.nodes['Material Output'].inputs[0]); hc.materials.append(m); return o
def saku(x0,x1,z,m,hs=(.55,1.15),step=2.4,hf=lambda x,z:0,z2=None):
    """木の柵"""
    z2=z if z2 is None else z2; n=int(abs(x1-x0)/step); zz=lambda x:z+(z2-z)*(x-x0)/(x1-x0)
    for i in range(n+1): x=x0+(x1-x0)*i/n; box(x-.055,x+.055,hf(x,zz(x))-.2,hf(x,zz(x))+1.32,zz(x)-.055,zz(x)+.055,m,.012,'kui')
    for h in hs: tube([(x0,h+hf(x0,z),z+.07),(x1,h+hf(x1,z2),z2+.07)],.045,m,'yoko')
def ki(seed,h=7,ha=((.035,.075,.015),(.09,.15,.03)),num=26000,karete=False):
    """1本の木（幹・枝・葉）。原点に置き、コピーして使う"""
    r=np.random.default_rng(seed); mi=mura(mat('miki',ro=.95),5,(.035,.026,.02),(.10,.08,.06),bump=.6,dist=.03); T=[]; E=[]
    def eda(p,d,l,w,k):
        P=[p]
        for _ in range(5): d=d+r.normal(size=3)*.16; d[1]+=.05; d/=np.linalg.norm(d); P.append(P[-1]+d*l/5)
        T.append((P,w)); 
        if k: [eda(P[r.integers(2,6)],(d+r.normal(size=3)*.75),l*r.uniform(.5,.72),w*.5,k-1) for _ in range(4 if k>1 else 5)]
        else: E.extend(P[2:])
    eda(np.zeros(3),np.array([0,1.,0]),h*.52,h*.022,3); cu=D.curves.new('miki','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=1
    for P,w in T: s_=cu.splines.new('POLY'); s_.points.add(len(P)-1); [(setattr(q,'co',V3(*p)+(1,)),setattr(q,'radius',w*(1-.55*i/5))) for i,(q,p) in enumerate(zip(s_.points,P))]
    cu.materials.append(mi); a=D.objects.new('miki',cu); O=[a]
    if not karete:
        E=np.array(E); c=E[r.integers(0,len(E),num)]+r.normal(size=(num,3))*h*.045; u=r.normal(size=(num,3)); u/=np.linalg.norm(u,axis=1)[:,None]; v=np.cross(u,r.normal(size=(num,3))); v/=np.linalg.norm(v,axis=1)[:,None]; z=h*.012*r.uniform(.6,1.4,num)[:,None]; X=np.stack([c-u*z*1.3,c+v*z*.6,c+u*z,c-v*z*.6],1).reshape(-1,3); me=D.meshes.new('ha'); me.from_pydata(np.c_[X[:,0],-X[:,2],X[:,1]].tolist(),[],np.arange(num*4).reshape(-1,4).tolist()); m=mat('ha',ro=.55); oi=N(m,'NewGeometry'); rp=N(m,'ValToRGB'); rp.color_ramp.elements[0].color=col(ha[0]); rp.color_ramp.elements[1].color=col(ha[1]); L(m,oi.outputs['Random Per Island'],rp.inputs[0]); L(m,rp.outputs[0],B_(m).inputs['Base Color']); tr=N(m,'BsdfTranslucent'); L(m,rp.outputs[0],tr.inputs[0]); mx=N(m,'MixShader'); mx.inputs[0].default_value=.35; L(m,B_(m).outputs[0],mx.inputs[1]); L(m,tr.outputs[0],mx.inputs[2]); L(m,mx.outputs[0],m.node_tree.nodes['Material Output'].inputs[0]); me.materials.append(m); O.append(D.objects.new('ha',me))
    return O
def mori(T,P,seed=1,s=(.7,1.3),hf=lambda x,z:0):
    """木 T を、場所 P に置く"""
    r=random.Random(seed)
    for x,z in P:
        k=r.uniform(*s); a=r.uniform(0,6.28)
        for o in r.choice(T): q=o.copy(); bpy.context.scene.collection.objects.link(q); q.location=V3(x,hf(x,z)-.1,z); q.scale=(k,k,k*r.uniform(.85,1.2)); q.rotation_euler=(0,0,a)
def yama(z,hs,c,seed,x0=-900,x1=900,n=420,em=0,kasu=None):
    """遠くの山なみ"""
    m=mat('yama',c,1,spec=0); k_=kasu and (N(m,'NewGeometry'),N(m,'SeparateXYZ'),N(m,'MapRange'),N(m,'ValToRGB')); v=[];
    if kasu: L(m,k_[0].outputs['Position'],k_[1].inputs[0]); k_[2].inputs[1].default_value=0; k_[2].inputs[2].default_value=hs*1.1; L(m,k_[1].outputs[2],k_[2].inputs[0]); k_[3].color_ramp.elements[0].color=col(kasu); k_[3].color_ramp.elements[1].color=col(c); L(m,k_[2].outputs[0],k_[3].inputs[0]); L(m,k_[3].outputs[0],B_(m).inputs['Emission Color']); B_(m).inputs['Emission Strength'].default_value=em or 1; B_(m).inputs['Base Color'].default_value=(0,0,0,1)
    for i in range(n): x=x0+(x1-x0)*i/(n-1); h=hs*(.45+.75*(noise.fractal(Vector((x/260+seed,seed,0)),1,2.1,5)*.5+.5)); v+=[(x,-5,z),(x,h,z)]
    return mesh('yama',v,[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n-1)],m,False)
def dasu(name): s=bpy.context.scene; s.render.filepath=W3+f'o/{name}.png'; os.makedirs(W3+'o',exist_ok=True); bpy.ops.render.render(write_still=True)

# ---- 騎手と馬具
def kishu(name,i=0,mv=(0,0,0)):
    B,pal,o=hone(name,i); T5=np.asarray(PI.open(A+'t5.webp').convert('RGB')).astype(np.float64)/255
    for k in('gear0','jock0'):
        m=MS[k]; P=skin(m,B)+np.array(mv); me=D.meshes.new(k); me.from_pydata([V3(*p) for p in P],[],m['f'].tolist()); o_=obj(k,me); n=len(P); R=m['p']
        if k=='jock0':
            q=SM(.22,.78,samp(T5,m['uv'])); x,y,z=[q[:,j:j+1] for j in range(3)]; C=[np.array(c) for c in((.012,.012,.012),(.47,.46,.445),pal[7][:3]*.75,(.33,.16,.095),pal[9][:3]*.75,pal[8][:3]*.75,(.7,.69,.66),(.5,.5,.5))]; X=lambda a,b,t:a*(1-t)+b*t; c=X(X(X(C[0],C[7],x),X(C[3],C[4],x),y),X(X(C[1],C[6],x),X(C[2],C[5],x),y),z); ro=.5
        else:
            p=np.round(m['a'][:,0]*255).astype(int); c=np.full((n,3),.02); c[p==6]=(.75,.75,.72); c[p==5]=(.3,.3,.3); c[p==7]=(.02,.05,.20); c[p==4]=(.06,.03,.016); ro=.5
        ca=me.color_attributes.new('iro','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.c_[np.clip(c,0,1),np.ones(n)].ravel()); me.shade_smooth(); mt=mat(k,ro=ro); v=N(mt,'VertexColor',layer_name='iro'); L(mt,v.outputs[0],B_(mt).inputs['Base Color']); me.materials.append(mt)
        if k=='jock0': w=o_.modifiers.new('w','WELD'); w.merge_threshold=.0006; u=o_.modifiers.new('s','SUBSURF'); u.levels=u.render_levels=1
# ---- 空の絵（正距円筒）。fn(方向x,y,z) が色を返す
def sora_img(fn,name='sora',w=4096,k=1.):
    h=w//2; u=(np.arange(w)+.5)/w; v=(np.arange(h)+.5)/h; lo=(u-.5)*2*np.pi; la=(v-.5)*np.pi; lo,la=np.meshgrid(lo,la); bx,by,bz=np.cos(la)*np.cos(lo),-np.cos(la)*np.sin(lo)*-1,np.sin(la); # Blender の環境の絵の向き
    X,Y,Z=bx,-np.cos(la)*np.sin(-lo),bz; a=fn(X.astype(np.float32),Z.astype(np.float32),(-Y).astype(np.float32)).astype(np.float32); i=D.images.new(name,w,h,float_buffer=True); i.colorspace_settings.name='Linear Rec.709'; i.pixels.foreach_set(np.dstack([a,np.ones((h,w),np.float32)]).ravel()); i.pack(); wd=D.worlds.new('w'); bpy.context.scene.world=wd; wd.use_nodes=True; t=wd.node_tree; e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=i; t.links.new(e.outputs[0],t.nodes['Background'].inputs[0]); t.nodes['Background'].inputs[1].default_value=k; wd.cycles.sampling_method='MANUAL'; wd.cycles.sample_map_resolution=1024; return wd
def nz3(P,s,seed,o=5):
    """速い3次元のむら（numpy）"""
    r=np.random.default_rng(seed); g=r.random((32,32,32)).astype(np.float32); out=0; a=1; tot=0
    from scipy.ndimage import map_coordinates
    for k in range(o): out=out+a*map_coordinates(g,[(p*s*2**k+k*7.3)%32 for p in P],order=1,mode='grid-wrap'); tot+=a; a*=.55
    return out/tot
def hoshi(x,y,z,seed=1,n=5200,k=1.):
    """星。1つずつ点で打つ"""
    h,w=x.shape; r=np.random.default_rng(seed); o=np.zeros((h,w,3),np.float32); v=r.normal(size=(n,3)); v[:,1]=np.abs(v[:,1]); v/=np.linalg.norm(v,axis=1)[:,None]; iy=((np.arcsin(v[:,1])/np.pi+.5)*h).astype(int).clip(1,h-2); 
    ref=np.arctan2(z[h//2,:],x[h//2,:]); od=np.argsort(ref); ix=od[np.searchsorted(ref[od],np.arctan2(v[:,2],v[:,0])).clip(0,w-1)].clip(1,w-2); m=(r.random(n)**7*26+.55)*k; tc=r.random(n)[:,None]; c=np.array([.75,.86,1.25])*(1-tc)+np.array([1.2,1.,.78])*tc
    for dy,dx,q in((0,0,1),(0,1,.35),(1,0,.35),(0,-1,.18),(-1,0,.18)): np.maximum.at(o,(iy+dy,ix+dx),(m[:,None]*c*q).astype(np.float32))
    return o
def dir_(d): v=np.array(d,float); return v/np.linalg.norm(v)
def maru(x,y,z,d): v=dir_(d); return np.arccos(np.clip(x*v[0]+y*v[1]+z*v[2],-1,1))
def amano(x,y,z,d,c0=(.36,.44,.72),c1=(.9,.62,.46),k=1.,seed=3,w=.17):
    """天の川。d=帯の面に直角な向き"""
    v=dir_(d); s=x*v[0]+y*v[1]+z*v[2]; n=nz3((x,y,z),3.2,seed); n2=nz3((x,y,z),7,seed+1); s=s+(n-.5)*.12; b=np.exp(-(s/w)**2); co=np.exp(-(s/(w*.42))**2); dk=np.clip((n2-.50)*6,0,1)*np.exp(-(s/(w*.35))**2); a=(b*(.25+1.4*np.clip((n-.35)*2.2,0,1)))[...,None]*np.array(c0)+(co*np.clip((n-.3)*1.7,0,1))[...,None]*np.array(c1)*.8; return (a*(1-dk*.86)[...,None]*k).astype(np.float32)
def sora_grad(y,stops): h=np.array([a for a,_ in stops]); c=np.array([col(b)[:3] for _,b in stops]); return np.stack([np.interp(y,h,c[:,i]) for i in range(3)],-1).astype(np.float32)
# ---- 雪
def yukimat(): m=mura(mat('yuki',(.86,.90,.97),.55,sss=.0,spec=.35),2.2,(.80,.86,.96),(.92,.94,.98),bump=.35,bs=26,dist=.02); return m
def kirakira(hf,x0,x1,z0,z1,n,e=6,s=.004,seed=1,c=(1,.95,.85)):
    r=np.random.default_rng(seed); me=bpy.data.meshes.new('k'); x=r.uniform(x0,x1,n); z=z1-(z1-z0)*r.random(n)**1.6; q=s*r.uniform(.4,1.3,n)*(1+(z1-z)/14); v=[];
    for a,b,d in zip(x,z,q): y=hf(a,b)+.006; v+=[V3(a-d,y,b),V3(a,y+d,b),V3(a+d,y,b),V3(a,y+d*-.1,b)]
    me.from_pydata(v,[],[(4*i,4*i+1,4*i+2,4*i+3) for i in range(n)]); return obj('k',me,mat('k',c,em=e,ec=c))
def ashiato(P,r=.075,d=.07):
    """足あとの列で、地面をへこませる関数"""
    P=np.array(P)
    def f(x,z):
        dx,dz=x-P[:,0],z-P[:,1]; i=int(np.argmin(np.hypot(dx,dz))); a,b=dx[i],dz[i]+.018*noise.noise(Vector((x*9,z*9,3))); q=math.hypot(a/1.22,b/.86)*(1+.10*math.sin(3*math.atan2(b,a))); o=-d*1.25*(1-min(1,max(0,(q-r*.82)/(r*.28)))); t=math.hypot((a-r*2.3)/2.6,b/.62); o=min(o,-d*.42*(1-min(1,max(0,(t-r*.55)/(r*.55)))))  # ひづめの穴と、うしろへ引きずった跡
        return o+.020*math.exp(-((q-r*1.35)/(r*.30))**2)*(.5+noise.noise(Vector((x*14,z*14,7))))
    return f
def glow(name,th=.78,k=(.30,.22),s=(10,46),sepia=0,vig=.18,grain=0,exp=1.,sat=1.):
    """明るい所のにじみと、四すみの暗さ"""
    import cv2; f=W3+f'o/{name}.png'; a=cv2.imread(f)[...,::-1].astype(np.float32)/255*exp; b=np.clip(a-th,0,None)/(1-th); q=a.shape[1]/1688; a=a+sum(cv2.GaussianBlur(b,(0,0),x*q)*y for x,y in zip(s,k)); g=a.mean(2,keepdims=True); a=g+(a-g)*sat
    if sepia: a=a*(1-sepia)+g*np.array([1.12,.94,.70],np.float32)*sepia
    h,w=a.shape[:2]; Y,X=np.mgrid[0:h,0:w]; d=np.hypot((X/w-.5)*1.15,(Y/h-.46)*1.1); a=a*(1-vig*np.clip((d-.38)/.35,0,1)**1.4)[...,None]
    if grain: a=a+np.random.default_rng(1).normal(size=a.shape[:2])[...,None].astype(np.float32)*grain
    os.makedirs(W3+'f',exist_ok=True); cv2.imwrite(W3+f'f/{name}.png',(np.clip(a,0,1)*255).astype('uint8')[...,::-1])

def hoshi3(n=2600,k=1.,seed=1,ymin=.06,R_=4000,sz=1.):
    """星を、遠くの小さな光の玉で置く"""
    r=np.random.default_rng(seed); 
    for cl,(m,s,e) in enumerate(((n,.62,2.2),(n//7,.85,7),(n//45,1.15,20))):
        for h,c in enumerate(((.72,.84,1.25),(1.15,.98,.78))):
            bm=bmesh.new()
            for _ in range(m//2):
                v=r.normal(size=3); v[2]=-abs(v[2])*1.3; v[1]=abs(v[1])*.8+ymin*3*r.random(); v/=np.linalg.norm(v)
                if v[1]<ymin: continue
                bmesh.ops.create_icosphere(bm,subdivisions=1,radius=s*sz*r.uniform(.7,1.3),matrix=Matrix.Translation(V3(*(v*R_))))
            me=D.meshes.new('hoshi'); bm.to_mesh(me); bm.free(); o=obj('hoshi',me,mat('hoshi',(0,0,0),em=e*k,ec=c)); o.visible_diffuse=False; o.visible_shadow=False
def hojo(at,e=40,c=(1,.95,.9),d=(-1.5,2.6,6),w=3):
    """カメラ側からの、やわらかい補助の光"""
    return area((at[0]+d[0],at[1]+d[1],at[2]+d[2]),at,e,c,w)
