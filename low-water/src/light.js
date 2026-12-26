// The light everything shares: low gold sun with real shadows, blue sky fill, warm bounce off pale stone, haze, light under water.
export const COMMON = /*glsl*/`
uniform vec3 uCam,uSun,uSunC,uSkyC,uHorC,uGndC;uniform float uTime;uniform mat4 uSMat;uniform sampler2DShadow uShadow;uniform vec4 uSInfo;uniform sampler2D uWaterT;uniform vec4 uHaze;uniform float uCloud;
float sat(float x){return clamp(x,0.,1.);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float shadowAt(vec3 p,float r,float bias){vec4 s=uSMat*vec4(p,1.);vec3 q=s.xyz*.5+.5;vec2 e=abs(q.xy-.5)*2.;float ed=smoothstep(.82,.98,max(e.x,e.y));float far=.62;if(ed>=1.||q.z>1.)return far;
 #ifdef CHEAP
 float v=texture(uShadow,vec3(q.xy,q.z-bias));
 #else
 float a=ign(gl_FragCoord.xy)*6.2832;float v=0.;r*=uSInfo.x;
 for(int i=0;i<SHN;i++){float t=(float(i)+.5)/float(SHN),g=a+float(i)*2.39996;v+=texture(uShadow,vec3(q.xy+vec2(cos(g),sin(g))*sqrt(t)*r,q.z-bias));}v/=float(SHN);
 #endif
 return mix(v,far,ed);}
vec2 caustUV(vec2 p,float k){return p*k;}
#ifndef NOC
float caustics(vec3 p,float depth){vec2 q=p.xz-uSun.xz/uSun.y*depth*.7;float t=uTime*.045;float a=texture(uWaterT,q*.52+vec2(t,-t*.7),depth*1.4).b,b=texture(uWaterT,q.yx*.63+vec2(-t*.8,t),depth*1.4).b;return min(a,b)*3.4+(a+b)*.35;}
#endif
vec3 hazeCol(vec3 d){float s=max(dot(d,uSun),0.);return uHaze.rgb*(1.+uSunC*(.06*s*s+.20*pow(s,9.)));}
vec3 haze(vec3 c,vec3 p){vec3 d=p-uCam;float l=length(d);float f=1.-exp(-l*uHaze.w-max(0.,l-40.)*uHaze.w*1.3);return mix(c,hazeCol(d/l),f);}
vec3 amb(vec3 n,float ao){float u=n.y*.5+.5;vec3 s=mix(uGndC,mix(uHorC,uSkyC,sat(n.y)),smoothstep(.1,.75,u));return s*ao+uGndC*.35*(1.-u)*ao;}
float ggx(vec3 n,vec3 v,vec3 l,float r){vec3 h=normalize(v+l);float a=r*r,a2=a*a,nh=sat(dot(n,h)),d=nh*nh*(a2-1.)+1.;float nl=sat(dot(n,l)),nv=sat(dot(n,v))+.02,k=a*.5;return a2/(3.1416*d*d)*nl/((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);}
vec3 octD(vec2 o){vec3 n=vec3(o,1.-abs(o.x)-abs(o.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}
float gust(vec2 p){return .55+.45*sin(uTime*.37+p.x*.05+p.y*.03)*sin(uTime*.23-p.y*.06);}
`;
// ---- land and stone ----
export const GROUND = /*glsl*/`
uniform sampler2DArray uGA,uGN;uniform float uDetail;
float tsz(int m){return m==0?1.6:m==1?2.4:m==5?1.7:1.8;}
struct Gr{vec4 c;vec4 n;vec3 wn;};
void plane(int m,vec2 uv,vec2 dx,vec2 dy,out vec4 c,out vec4 n){float s=1./tsz(m);vec3 q=vec3(uv*s,float(m));c=textureGrad(uGA,q,dx*s,dy*s);n=textureGrad(uGN,q,dx*s,dy*s);}
Gr ground(int m,vec3 p,vec3 dpx,vec3 dpy,vec3 N,float str){vec3 a=abs(N);if(m==2||m==4)a.y*=.8;Gr g;vec4 c,n;vec3 w=vec3(0.);
 vec3 k=pow(a,vec3(6.));k/=k.x+k.y+k.z;g.c=vec4(0.);g.n=vec4(0.);float t=0.;
 if(k.y>.12){vec2 r=vec2(1.,0.);plane(m,p.xz,dpx.xz,dpy.xz,c,n);n.xy=n.xy*2.-1.;w+=vec3(n.x,0.,-n.y)*k.y;g.c+=c*k.y;g.n+=n*k.y;t+=k.y;}
 if(k.x>.12){plane(m,vec2(p.z,-p.y),vec2(dpx.z,-dpx.y),vec2(dpy.z,-dpy.y),c,n);n.xy=n.xy*2.-1.;w+=vec3(0.,n.y,n.x)*k.x;g.c+=c*k.x;g.n+=n*k.x;t+=k.x;}
 if(k.z>.12){plane(m,vec2(p.x,-p.y),vec2(dpx.x,-dpx.y),vec2(dpy.x,-dpy.y),c,n);n.xy=n.xy*2.-1.;w+=vec3(n.x,n.y,0.)*k.z;g.c+=c*k.z;g.n+=n*k.z;t+=k.z;}
 g.c/=t;g.n/=t;g.wn=w/t*str;return g;}
// a wet, mossy, sunlit surface
vec3 lit(vec3 alb,vec3 N,vec3 Ng,vec3 P,float rough,float ao,float hw,float rock,float bright){
 vec3 V=normalize(uCam-P);float under=step(hw,0.)*1.;float dn=-hw;
 float wet=1.-smoothstep(.015,.10,hw);wet=max(wet,.0);
 // algae and stain where the water has stood
 float band=smoothstep(.16,.02,hw)*rock;alb*=mix(vec3(1.),vec3(.60,.60,.42),band*.75);
 alb=mix(alb,alb*vec3(.74,.80,.55),sat(dn*2.2)*.75);
 alb*=mix(1.,.56,wet);alb=mix(alb,alb*alb*1.5,wet*.35);rough=mix(rough,.22,wet*(1.-under));
 float sh=shadowAt(P+Ng*mix(.12,.05,sat(dot(Ng,uSun)*1.2)),1.7,.0005);float nl=sat(dot(N,uSun));float back=sat(dot(Ng,uSun)*4.+.6);nl*=back;
 vec3 sun=uSunC*sh;vec3 d=sun*nl;
 if(hw<.0){float at=exp(-dn*1.1);d*=at*(.62+caustics(P,dn)*exp(-dn*.45));}
 else{float up=sat(1.-N.y*1.2)*smoothstep(1.9,.15,hw)*smoothstep(-.1,.3,ao);d+=uSunC*.11*up*caustics(vec3(P.x+P.y*.8,0.,P.z-P.y*.6),.25)*uSInfo.z;} // light thrown up off the water
 vec3 a=amb(N,ao*bright);vec3 c=alb*(d+a+uSunC*.030*ao);
 float f=pow(1.-sat(dot(N,V)),5.);if(under<.5){c+=sun*ggx(N,V,uSun,max(rough,.12))*mix(.04,.035,wet)*nl*mix(3.1,2.2,wet);c+=wet*(.02+.5*f)*amb(reflect(-V,N),ao)*1.1;}
 return c;}
`;
export const LAND_VS = /*glsl*/`
in vec4 aPos;in vec4 aA;in vec4 aB;in vec2 aNrm;uniform vec3 uMn,uSc;uniform mat4 uVP;out vec3 P;out vec3 vN;out vec4 vA;out vec4 vB;
vec3 octD0(vec2 o){vec3 n=vec3(o,1.-abs(o.x)-abs(o.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}
void main(){P=uMn+aPos.xyz*uSc;vN=octD0(aNrm);vA=aA;vB=aB;gl_Position=uVP*vec4(P,1.);}`;
export const LAND_FS = COMMON + GROUND + /*glsl*/`
in vec3 P;in vec3 vN;in vec4 vA;in vec4 vB;out vec4 o;
#define PK(v,k) if(v>wa){b=a;wb=wa;a=k;wa=v;}else if(v>wb){b=k;wb=v;}
void main(){vec3 N=normalize(vN);vec3 dx=dFdx(P),dy=dFdy(P);float w5=max(0.,1.-vA.x-vA.y-vA.z-vA.w-vB.x);
 // the two strongest of six kinds of ground, written out by hand: phone chips dislike lists read with a changing number
 int a=0,b=1;float wa=-1.,wb=-1.;PK(vA.x,0)PK(vA.y,1)PK(vA.z,2)PK(vA.w,3)PK(vB.x,4)PK(w5,5)
 float str=uDetail;Gr g=ground(a,P,dx,dy,N,str);float ka=1.;
 if(wb>.06){Gr h=ground(b,P,dx,dy,N,str);float ha=g.c.a+wa*1.6,hb=h.c.a+wb*1.6;float m=max(ha,hb)-.18;float qa=max(ha-m,0.),qb=max(hb-m,0.);ka=qa/(qa+qb);g.c=mix(h.c,g.c,ka);g.n=mix(h.n,g.n,ka);g.wn=mix(h.wn,g.wn,ka);}
 float hv=(vB.z*255.-128.)/127.;float hw=sign(hv)*hv*hv*4.;hw+=(g.c.a-.5)*.03;
 vec3 n=normalize(N+g.wn*1.25);float big=vB.w-.5;
 vec3 alb=g.c.rgb;float rock=(a==1||a==2?ka:0.)+(b==1||b==2?1.-ka:0.);
 {float cw=(a==1?ka:0.)+(b==1?1.-ka:0.),sw=(a==3?ka:0.)+(b==3?1.-ka:0.);
  // limestone the color of his paintings: warm tan, browner where floods have stained it, pale only on fresh faces
  float st=texture(uGA,vec3(P.xz*.11+P.y*.05,4.)).a,s2=texture(uGA,vec3(P.zx*.031+7.,1.)).a;float fl=smoothstep(1.5,.10,hw)*.40+smoothstep(.40,.80,st)*.40+(s2-.5)*.5;vec3 tan0=vec3(.67,.585,.45),brn=vec3(.54,.45,.335);alb=mix(alb,alb*mix(tan0,brn,sat(fl)),cw);alb=mix(alb,alb*vec3(.80,.70,.58),sw);
  alb*=mix(1.,.68+.55*g.c.a,cw*.75);float gw=(a==0?ka:0.)+(b==0?1.-ka:0.);alb=mix(alb,alb*vec3(.80,.735,.64),gw);}if(a==2||b==2){float sg=dot(alb,vec3(.3,.5,.2));alb=mix(alb,vec3(sg)*vec3(1.02,1.,.97)*.86,.72*(a==2?ka:1.-ka));}alb*=1.+big*.30;alb=mix(alb,alb*vec3(1.06,1.,.86),sat(big+.3));
 // moss where it is shady and damp
 float mo=sat((N.y-.15)*1.6)*smoothstep(.62,.30,vB.y)*smoothstep(1.5,.15,hw)*step(0.,hw)*rock*smoothstep(.35,.75,g.c.a+big*.6);alb=mix(alb,vec3(.075,.115,.028)*(1.+g.c.a),mo*.85);
 float ao=vB.y*mix(.45,1.,g.n.a);
 vec3 c=lit(alb,n,N,P,g.n.b,ao,hw,rock,1.);o=vec4(haze(c,P),1.);}`;
// backups for the ground. 1: one kind of ground at a time. 2: three plain picture reads and simple light.
export const LAND_FS1 = COMMON + GROUND + /*glsl*/`
in vec3 P;in vec3 vN;in vec4 vA;in vec4 vB;out vec4 o;
void main(){vec3 N=normalize(vN);float m=0.,b=vA.x;if(vA.y>b){m=1.;b=vA.y;}if(vA.z>b){m=2.;b=vA.z;}if(vA.w>b){m=3.;b=vA.w;}if(vB.x>b){m=4.;b=vB.x;}float w5=1.-vA.x-vA.y-vA.z-vA.w-vB.x;if(w5>b)m=5.;
 vec2 u=abs(N.y)>.6?P.xz:abs(N.x)>abs(N.z)?vec2(P.z,-P.y):vec2(P.x,-P.y);vec4 c=texture(uGA,vec3(u*.56,m)),n=texture(uGN,vec3(u*.56,m));vec3 alb=c.rgb*(m<.5?vec3(.80,.735,.64):m<1.5?vec3(.60,.52,.40):m>2.5&&m<3.5?vec3(.80,.70,.58):vec3(1.));
 float hv=(vB.z*255.-128.)/127.;float hw=sign(hv)*hv*hv*4.+(c.a-.5)*.03;vec3 q=abs(N.y)>.6?vec3(n.x*2.-1.,0.,1.-n.y*2.):vec3(0.,n.y*2.-1.,0.);
 o=vec4(haze(lit(alb,normalize(N+q*uDetail),N,P,n.b,vB.y*mix(.45,1.,n.a),hw,m>.5&&m<2.5?1.:0.,1.),P),1.);}`;
export const LAND_FS2 = /*glsl*/`
in vec3 P;in vec3 vN;in vec4 vA;in vec4 vB;out vec4 o;uniform sampler2DArray uGA;uniform vec3 uSun,uSunC,uSkyC,uCam;uniform vec4 uHaze;
void main(){vec3 N=normalize(vN);float w5=clamp(1.-vA.x-vA.y-vA.z-vA.w-vB.x,0.,1.);vec3 t=vec3(.31,.25,.16)*vA.x+vec3(.40,.31,.19)*vA.y+vec3(.13,.13,.125)*vA.z+vec3(.28,.20,.11)*vA.w+vec3(.237,.161,.094)*vB.x+vec3(.236,.148,.064)*w5;
 vec2 u=abs(N.y)>.6?P.xz:vec2(P.x+P.z,-P.y);vec3 g=texture(uGA,vec3(u*.56,0.)).rgb;float k=dot(g,vec3(.33))/.33;t*=.35+.65*k;
 float hv=(vB.z*255.-128.)/127.;t*=hv<.12?.60:1.;vec3 c=t*(uSunC*max(dot(N,uSun),0.)*.55+uSkyC*(.45+.4*N.y)*vB.y);float d=length(P-uCam);c=mix(uHaze.rgb,c,exp(-d*uHaze.w));o=vec4(c,1.);}`;
export const LAND_VS3 = /*glsl*/`
in vec3 aPos;in vec4 aA;in vec4 aB;in vec3 aNrm;uniform mat4 uVP;out vec3 P;out vec3 vN;out vec4 vA;out vec4 vB;
void main(){vec3 p=aPos;P=p;vN=aNrm;vA=aA;vB=aB;gl_Position=uVP*vec4(p,1.);}`;
export const PROBE_FS = 'in vec2 vUV;out vec4 o;uniform sampler2D uT,uDp;void main(){vec3 c=texture(uT,vUV).rgb;float s=c.r+c.g+c.b;o=vec4(texture(uDp,vUV).r<.9999?1.:0.,(s>.0005&&s<200.)?1.:0.,0.,1.);}';
export const SPOTS_FS = 'in vec2 vUV;out vec4 o;uniform sampler2D uDp;uniform vec2 uQ[8];void main(){int i=int(gl_FragCoord.x);vec2 q=i<4?(i<2?(i<1?uQ[0]:uQ[1]):(i<3?uQ[2]:uQ[3])):(i<6?(i<5?uQ[4]:uQ[5]):(i<7?uQ[6]:uQ[7]));float d=texture(uDp,q).r;float z=min(.05*300./(300.-d*(300.-.05)),63.9)/64.;float h=floor(z*255.)/255.;o=vec4(h,(z-h)*255.,0.,1.);}';
export const ROCK_VS = /*glsl*/`
in vec4 aPos;in vec4 aA;in vec2 aNrm;in vec4 iX,iY,iZ,iE;uniform mat4 uVP;out vec3 P,vN,L,Ln;out vec4 E;out float vAO;
vec3 octD0(vec2 o){vec3 n=vec3(o,1.-abs(o.x)-abs(o.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}
void main(){vec3 p=aPos.xyz*1.2;vec4 q=vec4(p,1.);P=vec3(dot(iX,q),dot(iY,q),dot(iZ,q));vec3 n=octD0(aNrm);vec3 s=vec3(length(vec3(iX.x,iY.x,iZ.x)),length(vec3(iX.y,iY.y,iZ.y)),length(vec3(iX.z,iY.z,iZ.z)));vec3 m=n/(s*s);vN=vec3(dot(iX.xyz,m),dot(iY.xyz,m),dot(iZ.xyz,m));L=p*s;Ln=n;E=iE;vAO=aA.x;gl_Position=uVP*vec4(P,1.);}`;
export const ROCK_FS = COMMON + GROUND + /*glsl*/`
in vec3 P,vN,L,Ln;in vec4 E;in float vAO;out vec4 o;
float laid(vec2 p,vec2 c,out float id){float r=floor(p.y/c.y);float u=p.x/c.x+mod(r,2.)*.5+.17*h12(vec2(r,3.));float k=floor(u);id=h12(vec2(k,r));vec2 f=vec2((u-k)*c.x,p.y-r*c.y);return min(min(f.x,c.x-f.x),min(f.y,c.y-f.y));}
void main(){vec3 N=normalize(vN);vec3 q=L+E.y*vec3(7.3,3.1,5.7);float sm=E.w>.5?.45:1.;Gr g=ground(1,q*sm,dFdx(q)*sm,dFdy(q)*sm,normalize(Ln),1.);
 vec3 nn=normalize(Ln+g.wn*(E.w>.5?.45:1.25)*uDetail);// carry the bump from stone space to the world by the smallest turn
 vec3 n0=normalize(Ln);vec3 v=cross(n0,N);float c0=dot(n0,N);vec3 dv=nn-n0;vec3 n=normalize(N+dv+cross(v,dv)+cross(v,cross(v,dv))/(1.+max(c0,-.95)));
 vec3 alb=g.c.rgb*mix(vec3(.54,.455,.345),vec3(.68,.595,.46),fract(E.y*7.7))*(.72+.48*g.c.a);if(E.x<-8.)alb=g.c.rgb*vec3(.92,.86,.76);
 if(E.w>.5){float k=fract(E.y*13.7);alb=mix(alb*1.0,k<.3?vec3(.40,.33,.24):k<.5?vec3(.30,.285,.27):k<.6?vec3(.37,.22,.12):alb*.96,.62)*(.8+.4*g.c.a);}
 if(E.x<-8.){vec3 a=abs(normalize(Ln));float id,e;float r=length(vec2(L.x/3.95,max(L.y-.25,0.)/3.15));if(a.z>.6){float an=atan(max(L.y-.25,0.)/3.15,L.x/3.95)*3.4;if(r<1.14&&L.y>.1){float k=an/.36;id=h12(vec2(floor(k),77.));float f=fract(k)*.36;e=min(min(f,.36-f),(1.14-r)*3.4);}else e=laid(vec2(L.x+50.,L.y+9.),L.y>4.13?vec2(.95,.42):vec2(.66,.31),id);}else if(r<1.05)e=laid(vec2(L.z+9.,atan(max(L.y-.25,0.)/3.15,L.x/3.95)*3.4+20.),vec2(.62,.36),id);else e=laid(vec2(L.z+L.x+50.,L.y+9.),vec2(.66,.31),id);float j=smoothstep(.028,.0,e+(g.c.a-.5)*.03);alb*=mix(vec3(.72,.70,.66),vec3(1.04,1.,.93),id)*(1.-.62*j);n=normalize(n+N*j*-.2);alb=mix(alb,vec3(.10,.10,.075),.45*smoothstep(.55,.9,fract(id*7.3))*smoothstep(.4,.7,g.c.a));alb*=mix(.62,1.,smoothstep(-.2,.9,L.y));}
 float hw=E.x<-8.?P.y-.33:P.y-E.x+(g.c.a-.5)*.02;float ao=(.20+.80*vAO*E.z)*mix(.6,1.,g.n.a);
 float mo=E.w>.5?0.:sat((N.y-.25)*1.8)*smoothstep(.66,.3,E.z)*smoothstep(1.3,.1,hw)*step(0.,hw)*smoothstep(.35,.7,g.c.a+fract(E.y*3.3)*.3-.1);alb=mix(alb,vec3(.075,.115,.028)*(1.+g.c.a),mo*.9);
 // leaves of dust and earth where it meets the ground
 vec3 c=lit(alb,n,N,P,g.n.b,ao,hw,1.,1.);o=vec4(haze(c,P),1.);}`;
export const DEPTH_FS = 'void main(){}';
// ---- sky ----
export const SKY = /*glsl*/`
uniform sampler2D uSkyT;
vec3 skyCol(vec3 d){float e=max(d.y,0.);float s=max(dot(d,uSun),0.);vec3 z=vec3(.085,.27,.60),h=vec3(.74,.80,.78);vec3 c=mix(h,z,1.-pow(1.-e,2.6))*uSkyK();c+=uSunC*(.030*pow(s,3.)+.075*pow(s,24.)+.35*pow(s,300.));return c;}
vec3 skyFull(vec3 d,float lod){vec3 c=skyCol(d);float e=asin(clamp(d.y,-1.,1.));if(e>.012){float v=1.-sqrt(sat((e-.012)/1.45));float az=atan(d.x,-d.z)/6.2831853+uTime*.00006;vec3 k=textureLod(uSkyT,vec2(az,v),lod).rgb;float s=max(dot(d,uSun),0.);float al=smoothstep(.12,1.,k.b);vec3 cl=uSunC*(k.r*.42+.10)*(1.+.5*pow(s,5.))+vec3(.62,.74,.95)*(k.g*.62+.26);cl=mix(cl,c,.14);c=mix(c,cl,al*uCloud);}return c;}
`.replace('uSkyK()', '1.');
export const SKY_VS = 'in vec3 aPos;out vec3 D;uniform mat4 uIVP;void main(){gl_Position=vec4(aPos.xy,1.,1.);vec4 a=uIVP*vec4(aPos.xy,1.,1.);vec4 b=uIVP*vec4(aPos.xy,-1.,1.);D=a.xyz/a.w-b.xyz/b.w;}';
export const SKY_FS = COMMON + SKY + 'in vec3 D;out vec4 o;void main(){vec3 d=normalize(D);vec3 c=skyFull(d,0.);c+=uSunC*14.*smoothstep(.99985,.99995,dot(d,uSun));float g=smoothstep(.05,-.08,d.y);c=mix(c,hazeCol(d)*.8,g);o=vec4(c,1.);}';
// ---- water ----
export const WATER_VS = /*glsl*/`
in vec4 aPos;in vec4 aA;in vec4 aB;uniform vec3 uMn,uSc;uniform mat4 uVP;out vec3 P;out vec2 F;out vec2 K;
void main(){P=uMn+aPos.xyz*uSc;F=aA.xy*2.4;K=aB.xy;gl_Position=uVP*vec4(P,1.);}`;
export const WATER_FS = COMMON + SKY + /*glsl*/`
in vec3 P;in vec2 F;in vec2 K;out vec4 o;uniform sampler2D uSc0,uDp,uFoam;uniform samplerCube uEnv;uniform mat4 uVP,uIVP,uV;uniform vec4 uRes;uniform vec3 uRing[12];uniform float uSSR;
float lz(float d){return .05*300./(300.-d*(300.-.05));} // eye distance from the depth picture (near .05, far 300)
vec2 rip(vec2 p,vec2 f,float k,float l){vec2 a=texture(uWaterT,p*k-f*k,l).xy-.5;return a;}
void main(){vec2 uv=gl_FragCoord.xy*uRes.zw;vec3 V=uCam-P;float dist=length(V);V/=dist;float me=1./gl_FragCoord.w;
 float sp=length(F);vec2 fd=F*.55;float ph=fract(uTime*.28),ph2=fract(uTime*.28+.5),bl=abs(ph*2.-1.);
 float fine=1./(1.+dist*.10);
 vec2 r1=mix(rip(P.xz,fd*ph*2.2,.62,0.),rip(P.xz+7.3,fd*ph2*2.2,.62,0.),bl);
 vec2 r2=mix(rip(P.zx*1.02,fd.yx*ph*2.2,1.9,0.),rip(P.zx+3.1,fd.yx*ph2*2.2,1.9,0.),bl).yx;
 vec2 still=rip(P.xz,vec2(uTime*.05,uTime*.031),.23,0.)+rip(P.zx,vec2(-uTime*.04,uTime*.05),.41,0.).yx;
 float amp=.05+min(sp,1.6)*.42+K.y*.35;float g=gust(P.xz*3.);
 vec2 nn=r1*amp*1.0+r2*amp*.95*fine+still*(.055+.05*g);
 for(int i=0;i<12;i++){vec3 q=uRing[i];if(q.z<=0.)continue;float a=q.z;vec2 d=P.xz-q.xy;float l=length(d)+1e-4;float R=a*.42;float e=l-R;float w=.055+a*.03;nn+=d/l*sin(e*62./(1.+a*1.4))*exp(-e*e/(w*w))*.30*exp(-a*1.5)*smoothstep(0.,.1,a);}
 vec3 N=normalize(vec3(-nn.x,1.,-nn.y));
 // what lies beneath, bent
 float d0=lz(texture(uDp,uv).r)-me;float sd=sat(d0*2.2);
 vec2 off=(uV*vec4(N.x,0.,N.z,0.)).xy*vec2(uRes.y/uRes.x,1.)*.16*sd/(1.+me*.30);vec2 u2=clamp(uv+off,uRes.zw,1.-uRes.zw);float dd=texture(uDp,u2).r;float z2=lz(dd);if(z2<me+.004){u2=uv;dd=texture(uDp,uv).r;z2=lz(dd);}
 vec4 bp=uIVP*vec4(u2*2.-1.,dd*2.-1.,1.);bp/=bp.w;float dep=max(P.y-bp.y,0.),path=max(length(bp.xyz-P),dep);
 vec3 under=texture(uSc0,u2).rgb;vec3 ab=vec3(.50,.16,.30);vec3 T=exp(-ab*path*1.0);float sh=shadowAt(P,3.,.0006);
 vec3 body=(uSunC*(.10+.22*sh)*.19+uSkyC*.30)*vec3(.120,.195,.125);under=under*T+body*(1.-exp(-path*.26));
 // what lies above, mirrored
 float nv=max(dot(N,V),.0);vec3 N2=normalize(vec3(N.x*.7,1.,N.z*.7));vec3 R=reflect(-V,N2);R.y=max(R.y,.015);R=normalize(R);float fr=.022+.978*pow(1.-max(dot(N2,V),0.),5.);
 vec3 env=texture(uEnv,R).rgb;vec3 rf=env;float ok=0.;
 #ifdef SSR
 if(fr>.028){vec3 ro=P+vec3(0.,.01,0.);float st=.18+dist*.028;float t=st*(.9+.05*ign(gl_FragCoord.xy));vec2 hu=vec2(0.);float pt=0.;bool hit=false;
  for(int i=0;i<SSR;i++){vec4 c=uVP*vec4(ro+R*t,1.);if(c.w<=.05)break;vec2 q=c.xy/c.w*.5+.5;if(q.x<0.||q.x>1.||q.y>1.||q.y<0.)break;float z=lz(textureLod(uDp,q,0.).r);float e=c.w-z;if(e>0.&&e<.35+t*.30){hit=true;float a=pt,b=t;for(int k=0;k<4;k++){float m=(a+b)*.5;c=uVP*vec4(ro+R*m,1.);q=c.xy/c.w*.5+.5;if(c.w>lz(textureLod(uDp,q,0.).r))b=m;else a=m;}hu=q;break;}pt=t;t*=1.28;t+=st*.4;}
  if(hit){vec2 e=smoothstep(vec2(0.),vec2(.07),hu)*smoothstep(vec2(0.),vec2(.07),1.-hu);ok=e.x*e.y;rf=mix(env,texture(uSc0,hu).rgb,ok);}}
 #endif
 vec3 c=mix(under,rf,fr);
 // sun glitter
 vec3 H=normalize(V+uSun);vec2 n4=rip(P.xz,fd*ph*2.2+uTime*.021,3.7,0.)+rip(P.zx,-vec2(uTime*.033),5.3,0.).yx;vec3 N3=normalize(vec3(-nn.x*1.5-n4.x*.42,1.,-nn.y*1.5-n4.y*.42));float gl=pow(max(dot(N3,H),0.),2600./(1.+dist*.20));gl=smoothstep(.12,1.,gl);c+=uSunC*vec3(1.,.95,.86)*gl*sh*.36*smoothstep(.0,.06,d0);
 // foam and bubbles where it tumbles
 vec2 f1=P.xz-fd*ph*2.2,f2=P.xz+5.7-fd*ph2*2.2;float fo=mix(texture(uFoam,f1*.55).r,texture(uFoam,f2*.55).r,bl)*.62+mix(texture(uFoam,f1.yx*2.3).r,texture(uFoam,f2.yx*2.3).r,bl)*.50;float fr0=max(0.,K.x*1.08-.10)+K.y*.38;float ft=mix(.80,1.0,K.y)*(1.-exp(-1.35*fr0))*mix(.72,1.06,smoothstep(.30,.72,texture(uFoam,f1*.17+.37).r+.25*g))*smoothstep(0.,.07,d0); // never a solid white sheet: always threads with holes, thinning out where the water meets the shore
 float fm=smoothstep(1.04-ft*.78,1.42-ft*.80,fo+.10*fine);
 float edge=smoothstep(.0,.05,d0);c=mix(c,(uSunC*sh*.36+amb(vec3(0.,1.,0.),.8)*.62)*vec3(.92,.88,.79)*.62*(.62+.38*fm*fine),sat(fm)*(.34+.34*smoothstep(.55,1.,ft))*smoothstep(0.,.02,ft));
 c=haze(c,P);o=vec4(mix(texture(uSc0,uv).rgb,c,smoothstep(0.,.018,d0)),1.);}`;
