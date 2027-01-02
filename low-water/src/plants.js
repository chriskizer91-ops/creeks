// Winter grass and understory: a camera-following grass field, dead standing plants, and the three find patches.
//
// Field: square tiles wrap around the viewer. Nothing is allocated or uploaded while walking: every blade is worked out in the
// vertex shader from its tile number, and `lay` (ground height, grass height, density, greenness) says where it may grow.
//   0-12 m single blades, 10-36 m crossed cards, 30-95 m wide cards. The cards are pictures of the blades, taken at start-up.
// Kinds: small meshes built here (sedge, bluestem, cattail...), drawn with the same shader.
import * as ye from "three";
import { SHADOW, LIGHT, GUST } from "./light.js";
import { noise } from "./thicket.js";

const AE = 1.52, TAU = Math.PI * 2, W = 1000, H = 1120;
const { sin, cos, min, max, abs, floor, sqrt, PI } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
const ss = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));
const mix = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => new ye.Vector3(x, y, z);
const UP = V(0, 1, 0);

// own random stream, so the rest of the world stays where it was
let seed = 7;
const R = (a = 0, b = 1) => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), a + ((b - a) * seed) / 4294967296);
const pick = (a) => a[floor(R() * a.length)];
const tint = (c, k = 0.12) => { const g = 1 + R(-k, k); return c.map((x) => clamp(x * g * (1 + R(-k, k) * 0.3))); };
const mixc = (a, b, t) => a.map((x, i) => mix(x, b[i], t));

// sRGB colours read off the winter photographs
const C = {
  straw: [0.68, 0.6, 0.45], pale: [0.68, 0.63, 0.53], grey: [0.52, 0.48, 0.41], brown: [0.43, 0.34, 0.25], dark: [0.27, 0.215, 0.165],
  russet: [0.51, 0.4, 0.3], rust: [0.42, 0.305, 0.22], green: [0.39, 0.42, 0.24], blue: [0.49, 0.53, 0.38], lime: [0.52, 0.57, 0.25],
};

// ---------------------------------------------------------------- shaders
const HASH = `
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 rnd(ivec2 c,int i,int j){return vec3(pcg(uvec3(uint(c.x+5000)*4099u+uint(i),uint(c.y+5000)*6151u+uint(j),uint(i)*31u+uint(j)*977u)))/4294967295.;}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);}
`;
// sun on a vertex: same maps as sunshade(), without the per-pixel dither
const VSUN = SHADOW.replace("gl_FragCoord.xy", "vec2(0.)") + `
float vsun(vec3 p){
 vec3 l=(toSun*vec4(p+vec3(0.,.03,0.),1.)).xyz*.5+.5;
 float f=smoothstep(.42,.49,max(abs(l.x-.5),abs(l.y-.5)));
 if(f>.999)return sunFarShade(p);
 float s=(shTap(depthSun,l-vec3(0.,0.,.0003),vec2(.0004,.0002),.0004)+shTap(depthSun,l-vec3(0.,0.,.0003),vec2(-.0003,-.0004),.0004))*.5;
 return f>0.?mix(s,sunFarShade(p),f):s;
}
`;
const GROUND = `
uniform sampler2D lay;uniform vec3 eye;uniform float tile;uniform vec4 lod;
vec4 layAt(vec2 p){return texture2D(lay,(p/${AE}+.5)/vec2(${W}.,${H}.));}
// how the ground cover changes from place to place: x green, y russet, z clumping
vec3 zone(vec2 p,vec4 L){
 float a=vn(p*.085),b=vn(p*.31+9.),c=vn(p*1.15+31.);
 return vec3(clamp(L.a*1.7*smoothstep(.3,.78,a*.6+b*.4),0.,.9),smoothstep(.52,.8,vn(p*.12+50.)*.65+b*.35)*.6,mix(.35,1.3,c*.55+b*.45));
}
`;
// k = reach of the quiet sway in metres, h = height over the root in metres
const WIND = GUST + `
float galeAt(float y){return smoothstep(9.,18.,y);}
vec3 wind(vec3 p,float k,float ph,float h){
 float g=.5+.5*sin(p.x*.21+time*.74)*sin(p.z*.36+time),f=sin(time*2.3+ph*6.28+p.z*1.7),gale=galeAt(p.y);
 p.x+=(g*.7+f*.3*(.3+g))*k*(1.-gale);p.z+=(g*.35+f*.2)*k*(1.-gale);
 // up on the dam the grass is laid over and flogged; the fronts of the gusts run across it
 if(gale>0.){
  float s=gustAt(p.xz,time),q=sin(time*(10.+6.*ph)+ph*40.+p.x*2.),b=gale*(.30+.84*s+(.04+.15*s)*q),c=.24*sin(ph*50.)+.1*sin(time*(4.+3.*ph)+ph*9.);
  p+=h*vec3(sin(b)*(.22+c),cos(b)-1.,sin(b)*.97);}
 return p;}
// pale undersides and sheen of laid grass
float laid(vec3 p){float g=galeAt(p.y);return g>0.?1.+g*.42*(gustAt(p.xz,time)-.42):1.;}
`;
// colour of one blade: k picks the sort, t runs from root to tip
const PAL = `
vec3 bladeColor(float k,float j,float t,vec3 z){
 vec3 c=k<.46?mix(vec3(.68,.595,.44),vec3(.64,.59,.48),j):k<.74?mix(vec3(.60,.55,.46),vec3(.72,.67,.56),j):mix(vec3(.43,.35,.265),vec3(.53,.45,.34),j);
 c=mix(c,mix(vec3(.55,.455,.35),vec3(.46,.365,.275),j),step(fract(k*17.3+j),z.y));
 c*=mix(vec3(.72,.70,.64),vec3(1.06),smoothstep(0.,.55,t));
 return c;}
vec3 greenColor(float j,float t){return mix(mix(vec3(.30,.335,.18),vec3(.395,.43,.25),j),vec3(.57,.54,.37),smoothstep(.55,1.05,t+j*.3-.15));}
`;

// single blades; position = (blade number, 0..1 along, -1..1 across)
const bladeV = (SEG, M) => `
${HASH}
#ifdef BAKE
uniform vec4 bakeZone;uniform int bakeId;
#endif
${GROUND}${WIND}${PAL}
varying vec3 vN,vCol;varying vec2 vUv2;varying vec3 vL;
void main(){
 int id=gl_InstanceID,c=(id*13)%${M * M},bi=int(position.x+.5);
#ifdef BAKE
 ivec2 tc=ivec2(bakeId,3);vec3 h=rnd(tc,id,0);
 vec2 root=bakeZone.w>.5?sqrt(h.y)*.3*vec2(cos(h.x*6.283),sin(h.x*6.283)*.42):vec2((h.x-.5)*.8,(h.y-.5)*.34);
 float can=.3,d=3.,grow=1.,gy=0.;vec2 slope=vec2(0.);vec3 z=bakeZone.xyz;vec4 L=vec4(0.);float flowA=h.z*6.28;
#else
 vec2 org=modelMatrix[3].xz;
 ivec2 tc=ivec2(floor(org/tile+.5));vec3 h=rnd(tc,id,0);
 vec2 root=org+(vec2(float(c%${M}),float(c/${M}))+h.xy)/${M}.*tile;
 vec4 L=layAt(root);
 float d=distance(vec3(root.x,L.r,root.y),eye);
 vec3 z=zone(root,L);
 float grow=(1.-smoothstep(lod.z,lod.w,d+h.z*1.5))*(lod.x>0.?smoothstep(lod.x,lod.y,d+h.z*1.5):1.);
 if(fract(h.z*7.31)>L.b*z.z||grow<.02||mirroring>.5){gl_Position=vec4(2.,2.,2.,1.);return;}
 float can=L.g*mix(.65,1.2,z.z)*mix(.75,1.3,h.z),gy=L.r-.02;
 vec2 slope=vec2(layAt(root+vec2(${AE},0.)).r-L.r,layAt(root+vec2(0.,${AE})).r-L.r)/${AE};
 float flowA=vn(root*.22)*9.;
#endif
 vec3 a=rnd(tc,id,bi+1),b=rnd(tc,id,bi+61),e=rnd(tc,id,bi+121);
 float az=a.x*6.283,t=position.y;
 vec2 off=sqrt(a.y)*.13*vec2(cos(a.z*44.),sin(a.z*44.));
 bool grn=e.x<z.x;
 float len,th,droop,kink=0.,kt=.3+.5*b.z,w=mix(.0016,.0037,b.y*b.y),curl=(b.z-.5)*2.;
 if(grn){len=can*mix(.5,1.15,a.z);th=.9*b.x;droop=mix(.3,1.6,b.y);w*=1.15;}
 else if(b.x<.42){len=can*mix(.8,2.,a.z);az=flowA+(a.x-.5)*3.6;th=mix(.9,1.45,b.y);droop=mix(.1,.7,e.y);curl*=1.5;}
 else if(b.x<.94){len=can*mix(.7,1.45,a.z);th=.75*b.y*b.y+.04;droop=mix(.1,1.7,e.y);if(e.z<.42)kink=mix(.7,2.3,a.y);}
 else {len=can*mix(1.3,2.,a.z);th=.3*b.y;droop=.5*e.y;w=.0013;}
#ifdef BAKE
 if(bakeZone.w>.5){len=mix(.1,.3,a.z);th=1.5;droop=.1;kink=0.;curl=(b.z-.5)*3.;az=(a.x-.5)*1.9+(e.z<.5?3.14:0.)+flowA*.1;w*=1.2;}
#endif
 len*=grow;
 vec3 p=vec3(off.x,0.,off.y),tg=vec3(0.,1.,0.);int n=int(t*${SEG}.+.5);
 float lie=.004+.03*a.y;
 for(int i=0;i<max(n,1);i++){
  float u=(float(i)+.5)/${SEG}.,q=th+droop*u*u*1.6+(u>kt?kink:0.),s=az+curl*u+(u>kt?curl*.8:0.);
  q=min(q,2.75);tg=vec3(cos(s)*sin(q),cos(q),sin(s)*sin(q));
  if(n>0)p+=tg*len/${SEG}.;
  if(p.y<lie){p.y=lie;if(tg.y<0.)tg=normalize(vec3(tg.x,-.03,tg.z)+vec3(1e-4,0.,0.));}
 }
 vec3 sd=normalize(cross(tg,vec3(0.,1.,0.))+vec3(1e-3,0.,1e-3)),nr=cross(sd,tg);
 float roll=(a.y-.5)*2.2+t*(e.z-.5)*3.;
 vec3 s2=sd*cos(roll)+nr*sin(roll);nr=cross(s2,tg);
 w*=(.75+.5*t-1.1*t*t*t)*mix(.5,1.,grow);w=max(w,d*.00062*(1.-.45*t));
 p+=s2*w*position.z;
 vN=normalize(nr+s2*position.z*.55);
 vCol=grn?greenColor(b.z,t):bladeColor(fract(b.x*13.7),e.y,t,z);
 vCol*=mix(.8,1.16,fract(b.y*9.7))
#ifndef BAKE
 *mix(vec3(.68,.74,.72),vec3(1.),smoothstep(.1,.17,L.g))
#endif
 ;
 vUv2=vec2((floor(a.z*15.99)+.5+position.z*.42)/32.,mix(.03,.47,fract(t*.55+b.z)));
 float up=p.y/max(can,.05);
 vL=vec3(mix(.3,1.,smoothstep(0.,.85,up)),1.,grn?.75:.5);
#ifdef BAKE
 wp=p+vec3(root.x,0.,root.y);
 gl_Position=bakeZone.w>.5?vec4(wp.x/.5,wp.z/.25,-wp.y*3.,1.):vec4(wp.x/.5,wp.y/.25-1.,-wp.z,1.);
#else
 wp=vec3(root.x+p.x,gy+dot(slope,p.xz)+p.y,root.y+p.z);
 vCol*=laid(wp);wp=wind(wp,p.y*p.y*.35,a.x,p.y);
 vL.y=vsun(wp)*mix(.42,1.,smoothstep(.02,.7,up+.25*(fract(a.z*31.)-.5)));
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
#endif
}`;

// cards; position = (quad number, 0..1 up, -1..1 across)
const cardV = (M) => `
${HASH}${GROUND}${WIND}
uniform vec2 card;
varying vec3 vN,vCol,vT;varying vec2 vUv2;varying vec3 vL;
void main(){
 int id=gl_InstanceID,c=(id*13)%${M * M};
 vec2 org=modelMatrix[3].xz;
 ivec2 tc=ivec2(floor(org/tile+.5))+ivec2(71,13);vec3 h=rnd(tc,id,0),g=rnd(tc,id,1+int(position.x+.5));
 vec2 root=org+(vec2(float(c%${M}),float(c/${M}))+h.xy)/${M}.*tile;
 vec4 L=layAt(root);
 float d=distance(vec3(root.x,L.r,root.y),eye);
 vec3 z=zone(root,L);
 float grow=smoothstep(lod.x,lod.y,d+h.z*2.)*(1.-smoothstep(lod.z,lod.w,d+fract(h.z*5.3)*(lod.w-lod.z)*.8));
 if(mirroring>.5&&lod.x<20.)grow=max(grow,step(lod.x,d)*step(d,lod.z));
 #ifdef MAT
 L.b*=L.b*1.15;
#endif
 if(fract(h.z*7.31)>L.b*z.z*1.1||grow<.03){gl_Position=vec4(2.,2.,2.,1.);return;}
 float can=L.g*mix(.65,1.2,z.z)*mix(.8,1.25,h.z);
 float an=(position.x*card.y+h.z*7.)*3.14159+g.x*.7;
 vec3 ax=vec3(cos(an),0.,sin(an)),fw=vec3(-ax.z,0.,ax.x);
 float t=position.y,s=can/.3*mix(.85,1.15,g.y),wd=max(s,.55)*card.x;
 vec2 slope=vec2(layAt(root+vec2(${AE},0.)).r-L.r,layAt(root+vec2(0.,${AE})).r-L.r)/${AE};
#ifdef MAT
 vec3 p=ax*position.z*.5*card.x+fw*(t-.5)*card.x*.62;
 p.y=-.012+.05*g.z+t*.05*g.y+position.z*(g.x-.5)*.05;
#else
 float low=mirroring>.5?1.:mix(.42,1.,smoothstep(4.,11.,d));
 vec3 p=ax*position.z*.5*wd+vec3(0.,t*.5*s*grow*low,0.)+fw*((g.z-.5)*.3+t*t*(g.y-.5)*.5*s);
 p.y-=.03+d*.0006;
#endif
 wp=vec3(root.x+p.x,L.r+dot(slope,p.xz)+p.y,root.y+p.z);
 float lay1=laid(wp);wp=wind(wp,t*t*.25*s*.2,h.x,t*.42*s*grow);
 float ty=g.x<z.x?1.:fract(g.x*5.7)<z.y?2.:0.;
 float cl=floor(g.z*3.99);
#ifdef MAT
 ty=3.;
#endif
 vUv2=vec2((cl+.5+.495*position.z*(g.y>.5?1.:-1.))*.25,(ty+.012+.94*t)*.25);
 vT=ax*(g.y>.5?1.:-1.);vN=fw;
 vCol=mix(.84,1.16,h.x)*lay1*mix(vec3(.68,.74,.72),vec3(1.),smoothstep(.1,.17,L.g)); // low winter green in the shade of the wood
 float up=t*.5*s/max(can,.05);
 vL=vec3(mix(.3,1.,smoothstep(0.,.85,up)),0.,ty>.5&&ty<1.5?.75:.5);
 vL.y=vsun(wp+vec3(0.,.05,0.))*mix(.28,1.,smoothstep(.02,.8,up));
#ifdef MAT
 vN=normalize(vec3(0.,1.,0.)+fw*.3);vL.x=.66;vL.y=vsun(wp+vec3(0.,.05,0.))*.9;vCol*=g.x<z.x?vec3(.6,.72,.54):mix(vec3(.98),vec3(.62,.6,.56),smoothstep(.7,.85,L.a));
#endif
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;

// meshes of the kinds; color.a = openness to the sky, aux = (sway, thin)
const KIND_V = `
attribute vec4 color;attribute vec2 aux;
varying vec3 vN,vCol,vT;varying vec2 vUv2;varying vec3 vL;
#ifdef TOROID
${HASH}${GROUND}
uniform vec4 sow;
#else
vec3 tone3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(7.31,9.17,5.53));q+=dot(q,q.yzx+3.3);return fract((q.xxy+q.yzz)*q.zyx);}
#endif
${WIND}
#ifdef BAKE
uniform mat4 bakeM;
#endif
void main(){
 vec3 p=position,n=normal,tone=vec3(.5);float ph=0.;
#if defined(TOROID)
 // always sown in 6 m cells, so that a plant keeps its place when the far tiles take over
 int id=gl_InstanceID;vec2 org=modelMatrix[3].xz;
 if(tile>7.){org+=vec2(float(id&1),float((id>>1)&1))*6.;id>>=2;}
 ivec2 tc=ivec2(floor(org/6.+.5))+ivec2(int(sow.w),29);vec3 h=rnd(tc,id,0);tone=rnd(tc,id,1);
 vec2 root=org+h.xy*6.;vec4 L=layAt(root);
 float d=distance(vec3(root.x,L.r,root.y),eye)+(tone.z-.5)*3.;
 float want=sow.x*smoothstep(sow.y,sow.z,vn(root*.14+sow.w)*.6+vn(root*.5+sow.w)*.4)*smoothstep(.13,.24,L.g)*L.b;
 if(h.z>want||d<(mirroring>.5?0.:lod.x)||d>lod.w){gl_Position=vec4(2.,2.,2.,1.);return;}
 float a=tone.x*6.283,s=mix(.65,1.15,tone.y)*min(1.,L.g*2.2+.35)*(1.-smoothstep(lod.z,lod.w,d)*.5);
 mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));p*=s;p.xz=m*p.xz;n.xz=m*n.xz;
 wp=vec3(root.x,L.r-.03,root.y)+p;ph=tone.x;
#elif defined(USE_INSTANCING)
 wp=(instanceMatrix*vec4(p,1.)).xyz;n=normalize(mat3(instanceMatrix)*n);tone=tone3(instanceMatrix[3].xz);ph=tone.x;
#else
 wp=(modelMatrix*vec4(p,1.)).xyz;n=normalize(mat3(modelMatrix)*n);ph=fract(wp.x*3.);
#endif
 vN=n;vT=normalize(vec3(n.z,0.,-n.x)+vec3(1e-4,0.,0.));
 vCol=color.rgb*mix(.84,1.14,tone.y)*mix(vec3(1.),mix(vec3(.94,1.,1.06),vec3(1.05,1.,.9),tone.z),.8);
 vUv2=uv;vL=vec3(color.a,1.,aux.y);
 wp=wind(wp,aux.x*aux.x*.05,ph+aux.y,max(aux.x,0.)*.62);
#ifdef BAKE
 gl_Position=bakeM*vec4(wp,1.);
#else
 #ifndef DEPTH
 vL.y=vsun(wp+n*.01)*mix(.5,1.,color.a);
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
#endif
}`;

const FRAG = `
varying vec3 vN,vCol;varying vec2 vUv2;varying vec3 vL;
#ifdef CARD
varying vec3 vT;uniform sampler2D picC,picN;
#else
uniform sampler2D low_understory;
#endif
#ifdef BAKE
uniform float bakeN;
#endif
void main(){
#ifdef CARD
 vec4 x=texture2D(picC,vUv2);float al=x.a;
 // near: crisp edges; far: coverage
 vec2 tx=fwidth(vUv2)*vec2(textureSize(picC,0));float big=smoothstep(.9,.35,max(tx.x,tx.y));
 al=mix(min(al*1.4,1.),clamp((al-.4)/max(fwidth(al),.02)+.5,0.,1.),big);
#else
 vec4 x=texture2D(low_understory,vUv2);float al=x.a;
 if(al<.98)al=clamp((al-.42)/max(fwidth(al),1e-3)+.5,0.,1.);
#endif
#if defined(BAKE)||defined(DEPTH)
 if(al<.5)discard;
#else
 if(al<.06||(mirroring>.5&&al<.5))discard;
#endif
#ifdef DEPTH
 gl_FragColor=vec4(1.);
#else
#ifdef CARD
 vec3 a=x.rgb/max(x.a,.02);a=a*a*vCol;
 vec3 q=texture2D(picN,vUv2).rgb/max(x.a,.02)*2.-1.;
 vec3 N=normalize(vT*q.x+vec3(0.,q.y,0.)+vN*q.z+1e-4);
#else
 vec3 a=lin(vCol)*lin(x.rgb)*4.6;
 vec3 N=normalize(vN);
#endif
#ifdef BAKE
 if(N.z<0.)N=-N;
 gl_FragColor=vec4(bakeN>.5?N*.5+.5:sqrt(a),1.);
#else
 vec3 Vw=normalize(cameraPosition-wp);if(dot(N,Vw)<0.)N=-N;
 float wet=1.-smoothstep(water-.02,water+.1,wp.y);a*=1.-.45*wet;
 vec3 c=leafSurf(a,N,Vw,0.,vL.y,vL.z)+vL.x*a*skyLight(normalize(N+vec3(0.,.35,0.)));
 // dry straw has a soft waxy shine
 float s=max(dot(N,normalize(sun+Vw)),0.);
 c+=sunColor*vL.y*max(dot(N,sun),0.)*pow(s,24.)*.16*(.4+a);
 gl_FragColor=vec4(haze(c),al);
#endif
#endif
}`;

// ---------------------------------------------------------------- mesh builder for the kinds
class Sheaf {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.a = []; this.i = []; }
  v(p, n, c, ao, u, w, sway, thin) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z);
    this.c.push(clamp(c[0]) * 255, clamp(c[1]) * 255, clamp(c[2]) * 255, clamp(ao) * 255);
    this.u.push(u, w); this.a.push(sway, thin);
    return this.p.length / 3 - 1;
  }
  // flat ribbon through points; side(i) gives the direction across
  ribbon(pts, wid, side, col, o = {}) {
    const k = o.strip ?? floor(R(0, 16)), v0 = R(0, 0.25), thin = o.thin ?? 0.5, L = pts.length - 1;
    const u0 = o.cell ? o.cell[0] : (k + 0.08) / 32, u1 = o.cell ? o.cell[2] : (k + 0.92) / 32;
    for (let i = 0; i <= L; i++) {
      const t = i / L, T = pts[min(i + 1, L)].clone().sub(pts[max(i - 1, 0)]).normalize(), s = side(t, T), N = s.clone().cross(T).normalize();
      const vv = o.cell ? mix(o.cell[3], o.cell[1], t) : v0 + 0.22 * t, c = col(t), y = pts[i].y;
      for (const q of [-1, 1]) this.v(pts[i].clone().addScaledVector(s, q * wid(t)), N.clone().addScaledVector(s, q * (o.round ?? 0.5)).normalize(), c, o.ao ? o.ao(y, t) : mix(0.4, 1, ss(0, 0.25, y)), q < 0 ? u0 : u1, vv, max(0, y) * (o.sway ?? 1), thin);
      if (i) { const e = this.p.length / 3; this.i.push(e - 4, e - 3, e - 1, e - 4, e - 1, e - 2); }
    }
  }
  // one grass blade from root p; angles in radians from upright
  blade(p, az, o) {
    const S = o.seg ?? 5, pts = [p.clone()], roll = o.roll ?? R(-1, 1), tw = o.twist ?? R(-1.2, 1.2), curl = o.curl ?? R(-0.6, 0.6);
    for (let i = 0; i < S; i++) {
      const u = (i + 0.5) / S, k = u > (o.kt ?? 2), th = min(2.9, (o.th ?? 0.1) + (o.droop ?? 0.6) * u * u * 1.6 + (k ? o.kink : 0)), s = az + curl * u + (k ? curl : 0);
      const q = pts[i].clone().add(V(cos(s) * sin(th), cos(th), sin(s) * sin(th)).multiplyScalar(o.len / S));
      if (q.y < 0.006) q.y = 0.006 + R(0, 0.01);
      pts.push(q);
    }
    const w = o.w ?? 0.003;
    this.ribbon(pts, (t) => w * (o.taper === 0 ? 1 : max(0.06, 0.7 + 0.6 * t - 1.25 * t * t * t)), (t, T) => {
      const a = T.clone().cross(UP); a.lengthSq() < 1e-5 && a.set(1, 0, 0); a.normalize();
      const n = a.clone().cross(T), r = roll + tw * t;
      return a.multiplyScalar(cos(r)).addScaledVector(n, sin(r));
    }, typeof o.col === "function" ? o.col : () => o.col, o);
    return pts;
  }
  stem(pts, rad, col, o = {}) {
    const S = o.sides ?? 3, k = floor(R(0, 16));
    for (let i = 0; i < pts.length; i++) {
      const T = pts[min(i + 1, pts.length - 1)].clone().sub(pts[max(i - 1, 0)]).normalize();
      const a = T.clone().cross(abs(T.y) > 0.9 ? V(1, 0, 0) : UP).normalize(), b = T.clone().cross(a), t = i / (pts.length - 1), r = typeof rad === "function" ? rad(t) : rad, y = pts[i].y;
      for (let s = 0; s <= S; s++) {
        const g = (s / S) * TAU, n = a.clone().multiplyScalar(cos(g)).addScaledVector(b, sin(g));
        this.v(pts[i].clone().addScaledVector(n, r), n, typeof col === "function" ? col(t) : col, o.ao ?? mix(0.45, 1, ss(0, 0.25, y)), (k + 0.1 + 0.8 * (s / S)) / 32, 0.02 + 0.4 * t, max(0, y) * (o.sway ?? 1), 0);
        if (i && s) { const e = this.p.length / 3 - 1, q = S + 1; this.i.push(e - q - 1, e - q, e, e - q - 1, e, e - 1); }
      }
    }
  }
  // leaf cut from the atlas: cell 0-15; grows from p along dir, n = the face
  leaf(p, dir, n, len, wid, cell, col, o = {}) {
    const x = (cell % 8) / 8, y = 0.5 + floor(cell / 8) / 4, D = dir.clone().normalize(), s = D.clone().cross(n).normalize(), N = s.clone().cross(D);
    const ny = o.ny ?? 4, nx = o.nx ?? 2, e0 = this.p.length / 3, curl = o.curl ?? 0.3, fold = o.fold ?? 0.25, tw = o.twist ?? 0, flip = R() < 0.5;
    let q = p.clone(), a = 0;
    for (let j = 0; j <= ny; j++) {
      const t = j / ny;
      if (j) { a = curl * (t - 0.5 / ny) + (o.hook && t > 0.6 ? o.hook * (t - 0.6) : 0); q = q.clone().addScaledVector(D, (cos(a) * len) / ny).addScaledVector(N, (-sin(a) * len) / ny); }
      const nn = N.clone().multiplyScalar(cos(a)).addScaledVector(D, sin(a)), r = tw * t;
      const sd = s.clone().multiplyScalar(cos(r)).addScaledVector(nn, sin(r)), n2 = sd.clone().cross(D).multiplyScalar(-1);
      if (n2.dot(nn) < 0) n2.negate();
      for (let i = 0; i <= nx; i++) {
        const u = (i / nx) * 2 - 1, f = fold * u * u + (o.wave ?? 0) * sin(t * 9 + u * 3 + len * 99) * u;
        const c = typeof col === "function" ? col(t, u) : col, P = q.clone().addScaledVector(sd, u * wid * 0.5 * cos(fold * 0.6)).addScaledVector(n2, f * wid * 0.5);
        this.v(P, n2.clone().addScaledVector(sd, -u * fold * 1.3).normalize(), c, o.ao ?? mix(0.55, 1, ss(0, 0.15, P.y)), x + ((flip ? -u : u) * 0.49 + 0.5) / 8, y + (0.995 - t * 0.99) / 4, max(0, P.y) * (o.sway ?? 1), o.thin ?? 0.5);
        if (i && j) { const e = this.p.length / 3 - 1, k = nx + 1; this.i.push(e - k - 1, e - k, e, e - k - 1, e, e - 1); }
      }
    }
    return q;
  }
  // seed head cut from the atlas: cell 0-7
  head(p, dir, len, wid, cell, col, o = {}) {
    const x = 0.5 + (cell % 4) / 8, y = floor(cell / 4) / 4, T = dir.clone().normalize(), a = R(0, PI);
    for (let k = 0; k < (o.n ?? 1); k++) {
      const s = V(cos(a + (k * PI) / 2), 0, sin(a + (k * PI) / 2)).addScaledVector(T, -T.dot(V(cos(a + (k * PI) / 2), 0, sin(a + (k * PI) / 2)))).normalize();
      const b = o.bend ?? 0.25, mid = p.clone().addScaledVector(T, len * 0.5), end = p.clone().addScaledVector(T, len * (1 - b * 0.15)).add(V(T.x, 0, T.z).normalize().multiplyScalar(len * b * 0.4)).addScaledVector(UP, -len * b * 0.3);
      this.ribbon([p.clone(), mid, end], () => wid * 0.5, () => s, () => col, { cell: [x + 0.002, y + 0.002, x + 0.123, y + 0.247], round: 0.3, thin: 0.7, ao: () => 1, sway: o.sway ?? 1 });
    }
  }
  geometry() {
    const g = new ye.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new ye.Float32BufferAttribute(a, k));
    f("position", this.p, 3); f("normal", this.n, 3); f("uv", this.u, 2); f("aux", this.a, 2);
    const c = new Uint8Array(this.c.length); for (let i = 0; i < c.length; i++) c[i] = this.c[i];
    g.setAttribute("color", new ye.BufferAttribute(c, 4, !0));
    g.setIndex(this.p.length / 3 > 65535 ? new ye.Uint32BufferAttribute(this.i, 1) : new ye.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}
const disc = (r) => { const a = R(0, TAU), q = sqrt(R()) * r; return V(cos(a) * q, 0, sin(a) * q); };

// q = 1 close, 0 further away. Heights in metres at scale 1.
const KINDS = {
  // little bluestem: tight russet tussock with downy seeds up the stems
  bunchgrass(m, q) {
    const n = q ? 36 : 13, wk = q ? 1 : 1.9;
    for (let i = 0; i < n; i++) {
      const az = R(0, TAU), p = disc(0.055), len = R(0.5, 0.92), c = tint(mixc(pick([C.russet, C.russet, C.straw, C.rust]), C.pale, R(0, 0.35)));
      const pts = m.blade(p, az, { len, th: R(0, 0.3), droop: R(0.05, 0.55), w: 0.0014 * wk, seg: q ? 5 : 3, taper: 0, col: (t) => mixc(c, C.pale, t * 0.35), kt: R() < 0.16 ? R(0.35, 0.8) : 2, kink: R(0.7, 1.8), curl: R(-0.3, 0.3) });
      const S = pts.length - 1;
      for (let k = 0; k < (q ? 3 : 1); k++) {
        const t = R(0.12, 0.6), j = floor(t * S), b = pts[j].clone().lerp(pts[j + 1], t * S - j);
        m.blade(b, az + R(-1.6, 1.6), { len: R(0.1, 0.24), th: R(0.15, 0.9), droop: R(0.6, 2), w: 0.0017 * wk, seg: q ? 3 : 2, col: tint(mixc(c, C.straw, 0.3)) });
      }
      if (i % (q ? 2 : 2) === 0) for (let k = 0; k < (q ? 2 : 1); k++) {
        const j = S - 1 - (k ? 1 : 0), b = pts[j].clone().lerp(pts[j + 1], R(0, 0.5));
        m.head(b, pts[S].clone().sub(pts[j]).normalize().add(V(R(-0.4, 0.4), 0, R(-0.4, 0.4))), R(0.07, 0.13), R(0.022, 0.035), pick([2, 4, 7]), tint(mixc(C.pale, C.russet, R(0, 0.5))), { bend: 0.3 });
      }
    }
    for (let i = 0; i < (q ? 24 : 7); i++) m.blade(disc(0.07), R(0, TAU), { len: R(0.15, 0.4), th: R(0.4, 1.2), droop: R(0.5, 1.6), w: 0.0022 * wk, seg: 3, col: tint(pick([C.russet, C.straw, C.grey])) });
  },
  // inland sea oats: arching stems, drooping flat spikelets the colour of cardboard
  seaoats(m, q) {
    for (let i = 0; i < (q ? 11 : 5); i++) {
      const az = R(0, TAU), c = tint(mixc(C.straw, C.brown, R(0.15, 0.6))), pts = m.blade(disc(0.07), az, { len: R(0.6, 1.02), th: R(0, 0.28), droop: R(0.5, 1.1), w: 0.0017 * (q ? 1 : 1.5), seg: q ? 7 : 4, taper: 0, col: c, curl: R(-0.3, 0.3) }), S = pts.length - 1;
      for (let k = 0; k < (q ? 4 : 2); k++) {
        const t = R(0.1, 0.62), j = floor(t * S), b = pts[j].clone().lerp(pts[j + 1], t * S - j);
        m.blade(b, az + R(-2, 2), { len: R(0.12, 0.24), th: R(0.6, 1.2), droop: R(0.5, 1.8), w: R(0.004, 0.0075), seg: q ? 4 : 2, kt: R() < 0.4 ? 0.5 : 2, kink: R(0.6, 1.5), col: tint(mixc(C.straw, C.grey, R(0, 0.6))) });
      }
      for (let k = 0; k < (q ? 9 : 4); k++) {
        const t = R(0.62, 1), j = min(S - 1, floor(t * S)), b = pts[j].clone().lerp(pts[j + 1], t * S - j), e = b.clone().add(V(R(-0.05, 0.05), -R(0.015, 0.045), R(-0.05, 0.05)));
        if (q) m.ribbon([b, b.clone().lerp(e, 0.5).add(V(0, 0.008, 0)), e], () => 0.0005, () => V(1, 0, 0), () => c);
        const a = R(0, PI), s = V(cos(a), R(-0.2, 0.2), sin(a)), L = R(0.02, 0.03);
        m.ribbon([e, e.clone().add(V(0, -L * 0.45, 0)), e.clone().add(V(R(-0.004, 0.004), -L, 0))], (u) => (q ? 1 : 1.3) * (u < 0.1 ? 0.0012 : u < 0.6 ? 0.006 : 0.001), () => s, () => tint(mixc(C.straw, C.russet, R(0, 0.5))), { round: 0.9 });
      }
    }
    for (let i = 0; i < (q ? 12 : 4); i++) m.blade(disc(0.09), R(0, TAU), { len: R(0.18, 0.4), th: R(0.5, 1.3), droop: R(0.5, 1.5), w: 0.005, seg: 3, col: tint(pick([C.straw, C.grey, C.brown])) });
  },
  // dead cattail: broken tan leaves and burst heads
  cattail(m, q) {
    for (let i = 0; i < (q ? 30 : 14); i++) {
      const c = tint(mixc(pick([C.straw, C.straw, C.pale]), C.brown, R(0, 0.35))), br = R() < 0.72;
      m.blade(disc(0.16), R(0, TAU), { len: R(0.8, 1.7), th: R(0, 0.34), droop: R(0.05, 0.6), w: R(0.005, 0.0105), seg: q ? 7 : 4, kt: br ? R(0.3, 0.8) : 2, kink: R(1, 2.4), curl: R(-0.3, 0.3), twist: R(-2.4, 2.4), col: (t) => mixc(c, C.grey, t * 0.4) });
    }
    for (let i = 0; i < (q ? 10 : 4); i++) m.blade(disc(0.2), R(0, TAU), { len: R(0.5, 1.1), th: R(0.9, 1.4), droop: R(0.2, 0.7), w: R(0.006, 0.01), seg: 4, col: tint(mixc(C.grey, C.brown, R())) });
    for (let i = 0; i < 3; i++) {
      const a = R(0, TAU), b = disc(0.1), h = R(1.3, 1.9), top = b.clone().add(V(cos(a) * 0.16, h, sin(a) * 0.16)), at = (t) => b.clone().lerp(top, t).add(V(cos(a), 0, sin(a)).multiplyScalar(0.05 * sin(t * PI) - 0.03));
      m.stem([at(0), at(0.35), at(0.7), at(0.97)], 0.0036, tint(C.straw), { sides: q ? 4 : 3 });
      const L = R(0.12, 0.18), N = q ? 12 : 5, S = q ? 9 : 5, burst = R(0.15, 1.1), dir = R(0, TAU);
      for (let j = 0; j <= N; j++) for (let k = 0; k <= S; k++) {
        const t = j / N, g = (k / S) * TAU, f = t > burst ? 1 : 0, r = (j === 0 || j === N ? 0.004 : (0.0098 * sqrt(sin(clamp(t * 0.96 + 0.02) * PI)) ** 0.5 + f * (0.0045 + 0.005 * cos(g - dir)) + (k < S ? sin(k * 7.3 + j * 3.1) * 0.0009 * (1 + f * 2.5) : 0)));
        const P = at(0.9).add(V(cos(g) * r, t * L, sin(g) * r)), co = f ? mixc([0.66, 0.57, 0.44], C.russet, R(0, 0.6)) : mixc([0.3, 0.19, 0.115], C.brown, R(0, 0.3));
        m.v(P, V(cos(g), 0.1, sin(g)), co, 1, (3.1 + (k / S) * 0.8) / 32, 0.1 + t * 0.3, P.y, f * 0.6);
        if (j && k) { const x = m.p.length / 3 - 1, w = S + 1; m.i.push(x - w - 1, x - w, x, x - w - 1, x, x - 1); }
      }
      // down hanging off the burst part
      if (q) for (let k = 0; k < (burst < 1 ? 46 : 0); k++) { const t = R(burst * 0.9, 1), g = R(0, TAU); m.head(at(0.9).add(V(cos(g) * 0.011, t * L, sin(g) * 0.011)), V(cos(g), R(-0.9, 0.5), sin(g)), R(0.02, 0.05), R(0.012, 0.022), pick([0, 2, 6]), tint([0.72, 0.64, 0.52])); }
    }
  },
  // sedge: half-green, arching, tan below
  sedge(m, q) {
    for (let i = 0; i < (q ? 44 : 16); i++) {
      const dead = R() < 0.45, c = tint(dead ? pick([C.straw, C.pale, C.grey]) : mixc(C.green, C.blue, R())), y = dead ? 1 : R(0.55, 1);
      m.blade(disc(0.045), R(0, TAU), { len: R(0.22, dead ? 0.5 : 0.62), th: R(0.05, dead ? 1.15 : 0.6), droop: R(0.4, 1.9), w: R(0.0018, 0.0036) * (q ? 1 : 1.5), seg: q ? 6 : 3, kt: R() < 0.2 ? R(0.4, 0.8) : 2, kink: R(0.6, 1.6), thin: dead ? 0.5 : 0.7, col: dead ? c : (t) => mixc(mixc(C.straw, c, ss(0, 0.16, t)), C.straw, ss(y, y + 0.3, t)) });
    }
  },
  // old aster and goldenrod stalks with grey seed fluff
  aster(m, q) {
    for (let i = 0; i < 3; i++) {
      const a = R(0, TAU), h = R(0.35, 0.72), b = disc(0.05), top = b.clone().add(V(cos(a) * h * 0.35, h, sin(a) * h * 0.35)), c = tint(mixc(C.brown, C.dark, R(0, 0.5)));
      const at = (t) => b.clone().lerp(top, t).add(V(cos(a), 0, sin(a)).multiplyScalar(-0.1 * h * sin(t * PI)));
      m.stem([at(0), at(0.33), at(0.67), at(1)], (t) => mix(0.0024, 0.0009, t), c);
      for (let k = 0; k < (q ? 11 : 5); k++) {
        const t = R(0.35, 1), p = at(t), g = R(0, TAU), d = V(cos(g), R(0.4, 1.3), sin(g)).normalize(), L = R(0.06, 0.17) * (1.3 - t * 0.5), e = p.clone().addScaledVector(d, L);
        m.stem([p, e], (u) => mix(0.0011, 0.0006, u), c);
        m.head(p.clone().addScaledVector(d, L * 0.35), d, L * 0.9, L * 0.4, pick([0, 5, 6, 3]), tint(mixc(C.grey, C.straw, R(0, 0.5))), { bend: 0.1 });
        if (q && R() < 0.5) m.leaf(p, V(cos(g + 1), -0.4, sin(g + 1)), UP, R(0.03, 0.06), R(0.008, 0.014), pick([9, 10, 11]), tint(C.dark), { curl: 1.6, ny: 3, nx: 1 });
      }
    }
  },
  // ragweed-like dead forb: woody, branched, brown
  forb(m, q) {
    for (let i = 0; i < 2; i++) {
      const a = R(0, TAU), h = R(0.7, 1.15), b = disc(0.05), c = tint(mixc(C.brown, C.grey, R(0, 0.7))), top = b.clone().add(V(cos(a) * h * 0.14, h, sin(a) * h * 0.14));
      const at = (t) => b.clone().lerp(top, t).add(V(sin(t * 7 + i) * 0.012, 0, cos(t * 6) * 0.012));
      m.stem([at(0), at(0.25), at(0.5), at(0.75), at(1)], (t) => mix(0.0042, 0.0012, t), c, { sides: q ? 4 : 3 });
      m.head(at(0.93), UP, 0.13, 0.05, pick([2, 7]), tint(C.brown), { n: 2, bend: 0.1 });
      for (let k = 0; k < (q ? 12 : 6); k++) {
        const t = R(0.3, 0.97), p = at(t), g = k * 2.4 + R(-0.4, 0.4), L = R(0.1, 0.26) * (1.35 - t), d = V(cos(g), R(0.7, 1.4), sin(g)).normalize(), mid = p.clone().addScaledVector(d, L * 0.6).add(V(0, 0.01, 0)), e = p.clone().addScaledVector(d, L).add(V(0, L * 0.2, 0));
        m.stem([p, mid, e], (u) => mix(0.0017, 0.0007, u), c);
        m.head(mid, e.clone().sub(mid), L * 0.8 + 0.04, L * 0.25 + 0.016, pick([2, 7, 4]), tint(mixc(C.brown, C.dark, R(0, 0.6))), { bend: 0.15, n: q ? 2 : 1 });
        if (q && R() < 0.55) m.leaf(p, V(cos(g + 0.6), -0.9, sin(g + 0.6)), V(cos(g), 0.3, sin(g)), R(0.05, 0.1), R(0.02, 0.035), pick([0, 11, 12]), tint(mixc(C.brown, C.dark, R())), { curl: 1.8, hook: 2, fold: 0.7, ny: 4 });
      }
    }
  },
  // winter rosette, flat to the ground
  rosette(m, q) {
    for (let i = 0; i < (q ? 13 : 7); i++) {
      const a = i * 2.4 + R(-0.3, 0.3), r = i / 13, d = V(cos(a), mix(0.16, 1, r), sin(a)), L = R(0.06, 0.11) * (1.1 - r * 0.5);
      m.leaf(V(cos(a) * 0.006, 0.008, sin(a) * 0.006), d, V(-cos(a) * 0.4, 1, -sin(a) * 0.4), L, L * R(0.34, 0.44), pick([1, 5, 6, 10, 15]), tint(r < 0.25 && R() < 0.5 ? mixc(C.straw, C.brown, R()) : mixc(C.green, C.lime, R(0, 0.45))), { curl: R(0.3, 0.9), fold: 0.35, ny: q ? 4 : 2, nx: q ? 2 : 1, ao: mix(0.55, 1, r + 0.3), thin: 0.7 });
    }
  },
  // leafy green shoots at the waterline
  shoots(m, q) {
    for (let i = 0; i < (q ? 7 : 4); i++) {
      const b = disc(0.09), a = R(0, TAU), h = R(0.09, 0.2), top = b.clone().add(V(cos(a) * h * 0.5, h, sin(a) * h * 0.5)), c = tint(mixc(C.green, C.russet, 0.4));
      m.stem([b, b.clone().lerp(top, 0.5).add(V(0, 0.01, 0)), top], 0.0016, c);
      const n = q ? 9 : 5;
      for (let k = 0; k < n; k++) {
        const t = (k + 1) / n, p = b.clone().lerp(top, t), g = k * 2.4 + i, d = V(cos(g), mix(0.1, 1.1, t * t), sin(g)), L = R(0.045, 0.085) * (0.6 + 0.6 * sin(t * PI * 0.8));
        m.leaf(p, d, V(-cos(g) * 0.3, 1, -sin(g) * 0.3), L, L * R(0.26, 0.36), pick([1, 2, 9, 10]), tint(mixc(C.green, C.lime, R(0, 0.6)), 0.16), { curl: R(0.3, 1.1), fold: 0.3, ny: q ? 4 : 2, nx: q ? 2 : 1, ao: mix(0.55, 1, t), thin: 0.8 });
      }
    }
  },
  // smartweed and reed straw bent over into the water
  reeds(m, q) {
    for (let i = 0; i < (q ? 17 : 8); i++) {
      const c = tint(pick([C.straw, C.russet, C.grey, C.brown])), a = R(0, TAU), pts = m.blade(disc(0.16), a, { len: R(0.35, 0.85), th: R(0.1, 0.9), droop: R(0.5, 1.7), w: R(0.0016, 0.0034), seg: q ? 6 : 4, taper: 0, kt: R() < 0.55 ? R(0.25, 0.7) : 2, kink: R(0.6, 1.6), col: c });
      for (let k = 0; k < (q ? 2 : 1); k++) { const j = 1 + floor(R(0, pts.length - 2)); m.blade(pts[j], a + R(-1.5, 1.5), { len: R(0.1, 0.25), th: R(0.5, 1.5), droop: R(0.4, 1.8), w: R(0.002, 0.005), seg: 3, col: tint(mixc(c, C.pale, 0.3)) }); }
    }
  },
  // curled fallen leaves
  litter(m, q) {
    for (let i = 0; i < (q ? 20 : 9); i++) {
      const p = disc(0.34), a = R(0, TAU), L = R(0.04, 0.085), sm = R() < 0.35;
      p.y = 0.07 + R(0, 0.012);
      m.leaf(p, V(cos(a), R(-0.1, 0.25), sin(a)), V(R(-0.5, 0.5), 1, R(-0.5, 0.5)), L, L * R(0.42, 0.62), pick([0, 2, 3, 8, 11, 12, 14]), tint(pick([[0.42, 0.34, 0.26], [0.37, 0.3, 0.235], [0.47, 0.4, 0.32], [0.31, 0.25, 0.2], [0.47, 0.425, 0.355]])), { curl: R(-0.4, 1.1), hook: R() < 0.3 ? R(0, 2.5) : 0, fold: R(-0.3, 1), twist: R(-0.7, 0.7), wave: R(0, 0.35), ny: q ? 5 : 2, nx: q ? 3 : 1, ao: R(0.7, 1), sway: 0, thin: 0.35 });
    }
  },
  sticks(m, q) {
    for (let i = 0; i < (q ? 7 : 4); i++) {
      const p = disc(0.3), a = R(0, TAU), L = R(0.15, 0.5), c = tint(mixc(C.grey, C.dark, R(0, 0.8))), at = (t) => p.clone().add(V(cos(a) * (t - 0.5) * L, 0.07 + 0.02 * t + 0.008 * sin(t * 9 + i), sin(a) * (t - 0.5) * L + 0.02 * sin(t * 5 + i)));
      m.stem([0, 0.3, 0.6, 1].map(at), (t) => mix(0.0042, 0.0014, t), c, { sides: q ? 4 : 3, sway: 0 });
      if (q) for (let k = 0; k < 2; k++) { const t = R(0.25, 0.8), b = at(t), g = a + R(-0.9, 0.9); m.stem([b, b.clone().add(V(cos(g) * L * 0.3, R(0, 0.03), sin(g) * L * 0.3))], (u) => mix(0.0019, 0.0006, u), c, { sway: 0 }); }
    }
  },
};
// names used by the placement lists -> what grows there in winter
const ALIAS = { sedge_a: "sedge", bunchgrass_a: "bunchgrass", seaoats_b: "seaoats", cattail_a: "cattail", aster_a: "aster", forb_a: "forb", fern_a: "rosette", waterwillow_a: "reeds", waterwillow_b: "shoots", litter_a: "litter", sticks_a: "sticks" };
const TALL = { bunchgrass: 0.95, seaoats: 1.05, cattail: 2.1, sedge: 0.62, aster: 0.82, forb: 1.3, rosette: 0.13, shoots: 0.26, reeds: 0.8, litter: 0.1, sticks: 0.1 };
const BAKED = ["bunchgrass", "seaoats", "cattail", "sedge", "aster", "forb", "reeds", "shoots"];
export const isPlant = (k) => k in ALIAS;

// ---------------------------------------------------------------- where grass grows
let LAY; // the map itself: tiles over bare ground are skipped
const grows = (x, z, size) => {
  const i0 = max(0, floor(x / AE)), i1 = min(W - 1, floor((x + size) / AE) + 1), j0 = max(0, floor(z / AE)), j1 = min(H - 1, floor((z + size) / AE) + 1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (LAY[(j * W + i) * 4 + 2] > 0x2e00) return !0; // half float, about 0.09
  return !1;
};
function layMap(rt, shade, finds, woods) {
  const out = new Uint16Array(W * H * 4), hf = ye.DataUtils.toHalfFloat;
  // small table: half floats of 0..1 in 256 steps
  const h8 = new Uint16Array(257); for (let i = 0; i < 257; i++) h8[i] = hf(i / 256);
  const q8 = (x) => h8[(clamp(x) * 256) | 0];
  for (let z = 0, c = 0; z < H; z++) for (let x = 0; x < W; x++, c++) {
    const r = c * 6, h = (rt[r] * 256 + rt[r + 1]) * 0.02 - 5, o = c * 4;
    out[o] = hf(h);
    if (z < 268) continue;
    const bank = rt[r + 2] * 0.2 - 13, trail = rt[r + 4] / 16 - 5;
    if (trail < 0.3 || bank < 0.9 || h < 0.06) continue;
    const wood = rt[r + 3] / 255, pond = rt[r + 5] / 255, crown = shade[c] / 215;
    const n = 0.5 + 0.25 * sin(x * 0.31 + sin(z * 0.23) * 2) + 0.25 * sin(z * 0.37 + x * 0.11);
    let d = ss(1.2, 4.6, bank + n * 1.6 - 0.8) * ss(0.35, 1.7, trail + n * 0.5 - 0.25) * ss(0.06, 0.4, h);
    let tall = mix(0.2, 0.34, n) * mix(0.55, 1, ss(0.6, 4, trail)), green = mix(0.18, 0.5, n * 0.7 + 0.3 * sin(z * 0.071 + x * 0.05) ** 2);
    const cover = max(ss(0.5, 0.95, wood) * 0.8, ss(0.25, 0.75, crown));
    d *= 1 - 0.78 * cover; tall *= 1 - 0.4 * cover; green = mix(green, 0.3, cover);
    if (bank < 8) green += 0.16 * (1 - ss(3, 8, bank));
    // closed wood: leaves on the ground, only soft patches of low winter green
    const shut = ss(70, 165, woods[c]);
    if (shut > 0) {
      const g = ss(0.6, 0.82, noise(x * 0.34, z * 0.34)) * (0.4 + 0.6 * noise(x * 0.9 + 7, z * 0.9));
      d *= 1 - shut; d = max(d, shut * 0.34 * g * ss(0.15, 1.2, trail + 0.5)); tall = mix(tall, 0.09 + 0.05 * n, shut); green = mix(green, 0.9, shut);
    }
    if (pond > 0.3) { tall *= 1.05; green += 0.06; }
    if (h > 6 && z < 660) {
      // the dam: mown sod below the road, bare rock above it, concrete flume
      const e = 427.716 - 0.15536 * x, w = 624.5 - 0.976 * x, b = max(0, 1 - abs(e - w) / 15), ax = max(e, w) + 3.75 * b * b, sl = mix(0.15536, 0.976, clamp(0.5 + (w - e) / 30));
      const cd = ((z - ax) * AE) / sqrt(1 + sl * sl), dx = x - 122, dz = z - 543, fx = 0.714 * dx - 0.7 * dz, fz = 0.7 * dx + 0.714 * dz;
      if (cd < 3.6) d = 0;
      if (abs(cd - 64.5) < 2.4 && x > 249) d = 0;
      if (abs(fx) < 36.5 && fz > -37 && fz < 43) d = 0;
      const k = ss(6, 9, h); tall = mix(tall, 0.13 + 0.05 * n, k); green = mix(green, 0.5, k * 0.7);
    }
    for (const f of finds) { const q = Math.hypot((x - f[0]) * AE, (z - f[1]) * AE - 1.2); if (q < 5) { const k = 1 - ss(2, 5, q); d *= mix(1, f[2], k); tall *= mix(1, f[3], k); } }
    out[o + 1] = q8(tall); out[o + 2] = q8(d); out[o + 3] = q8(green);
  }
  LAY = out;
  const t = new ye.DataTexture(out, W, H, ye.RGBAFormat, ye.HalfFloatType);
  t.minFilter = t.magFilter = ye.LinearFilter; t.needsUpdate = !0;
  return t;
}

// ---------------------------------------------------------------- the field
// strips of blades: attribute position = (blade, along, across)
function bladeGeo(blades, seg) {
  const p = [], ix = [];
  for (let b = 0; b < blades; b++) for (let s = 0; s <= seg; s++) {
    p.push(b, s / seg, -1, b, s / seg, 1);
    if (s) { const e = p.length / 3; ix.push(e - 4, e - 3, e - 1, e - 4, e - 1, e - 2); }
  }
  return inst(p, ix);
}
function cardGeo(quads, rows) {
  const p = [], ix = [];
  for (let b = 0; b < quads; b++) for (let s = 0; s <= rows; s++) {
    p.push(b, s / rows, -1, b, s / rows, 1);
    if (s) { const e = p.length / 3; ix.push(e - 4, e - 3, e - 1, e - 4, e - 1, e - 2); }
  }
  return inst(p, ix);
}
function inst(p, ix) {
  const g = new ye.InstancedBufferGeometry();
  g.setAttribute("position", new ye.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  return g;
}

export function makePlants({ St, scene, renderer, rt, height, shade, cover, mobile }) {
  seed = 7;
  const finds = [[674.239, 748.002, 0.12, 0.5], [429.102, 544.094, 0.16, 0.55], [709.171, 692.8, 0.55, 0.5]];
  const U = { ...St, lay: { value: layMap(rt, shade, finds, cover) }, eye: { value: V() } };
  const mat = (vertexShader, fragmentShader, defines, uniforms, o) => new ye.ShaderMaterial({ vertexShader, fragmentShader, defines, uniforms: { ...U, ...uniforms }, side: ye.DoubleSide, ...o });
  // vertex shaders need the shadow lookup, lin() and the shared uniforms
  const VS = (body) => VSUN + `uniform float time,mirroring;varying vec3 wp;\n` + body;
  const FS = LIGHT + FRAG;

  // --- pictures of the blades and of the kinds, for the cards
  const target = (w, h) => new ye.WebGLRenderTarget(w, h, { samples: 4, generateMipmaps: !0, minFilter: ye.LinearMipmapLinearFilter, anisotropy: 4 });
  const camera = new ye.Camera(), stage = new ye.Scene();
  const redo = []; // draws the pictures again after the graphics context was lost
  function picture(w, h, draw) {
    const C2 = target(w, h), N2 = target(w, h), go = () => {
    const old = [renderer.autoClear, renderer.getClearAlpha(), renderer.getClearColor(new ye.Color())];
    renderer.autoClear = !1; renderer.setClearColor(0, 0);
    [C2, N2].forEach((t, k) => { t.scissorTest = !1; renderer.setRenderTarget(t); t.viewport.set(0, 0, w, h); renderer.setRenderTarget(t); renderer.clear(); draw(t, k); t.viewport.set(0, 0, w, h); });
    renderer.setRenderTarget(null); renderer.autoClear = old[0]; renderer.setClearColor(old[2], old[1]);
    };
    go(); redo.push(go);
    return [C2.texture, N2.texture];
  }
  const shoot = (t, x, y, w, h, mesh) => { t.viewport.set(x, y, w, h); renderer.setRenderTarget(t); stage.add(mesh); renderer.render(stage, camera); stage.remove(mesh); };
  const pw = mobile ? 256 : 512;
  const grassPic = picture(pw * 4, pw * 2, (t, k) => {
    const g = bladeGeo(14, 6); g.instanceCount = 26;
    const m = mat(VS(bladeV(6, 5)), FS, { BAKE: 1 }, { bakeN: { value: k }, bakeZone: { value: new ye.Vector4() }, bakeId: { value: 0 } }), mesh = new ye.Mesh(g, m);
    mesh.frustumCulled = !1;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      m.uniforms.bakeZone.value.set(r === 1 ? 0.8 : 0.03, r === 2 ? 0.9 : 0, 1, r === 3 ? 1 : 0); g.instanceCount = r === 3 ? 34 : 26; m.uniforms.bakeId.value = r * 4 + c; m.uniformsNeedUpdate = !0;
      shoot(t, c * pw, (r * pw) / 2, pw, pw / 2, mesh);
    }
    g.dispose(); m.dispose();
  });

  // --- kinds
  const geos = {};
  const geo = (k, q) => (geos[k + q] ||= ((seed = 99 + k.length * 7 + k.charCodeAt(1)), (() => { const m = new Sheaf(); KINDS[k](m, q); return m.geometry(); })()));
  const kindPic = picture(1024, 512, (t, k) => {
    const m = mat(VS(KIND_V), FS, { BAKE: 1 }, { bakeN: { value: k }, bakeM: { value: new ye.Matrix4() } });
    BAKED.forEach((b, i) => {
      const s = TALL[b] / 2;
      m.uniforms.bakeM.value.set(1 / s, 0, 0, 0, 0, 1 / s, 0, -1, 0, 0, -0.4, 0, 0, 0, 0, 1); m.uniformsNeedUpdate = !0;
      const mesh = new ye.Mesh(geo(b, 1), m); mesh.frustumCulled = !1;
      shoot(t, (i % 4) * 256, floor(i / 4) * 256, 256, 256, mesh);
    });
    m.dispose();
  });
  const cardKind = (b) => {
    const i = BAKED.indexOf(b), s = TALL[b], m = new Sheaf();
    for (const a of [0.3, 0.3 + PI / 2]) {
      const d = V(cos(a), 0, sin(a)).multiplyScalar(s / 2), n = V(-sin(a), 0, cos(a)), x = (i % 4) / 4, y = floor(i / 4) / 2, e = m.p.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) m.v(d.clone().multiplyScalar(u * 2 - 1).add(V(0, v * s, 0)), n, [1, 1, 1], mix(0.6, 1, v), x + (0.004 + u * 0.992) / 4, y + (0.002 + v * 0.996) / 2, v * s, 0.5);
      m.i.push(e, e + 1, e + 2, e, e + 2, e + 3);
    }
    return m.geometry();
  };
  const withDepth = (m, v, def, extra, side) => ((m.userData.depth = mat(VS(v), FS, { ...def, DEPTH: 1 }, extra, { colorWrite: !1 })), m);
  const pics = (p) => ({ picC: { value: p[0] }, picN: { value: p[1] } });
  const a2c = { alphaToCoverage: !0 };
  const solid = withDepth(mat(VS(KIND_V), FS, {}, {}, a2c), KIND_V, {}, {});
  const flat = withDepth(mat(VS(KIND_V), FS, { CARD: 1 }, pics(kindPic), a2c), KIND_V, { CARD: 1 }, pics(kindPic));

  function family(name) {
    const k = ALIAS[name], low = !BAKED.includes(k), near = mobile ? 0.7 : 1;
    const box = (g, m, n) => { const b = new ye.InstancedMesh(g, m, n); b.frustumCulled = !1; b.count = 0; b.userData.track = k; b.instanceMatrix.setUsage(ye.DynamicDrawUsage); scene.add(b); return b; };
    const f = [{ d2: (4 * near) ** 2, batch: [box(geo(k, 1), solid, 420)] }, { d2: ((low ? 24 : 12) * near) ** 2, batch: [box(geo(k, 0), solid, 900)] }];
    if (!low) f.push({ d2: 47 ** 2, batch: [box(cardKind(k), flat, 1600)] });
    return f;
  }

  // one entry of the placement lists. Returns false when the plant is dropped or has been put down as a stand.
  function place(name, x, y, z, n, list, g) {
    const k = ALIAS[name], shut = cover[floor(z / AE + 0.5) * W + floor(x / AE + 0.5)] / 255;
    if (shut > 0.4 && (k === "rosette" ? R() < 0.7 : k === "litter" || k === "seaoats" ? R() < 0.6 : !1)) return !1;
    if (shut > 0.4 && (k === "bunchgrass" || k === "aster" || k === "forb" || k === "sedge") && y > 0.5 && R() < shut) return !1; // sun plants
    const put = (dx, dz, s, sink) => list.push({ x: x + dx, y: height(x + dx, z + dz) - sink, z: z + dz, scale: s, angle: R(0, TAU), g });
    if (k === "litter" || k === "sticks") return y > 0.12;
    if (k === "rosette" || k === "aster" || k === "forb" || k === "seaoats") return y > 0.2;
    if (k === "shoots") { for (let i = 0; i < 2; i++) put(R(-0.3, 0.3), R(-0.3, 0.3), n * R(0.7, 1.2), 0.01); return !1; }
    if (k === "cattail") {
      // they grow in stands, on wet ground only
      for (let i = 0, c = 5 + floor(R(0, 9)); i < c; i++) { const a = R(0, TAU), r = sqrt(R()) * 1.5; y < 1.1 && put(cos(a) * r, sin(a) * r, clamp(n, 0.7, 1) * R(0.75, 1.1), 0.05); }
      return !1;
    }
    return !0;
  }

  // --- rings of tiles around the viewer
  const rings = [];
  function ring(g, m, size, from, to, layer) {
    const n = Math.ceil((to * 2) / size) + 1, r = size * 0.71 + 0.7, t = [];
    g.boundingSphere = new ye.Sphere(V(size / 2, 0.4, size / 2), r);
    for (let i = 0; i < n * n; i++) { const o = new ye.Mesh(g, m); o.layers.set(layer); o.userData.track = 'grass ' + to; o.visible = o.matrixAutoUpdate = !1; scene.add(o); t.push(o); }
    rings.push({ n, size, from, to, t, r: size * 0.71 });
  }
  const lodU = (a, b, c, d, tile, o) => ({ lod: { value: new ye.Vector4(a, b, c, d) }, tile: { value: tile }, ...o });
  const k = mobile ? 0.55 : 1;
  {
    for (const [b, seg, from, to, size, M] of [[19, 4, 0, 5.8, 1.5, 7], [9, 3, 4.3, 11, 2, 9]]) {
      const g = bladeGeo(b, seg); g.instanceCount = floor(M * M * k);
      ring(g, mat(VS(bladeV(seg, M)), FS, {}, lodU(from, from + 1.5, to > 9 ? 7.5 : 4.3, to, size)), size, from ? 2.5 : 0, to, 1);
    }
    const M0 = 16, e = cardGeo(1, 1); e.instanceCount = floor(M0 * M0 * k);
    ring(e, mat(VS(cardV(M0)), FS, { CARD: 1, MAT: 1 }, lodU(-3, -2, 9, 18, 4, { card: { value: new ye.Vector2(1, 2) }, ...pics(grassPic) }), a2c), 4, 0, 18, 1);
    for (const [quads, rows, from, to, size, M, w] of [[3, 2, 0, 20, 6, 18, 1], [2, 1, 17, 38, 10, 27, 1.25]]) {
      const g = cardGeo(quads, rows); g.instanceCount = floor(M * M * k);
      ring(g, mat(VS(cardV(M)), FS, { CARD: 1 }, lodU(from || -3, from ? 20 : -2, to > 20 ? 31 : 17, to, size, { card: { value: new ye.Vector2(w, 1 / quads) }, ...pics(grassPic) }), a2c), size, from, to, 2);
    }
    const M3 = 36, f = cardGeo(2, 1); f.instanceCount = floor(M3 * M3 * k);
    ring(f, mat(VS(cardV(M3)), FS, { CARD: 1 }, lodU(27, 34, 55, 95, 32, { card: { value: new ye.Vector2(1.9, 0.5) }, ...pics(grassPic) }), a2c), 32, 27, 95, 2);
  }
  // standing dead plants scattered through the grass: [kind, per tile, zone from, to, number]
  for (const [kind, n, a, b, s] of [["bunchgrass", 32, 0.38, 0.62, 3], ["forb", 12, 0.42, 0.7, 17], ["aster", 12, 0.4, 0.72, 41]]) {
    const sow = { sow: { value: new ye.Vector4(1, a, b, s) } }, put = (src, def, n, size, from, to, extra, fade) => {
      const g = new ye.InstancedBufferGeometry(); for (const q in src.attributes) g.setAttribute(q, src.attributes[q]); g.setIndex(src.index); g.instanceCount = floor((n / 4) * k) * (size > 7 ? 4 : 1);
      const u = lodU(from, from, fade, to, size, { ...sow, ...extra });
      ring(g, withDepth(mat(VS(KIND_V), FS, { TOROID: 1, ...def }, u, a2c), KIND_V, { TOROID: 1, ...def }, u), size, from, to, 0);
    };
    put(geo(kind, 1), {}, n, 6, 0, 7, {}, 7);
    put(geo(kind, 0), {}, n, 6, 7, 18, {}, 18);
    put(cardKind(kind), { CARD: 1 }, n, 12, 18, 62, pics(kindPic), 50);
  }

  const E = U.eye.value;
  function update(x, y, z) {
    E.set(x, y, z);
    const up = max(0, y - height(x, z));
    for (const g of rings) {
      const { n, size } = g, bx = floor(x / size) - ((n - 1) >> 1), bz = floor(z / size) - ((n - 1) >> 1);
      for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) {
        const tx = bx + ((((i - bx) % n) + n) % n), tz = bz + ((((j - bz) % n) + n) % n), o = g.t[q], cx = (tx + 0.5) * size, cz = (tz + 0.5) * size, d = Math.hypot(cx - x, cz - z);
        if (o.userData.x !== tx || o.userData.z !== tz) { o.userData.x = tx; o.userData.z = tz; o.position.set(tx * size, height(cx, cz), tz * size); o.updateMatrix(); o.matrixWorldNeedsUpdate = !0; o.userData.some = grows(o.position.x, o.position.z, size); }
        o.visible = o.userData.some && Math.hypot(max(0, d - g.r), up) < g.to && d + g.r > g.from && cz > 410;
      }
    }
  }
  return { family, place, update, rebake: () => redo.forEach((f) => f()), rings, material: solid, finds: finds.map((f) => f.slice(0, 2)) };
}
export { Sheaf, V, R, C, tint, pick, mixc, disc };
