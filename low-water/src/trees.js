// Winter trees: three mesh ranges, then lit impostors baked at start-up, and their own shadow casters.
// Use: T = makeTrees({...}); T.add(kind, x, y, z, height, yaw); T.finish(); T.update(x, z, hidden) whenever the camera has moved.
import * as ye from "three";
import { SHADOW, LIGHT } from "./light.js";
import { ROSETTES } from "./lichen.js";
import { SPECIES, grow, meshes, rng, Ribbons, Tubes } from "./grow.js";

// ranges in metres for a 14 m tree: start and end of each cross-fade
const FADE = [[7.5, 9.5], [21, 26], [54, 66]];
const AZ = 8; // baked directions per tree

// tint: bark multiplier; twigA/twigB: twig colours (sRGB); bark: texture set; dim: metres covered by the scan
const SETS = [
  { kind: "pecan", sp: "pecan", seed: 11, bark: "plate", tint: [0.5, 0.49, 0.48], a: 0x74685c, b: 0x574d45, vines: 4, wraps: 3 },
  { kind: "pecan", sp: "pecan", seed: 29, bark: "ridge", tint: [0.56, 0.56, 0.56], a: 0x746a5f, b: 0x584f48 },
  { kind: "elm", sp: "elm", seed: 5, bark: "ridge", tint: [0.48, 0.47, 0.465], a: 0x6c5e54, b: 0x4c413b, mistletoe: 1, wraps: 2 },
  { kind: "elm", sp: "hackberry", seed: 17, bark: "smooth", tint: [0.74, 0.74, 0.725], a: 0x7b7166, b: 0x5d544b, vines: 5, mistletoe: 2, wraps: 2 },
  { kind: "redoak", sp: "oak", seed: 3, bark: "ridge", tint: [0.47, 0.46, 0.455], a: 0x71665b, b: 0x50463f },
  { kind: "redoak", sp: "oak", seed: 41, bark: "ridge", tint: [0.45, 0.44, 0.435], a: 0x6c6157, b: 0x4c433c, leaves: 0.34, rare: 0.35 },
  { kind: "sycamore", sp: "sycamore", seed: 8, bark: "plate", tint: [0.88, 0.86, 0.82], a: 0x9a8f80, b: 0x7c7266, syc: 1 },
  { kind: "willow", sp: "willow", seed: 13, bark: "ridge", tint: [0.7, 0.7, 0.71], a: 0x8f7a58, b: 0x6b5a45 },
  { kind: "willow", sp: "clump", seed: 21, bark: "ridge", tint: [0.68, 0.68, 0.69], a: 0x8a775c, b: 0x66574a, rare: 0.5 },
  { kind: "clump", sp: "clump", seed: 33, bark: "ridge", tint: [0.74, 0.74, 0.76], a: 0x837462, b: 0x645749, vines: 2 },
  { kind: "sapling", sp: "sapling", seed: 2, bark: "smooth", tint: [1, 1, 1], a: 0x8c8071, b: 0x6a5f55 },
  { kind: "sapling", sp: "sapling", seed: 52, bark: "smooth", tint: [0.9, 0.9, 0.9], a: 0x7f6f63, b: 0x5f534b },
  { kind: "dogwood", sp: "dogwood", seed: 4, bark: "smooth", tint: [1.05, 1, 0.97], a: 0x957f70, b: 0x6e5448 },
  { kind: "dogwood", sp: "dogwood", seed: 61, bark: "smooth", tint: [1, 1, 1], a: 0x8d8172, b: 0x6b6055 },
  { kind: "brush", sp: "brush", seed: 6, bark: "smooth", tint: [1, 1, 1], a: 0x9a8b79, b: 0x6f6154 },
  // near: how much sooner than a big tree it is drawn with fewer twigs; reach: metres beyond which it is left out
  { kind: "bramble", sp: "bramble", seed: 15, bark: "smooth", tint: [0.8, 0.77, 0.73], a: 0x706459, b: 0x463c35, near: 4.6, reach: 95, sprigs: { cells: [1, 1, 3], step: 0.7, size: 0.05, top: 0.8 } },
  { kind: "greenbrier", sp: "greenbrier", seed: 27, bark: "smooth", tint: [0.8, 0.77, 0.73], a: 0x6c6152, b: 0x473e34, near: 4.6, reach: 95, sprigs: { canes: 1, cells: [2, 2, 3, 1], step: 0.34, size: 0.058, top: 1 } },
  { kind: "coralberry", sp: "coralberry", seed: 19, bark: "smooth", tint: [0.8, 0.74, 0.7], a: 0x6f5a4e, b: 0x4d3b33, near: 6.5, reach: 42, sprigs: { cells: [0, 1, 1], step: 0.055, size: 0.06, top: 1 } },
  { kind: "deadfall", sp: "deadfall", seed: 23, bark: "smooth", tint: [1.15, 1.13, 1.08], a: 0xa09789, b: 0x554c43, near: 2.6, reach: 40 },
  { kind: "lichen", sp: "lichen", seed: 44, bark: "smooth", tint: [1.35, 1.38, 1.36], a: 0xa09c90, b: 0x77726a, pale: 1 },
  { kind: "cedar", sp: "cedar", seed: 9, bark: "cedar", tint: [1, 0.97, 0.94], a: 0x6d5a4a, b: 0x54463a },
  { kind: "cedar", sp: "cedar", seed: 77, bark: "cedar", tint: [1, 0.97, 0.94], a: 0x6d5a4a, b: 0x54463a },
];
const DIM = { ridge: 1, plate: 1.7, smooth: 1.6, cedar: 2 };
const sl = (c) => Math.pow(c, 2.2);
const hex = (h) => new ye.Vector3(sl(((h >> 16) & 255) / 255), sl(((h >> 8) & 255) / 255), sl((h & 255) / 255));

// place = x,y,z,scale   turn = cos, sin of yaw, range factor, seed
const PLACE = `
attribute vec4 place,turn;
uniform vec3 eye;uniform vec4 band;uniform float time,pxScale,zoom;uniform vec4 flatCam;
vec3 rot(vec3 v){return vec3(turn.x*v.x+turn.y*v.z,v.y,turn.x*v.z-turn.y*v.x);}
// turn.w = lean number + seed: the stem is sheared to one side, by the same amount in every range
vec3 stand(vec3 q){float n=floor(turn.w),a=mod(n,16.)*.392699,k=floor(n/16.)*.06*max(q.y,0.);return q+place.xyz+vec3(cos(a)*k,0.,sin(a)*k);}
float reach(){return distance(eye.xz,place.xz)*turn.z*zoom;}
// light morning air: slow lean plus a small shiver at the tips
vec3 wind(vec3 p,float k){
 #ifdef BAKE
 return p;
 #else
 float a=sin(time*.8+p.x*.11+p.z*.16)+.5*sin(time*1.37+p.x*.23-p.z*.19),b=sin(time*2.9+p.x*1.7+p.y*1.3+p.z*1.1+turn.w*9.);
 // trees and brush on the dam lean with the gusts and thrash
 float gale=smoothstep(14.,20.,place.y);
 if(gale>0.){float w=dot(place.xz,vec2(.22,.975))*.16-time*1.45,s=.5+.5*sin(w),q=sin(time*5.3+p.x*1.1+p.y*.9+turn.w*20.)*sin(time*2.1+turn.w*9.);
  p+=vec3(.24,-.16,.95)*gale*k*(.06+.13*s*s+.05*q)*min(k,1.6);}
 return p+vec3(.8,-.12,.55)*k*k*(.022*a+.008*b);
 #endif
}`;
const BAND = `
 #if defined(BAKE)||defined(CASTER)
 float d=0.;
 #else
 float d=reach();
 #endif
`;

const RIB_V = `
attribute vec4 axis,prop;
varying vec3 wp,vT;varying vec2 vS;varying vec4 vInfo;
${PLACE}
void main(){
 vec3 p=wind(stand(rot(position)*place.w),prop.z),T=rot(axis.xyz);
 float r=prop.x*prop.x*.06*mix(1.,place.w,.7),w=1.;
 ${BAND}
 vec3 V;float px;
 if(flatCam.w>0.){V=flatCam.xyz;px=flatCam.w;}
 else{V=cameraPosition-p;px=max(.05,(viewMatrix*vec4(p,1.)).z*-1.)*pxScale;V=normalize(V);}
 float W=max(r,px*.62),cov=r/W;
 #ifdef CASTER
 // one stick in n survives at full texel width, so the mean shade stays right
 if(fract(dot(axis.xyz,vec3(7.1,3.3,5.7))+prop.y*13.+turn.w*7.)>cov*1.25)W=0.;
 #endif
 #ifndef BAKE
 #ifndef CASTER
 w=smoothstep(band.x,mix(band.x,band.y,.5),d)*(1.-smoothstep(mix(band.z,band.w,.5),band.w,d));
 if(mirroring>.5)w=max(w,step(d,band.y)*NEARMIRROR);
 w*=smoothstep(.16,.42,distance(cameraPosition,p));
 #endif
 #endif
 vec3 S=cross(T,V);float l=length(S);S=l>1e-3?S/l:vec3(1.,0.,0.);
 p+=S*axis.w*W;
 wp=p;vT=T;vS=vec2(axis.w,cov*w);vInfo=vec4(prop.yw,r/px,prop.x);
 gl_Position=w<=.001?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
}`.replace("uniform vec3 eye", "uniform float mirroring;uniform vec3 eye");

// Mean light on a thin round stick, and its glint against the sun
const STICK = `
vec3 stick(vec3 alb,vec3 T,vec3 V,float s,float wide,float ao,float sh){
 vec3 S=normalize(cross(T,V)),F=normalize(cross(S,T));
 vec3 N=normalize(S*s+F*sqrt(max(0.,1.-s*s)));
 vec3 Lp=sun-T*dot(sun,T);float st=length(Lp);Lp/=max(st,1e-3);
 float ph=acos(clamp(dot(Lp,F),-1.,1.)),mean=st*((PI-ph)*cos(ph)+sin(ph))*.25;
 float d=mix(mean,max(dot(N,sun),0.),smoothstep(.8,2.5,wide));
 vec3 H=normalize(sun+V);float th=dot(T,H),sp=pow(max(0.,1.-th*th),18.)*(.05+.5*pow(1.-max(dot(V,H),0.),4.))*st;
 vec3 up=normalize(mix(F,vec3(0.,1.,0.),.35)+S*s*.5);
 return sunColor*sh*(alb*d+sp*.32)+ao*alb*skyLight(up);
}
// cheap sun test for thin things: one tap near, the wide map beyond
float softSun(vec3 p){
 vec3 l=(toSun*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(l.x-.5),abs(l.y-.5))<.48)return shTap(depthSun,l-vec3(0.,0.,.0009),vec2(0.),.0009);
 return sunFarShade(p+sun*.6);
}`;
const BAKEOUT = `
uniform float bakeMode;
vec4 bakeOut(vec3 a,vec3 N,float twig,float al){return bakeMode<.5?vec4(a*3.*al,al):vec4((vec2(N.x,N.y)*.5+.5)*al,twig*al,al);}`;
const RIB_F = SHADOW + LIGHT + STICK + BAKEOUT + `
varying vec3 vT;varying vec2 vS;varying vec4 vInfo;uniform vec3 twigA,twigB;
void main(){
 vec3 a=mix(twigA,twigB,vInfo.x);
 if(vInfo.x>.93)a=mix(vec3(.045,.062,.02),a,.35);
 if(vInfo.z>1.2){vec3 q=wp*vec3(47.,31.,47.);float g=sin(q.x+1.7*sin(q.y))*sin(q.z+1.3*sin(q.y*.7))*.5+.5;a*=.72+.5*g;a=mix(a,vec3(.25,.265,.2),smoothstep(.86,.97,sin(wp.x*19.+2.*sin(wp.y*23.))*sin(wp.z*17.+wp.y*13.))*.6);}
 a*=mix(.62,1.,vInfo.y)*mix(1.,.8,smoothstep(.3,.6,vInfo.w));
 #ifdef BAKE
 vec3 T=normalize(vT),S=normalize(cross(T,vec3(0.,0.,1.)));
 gl_FragColor=bakeOut(a,S*vS.x,1.,vS.y);
 #else
 vec3 V=normalize(cameraPosition-wp);
 float al=vS.y;
 vec3 c=haze(stick(a,normalize(vT),V,vS.x,vInfo.z,vInfo.y,softSun(wp)));
 gl_FragColor=vec4(c*al,al);
 #endif
}`;

const TUBE_V = `
attribute vec4 info;attribute vec3 norm;attribute float flex;attribute vec2 st;
varying vec3 wp,vN;varying vec2 vU;varying vec4 vInfo;varying float vFade;flat varying float vSeed;varying vec3 vRel;
${PLACE}
void main(){
 vSeed=fract(turn.w);
 vec3 q=rot(position)*place.w,p=wind(stand(q),flex*2.);
 ${BAND}
 vFade=1.;
 #ifndef BAKE
 #ifndef CASTER
 float a=mix(band.x,band.y,.5),b=mix(band.z,band.w,.5);
 #ifdef FADES
 vFade=1.-smoothstep(b,band.w,d);if(d<a&&!(mirroring>.5&&NEARMIRROR>.5))vFade=0.;
 #else
 vFade=(d>=a||(mirroring>.5&&NEARMIRROR>.5))&&d<b?1.:0.;
 #endif
 #ifndef SOLID
 // a twig right at the lens thins away smoothly
 if(info.y<.99)p-=rot(norm)*info.y*.12*place.w*(1.-smoothstep(.12,.34,distance(cameraPosition,p)));
 #endif
 #endif
 #endif
 wp=p;vRel=p-cameraPosition;vN=rot(norm);vU=st*place.w;vInfo=info;
 gl_Position=vFade<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
}`.replace("uniform vec3 eye", "uniform float mirroring;uniform vec3 eye");
const TUBE_F = SHADOW + LIGHT + BAKEOUT + `
varying vec3 vN;varying vec2 vU;varying vec4 vInfo;varying float vFade;flat varying float vSeed;varying vec3 vRel;
uniform sampler2D bark,barkN,smoothB;uniform vec3 tint,twigA,twigB;uniform float dim,lich;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
` + ROSETTES + `
void main(){
 #ifdef FADES
 if(vFade<.999&&vFade<ign(gl_FragCoord.xy+13.))discard;
 #endif
 vec2 uv=vU/dim;
 float thick=vInfo.y*.12/max(.01,1.); // radius in metres
 vec3 N=normalize(vN),G=N;
 float fine=1.-smoothstep(.02,.075,thick),groove=1.,shut=1.;
 vec3 a,m;
 #ifndef BAKE
 // deep bark: look into the furrows, keep the sun out of them
 vec3 dp=dFdx(vRel),dq=dFdy(vRel),b0=cross(dq,G),t0=cross(G,dp);vec2 du=dFdx(uv),dv=dFdy(uv);
 vec3 T=b0*du.x+t0*dv.x,B=b0*du.y+t0*dv.y;
 {
  vec3 E=-vRel;float dist=length(E),near=(1.-smoothstep(5.,14.,dist))*(1.-fine),det=dot(dp,b0);E/=dist;
  if(near>0.&&abs(det)>1e-12){
   vec3 gu=T/det,gv=B/det;float deep=.022*near,nv=max(dot(E,G),.3);
   vec2 st=vec2(dot(E,gu),dot(E,gv))/nv*deep;
   float h=textureGrad(barkN,uv,du,dv).b;uv-=st*(.45-h);h=textureGrad(barkN,uv,du,dv).b;uv-=st*(.3-h)*.5;
   h=textureGrad(barkN,uv,du,dv).b;
   vec2 sl=vec2(dot(sun,gu),dot(sun,gv))*.007;
   shut=1.-near*.8*smoothstep(.03,.22,max(textureGrad(barkN,uv+sl,du,dv).b-h,textureGrad(barkN,uv+sl*2.2,du,dv).b-h-.05));
  }
 }
 a=lin(textureGrad(bark,uv,du,dv).rgb);a=mix(a,lum(a)*vec3(1.07,1.,.91),.55)*tint;m=textureGrad(barkN,uv,du,dv).rgb;
 // height against its surroundings: dark furrows, worn grey ridges
 float hd=m.z-textureLod(barkN,uv,5.5).z;groove=mix(mix(.34,1.16,smoothstep(-.13,.10,hd)),1.,fine*.8);
 a*=groove*mix(vec3(1.06,1.,.92),vec3(.98,1.,1.02),smoothstep(-.05,.1,hd));
 #else
 a=tex3(bark,uv);a=mix(a,lum(a)*vec3(1.07,1.,.91),.55)*tint*.92;m=texture2D(barkN,uv).rgb;
 #endif
 // young wood is smoother and carries the twig colour
 vec3 y=mix(twigA,twigB,vInfo.w)*mix(1.,clamp(lum(tex3(smoothB,vU*1.7))/.15,.3,2.2),.8);
 y*=.8+.5*vn(vU*vec2(60.,14.));
 a=mix(a,y,fine*.85);
 float patchy=vn(vU*vec2(2.3,.9)+vInfo.w*40.);
 #ifdef SYC
 // sycamore: brown plates low down, then peeling to cream, grey and olive
 float hgt=vInfo.z*4.,n1=vn(vU*vec2(9.,4.)+3.),n2=vn(vU*vec2(21.,9.));
 float peel=smoothstep(.1,.5,hgt/4.*.75+(n1-.5)*.9+(patchy-.5)*.5-.12)*(1.-.5*fine);
 vec3 cream=mix(vec3(.50,.46,.37),vec3(.60,.57,.49),n2);
 cream=mix(cream,vec3(.27,.26,.17),smoothstep(.52,.6,n1)*.75);
 cream=mix(cream,vec3(.24,.205,.16),smoothstep(.62,.68,vn(vU*vec2(13.,5.)+9.))*.85);
 a=mix(a,cream*(.85+.3*texture2D(smoothB,vU).g),peel);
 m.xy=mix(m.xy,vec2(.5),peel*.85);m.z=mix(m.z,.75,peel);
 #endif
 #ifndef BAKE
 {
  float k=inversesqrt(max(dot(T,T),dot(B,B))+1e-20);
  vec2 g=(m.xy*2.-1.)*(1.-.45*fine);
  N=normalize(N+(T*g.x-B*g.y)*k*1.7);
 }
 #endif
 float ao=vInfo.x*mix(1.,.45+.65*m.z,1.-fine);
 // pale crustose lichen and a green-grey film on the damp side, mud and algae near the soil
 #ifndef SYC
 float li=smoothstep(.62,.8,vn(vU*vec2(17.,11.)+vInfo.w*9.)*.6+patchy*.55)*(.35+.3*G.y);
 a=mix(a,vec3(.27,.285,.235),li*.55*(1.-fine*.5));
 {
  // shield lichens: some trees carry hundreds, most a few; they like the lit, damp upper side of leaning wood
  float load=lich*mix(.10,.95,smoothstep(.45,1.,fract(vSeed*7.31+.2)))*(.55+.45*patchy)*(.8+.5*G.y)*smoothstep(.05,.5,vInfo.z*4.);
  #ifdef BAKE
  a=mix(a,vec3(.33,.37,.33),lich*.14);
  #else
  vec4 ro=rosettes(vU,load);
  // the grain of the scan ends at a millimetre; nearer than arm's length finer crumbs take over
  float clo=1.-smoothstep(.5,1.8,length(vRel));if(clo>0.)a*=mix(1.,.5+vn(vU*vec2(620.,330.))*.6+vn(vU*vec2(1700.,1100.))*.45,clo);
  a=mix(a,ro.rgb,ro.a);shut=mix(shut,1.,ro.a*.7);groove=mix(groove,1.,ro.a);
  #endif
 }
 #endif
 #ifdef PALE
 {float q=vn(vU*vec2(46.,38.))*.5+vn(vU*vec2(19.,15.)+4.)*.5;a=mix(a,mix(vec3(.17,.155,.13),vec3(.46,.47,.43),smoothstep(.36,.56,q)),.75);}
 #endif
 a=mix(a,a*vec3(.8,.9,.66),smoothstep(.45,.9,patchy)*max(0.,-G.z*.6+.3)*.6);
 a*=mix(.7,1.,smoothstep(0.,.16,vInfo.z+patchy*.05));
 #ifdef BAKE
 gl_FragColor=bakeOut(a*(.5+.5*ao),N,0.,1.);
 #else
 vec3 V=normalize(cameraPosition-wp);
 float sh=sunshade(wp+G*.05+sun*.07);
 gl_FragColor=vec4(haze(surf(a,N,V,.86,ao*mix(.6,1.,groove),sh*shut*smoothstep(-.05,.22,dot(G,sun)))),1.);
 #endif
}`;

const CARD_V = `
attribute vec4 info;attribute vec3 norm;attribute float flex;attribute vec2 st;
varying vec3 wp,vN;varying vec2 vU;varying vec4 vInfo;varying float vFade;
${PLACE}
void main(){
 vec3 p=wind(stand(rot(position)*place.w),flex*2.);
 ${BAND}
 vFade=1.;
 #ifndef BAKE
 #ifndef CASTER
 vFade=smoothstep(band.x,mix(band.x,band.y,.5),d)*(1.-smoothstep(mix(band.z,band.w,.5),band.w,d));
 if(mirroring>.5)vFade=max(vFade,step(d,band.y)*NEARMIRROR);
 #endif
 #endif
 wp=p;vN=rot(norm);vU=st;vInfo=info;
 gl_Position=vFade<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
}`.replace("uniform vec3 eye", "uniform float mirroring;uniform vec3 eye");
const CARD_F = SHADOW + LIGHT + STICK + BAKEOUT + `
varying vec3 vN;varying vec2 vU;varying vec4 vInfo;varying float vFade;
uniform sampler2D leafA,leafB;
void main(){
 vec4 t=texture2D(leafA,vU,-1.1);
 float al=clamp(t.a*1.5,0.,1.);
 #ifdef CASTER
 if(al<.5)discard;gl_FragColor=vec4(1.);
 #else
 if(al<.16)discard;
 vec4 b=texture2D(leafB,vU,-1.1);
 vec3 a=t.rgb/max(t.a,.02)/3.;
 a*=mix(vec3(.88,.92,.9),vec3(1.16,1.08,.98),vInfo.y);
 vec2 n=b.rg/max(b.a,.02)*2.-1.;
 float ao=vInfo.x*(.65+.35*vInfo.z);
 #ifdef BAKE
 gl_FragColor=bakeOut(a*ao,normalize(normalize(vN)+vec3(n,0.)*.4),.25,al>.5?1.:0.);
 #else
 if(vFade<.999&&vFade<ign(gl_FragCoord.xy+5.))discard;
 vec3 V=normalize(cameraPosition-wp),dx=normalize(dFdx(wp)),C=normalize(vN);
 vec3 N=normalize(C+(viewMatrix[0].x*n.x+viewMatrix[1].x*n.y)*vec3(1.,0.,0.)*.5+vec3(0.,n.y*.5,0.)+(viewMatrix[0].z*n.x)*vec3(0.,0.,1.)*.5);
 float s=sunshade(wp+sun*.05);
 vec3 c=leafSurf(a,N,V,ao,s*(.35+.65*ao),.35);
 gl_FragColor=vec4(haze(c),al);
 #endif
 #endif
}`;

const IMP_V = `
attribute vec4 place,turn;
varying vec3 wp,vRight,vTo;varying vec4 vUv;varying vec3 vMix;varying vec2 vC;
uniform vec3 eye;uniform float zoom;uniform vec4 band;uniform vec3 dims[NV];uniform vec3 toward;
void main(){
 int v=int(turn.y+.5);vec3 D=dims[v];
 vec3 to=toward.y>0.?toward:cameraPosition-place.xyz;
 float az=atan(to.x,to.z),d=distance(eye.xz,place.xz)*turn.z*zoom;
 vec3 R=vec3(cos(az),0.,-sin(az));
 float k=(turn.x-az)/(2.*PI)*AZ+AZ*4.,f=fract(k),k0=floor(k);
 float s=D.x*place.w,el=clamp(to.y/length(to),-.5,.9);
 vec2 q=position.xy;
 vec3 p=place.xyz+R*q.x*s+vec3(0.,(q.y*.5+.5)*2.*s+D.y*place.w,0.);
 {float n=floor(turn.w),a=mod(n,16.)*.392699,k=floor(n/16.)*.06*max(p.y-place.y,0.);p+=vec3(cos(a)*k,0.,sin(a)*k);}
 // seen from above the card leans back a little
 p-=normalize(vec3(to.x,0.,to.z))*(q.y*.5+.5)*s*max(el,0.)*.9;
 vec2 c=q*.5+.5;
 vUv=vec4((mod(k0,AZ)+c.x)/AZ,(turn.y+c.y)/float(NV),(mod(k0+1.,AZ)+c.x)/AZ,0.);
 #ifdef CASTER
 vMix=vec3(step(.5,f),1.,fract(turn.w));
 #else
 float e=smoothstep(band.x,mix(band.x,band.y,.5),d);
 vMix=vec3(smoothstep(.3,.7,f),e,fract(turn.w));
 #endif
 vC=q;vRight=R;vTo=normalize(vec3(to.x,0.,to.z));wp=p;
 gl_Position=vMix.y<=.002?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const IMP_F = SHADOW + LIGHT + `
varying vec3 vRight,vTo;varying vec4 vUv;varying vec3 vMix;varying vec2 vC;
uniform sampler2D impA,impB;
void main(){
 vec4 a=mix(texture2D(impA,vUv.xy),texture2D(impA,vUv.zy),vMix.x);
 #ifdef CASTER
 if(a.a<.22+.5*fract(dot(floor(wp*9.),vec3(.37,.71,.53))))discard;
 gl_FragColor=vec4(1.);
 #else
 if(a.a<.012)discard;
 vec4 b=mix(texture2D(impB,vUv.xy),texture2D(impB,vUv.zy),vMix.x);
 vec3 alb=a.rgb/a.a/3.;b/=max(b.a,.01);
 alb*=.86+.3*vMix.z;
 vec2 n=b.xy*2.-1.;
 vec3 N=vRight*n.x+vec3(0.,n.y,0.)+vTo*sqrt(max(.05,1.-dot(n,n)));
 N=normalize(N);
 vec3 V=normalize(cameraPosition-wp);
 // thin wood: mean of round sticks in every direction
 float ph=acos(clamp(dot(V,sun),-1.,1.)),mean=((PI-ph)*cos(ph)+sin(ph))*.2;
 // the sunward half of the crown shades the other half
 float side=dot(normalize(vRight*vC.x+vec3(0.,vC.y*.8+.1,0.)+vTo*.45),sun);
 float sh=sunFarShade(wp+vTo*1.5)*mix(.42,1.,smoothstep(-.55,.6,side));
 vec3 c=alb*(sunColor*sh*mix(max(dot(N,sun),0.)*.85+.06,mean,b.z)+skyLight(normalize(N+vec3(0.,.5,0.)))*(.62+.3*smoothstep(-1.,.8,vC.y)));
 float al=clamp(a.a*1.06,0.,1.)*vMix.y;
 gl_FragColor=vec4(haze(c)*al,al);
 #endif
}`;

// keepOut(x, z, height) -> true where no tree may stand (a clear view of the finds)
export function makeTrees({ St, scene, renderer, camera, tex, mobile, keepOut }) {
  const fade = FADE.map((f) => f.map((x) => x * (mobile ? 0.7 : 1)));
  const own = {
    eye: { value: new ye.Vector3() }, zoom: { value: 1 }, pxScale: { value: 0.001 }, flatCam: { value: new ye.Vector4(0, 0, 0, 0) }, bakeMode: { value: 0 },
    leafA: { value: null }, leafB: { value: null }, impA: { value: null }, impB: { value: null }, toward: { value: new ye.Vector3() }, smoothB: { value: tex.bark_smooth },
  };
  const blend = { transparent: true, depthWrite: false, blending: ye.CustomBlending, blendSrc: ye.OneFactor, blendDst: ye.OneMinusSrcAlphaFactor, blendEquation: ye.AddEquation };
  const dead = new ye.MeshBasicMaterial({ colorWrite: false });
  const mat = (vs, fs, uniforms, defines = {}, extra = {}) => {
    const m = new ye.ShaderMaterial({ uniforms: { ...St, ...own, ...uniforms }, vertexShader: vs, fragmentShader: fs, defines: { NEARMIRROR: "0.", ...defines }, side: ye.DoubleSide, ...extra });
    m.userData.depth = dead;
    return m;
  };
  const only = (fs) => "void main(){gl_FragColor=vec4(1.);}";

  // ---- camera per pass ----
  let pass = 0; // 0 picture, 1 reflection, 2 near shadow, 3 wide shadow
  const size = new ye.Vector2();
  function enter(r, cam) {
    const H = (r.getRenderTarget() || r.getDrawingBufferSize(size)).height;
    if (cam.isOrthographicCamera) {
      pass = cam.right > 100 ? 3 : 2;
      own.flatCam.value.set(St.sun.value.x, St.sun.value.y, St.sun.value.z, (cam.right - cam.left) / H);
      own.toward.value.copy(St.sun.value);
    } else {
      pass = St.mirroring.value > 0.5 ? 1 : 0;
      own.flatCam.value.w = 0; own.toward.value.y = 0;
      own.pxScale.value = 2 / (cam.projectionMatrix.elements[5] * H);
      own.eye.value.copy(camera.position);
    }
  }

  // ---- meshes ----
  const inst = (cap) => {
    const a = new ye.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new ye.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    a.setUsage(ye.DynamicDrawUsage); b.setUsage(ye.DynamicDrawUsage);
    return { a, b, n: 0, cap };
  };
  const ball = new ye.Sphere(new ye.Vector3(), 1e6);
  function geo(kind, src, list) {
    const g = new ye.InstancedBufferGeometry(), A = (n, a, k, norm) => g.setAttribute(n, new ye.BufferAttribute(a, k, norm));
    A("position", src.P.done(), 3);
    if (kind === "rib") { A("axis", src.A.done(), 4, true); A("prop", src.B.done(), 4, true); }
    else {
      const n = src.N.done(), ib = new ye.InterleavedBuffer(n, 4);
      g.setAttribute("norm", new ye.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute("flex", new ye.InterleavedBufferAttribute(ib, 1, 3, true));
      A("st", src.U.done(), 2); A("info", src.B.done(), 4, true);
    }
    const idx = src.I.done();
    g.setIndex(new ye.BufferAttribute(src.v < 65536 ? new Uint16Array(idx) : idx, 1));
    if (list) { g.setAttribute("place", list.a); g.setAttribute("turn", list.b); }
    g.boundingSphere = ball; g.instanceCount = 0;
    return g;
  }
  function put(g, m, list, passes, order) {
    const o = new ye.Mesh(g, m);
    o.frustumCulled = false; o.renderOrder = order; o.matrixAutoUpdate = false;
    o.onBeforeRender = (r, s, cam) => { enter(r, cam); g.instanceCount = passes & (1 << pass) ? list.n : 0; };
    scene.add(o); list.meshes ||= []; list.meshes.push(o);
    return o;
  }

  // ---- species ----
  let sheet = bakeLeaves(renderer, mat, own, St);
  own.leafA.value = sheet[0].texture; own.leafB.value = sheet[1].texture;
  const depthRib = mat(RIB_V, only(), {}, { CASTER: 1 }), depthTube = mat(TUBE_V, only(), {}, { CASTER: 1 }), depthCard = mat(CARD_V, CARD_F, {}, { CASTER: 1 });
  for (const m of [depthRib, depthTube, depthCard]) { m.colorWrite = false; m.userData.depth = m; }
  const fams = SETS.map((s, v) => {
    const sp = SPECIES[s.sp], m = meshes(sp, grow(sp, s.seed), s.seed, s);
    const col = { twigA: { value: hex(s.a) }, twigB: { value: hex(s.b) }, tint: { value: new ye.Vector3(...s.tint) }, bark: { value: tex["bark_" + s.bark] }, barkN: { value: tex["bark_" + s.bark + "_n"] }, dim: { value: DIM[s.bark] }, lich: { value: s.bark === "cedar" ? 0 : s.bark === "smooth" ? 1.15 : 1 } };
    const k = 14 / Math.min(15, Math.max(5, m.top)), lists = [inst(40), inst(220), inst(900), inst(360)];
    const bands = [new ye.Vector4(-2, -1, ...fade[0]), new ye.Vector4(...fade[0], ...fade[1]), new ye.Vector4(...fade[1], ...fade[2])];
    const syc = s.syc ? { SYC: 1 } : s.pale ? { PALE: 1 } : {};
    m.lods.forEach((l, i) => {
      const list = lists[i], caster = i === 3, P = caster ? 4 : i === 0 || s.near ? 1 : 3, band = { value: bands[i] }, near = i === 1 ? { NEARMIRROR: "1." } : {};
      if (l.tube.v) put(geo("tube", l.tube, list), caster ? depthTube : mat(TUBE_V, TUBE_F, { ...col, band }, { ...syc, ...near, ...(i === 2 ? { FADES: 1 } : {}) }), list, P, 0);
      if (l.card.v) put(geo("card", l.card, list), caster ? depthCard : mat(CARD_V, CARD_F, { ...col, band }, near, { alphaToCoverage: true }), list, P, 0);
      if (l.rib.v) put(geo("rib", l.rib, list), caster ? depthRib : mat(RIB_V, RIB_F, { ...col, band }, near, blend), list, P, 3 + (2 - i) * 0.1);
    });
    return { ...s, v, top: m.top, hw: m.hw, k, lists, col, bakeSrc: m.lods[1], S: Math.max(m.hw * 2, m.top + 0.5) * 0.53 };
  });

  // ---- impostors ----
  const NV = fams.length, dims = fams.map((f) => new ye.Vector3(f.S, -0.45 - f.S * 0.02, 0));
  const tile = mobile ? 128 : 192;
  let atlas = bakeTrees();
  own.impA.value = atlas[0].texture; own.impB.value = atlas[1].texture;
  const quad = (list) => {
    const g = new ye.InstancedBufferGeometry();
    g.setAttribute("position", new ye.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    g.setAttribute("place", list.a); g.setAttribute("turn", list.b); g.boundingSphere = ball; g.instanceCount = 0;
    return g;
  };
  const far = inst(16000), farCast = inst(6000), impU = { dims: { value: dims }, band: { value: new ye.Vector4(...fade[2], 1e9, 1e9) } };
  const D = { NV, AZ: AZ + ".", PI: "3.14159265" };
    const noPI = (s) => s.replace("#define PI 3.14159265", "");
  put(quad(far), mat(IMP_V, noPI(IMP_F), impU, D, blend), far, 3, 2);
  const castM = mat(IMP_V, noPI(IMP_F), impU, { ...D, CASTER: 1 }, { colorWrite: false });
  castM.userData.depth = castM;
  put(quad(farCast), castM, farCast, 8, 0);

  function bakeTrees() {
    const W = AZ * tile, H = NV * tile, sc = new ye.Scene(), cam = new ye.OrthographicCamera(0, AZ, NV, 0, -50, 50);
    own.flatCam.value.set(0, 0, 1, 1 / tile);
    const temp = [];
    for (const f of fams) {
      const list = inst(AZ), s = 0.5 / f.S;
      for (let k = 0; k < AZ; k++) {
        const a = (k / AZ) * 2 * Math.PI;
        list.a.setXYZW(k, k + 0.5, f.v - dims[f.v].y * s, 0, s); list.b.setXYZW(k, Math.cos(a), Math.sin(a), 1, 0);
      }
      for (const [kind, V, F, o] of [["tube", TUBE_V, TUBE_F, {}], ["card", CARD_V, CARD_F, {}], ["rib", RIB_V, RIB_F.replace("bakeOut(a,", "bakeOut(a*(.75+.25*vInfo.y),"), blend]]) {
        const src = f.bakeSrc[kind];
        if (!src.v) continue;
        const g = geo(kind, src, list);
        g.instanceCount = AZ;
        const m = new ye.Mesh(g, mat(V, F, f.col, { BAKE: 1, ...(f.syc ? { SYC: 1 } : f.pale ? { PALE: 1 } : {}) }, o));
        m.frustumCulled = false; m.renderOrder = kind === "rib" ? 1 : 0;
        sc.add(m); temp.push(g, m.material);
      }
    }
    const rts = shoot2(renderer, sc, cam, W, H, own, mobile ? 2 : 4);
    temp.forEach((t) => t.dispose());
    return rts;
  }

  // Single branches in world coordinates. sticks: [from, to, radius, end radius] or { pts: [[x,y,z]...], r: [...], side: twig count, len }, at: origin of pts
  function snag(sticks, fam = 4, at = new ye.Vector3(), lichen = 0.4, solid = false) {
    const src = { tube: new Tubes(), rib: new Ribbons() }, R = rng(31), list = { a: new ye.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4), b: new ye.InstancedBufferAttribute(new Float32Array([1, 0, 0, lichen]), 4), n: 1 };
    const path = (pts, rad) => {
      const n = pts.length, s = { n, lvl: 5, L: 1, r0: rad[0], P: new Float32Array(n * 3), D: new Float32Array(n * 3), R: Float32Array.from(rad) };
      pts.forEach((p, i) => { p.toArray(s.P, i * 3); pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize().toArray(s.D, i * 3); });
      if (rad[0] < 0.0045) src.rib.add(s, 0, n - 1, 1, R(), 0, 0, () => 0.9); else src.tube.add(s, 0, n - 1, 1, rad[0] > 0.02 ? 10 : 7, R(), 0, 0, () => 0.9, 0, R);
      return pts;
    };
    const stick = (p, q, r0, r1, n, wild) => {
      const pts = [], rad = [], L = p.distanceTo(q);
      for (let i = 0; i < n; i++) { const t = i / (n - 1), v = p.clone().lerp(q, t), k = Math.sin(t * Math.PI) * L * wild; v.x += (R() - 0.5) * k; v.y += Math.sin(t * Math.PI) * L * 0.05 + (R() - 0.5) * k; v.z += (R() - 0.5) * k; pts.push(v); rad.push(r0 + (r1 - r0) * Math.pow(t, 0.8)); }
      return path(pts, rad);
    };
    // zigzag side shoots with buds, and smaller ones on them
    const shoot = (p, dir, L, r, deep) => {
      const n = Math.max(4, Math.round(L / 0.05)), pts = [p.clone()], rad = [r], d = dir.clone().normalize(), q = p.clone();
      for (let i = 1; i < n; i++) { d.x += (R() - 0.5) * 0.36; d.y += (R() - 0.5) * 0.36 + 0.05; d.z += (R() - 0.5) * 0.36; d.normalize(); q.addScaledVector(d, L / (n - 1)); pts.push(q.clone()); rad.push((r + (0.0012 - r) * (i / (n - 1))) * (i & 1 ? 1.25 : 0.95)); }
      path(pts, rad);
      if (deep) for (let i = 1; i < n - 1; i++) if (R() < 0.75) shoot(pts[i], d.clone().multiplyScalar(0.6).add(new ye.Vector3(R() - 0.5, R() - 0.35, R() - 0.5).multiplyScalar(1.6)), L * (0.25 + 0.35 * R()), Math.max(0.0015, r * 0.5), deep - 1);
    };
    let first;
    for (const k of sticks) {
      if (k.pts) {
        const cv = new ye.CatmullRomCurve3(k.pts.map((p) => new ye.Vector3(...p).add(at))), n = (k.pts.length - 1) * 5 + 1, pts = [], rad = [];
        for (let i = 0; i < n; i++) { const f = (i / (n - 1)) * (k.r.length - 1), j = Math.min(k.r.length - 2, Math.floor(f)), u = f - j; pts.push(cv.getPoint(i / (n - 1))); rad.push((k.r[j] + (k.r[j + 1] - k.r[j]) * u) * (1 + 0.1 * Math.sin(i * 2.1))); }
        path(pts, rad); first ||= pts[0];
        for (let i = 0; i < (k.side || 0); i++) { const t = (k.from || 0.2) + (1 - (k.from || 0.2)) * ((i + R() * 0.7) / k.side), j = Math.min(n - 1, Math.floor(t * (n - 1))), a = i * 2.4 + R(); shoot(pts[j], new ye.Vector3(Math.cos(a), 0.15 + R() * 0.7, Math.sin(a)), k.len * (0.5 + 0.8 * R()) * (1.15 - 0.6 * t), Math.min(rad[j] * 0.6, 0.0021 + k.len * 0.004), k.len > 0.5 ? 2 : k.deep ?? 1); }
      } else {
        const [p, q, r0, r1] = k, pts = stick(p, q, r0, r1, 9, 0.02);
        first ||= p;
        for (let i = 3; i < 9; i++) shoot(pts[i], new ye.Vector3((R() - 0.5) * 2, 0.3 + R(), (R() - 0.5) * 2), 0.25 + 0.35 * R(), 0.005, 1);
      }
    }
    const group = new ye.Group(), f = fams[fam], band = { value: new ye.Vector4(-2, -1, 1e8, 1e9) }, mt = mat(TUBE_V, TUBE_F, { ...f.col, band }, solid ? { SOLID: 1 } : {});
    mt.userData.depth = depthTube;
    const ball2 = new ye.Sphere(first.clone(), 6);
    for (const [kind, m] of [["tube", mt], ["rib", mat(RIB_V, RIB_F, { ...f.col, band }, {}, blend)]]) {
      const g = geo(kind, src[kind], list), o = new ye.Mesh(g, m);
      g.instanceCount = 1; g.boundingSphere = ball2; o.frustumCulled = false; o.renderOrder = kind === "rib" ? 3 : 0;
      o.onBeforeRender = (r, s, cam) => enter(r, cam);
      group.add(o);
    }
    scene.add(group);
    group.geometry = { boundingSphere: ball2 }; // what the distance test in the game reads
    return group;
  }

  // ---- the forest ----
  const store = [];
  let X, Y, Z, C, SN, SC, K, SD, V, YAW, N = 0, order, bin;
  const byKind = {};
  fams.forEach((f) => (byKind[f.kind] ||= []).push(f));
  const pick = rng(4242);
  // lean: how far the top is displaced to x and z, as a share of the height
  const tilt = (lx, lz) => { const k = Math.min(15, Math.round(Math.hypot(lx, lz) / 0.06)); return k * 16 + ((Math.round(Math.atan2(lz, lx) / 0.392699) + 16) & 15); };
  const nearer = (f, s) => f.near ? f.near : f.kind === "cedar" ? 0.85 : Math.min(2.6, Math.max(0.9, 14 / (f.top * s)));
  function add(kind, x, y, z, h, yaw = 0, lx, lz) {
    const set = byKind[kind];
    if (!set) return;
    // the rarer form of a kind is listed last
    const r = pick(), f = set[set.length - 1].rare ? (r < set[set.length - 1].rare ? set[set.length - 1] : set[Math.floor(pick() * (set.length - 1))]) : set[Math.floor(r * set.length)];
    if (f.sp === "cedar") h = Math.min(h, 8 + 1.5 * pick());
    if (lx === undefined) { const a = yaw * 7, k = f.sp === "cedar" ? 0 : 0.09 * ((yaw * 31) % 1); lx = Math.cos(a) * k; lz = Math.sin(a) * k; }
    if (keepOut?.(x, z, h)) return;
    store.push([x, y, z, h / f.top, yaw, f.v, tilt(lx, lz)]);
  }
  // Undergrowth is not stored: it is worked out for a square of chunks around the viewer. sowing(x0, z0, size, put)
  const SIDE = 32, GRID = 7, ROOM = 760;
  let sowing = null, chunkOf, fill, slot = 0;
  const sow = (f) => { sowing = f; };
  const set1 = (i, x, y, z, s, yaw, v, seed, lean) => {
    X[i] = x; Y[i] = y; Z[i] = z; SC[i] = s; YAW[i] = yaw; C[i] = Math.cos(yaw); SN[i] = Math.sin(yaw); V[i] = v; SD[i] = lean + Math.min(0.998, seed); K[i] = nearer(fams[v], s);
  };
  const place = (kind, x, y, z, h, yaw, lx, lz) => {
    if (fill[slot] >= ROOM || keepOut?.(x, z, h)) return;
    const f = byKind[kind][0], i = N + slot * ROOM + fill[slot]++;
    set1(i, x, y, z, h / f.top, yaw, f.v, (x * 7.31 + z * 3.77) % 1, tilt(lx, lz));
  };
  // lit: [x, z, length]: trees standing between that spot and the sun throw no shade (the plants there were photographed in sun)
  let clear;
  function finish(lit = []) {
    const sx = St.sun.value.x, sz = St.sun.value.z, sl = Math.hypot(sx, sz);
    clear = Uint8Array.from(store, (t) => +lit.some(([x, z, L]) => {
      const al = ((t[0] - x) * sx + (t[2] - z) * sz) / sl, ac = ((t[0] - x) * sz - (t[2] - z) * sx) / sl;
      const w = fams[t[5]].hw * t[3] + 3; // crown radius and the plot
      return al > -w && al < L && Math.abs(ac) < w;
    }));
    N = store.length;
    const all = N + (sowing ? GRID * GRID * ROOM : 0);
    [X, Y, Z, C, SN, SC, K, SD, YAW] = Array.from({ length: 9 }, () => new Float32Array(all));
    V = new Uint8Array(all); order = new Uint32Array(all); bin = new Uint32Array(all);
    store.forEach(([x, y, z, s, yaw, v, lean = 0], i) => set1(i, x, y, z, s, yaw, v, pick(), lean));
    store.length = 0;
    chunkOf = new Float64Array(GRID * GRID).fill(NaN); fill = new Uint32Array(GRID * GRID);
  }
  const push = (l, i, c, s) => {
    if (l.n >= l.cap) return;
    const j = l.n++ * 4, a = l.a.array, b = l.b.array;
    a[j] = X[i]; a[j + 1] = Y[i]; a[j + 2] = Z[i]; a[j + 3] = SC[i];
    b[j] = c; b[j + 1] = s; b[j + 2] = K[i]; b[j + 3] = SD[i];
  };
  const send = (l) => {
    for (const a of [l.a, l.b]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(4, l.n * 4)); a.needsUpdate = true; }
    for (const m of l.meshes) m.visible = l.n > 0;
  };
  const heads = new Uint32Array(1026), REACH = 1500;
  let castX = 1e9, castZ = 1e9;
  const TALL = [170, 340]; // small growth is dropped beyond these ranges
  const e0 = fade[0][1] + 3, e1 = fade[1][1] + 3, s2 = fade[1][0] - 3, e2 = fade[2][1] + 3, s3 = fade[2][0] - 3;
  function update(x, z, hidden) {
    for (const f of fams) for (const l of f.lists) l.n = 0;
    far.n = 0; heads.fill(0);
    // a long lens brings trees nearer, so it gets finer ones
    const zoom = (own.zoom.value = Math.max(0.35, Math.tan((camera.fov * Math.PI) / 360) / 0.637));
    const wide = Math.hypot(x - castX, z - castZ) > 4, sx = St.sun.value.x, sz = St.sun.value.z, sl = Math.hypot(sx, sz), lx = sx / sl, lz = sz / sl;
    if (wide) { farCast.n = 0; castX = x; castZ = z; }
    let m = 0;
    const see = (i) => {
      const dx = X[i] - x, dz = Z[i] - z, d2 = dx * dx + dz * dz, f = fams[V[i]];
      if (d2 > (f.reach ? f.reach * f.reach : REACH * REACH)) return;
      if (d2 < 9000 && !clear[i]) { // sun side first: those throw shade here
        const al = dx * lx + dz * lz, ac = dx * lz - dz * lx;
        const t = f.top * SC[i];
        if (al > -12 - t * 1.7 && al < 14 + t * 3.4 && Math.abs(ac) < 12 + t * 2 && (d2 < 110 || !(f.near || f.kind === "brush"))) push(f.lists[3], i, C[i], SN[i]);
      }
      if (wide && d2 < 52900 && !f.near && !clear[i]) push(farCast, i, YAW[i], V[i]);
      const h = f.top * SC[i];
      if (d2 > 4 && hidden(X[i], Z[i], Math.min(15, 2.5 + h))) return;
      const d = Math.sqrt(d2), e = d * K[i] * zoom, L = f.lists;
      if (e < e0) push(L[0], i, C[i], SN[i]);
      if (e < e1) push(L[1], i, C[i], SN[i]);
      if (e > s2 && e < e2) push(L[2], i, C[i], SN[i]);
      if (e > s3) {
        if (d > TALL[0] && h < (d > TALL[1] ? 7 : 3)) return;
        const b = Math.min(1023, Math.floor((1 - d / REACH) * 1024)); order[m] = i; bin[m++] = b; heads[b + 1]++; }
    };
    for (let i = 0; i < N; i++) see(i);
    if (sowing) {
      const c0 = Math.floor(x / SIDE) - (GRID >> 1), r0 = Math.floor(z / SIDE) - (GRID >> 1);
      for (let r = r0; r < r0 + GRID; r++) for (let c = c0; c < c0 + GRID; c++) {
        slot = (((r % GRID) + GRID) % GRID) * GRID + (((c % GRID) + GRID) % GRID);
        if (chunkOf[slot] !== c * 4096 + r) { chunkOf[slot] = c * 4096 + r; fill[slot] = 0; sowing(c * SIDE, r * SIDE, SIDE, place); }
        for (let i = N + slot * ROOM, e = i + fill[slot]; i < e; i++) see(i);
      }
    }
    // far to near, so that soft edges stack properly
    for (let b = 0; b < 1024; b++) heads[b + 1] += heads[b];
    const a = far.a.array, b = far.b.array, skip = Math.max(0, m - far.cap);
    for (let q = 0; q < m; q++) {
      const i = order[q], at = heads[bin[q]]++ - skip;
      if (at < 0) continue;
      const j = at * 4;
      a[j] = X[i]; a[j + 1] = Y[i]; a[j + 2] = Z[i]; a[j + 3] = SC[i];
      b[j] = YAW[i]; b[j + 1] = V[i]; b[j + 2] = K[i]; b[j + 3] = SD[i];
    }
    far.n = m - skip;
    for (const f of fams) f.lists.forEach(send);
    send(far);
    if (wide) send(farCast);
  }
  // test view: only these specimens [x, y, z, number]
  function lone(list) { list.forEach(([x, y, z, v]) => store.push([x, y, z, 1, 0.6, v])); sowing = null; finish(); }
  const stats = () => {
    const o = { trees: N, far: far.n, tris: 0, shadow: 0, l: [0, 0, 0, 0] };
    for (const f of fams) f.lists.forEach((l, i) => { o.l[i] += l.n; for (const m of l.meshes || []) o[i === 3 ? "shadow" : "tris"] += (m.geometry.index.count / 3) * l.n; });
    o.tris += far.n * 2;
    return o;
  };
  // after the graphics context was lost: the baked pictures have to be drawn again
  function rebake() {
    for (const t of [...sheet, ...atlas]) t.dispose();
    sheet = bakeLeaves(renderer, mat, own, St); own.leafA.value = sheet[0].texture; own.leafB.value = sheet[1].texture;
    atlas = bakeTrees(); own.impA.value = atlas[0].texture; own.impB.value = atlas[1].texture;
    own.flatCam.value.w = 0;
  }
  return { add, sow, finish, update, lone, snag, stats, fams, rebake };
}

// albedo and normal of a flat scene, as premultiplied colour with mip levels
function shoot2(renderer, sc, cam, W, H, own, samples) {
  const old = renderer.getRenderTarget(), clear = new ye.Color(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear;
  renderer.getClearColor(clear); renderer.setClearColor(0, 0); renderer.autoClear = true;
  const big = new ye.WebGLRenderTarget(W, H, { samples, depthBuffer: true, minFilter: ye.NearestFilter, magFilter: ye.NearestFilter });
  const fs = new ye.Mesh(new ye.PlaneGeometry(2, 2), new ye.ShaderMaterial({ uniforms: { t: { value: big.texture } }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,u);}", depthTest: false, depthWrite: false, blending: ye.NoBlending }));
  fs.frustumCulled = false;
  const fc = new ye.Scene();
  fc.add(fs);
  const out = [0, 1].map((mode) => {
    own.bakeMode.value = mode;
    renderer.setRenderTarget(big); renderer.clear(); renderer.render(sc, cam);
    const rt = new ye.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: ye.LinearMipmapLinearFilter, magFilter: ye.LinearFilter, anisotropy: 2 });
    renderer.setRenderTarget(rt); renderer.render(fc, cam);
    return rt;
  });
  big.dispose(); fs.material.dispose();
  renderer.setRenderTarget(old); renderer.setClearColor(clear, alpha); renderer.autoClear = auto;
  return out;
}

// The sheet of sprays: four red cedar sprays; oak leaves, privet sprigs and mistletoe below.
function bakeLeaves(renderer, mat, own, St) {
  const sc = new ye.Scene(), cam = new ye.OrthographicCamera(0, 4, 2, 0, -5, 5), R = rng(99), T = 512;
  own.flatCam.value.set(0, 0, 1, 1 / T);
  const one = { a: new ye.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4), b: new ye.InstancedBufferAttribute(new Float32Array([1, 0, 1, 0]), 4) };
  const P = [], N = [], C = [], I = [];
  // cedar: scale-clad cords, three orders of branching, as shaded flat strokes
  const stroke = (x, y, dx, dy, L, w0, w1, col, z) => {
    const v = P.length / 3, nx = -dy, ny = dx, hx = x + dx * L, hy = y + dy * L;
    for (const [px, py, s, w] of [[x, y, -1, w0], [x, y, 1, w0], [x + dx * L * 0.6, y + dy * L * 0.6, -1, w0 * 0.95], [x + dx * L * 0.6, y + dy * L * 0.6, 1, w0 * 0.95], [hx, hy, -1, w1], [hx, hy, 1, w1]]) {
      P.push(px + nx * s * w, py + ny * s * w, z); N.push(nx * s * 0.8, ny * s * 0.8, 0.6); C.push(...col);
    }
    I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3, v + 2, v + 3, v + 4, v + 4, v + 3, v + 5);
  };
  const lin = (h) => [hex(h).x, hex(h).y, hex(h).z], mixc = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const olive = lin(0x565a37), dark = lin(0x393b27), bronze = lin(0x776a42), wood = lin(0x5d4938);
  const plume = (s, x, y, a, L, z, dim) => {
    // one feathery shoot: a cord with short alternate branchlets, themselves forked
    const n = Math.max(5, Math.round(L * 66)), st = L / n;
    let d = a;
    const bend = (Math.PI / 2 - a) * 0.5;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      d += (bend / n) + (R() - 0.5) * 0.16;
      if (x < s + 0.02 || x > s + 0.98 || y > 0.98) return;
      const lum = 0.6 + 0.95 * R(), warm = 0.9 + 0.25 * R(), tone = (c) => [c[0] * lum * warm * (1 - dim), c[1] * lum * (1 - dim), c[2] * lum * (1 - dim)], c0 = tone(t < 0.35 && L > 0.2 ? wood : mixc(dark, olive, R()));
      stroke(x, y, Math.cos(d), Math.sin(d), st * 1.15, 0.0036, 0.0032, c0, z);
      x += Math.cos(d) * st; y += Math.sin(d) * st;
      const k = i & 1 ? 1 : -1, l = (0.055 * Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * t)) + 0.016) * (0.6 + 0.8 * R()), e = d + k * (0.55 + 0.3 * R());
      const c = tone(mixc(mixc(dark, olive, R()), bronze, 0.5 * R() * R()));
      stroke(x, y, Math.cos(e), Math.sin(e), l, 0.0034, 0.0024, c, z + 0.01);
      for (const g of [0.4, 0.72]) { const q = e + (R() < 0.5 ? 1 : -1) * 0.6, m = l * 0.55 * (1.2 - g); stroke(x + Math.cos(e) * l * g, y + Math.sin(e) * l * g, Math.cos(q), Math.sin(q), m, 0.0031, 0.0022, tone(mixc(dark, olive, 0.3 + 0.7 * R())), z + 0.02); }
    }
  };
  for (let s = 0; s < 4; s++) for (const [z, dim, n] of [[-1, 0.5, 7], [0, 0.2, 9], [1, 0, 11]]) {
    // three layers, the ones behind in shade
    let x = s + 0.5 + (R() - 0.5) * 0.05, y = 0.015, d = Math.PI / 2 + (R() - 0.5) * 0.25;
    for (let i = 0; i < n; i++) {
      const t = i / n, st = 0.62 / n;
      stroke(x, y, Math.cos(d), Math.sin(d), st * 1.1, 0.006 * (1 - t) + 0.0025, 0.0055 * (1 - t) + 0.0022, mixc(wood, [0, 0, 0], dim), z - 0.05);
      x += Math.cos(d) * st; y += Math.sin(d) * st; d += (R() - 0.5) * 0.14;
      plume(s, x, y, d + (i & 1 ? 1 : -1) * (0.5 + 0.35 * R()), 0.36 * Math.sin(Math.PI * (0.25 + 0.6 * t)) * (0.6 + 0.55 * R()), z, dim);
    }
    plume(s, x, y, d, 0.27, z, dim);
  }
  // leaf blades: outline in polar steps, pale midrib and veins, curled edges
  const blade = (cx, cy, ang, L, W, lobes, col, vein, z) => {
    const v = P.length / 3, n = 30, ca = Math.cos(ang), sa = Math.sin(ang);
    const at = (u, w, b, c) => { P.push(cx + ca * u * L - sa * w * W, cy + sa * u * L + ca * w * W, z + b * 0.1); N.push(-sa * b * 1.1 + ca * 0.1, ca * b * 1.1, 0.8); C.push(...c); };
    for (let i = 0; i <= n; i++) {
      const u = i / n, e = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.8), lob = lobes ? 1 - 0.55 * Math.pow(Math.abs(Math.sin(u * Math.PI * lobes)), 1.5) * (0.5 + 0.5 * Math.sin(Math.PI * u)) : 1;
      const w = e * lob * (0.9 + 0.2 * R()), side = 0.75 + 0.5 * R(), vv = i % 3 === 0 ? 0.35 : 0;
      at(u, -w, -1, mixc(col, [0.02, 0.014, 0.008], 0.25 * R())); at(u, -w * 0.5, -0.5, mixc(mixc(col, vein, vv), [0, 0, 0], 0.15 * R())); at(u, 0, 0, vein); at(u, w * 0.5 * side, 0.5, mixc(col, vein, vv)); at(u, w, 1, mixc(col, vein, 0.2 * R()));
      if (i) for (let k = 0; k < 4; k++) { const a = v + (i - 1) * 5 + k, b = v + i * 5 + k; I.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    stroke(cx - ca * L * 0.14, cy - sa * L * 0.14, ca, sa, L * 0.16, L * 0.012, L * 0.01, vein, z);
  };
  const rust = [0x74563e, 0x654a37, 0x80664b, 0x5b4638].map(lin);
  for (let i = 0; i < 4; i++) blade((i & 1) * 0.5 + 0.25, 1 + (i >> 1) * 0.5 + 0.08, Math.PI / 2, 0.4, 0.15, 3.5, rust[i], mixc(rust[i], lin(0xb79a76), 0.45), 0);
  // small leaves, four pictures in the quarter next to the oak leaves: olive sprig, russet sprig, greenbrier, yellow greenbrier
  for (let c = 0; c < 4; c++) {
    const x0 = 1 + (c & 1) * 0.5 + 0.25, y0 = 1 + (c >> 1) * 0.5 + 0.03;
    if (c < 2) {
      const tones = (c ? [0x675144, 0x59473d, 0x70604b, 0x615442] : [0x555941, 0x626244, 0x4d523b, 0x6e6849]).map(lin), twig = lin(0x6b5547);
      let x = x0, y = y0, d = Math.PI / 2;
      for (let i = 0; i < 7; i++) {
        stroke(x, y, Math.cos(d), Math.sin(d), 0.062, 0.006, 0.005, twig, -0.1);
        x += Math.cos(d) * 0.058; y += Math.sin(d) * 0.058; d += (R() - 0.5) * 0.35;
        for (const k of [1, -1]) if (R() < 0.85) { const t = tones[Math.floor(R() * 4)]; blade(x, y, d + k * (0.7 + 0.5 * R()), 0.1 + 0.045 * R(), 0.034 + 0.01 * R(), 0, t, mixc(t, lin(0xb5a67c), 0.3), R() * 0.2); }
      }
    } else {
      const t = lin(c === 2 ? 0x6d7540 : 0x989048), L = 0.4, v = P.length / 3, n = 22; // heart shaped
      for (let i = 0; i <= n; i++) {
        const u = i / n, w = 0.2 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.48)), 0.75) * (1 + 0.04 * Math.sin(i * 2.3)), s = mixc(t, lin(0x8a6a35), Math.max(0, R() - 0.72) * 2);
        for (const k of [-1, -0.5, 0, 0.5, 1]) { P.push(x0 + k * w, y0 + 0.03 + u * L - 0.05 * Math.abs(k) * (1 - u), 0); N.push(k * 0.6, 0.15, 0.8); C.push(...(k ? mixc(s, [0.03, 0.03, 0.01], 0.18 * R()) : mixc(t, lin(0xc6c58a), 0.4))); }
        if (i) for (let k = 0; k < 4; k++) { const a = v + (i - 1) * 5 + k, b = v + i * 5 + k; I.push(a, a + 1, b, b, a + 1, b + 1); }
      }
      stroke(x0, y0 - 0.02, 0, 1, 0.07, 0.007, 0.006, lin(0x6d6b3a), 0);
    }
  }
  return finishSheet();
  function finishSheet() {
    // mistletoe: paired paddles on forked stems
    const green = lin(0x525d3a), pale = lin(0x767c50), stem = lin(0x6b6c44);
    const fork = (x, y, a, L, k) => {
      stroke(x, y, Math.cos(a), Math.sin(a), L, 0.007, 0.005, stem, -0.1);
      const px = x + Math.cos(a) * L, py = y + Math.sin(a) * L;
      for (const s of [1, -1]) blade(px, py, a + s * (0.9 + R() * 0.4), 0.11 + 0.05 * R(), 0.026, 0, mixc(green, pale, R() * 0.6), pale, R() * 0.3);
      if (k > 0) for (const s of [1, -1]) fork(px, py, a + s * (0.3 + 0.35 * R()), L * 0.8, k - 1);
    };
    fork(2.5, 1.03, Math.PI / 2, 0.19, 3); fork(2.5, 1.05, Math.PI / 2 + 0.7, 0.18, 2); fork(2.5, 1.05, Math.PI / 2 - 0.7, 0.18, 2);
    const g = new ye.BufferGeometry();
    g.setAttribute("position", new ye.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new ye.Float32BufferAttribute(N, 3)); g.setAttribute("color", new ye.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const m = new ye.Mesh(g, new ye.ShaderMaterial({ uniforms: own, side: ye.DoubleSide, vertexShader: "attribute vec3 color;varying vec3 c,n;void main(){c=color;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}", fragmentShader: "varying vec3 c,n;uniform float bakeMode;void main(){vec3 N=normalize(n);gl_FragColor=bakeMode<.5?vec4(c*3.,1.):vec4(N.xy*.5+.5,0.,1.);}" }));
    m.frustumCulled = false; sc.add(m);
    return shoot2(renderer, sc, cam, T * 4, T * 2, own, 4);
  }
}
