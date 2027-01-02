// たくさんの馬を少ない描画回数で描く。骨の行列は1枚の絵（データテクスチャ）にまとめ、同じ形の馬は一度に描く。
import * as T from 'three';import {Gait} from './gait.js';import {NU,tsukeru,mageru} from './ude.js';
const VS=(o)=>`#define NB ${o.nb}
in vec4 aP;in vec4 aN;in vec2 aUV;in vec4 aA;in vec4 aSI;in vec4 aSW;in float aId;
uniform highp sampler2D uB,uC;uniform vec3 uSun;uniform float uT,uWind;
out vec3 vW,vN;out vec3 vR;${o.uv?'out vec2 vUV;':''}${o.v?'out vec3 vA;flat out int vPart;':''}flat out int vId;
mat4x3 bm(int b,int h){int x=b*3;vec4 a=texelFetch(uB,ivec2(x,h),0),c=texelFetch(uB,ivec2(x+1,h),0),d=texelFetch(uB,ivec2(x+2,h),0);return mat4x3(a.x,c.x,d.x,a.y,c.y,d.y,a.z,c.z,d.z,a.w,c.w,d.w);}
void main(){int h=int(aId+.5);vId=h;vec3 p=aP.xyz*2.5;vR=p;
mat4x3 m=bm(int(aSI.x),h)*aSW.x;${[...'yzw'].slice(0,o.k-1).map(c=>`if(aSW.${c}>0.)m+=bm(int(aSI.${c}),h)*aSW.${c};`).join('')}
${o.hair?'float hq=aA.z;p+=vec3(sin(uT*9.+p.x*11.+aId*2.1),cos(uT*8.+p.x*9.+aId),sin(uT*7.+p.x*13.+aId))*vec3(.010,.014,.012)*hq*(p.x>0.?1.:1.6)*uWind;p+=vec3(-.075,.050,.012)*hq*hq*uWind*step(0.,p.x);':''}
vec3 w=m*vec4(p,1.);
${o.shadow?'vec4 gp=texelFetch(uC,ivec2(11,h),0);float gy=gp.z+gp.x*w.x+gp.y*w.z+.015;w=w-uSun*((w.y-gy)/uSun.y);':''}
vW=w;vN=mat3(m)*aN.xyz;${o.uv?'vUV=aUV;':''}${o.v?'vA=aA.yzw;vPart=int(aA.x*255.+.5);':''}gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
// 影：太陽から見た奥行きの絵を引く。落とす物から遠いほど輪郭をぼかす。スタンドの日陰は式で求める
export const SHADOW=`uniform highp sampler2D uSm;uniform vec3 uSr,uSu,uSo;uniform vec4 uSz,uPn,uSt[3];   // uSz: 横の半分, 縦の半分, 奥行きの半分, 1画素  uPn: 濃さ, 太陽の大きさ, 汚れ, 濡れ
float hz2(vec2 p){return fract(52.98*fract(dot(p,vec2(.0671,.00584))));}
float stnd(vec3 w){if(uSun.z<.02)return 1.;float v=1.;for(int i=0;i<3;i++){vec4 S=uSt[i];float t=(S.z-w.z)/uSun.z;if(t<0.||S.w<w.y)continue;vec3 q=w+uSun*t;float k=.35+t*.012;v*=1.-smoothstep(S.x-k,S.x+k,q.x)*(1.-smoothstep(S.y-k,S.y+k,q.x))*(1.-smoothstep(S.w-k,S.w+k,q.y));}return v;}
float smp(vec3 w,vec3 n){if(uPn.x<=0.)return 1.;vec3 q=w+n*.030+uSun*.035-uSo;vec2 u=vec2(dot(q,uSr)/uSz.x,dot(q,uSu)/uSz.y);if(max(abs(u.x),abs(u.y))>.985)return 1.;u=u*.5+.5;float z=dot(q,uSun),a=hz2(gl_FragCoord.xy)*6.283,c=cos(a),s=sin(a);mat2 M=mat2(c,s,-s,c);vec2 px=.5/uSz.xy;float R=.05+uPn.y*1.2,b=0.,m=0.;
 for(int i=0;i<4;i++){float g=float(i)*1.5708;vec2 o=M*vec2(cos(g),sin(g))*(i<2?.45:1.)*R*px;float e=texture(uSm,u+o).r,d=(1.-2.*e)*uSz.z-z;if(d>0.&&e<.9999){b+=d;m+=1.;}}
 if(m<.5)return 1.;float r=clamp(b/m*uPn.y,.016,.55),v=0.;for(int i=0;i<7;i++){float g=float(i)*2.39996,l=sqrt((float(i)+.5)/7.);vec2 o=M*vec2(cos(g),sin(g))*l*r*px;float e=texture(uSm,u+o).r;v+=e<.9999?step((1.-2.*e)*uSz.z-z,0.):1.;}return mix(1.,v/7.,uPn.x);}`;
const LIT=`uniform vec3 uSun,uSunC,uSky,uGnd;uniform highp sampler2D uC;uniform vec3 uHor;uniform float uFog;
vec3 fogz(vec3 c){return mix(c,uHor,1.-exp(-distance(cameraPosition,vW)*uFog));}
${SHADOW}
float gSv=1.;
vec4 pc(int i){return texelFetch(uC,ivec2(i,vId),0);}
// 太陽＋空と地面の光。毛のつやは、幅の広い光と細い光の2つで表す
vec3 lit(vec3 c,vec3 N,float ao,float ro,float f0,float sheen){vec3 V=normalize(cameraPosition-vW),H=normalize(V+uSun);float nl=dot(N,uSun),nv=max(dot(N,V),.03),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);
 float df=clamp((nl+.12)/1.12,0.,1.)*mix(1.,ao,.55);float a=ro*ro,a2=a*a,d=nh*nh*(a2-1.)+1.,D=a2/(3.1416*d*d),k=a*.5,G=1./((max(nl,0.)*(1.-k)+k)*(nv*(1.-k)+k)*4.);
 float fr=pow(1.-vh,5.),fv=pow(1.-nv,5.);vec3 hemi=mix(uGnd*(.55+.45*gSv)*mix(1.55,1.,smoothstep(.1,1.5,vR.y)),uSky,N.y*.5+.5);vec3 R=reflect(-V,N);vec3 env=mix(uGnd*.8,uSky*1.15,smoothstep(-.25,.55,R.y))*mix(.25,1.,smoothstep(-.7,.2,N.y));
 vec3 o=c*(uSunC*df*gSv+hemi*ao)+uSunC*gSv*max(nl,0.)*D*G*(f0+(1.-f0)*fr)*mix(1.,ao,.5)+env*ao*(f0+(1.-ro)*.32*fv);
 o+=sheen*(c*1.6+.02)*(uSunC*gSv*pow(nh,12.)*max(nl+.1,0.)*.42+env*pow(1.-nv,3.)*ao*.5);return o;}`;
const CAST=o=>VS(o).replace(/gl_Position=[^;]*;/,'vec3 q=w-uSo;gl_Position=vec4(dot(q,uSr)/uSz.x,dot(q,uSu)/uSz.y,-dot(q,uSun)/uSz.z,1.);').replace('uniform vec3 uSun;','uniform vec3 uSun,uSr,uSu,uSo;uniform vec4 uSz;');
const FIN=`gl_FragColor=vec4(fogz(o),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
const COAT=`uniform sampler2D uNo;
// 毛色：dark=黒くなる所, warm=赤みの出る所。白斑とバンデージは、立ち姿での位置から決める
vec3 coat(vec3 r,float dark,float warm,float lod,out float gl){vec4 a=pc(0),b=pc(1),m=pc(2),k=pc(3),s=pc(4),w=pc(5);float az=abs(r.z);
 vec2 q=vec2(r.x+az*.35,r.y+az*.25);vec3 n1=texture(uNo,q*.9+a.w).rgb,n2=texture(uNo,vec2(q.x*2.3,q.y*9.)).rgb;
 vec3 c=mix(a.rgb,b.rgb,clamp(warm*b.a+(n1.r-.5)*.35*b.a,0.,1.));c*=1.+(n1.g-.5)*.22+(n2.b-.5)*.20*lod;
 float dp=smoothstep(.42,.62,texture(uNo,q*2.1+a.w*3.).g)*k.z*smoothstep(.7,1.1,r.y);c=mix(c,c*1.55+.03,dp);
 float legs=1.-smoothstep(.55,.95,r.y);c=mix(c,m.rgb,clamp(dark*m.a+legs*k.z*.35,0.,1.));gl=1.;
 vec2 e=r.xy-vec2(1.115,1.955);float S=dot(e,vec2(.6428,-.7660))/1.055,Hh=dot(e,vec2(.7660,.6428))/1.055,wd=0.;
 float vv=a.w*6.2832,es=(S-.135)/(.032*max(k.x,1.)*(S>.135&&k.y>0.?2.4+1.6*fract(a.w*7.3):1.+.35*fract(a.w*5.1))),me=1.+.26*sin(S*15.+vv*7.)+.16*sin(S*34.+vv*3.);float azs=abs(r.z-.007*sin(vv*3.)-.007*sin(S*10.+vv*5.)*smoothstep(.16,.3,S));
 wd=max(max(k.x,0.)*pow(max(1.-es*es,0.),.7)*.031*(k.y>0.?.78:1.)*(1.+.22*sin(vv*5.)+.12*sin(S*60.+vv*9.)),me*max(k.y*smoothstep(.07,.19,S)*sqrt(1.-smoothstep(.40,.55,S)),fract(k.w)*smoothstep(.32,.45,S)*sqrt(1.-smoothstep(.50,.60,S))));   // k.x 額の星（負の数は三日月）、k.y 鼻すじ、k.w の小数 鼻の白
 if(r.x>1.){float t=smoothstep(.0045,-.0045,azs-wd-(n1.r-.5)*.018-(n2.b-.5)*.014)*step(.015,Hh)*step(.004,wd);
  if(k.x<0.){float R=-.036*k.x;vec2 p=vec2(S-.135,r.z);t=max(t,smoothstep(R,R-.004,length(p))*smoothstep(R*.90-.004,R*.90,length(p-R*vec2(-.30,-.38)))*step(.015,Hh));}
  c=mix(c,vec3(.70,.67,.63),t);}
 float sk=r.x>0.?(r.z<0.?s.x:s.y):(r.z<0.?s.z:s.w);if(r.y<.75){float t=smoothstep(.012,-.012,r.y-sk*(1.+.10*sin(r.z*55.+r.x*40.+a.w*9.))-(n1.g-.5)*.06-(n2.b-.5)*.016)*step(.05,sk);c=mix(c,vec3(.76,.73,.69),t);
  float bd=smoothstep(.232,.240,r.y)*smoothstep(.462,.454,r.y);if(k.w>.5){c=mix(c,w.rgb*(.90+.10*sin(r.y*330.)),bd);gl=mix(1.,.15,bd);}}
 return c;}`;
const GIRTH=`bool girth(vec3 r,inout vec3 c){if(r.x<.183||r.x>.277||r.y>1.215||r.y<.78)return false;c=r.x<.197||r.x>.263?vec3(.62,.52,.36):vec3(.02,.05,.20);return true;}`;   // 腹帯は形を足さず、体の表面に色で描く
const FB=`in vec3 vW,vN,vR;in vec2 vUV;flat in int vId;uniform sampler2D uT1,uT2;${LIT}${COAT}${GIRTH}
void main(){vec3 t=texture(uT1,vUV).xyz,k=texture(uT2,vUV).xyz,N=normalize(vN);
 vec3 q0=dFdx(vW),q1=dFdy(vW);vec2 s0=dFdx(vUV),s1=dFdy(vUV);vec3 a=cross(q1,N),b=cross(N,q0),TT=a*s0.x+b*s1.x,BB=a*s0.y+b*s1.y;float dt=max(dot(TT,TT),dot(BB,BB)),sc=dt==0.?0.:inversesqrt(dt);
 vec2 xy=(t.xy*2.-1.)*1.18;vec3 n=normalize(TT*sc*xy.x+BB*sc*xy.y+N*sqrt(max(1.-dot(xy,xy),.05)));
 vec2 vRs=vec2(vR.x+abs(vR.z)*.5,vR.y);float gl;vec3 c=coat(vR,k.x,k.y,1.,gl);float ao=t.z*t.z*.35+t.z*.65,eye=smoothstep(.72,.85,k.z),hf=smoothstep(.25,.45,k.z)*step(vR.y,.4);
 vec3 n2=texture(uNo,vec2(vR.x*3.+vR.z,vR.y*11.)).rgb;n=normalize(n+(1.-smoothstep(.3,.5,k.z))*vec3(n2.r-.5,n2.b-.5,n2.g-.5)*vec3(.10,.26,.16));float ro=mix(.66,.475+(n2.r-.5)*.30+(n2.b-.5)*.16,gl);
 c=mix(c,vec3(.075,.060,.048)*(.8+.5*n2.g),hf);c=mix(c,vec3(.010,.006,.004),eye);if(girth(vR,c)){gl=.05;ro=.7;n=normalize(mix(n,N,.7));}
 // 汗で濡れた首・腹・股は色が濃く、つやが出る。すねと腹には土が付く
 vec3 n4=texture(uNo,vRs*1.7+pc(0).w*5.).rgb;float sw=(exp(-dot((vR-vec3(.62,1.62,vR.z))/vec3(.30,.26,1.),(vR-vec3(.62,1.62,vR.z))/vec3(.30,.26,1.)))+.8*exp(-dot((vR.xy-vec2(-.42,1.0))/vec2(.22,.26),(vR.xy-vec2(-.42,1.0))/vec2(.22,.26)))+.5*exp(-pow((vR.y-.95)/.16,2.)))*smoothstep(.38,.66,n4.g)*gl;c*=1.-.34*sw;ro=mix(ro,.33,sw*.8);
 float md=smoothstep(.95,.15,vR.y)*smoothstep(.52,.70,n4.r+n2.b*.25)*uPn.z*(1.-hf*.5);c=mix(c,uGnd*.0+vec3(.105,.080,.052),md*.62);gl*=1.-md*.7;ro=mix(ro,.75,md);
 gSv=smp(vW,N)*stnd(vW);vec3 o=lit(c,n,mix(ao,.9,eye),mix(ro,.10,eye),mix(.035,.06,eye),(1.-eye)*(1.-hf)*gl);${FIN}}`;
// 勝負服の柄。返り値の x が 1 の所は2色目
const SILK=`vec3 silk(vec3 r,int p,float ty){float s=0.;if(ty<.5)return vec3(0.);float u=p==14?r.y+abs(r.z)*.4:r.x*.9+r.y*.45,w=fwidth(u),q0=p==14?r.x-abs(r.z)*.55:atan(r.z,r.y-1.84-(r.x-.05)*.40)*.16;
 #define ST(f,e) (smoothstep(0.,e,abs(fract(f)-.5)*2.-.5+e*.5))
 if(ty<1.5){float f=u*(p==14?9.:6.5)+(p==14?-.16:.1);s=ST(f+.5,clamp(fwidth(f)*3.,.02,1.));}else if(ty<2.5){float f=abs(r.x*.75-.18+r.z*1.35);s=p==14?0.:1.-smoothstep(-.7,.7,(f-.075)/max(fwidth(f),1e-4));}
 else if(ty<3.5){float f=r.z*7.+.25;s=p==14?1.:ST(f+.5,clamp(fwidth(r.z*7.)*3.,.02,1.));}
 else if(ty<4.5){vec2 g=vec2(u*10.,q0*10.+.5),q=fract(g)-.5;s=1.-smoothstep(-.7,.7,(length(q)-.29)/max(fwidth(u*10.),1e-4));}else s=p==14?0.:smoothstep(-.7,.7,(u-1.05)/max(w,1e-4));return vec3(s);}`;
const FV=`in vec3 vW,vN,vR,vA;in vec2 vUV;flat in int vPart;flat in int vId;uniform sampler2D uAt;${LIT}${COAT}${GIRTH}
${SILK}
void main(){if(vPart>9&&vPart<18&&pc(5).a>.5)discard;vec3 N=normalize(vN);if(!gl_FrontFacing&&vPart!=6&&vPart!=7)N=-N;vec3 c=vec3(.5);float ro=.7,f0=.04,sh=0.,ao=vA.x;int p=vPart;
 if(p==0){float gl;c=coat(vR,vA.y,vA.z,0.,gl);ro=.50;sh=gl;if(girth(vR,c)){ro=.7;sh=0.;}}
 else if(p==1)c=vec3(.075,.06,.048);else if(p==2){c=vec3(.012);ro=.2;}
 else if(p==3){c=pc(6).rgb*.8;ro=.5;sh=.5;}
 else if(p==4){c=vec3(.018,.013,.010);ro=.35;}else if(p==5){c=vec3(.22);ro=.28;f0=.45;}
 else if(p==6){vec4 cl=pc(10);float id=cl.a;vec2 u=(vec2(mod(id,6.),2.-floor(id/6.))+clamp(vUV,.004,.996))/vec2(6.,3.);vec4 t=texture(uAt,u);c=mix(cl.rgb,vec3(.92),t.r);ro=.75;}
 else if(p==7){c=vec3(.02,.05,.20);if(vR.x<.200||vR.x>.262)c=vec3(.62,.52,.36);}
 else if(p==8){c=vec3(.02);ro=.35;}else if(p==10){c=pc(9).rgb*.70;ro=.40;}
 else if(p==11){if(vR.y>2.118+(vR.x-.59)*.45){c=pc(9).rgb*.70;ro=.40;}else c=vec3(.33,.155,.092);}else if(p==12){c=vec3(.02,.025,.03);ro=.12;f0=.08;}
 else if(p==13||p==14||(p==15&&vR.y>1.70&&vR.x+(vR.y-1.94)*.542>.022&&vR.x<.16&&vR.y>1.78)){if(p==13&&vR.x+(vR.y-1.94)*.542<.022)c=vec3(.47,.46,.445);else{vec4 a=pc(7),b=pc(8);c=mix(a.rgb,b.rgb,silk(vR,p==15?13:p,a.a).x);if(p==14&&b.a>.5)c=b.rgb;c*=.68;ro=.45;sh=.12;}}
 else if(p==15||p==16){c=vec3(.47,.46,.445);float bt=(vR.x-.322)*.635+(vR.y-1.515)*.772;if(p==16||(bt<0.&&vR.y<1.56)){c=bt>-.03?vec3(.055,.026,.016):vec3(.012);ro=.24;f0=.05;}}else c=fract(fract(float(vId)*.618)*3.7)>.45?vec3(.70,.69,.66):vec3(.016);
 gSv=smp(vW,N)*stnd(vW);vec3 o=lit(c,N,ao,ro,f0,sh);${FIN}}`;
const FJ=`in vec3 vW,vN,vR;in vec2 vUV;flat in int vId;uniform sampler2D uT4,uT5,uNo;uniform float uT,uWind;${LIT}${SILK}
// 勝負服とズボンのしわの高さ（m）。ひじ・わき・腰・ひざに寄る。形は変えず、面の向きにだけ使う
float shiwa(vec3 r,float sv,float bo,float pa,float q){float z=abs(r.z),h=0.;vec3 e=vec3(.500,1.800,.256),p=vec3(r.x,r.y,z);float d=length(p-e);vec3 u=vec3(.16,-.76,.20)*1.23;float t=dot(p-vec3(.455,2.012,.200),u);
 h+=sv*(.0032*sin(t*120.+z*36.+q*9.)*exp(-d*d/.0075)+.0024*sin(t*78.+r.x*44.+q*20.)*smoothstep(.0,.06,t)*smoothstep(.20,.10,t)+.0024*sin((r.x*.9+r.y*.35-z)*118.+q*7.)*smoothstep(.53,.58,r.x));
 h+=bo*(.0034*sin((r.x*.75-r.y*.9)*62.+z*22.+q*12.)*smoothstep(.02,.12,z)*smoothstep(.42,.25,r.x)+.0030*sin((r.x*1.1+r.y*.5)*70.+z*30.+q*5.)*smoothstep(.36,.44,r.x)*smoothstep(.05,.13,z)+.0026*sin(r.x*150.+z*18.)*smoothstep(.12,.05,r.x));
 float m_=texture(uNo,vec2(r.x*2.1+z,r.y*2.3)+q).g;h+=pa*(.0011*sin((r.x-r.y*.8)*92.+m_*7.+q*6.)*smoothstep(.10,.02,abs(r.x*.55+r.y*.84-1.60))+.0009*sin((r.x+r.y)*70.+z*20.+m_*9.)*smoothstep(.16,.05,r.x)*smoothstep(1.70,1.78,r.y))+(m_-.5)*.0022*(sv+bo);return h;}
// 騎手（近景）。色分けの絵は、赤緑青の組で8種類：黒000 ズボン001 胴011 肌010 帽子110 そで111 手袋101 金具100
void main(){vec3 t=texture(uT4,vUV).xyz,k=smoothstep(.22,.78,texture(uT5,vUV).xyz),N=normalize(vN),r=vR;
 vec3 q0=dFdx(vW),q1=dFdy(vW);vec2 s0=dFdx(vUV),s1=dFdy(vUV);vec3 a=cross(q1,N),b=cross(N,q0),TT=a*s0.x+b*s1.x,BB=a*s0.y+b*s1.y;float dt=max(dot(TT,TT),dot(BB,BB)),sc=dt==0.?0.:inversesqrt(dt);
 vec2 xy=t.xy*2.-1.;vec3 n=normalize(TT*sc*xy.x+BB*sc*xy.y+N*sqrt(max(1.-dot(xy,xy),.04)));
 vec4 A=pc(7),B=pc(8);vec3 m=texture(uNo,vec2(r.x*4.+r.z*2.,r.y*4.)).rgb,m2=texture(uNo,vec2(r.x*26.+r.z*9.,r.y*26.)).rgb;float az=abs(r.z),id=fract(float(vId)*.618);
 vec3 bo=silk(r,13,A.a),body=mix(A.rgb,B.rgb,bo.x)*.68,slv=(B.a>.5?B.rgb:mix(A.rgb,B.rgb,silk(r,14,A.a).x))*.68,cap=pc(9).rgb*.70;
 vec3 sk=mix(vec3(.37,.180,.108),vec3(.27,.122,.070),id);sk*=.93+.14*m.g;sk=mix(sk,vec3(.36,.115,.075),.40*exp(-dot((r-vec3(.715,2.105,sign(r.z)*.036))/vec3(.022,.018,.022),(r-vec3(.715,2.105,sign(r.z)*.036))/vec3(.022,.018,.022))));
 float lp=smoothstep(.0215,.017,az)*smoothstep(.727,.732,r.x)*smoothstep(2.0675,2.0705,r.y)*smoothstep(2.0925,2.0895,r.y);sk=mix(sk,vec3(.24,.085,.065),lp*.6);
 float bd=smoothstep(2.108,2.090,r.y)*smoothstep(.655,.70,r.x)*(1.-lp);sk*=1.-bd*(.10+.22*fract(id*7.3))*(.7+.6*m2.b);
 vec3 blk=vec3(.012);float gg=step(.688,r.x)*step(2.10,r.y),bt=(r.x-.322)*.635+(r.y-1.515)*.772;   // 黒：ゴーグル・長靴・鞍
 blk=mix(blk,vec3(.055,.026,.016),step(-.030,bt)*step(r.y,1.62)*step(.15,az));
 float yl=mix(2.1240,2.1280,smoothstep(.745,.755,r.x)),ln=gg*smoothstep(.697,.700,r.x)*smoothstep(yl+.001,yl+.003,r.y)*smoothstep(2.1650,2.1630,r.y);blk=mix(blk,vec3(.020,.024,.030),ln);
 vec3 pt=vec3(.47,.46,.445),gl=fract(id*3.7)>.45?vec3(.70,.69,.66):vec3(.016),ir=vec3(.5);
 #define M8(q0_,q1_,q2_,q3_,q4_,q5_,q6_,q7_) mix(mix(mix(q0_,q7_,k.x),mix(q3_,q4_,k.x),k.y),mix(mix(q1_,q6_,k.x),mix(q2_,q5_,k.x),k.y),k.z)
 vec3 c=M8(blk,pt,body,sk,cap,slv,gl,ir);float w0=(1.-k.x)*(1.-k.y)*(1.-k.z),cl=k.z,skn=(1.-k.x)*k.y*(1.-k.z),cp=k.x*k.y*(1.-k.z);
 float bk=step(1.7,r.y)*(1.-gg),ro=M8(mix(.24,.6,bk),.62,.44,.50,.42,.44,.60,.25),f0=mix(.04,.075,w0*gg);if(w0>.5){ro=mix(ro,.07,ln);if(gg>.5)ro=mix(.45,ro,ln);}
 // 勝負服は風で細かく波打つ（形は動かさず、面の向きだけを変える）
 vec3 wv=texture(uNo,vec2(r.x*1.5+uT*1.15,r.y*2.6+r.z*1.7+float(vId)*.37)).rgb-.5;n=normalize(n+cl*k.y*uWind*vec3(wv.r*.55,wv.g*.75,wv.r*.35)*(k.x>.5?.55:1.));
 n=normalize(n+cl*(m2-.5)*vec3(.10,.10,.10)+skn*(m2-.5)*.10);
 {float sv=cl*k.y*k.x,bo2=cl*k.y*(1.-k.x),pa=k.z*(1.-k.y)*(1.-k.x);vec3 rx=dFdx(r),ry=dFdy(r);float h0=shiwa(r,sv,bo2,pa,id),hx=shiwa(r+rx,sv,bo2,pa,id)-h0,hy=shiwa(r+ry,sv,bo2,pa,id)-h0;vec3 b1=cross(q1,n),b2=cross(n,q0);float d2=dot(q0,b1);n=normalize(abs(d2)*n-sign(d2)*(hx*b1+hy*b2)*1.25*smoothstep(.014,.004,length(rx)+length(ry))+n*1e-12);}
 float sp=smoothstep(.70,.80,texture(uNo,vec2(r.x*5.+az*3.,r.y*5.)+id*7.).b*.6+m.r*.45)*uPn.z*smoothstep(2.0,1.45,r.y);c=mix(c,vec3(.095,.072,.048),sp*.7);
 float ao=t.z;gSv=smp(vW,N)*stnd(vW);vec3 o=lit(c,n,ao,ro,f0,cl*k.y*.16);
 vec3 V=normalize(cameraPosition-vW);float nl=dot(n,uSun);o+=skn*vec3(.10,.022,.010)*uSunC*gSv*smoothstep(-.35,.1,nl)*smoothstep(.45,.0,nl)*.45;  // 肌は影の境目が赤くにじむ
 o+=w0*ln*mix(uGnd*.25,uSky*.85,smoothstep(-.05,.45,reflect(-V,n).y))*(.05+.6*pow(1.-max(dot(n,V),0.),4.));o+=skn*sk*pow(1.-max(dot(n,V),0.),3.)*uSky*ao*.25;${FIN}}`;
const FH=`in vec3 vW,vN,vR,vA;in vec2 vUV;flat in int vPart;flat in int vId;uniform sampler2D uHr;${LIT}
void main(){vec2 t=texture(uHr,vUV).rg;float a=t.g;a=(a-.42)/max(fwidth(a),.12)+.5;if(a<.25)discard;vec3 N=normalize(vN);if(dot(N,cameraPosition-vW)<0.)N=mix(N,-N,.6);N=normalize(N);
 vec3 c=pc(6).rgb*(.45+1.0*t.r);gSv=smp(vW,N*.5)*stnd(vW);vec3 o=lit(c,N,vA.x*(.45+.55*t.r),.50,.018,.22);gl_FragColor=vec4(fogz(o),clamp(a,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const hex=c=>{const k=new T.Color(c);return[k.r,k.g,k.b]};
// 毛色（JRA の8種）: 体, 赤みの色と強さ, 四肢などの色と強さ, たてがみ, 芦毛の銭形
export const COATS={鹿毛:['#48230f','#7c4522',.60,'#120c0a',1,'#0f0b0a',0],黒鹿毛:['#25140f','#63361e',.55,'#0d0908',1,'#0c0909',0],青鹿毛:['#150e0d','#4a2a18',.40,'#0a0808',1,'#0a0808',0],青毛:['#0d0b0c','#171214',.3,'#080708',1,'#080708',0],
 栗毛:['#6b3216','#a0602f',.6,'#582812',.35,'#7c4522',0],栃栗毛:['#3a1c10','#633318',.5,'#3a1a0d',.4,'#4a2412',0],芦毛:['#85858a','#b9b8b6',.6,'#3b3a40',.85,'#8e8d8f',1],白毛:['#d9d4cc','#e8ddd2',.5,'#cdb8aa',.35,'#e2ddd4',0]};
export async function loadAsset(get){const j=JSON.parse(new TextDecoder().decode(await get('horse.json'))),b=await get('horse.bin');return{j,b}}
export class Horses{
  constructor(asset,tex,max=18){const{j,b}=asset,nb0=this.nb0=j.bones.length,nb=nb0+NU;tsukeru(j,b,nb0);this.max=max;this.gait=new Gait(j.bones);this.bt=new Float32Array(nb*3*4*max);this.st=nb*12;
    const dt=(d,w,h)=>{const t=new T.DataTexture(d,w,h,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return t};this.B=dt(this.bt,nb*3,max);this.pal=new Float32Array(12*4*max);this.P=dt(this.pal,12,max);
    const dT=new T.DepthTexture(1024,1024,T.UnsignedIntType);this.sm=new T.WebGLRenderTarget(1024,1024,{depthTexture:dT,minFilter:T.NearestFilter,magFilter:T.NearestFilter});const V3=()=>({value:new T.Vector3()});this.shU={uSm:{value:dT},uSr:V3(),uSu:V3(),uSo:V3(),uSz:{value:new T.Vector4(20,20,30,1)},uPn:{value:new T.Vector4(1,.02,.6,0)},uSt:{value:[0,1,2].map(()=>new T.Vector4(0,0,0,-1e4))}};
    const u=this.u={uB:{value:this.B},uC:{value:this.P},uT1:{value:tex.t1},uT2:{value:tex.t2},uHr:{value:tex.t3},uT4:{value:tex.t4},uT5:{value:tex.t5},uNo:{value:tex.noise},uAt:{value:tex.atlas},uSun:{value:new T.Vector3(.45,.72,.53).normalize()},uSunC:{value:new T.Color(2.75,2.55,2.25)},uSky:{value:new T.Color(.62,.74,.95)},uGnd:{value:new T.Color(.17,.19,.10)},uT:{value:0},uWind:{value:1},uHor:{value:new T.Color(.6,.72,.84)},uFog:{value:0},...this.shU};
    const mat=(o,fs,x={})=>new T.ShaderMaterial({vertexShader:VS({nb,...o}),fragmentShader:fs.replace(/gl_FragColor/g,'gl_FragColor'),uniforms:u,...x});
    this.group=new T.Group();this.group.matrixAutoUpdate=false;const M=this.meshes={};
    const mk=(name,key,m,order=0)=>{const q=j.meshes[key],g=new T.InstancedBufferGeometry(),A=(C,o,n,s,nz)=>new T.BufferAttribute(new C(b,o,n*s),s,nz);
      g.setAttribute('aP',A(Int16Array,q.p,q.n,4,true));g.setAttribute('aN',A(Int8Array,q.nr,q.n,4,true));g.setAttribute('aUV',A(Uint16Array,q.uv,q.n,2,true));g.setAttribute('aA',A(Uint8Array,q.a,q.n,4,true));g.setAttribute('aSI',A(Uint8Array,q.si,q.n,4,false));g.setAttribute('aSW',A(Uint8Array,q.sw,q.n,4,true));g.setIndex(new T.BufferAttribute(new Uint16Array(b,q.f,q.t*3),1));
      const id=new T.InstancedBufferAttribute(new Float32Array(max),1);id.setUsage(T.DynamicDrawUsage);g.setAttribute('aId',id);g.instanceCount=0;const e=new T.Mesh(g,m);e.frustumCulled=false;e.renderOrder=order;e.tri=q.t;this.group.add(e);M[name]={e,id,g,n:0}};
    const V=mat({k:3,uv:1,v:1},FV,{side:T.DoubleSide}),Hm=mat({k:3,uv:1,v:1,hair:1},FH,{side:T.DoubleSide,alphaToCoverage:true});
    mk('b0','body0',mat({k:4,uv:1},FB));mk('g0','gear0',V);mk('j0','jock0',mat({k:3,uv:1},FJ));mk('h0','hair0',Hm,2);mk('a1','all1',V);mk('h1','hair1',Hm,2);mk('a2','all2',V);
    mk('sh','all2',mat({k:2,shadow:1},`in vec3 vW,vN,vR;flat in int vId;uniform vec4 uSh;void main(){gl_FragColor=uSh;}`,{transparent:true,depthWrite:false,side:T.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp}),1);u.uSh={value:new T.Vector4(.01,.02,.01,.50)};
    this.cs=new T.Scene();const cm=k=>new T.ShaderMaterial({vertexShader:CAST({nb,k}),fragmentShader:'in vec3 vW,vN,vR;flat in int vId;void main(){gl_FragColor=vec4(1.);}',uniforms:u,side:T.DoubleSide});this.c0=mk('c1','all1',cm(3));this.c1=mk('c2','all2',cm(2));for(const k of['c1','c2'])this.cs.add(M[k].e);
    // 足元の陰（空の光がさえぎられる分）
    const bg=new T.InstancedBufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute([-1,0,-1,1,0,-1,1,0,1,-1,0,1],3));bg.setIndex([0,2,1,0,3,2]);this.bi=new T.InstancedBufferAttribute(new Float32Array(max*4),4);bg.setAttribute('iA',this.bi);this.bo=new T.Mesh(bg,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader:'in vec4 iA;uniform highp sampler2D uC;out vec2 q;void main(){int i=int(iA.w+.5);vec4 g=texelFetch(uC,ivec2(11,i),0);float c=cos(iA.z),s=sin(iA.z);vec2 p=position.xz*vec2(1.75,.80);q=position.xz;vec3 w=vec3(iA.x+p.x*c+p.y*s,0.,iA.y-p.x*s+p.y*c);w.y=g.z+g.x*w.x+g.y*w.z+.012;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:'in vec2 q;void main(){float r=dot(q,q);gl_FragColor=vec4(.008,.012,.006,.46*pow(max(0.,1.-r),1.6));}',polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));this.bo.frustumCulled=false;this.bo.renderOrder=1;this.group.add(this.bo);
    this.h=[];this.fr=new T.Frustum();this.m4=new T.Matrix4();this.sp=new T.Sphere(new T.Vector3(),1.75);this.lodBias=1;this.v=new T.Vector3()}
  add(o){const i=this.h.length,p=this.pal,W=(k,a)=>p.set(a,(i*12+k)*4),c=COATS[o.coat];
    W(0,[...hex(c[0]),o.kata??i*.37%1]);W(1,[...hex(c[1]),c[2]]);W(2,[...hex(c[3]),c[4]]);W(3,[o.star||0,o.stripe||0,c[6],(o.wrap?1:0)+(o.hana||0)]);W(4,o.socks||[0,0,0,0]);W(5,[...hex(o.wrap||'#fff'),0]);W(6,[...hex(c[5]),0]);
    W(7,[...hex(o.silk[0]),o.silk[2]]);W(8,[...hex(o.silk[1]),o.silk[3]||0]);W(9,[...hex(o.cap),0]);W(10,[...hex(o.cloth),i]);this.P.needsUpdate=true;
    const h={i,phase:(i*.618)%1,v:o.v??16.5,lead:o.lead||1,time:0,seed:i*1.7,x:o.x||0,y:0,z:o.z||0,yaw:o.yaw||0,look:0};this.h.push(h);return h}
  /** 次のレースの馬に入れ替える */
  reset(atlas){this.h=[];const a=this.u.uAt.value;this.u.uAt.value=atlas;if(a&&a!==atlas){a.dispose();if(a.image?.getContext)a.image.width=a.image.height=0}}
  /** 落馬した馬は、騎手を描かない */
  fall(h){if(h.fell)return;h.fell=true;this.pal[(h.i*12+5)*4+3]=1;this.P.needsUpdate=true}
  /** 影の地図の範囲を、映っている馬に合わせる */
  fit(cam){const u=this.shU,s=this.u.uSun.value,r=u.uSr.value.set(s.z,0,-s.x).normalize(),p=u.uSu.value.crossVectors(s,r),A=[1e9,-1e9,1e9,-1e9,1e9,-1e9],q=this.v;this.near=0;const L=[];let nb=0;for(const h of this.h){if(h.x*h.x+h.z*h.z>4e6)continue;const d=cam.position.distanceTo(q.set(h.x,h.y+1,h.z));if(h.lod<0&&d>16)continue;L.push(h);this.bi.array.set([h.x,h.z,h.yaw,h.i],nb++*4);[q.dot(r),q.dot(p),q.dot(s)].forEach((v,i)=>{A[i*2]=Math.min(A[i*2],v);A[i*2+1]=Math.max(A[i*2+1],v)})}
    this.bo.geometry.instanceCount=nb;this.bi.needsUpdate=true;if(!nb)return;const c=i=>(A[i*2]+A[i*2+1])/2,z=i=>(A[i*2+1]-A[i*2])/2;u.uSo.value.set(0,0,0).addScaledVector(r,c(0)).addScaledVector(p,c(1)).addScaledVector(s,c(2));u.uSz.value.set(z(0)+2.0,z(1)+2.0,z(2)+4.5,0);
    const fine=L.length<13&&L.some(h=>h.lod==0),m=this.meshes,a=fine?m.c1:m.c2,b=fine?m.c2:m.c1;a.n=0;b.n=0;for(const h of L)a.id.array[a.n++]=h.i;a.id.needsUpdate=true;for(const e of[a,b]){e.g.instanceCount=e.n;e.e.visible=e.n>0}}
  shadowPass(r){if(this.flat)return;const c=r.getRenderTarget();r.setRenderTarget(this.sm);r.clear();r.render(this.cs,this._k||(this._k=new T.Camera()));r.setRenderTarget(c)}
  /** 位置と速さが決まったあと、毎コマ1回呼ぶ */
  update(dt,cam,hpx){const M=this.meshes;for(const k in M)if(k[0]!='c')M[k].n=0;cam.updateMatrixWorld();this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));this.u.uT.value+=dt;
    const pf=hpx/(2*Math.tan(cam.fov*Math.PI/360))*this.lodBias,put=(k,i)=>{const m=M[k];m.id.array[m.n++]=i};const near=[];   // いちばん細かい形は、大きく映る8頭まで
    let lim=0;for(const h of this.h){this.sp.center.set(h.x,1.1+h.y,h.z);if(this.fr.intersectsSphere(this.sp))near.push(1.62*pf/Math.max(cam.position.distanceTo(this.sp.center),.1))}if(near.length>8)lim=near.sort((a,b)=>b-a)[7];this.stat={l0:0,l1:0,l2:0,cull:0,tri:0};
    for(const h of this.h){h.time+=dt;h.phase=(h.phase+Gait.freq(h.v)*dt)%1;this.sp.center.set(h.x,1.1+h.y,h.z);
      if(!this.fr.intersectsSphere(this.sp)){this.stat.cull++;h.lod=-1;continue}
      const px=1.62*pf/Math.max(cam.position.distanceTo(this.sp.center),.1);let l=px>150&&px>=lim?0:px>52?1:2;if(this.force!==undefined&&this.force>=0)l=this.force;h.lod=l;h.px=px;
      this.gait.pose(h,h,this.bt,h.i*this.st);mageru(this.bt,h.i*this.st,this.nb0,this.gait.ix);if(l==0){put('b0',h.i);put('g0',h.i);if(!h.fell)put('j0',h.i);put('h0',h.i);this.stat.l0++}else if(l==1){put('a1',h.i);put('h1',h.i);this.stat.l1++}else{put('a2',h.i);this.stat.l2++}if(this.flat)put('sh',h.i)}
    this.fit(cam);
    for(const k in M){if(k[0]=='c')continue;const m=M[k];m.g.instanceCount=m.n;m.e.visible=m.n>0;if(m.n)m.id.needsUpdate=true;this.stat.tri+=m.n*m.e.tri}this.B.needsUpdate=true;for(const h of this.h){const g=h.g||[0,0,0];this.pal.set([g[0],g[1],g[2]-g[0]*h.x-g[1]*h.z,0],(h.i*12+11)*4)}this.P.needsUpdate=true}
}
export function noiseTexture(){ // つなぎ目のない小さなむら（毛のむら・銭形に使う）
  const n=128,d=new Uint8Array(n*n*4),R=(()=>{let s=9;return()=>(s=s*16807%2147483647)/2147483647})();
  const lay=f=>{const g=[...Array(f*f)].map(R),o=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=x/n*f,Y=y/n*f,i=X|0,j=Y|0,s=t=>t*t*(3-2*t),a=s(X-i),b=s(Y-j),G=(p,q)=>g[(q%f)*f+p%f];o[y*n+x]=(G(i,j)*(1-a)+G(i+1,j)*a)*(1-b)+(G(i,j+1)*(1-a)+G(i+1,j+1)*a)*b}return o};
  const a=lay(4),b=lay(8),c=lay(16),e=lay(32),k=lay(64);for(let i=0;i<n*n;i++){d[i*4]=255*(a[i]*.45+b[i]*.3+c[i]*.25);d[i*4+1]=255*(b[i]*.35+c[i]*.45+e[i]*.2);d[i*4+2]=255*(e[i]*.45+k[i]*.55);d[i*4+3]=255}
  const t=new T.DataTexture(d,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
export function clothAtlas(list){ // ゼッケン18枚分を1枚の絵に描く
  const c=document.createElement('canvas');c.width=1536;c.height=768;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,1536,768);x.fillStyle='#fff';x.textAlign='center';
  list.forEach((h,i)=>{const X=(i%6)*256,Y=Math.floor(i/6)*256;x.font='700 124px "Liberation Sans",Arial,sans-serif';x.fillText(h.no,X+70,Y+165);x.font='700 23px "Noto Sans JP","Noto Sans CJK JP",sans-serif';x.fillText(h.name,X+76,Y+214,140)});
  const t=new T.CanvasTexture(c);t.anisotropy=4;return t}
