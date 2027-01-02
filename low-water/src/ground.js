// The ground: one smooth height function shared by physics and shaders, drawn as nested grids around the camera,
// with scanned materials (gravel, mud, leaf litter, dead grass, road gravel) blended by their height maps.
import * as ye from "three";
import { SHADOW, LIGHT, GUST } from "./light.js";
import { FAR, farUniforms } from "./far.js";

const AE = 1.52, NX = 1000, NZ = 1120; // terrain grid, metres per cell
const RN = 256, R1 = 12.16, R2 = 53.2, WARP = 0.95; // small relief: texels, tile sizes in metres, sideways shift in cells
let H, REL; // heights + relief strength per cell; tiling noise (r relief, g b a noise)
export const groundUniforms = { gH: { value: null }, gRel: { value: null }, gEye: { value: new ye.Vector2() } };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));

function reliefNoise() {
  const out = new Uint8Array(RN * RN * 4);
  let seed = 7;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const field = (oct, ridge) => {
    const f = new Float32Array(RN * RN);
    for (const [n, a] of oct) {
      const g = Float32Array.from({ length: n * n }, rnd), s = RN / n;
      for (let y = 0; y < RN; y++) {
        const v = y / s, j = v | 0, fy = v - j, ty = fy * fy * (3 - 2 * fy), a0 = (j % n) * n, b0 = ((j + 1) % n) * n;
        for (let x = 0; x < RN; x++) {
          const u = x / s, i = u | 0, fx = u - i, tx = fx * fx * (3 - 2 * fx), k = (i + 1) % n;
          const p = g[a0 + i] + (g[a0 + k] - g[a0 + i]) * tx, q = g[b0 + i] + (g[b0 + k] - g[b0 + i]) * tx;
          let t = p + (q - p) * ty;
          if (ridge && n > 6) t = 1 - Math.abs(t * 2 - 1) * 1.3;
          f[y * RN + x] += a * (t - 0.5);
        }
      }
    }
    return f;
  };
  const ch = [
    field([[4, 0.55], [9, 0.34], [17, 0.26], [34, 0.24], [70, 0.16], [128, 0.07]], true),
    field([[3, 0.7], [7, 0.55], [14, 0.35], [29, 0.22], [60, 0.12], [121, 0.07]]),
    field([[3, 0.7], [6, 0.55], [13, 0.35], [27, 0.22], [55, 0.12], [110, 0.07]]),
    field([[5, 0.8], [11, 0.5], [23, 0.3]]),
  ];
  for (let i = 0; i < RN * RN; i++) for (let c = 0; c < 4; c++) out[i * 4 + c] = clamp(0.5 + ch[c][i] * 0.62) * 255;
  return out;
}

// call once, after the creek has been carved into the terrain bytes
export function initHeights(rt) {
  REL = reliefNoise();
  H = new Float32Array(NX * NZ * 2);
  for (let i = 0, k = 0; i < NX * NZ; i++, k += 6) {
    const y = (rt[k] * 256 + rt[k + 1]) * 0.02 - 5, t = rt[k + 2] / 5 - 13, s = rt[k + 4] / 16 - 5;
    let a = 0.05 + 0.13 * smooth(-2, 0.5, t) * (1 - smooth(6, 12, t));
    if (y > 8) a = 0.05;
    const x = i % NX, z = (i / NX) | 0, fx = 0.714 * (x - 122) - 0.7 * (z - 543), fz = 0.7 * (x - 122) + 0.714 * (z - 543);
    if (Math.abs(fx) < 37 && fz > -38 && fz < 44) a = 0; // concrete slab
    H[i * 2] = y;
    H[i * 2 + 1] = a * (0.05 + 0.95 * smooth(-0.3, 3, s));
  }
  const tH = new ye.DataTexture(H, NX, NZ, ye.RGFormat, ye.FloatType);
  const tR = new ye.DataTexture(REL, RN, RN, ye.RGBAFormat);
  tR.wrapS = tR.wrapT = ye.RepeatWrapping;
  tR.magFilter = ye.LinearFilter; tR.minFilter = ye.LinearMipmapLinearFilter; tR.generateMipmaps = true;
  tH.needsUpdate = tR.needsUpdate = true;
  groundUniforms.gH.value = tH; groundUniforms.gRel.value = tR;
}

const _r = [0, 0, 0];
function rel(x, z) { // same as textureLod(gRel, vec2(x,z), 0.).rgb
  x = x * RN - 0.5; z = z * RN - 0.5;
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, M = RN - 1;
  const a = ((j & M) * RN + (i & M)) * 4, b = ((j & M) * RN + ((i + 1) & M)) * 4, c = (((j + 1) & M) * RN + (i & M)) * 4, d = (((j + 1) & M) * RN + ((i + 1) & M)) * 4;
  for (let k = 0; k < 3; k++) {
    const p = REL[a + k] + (REL[b + k] - REL[a + k]) * fx, q = REL[c + k] + (REL[d + k] - REL[c + k]) * fx;
    _r[k] = (p + (q - p) * fz) / 255;
  }
}
const wx = new Float64Array(4), wz = new Float64Array(4);
const spline = (w, f) => {
  const g = 1 - f;
  w[0] = (g * g * g) / 6; w[1] = (4 - 6 * f * f + 3 * f * f * f) / 6; w[2] = (4 - 6 * g * g + 3 * g * g * g) / 6; w[3] = (f * f * f) / 6;
};
// sideways shift in cells: full at the creek banks, little on trails, dam and flat ground
function shift(x, z) {
  const i = clamp(Math.floor(x), 0, NX - 2), j = clamp(Math.floor(z), 0, NZ - 2), fx = clamp(x - i), fz = clamp(z - j), k = (j * NX + i) * 2 + 1;
  const p = H[k] + (H[k + 2] - H[k]) * fx, q = H[k + NX * 2] + (H[k + NX * 2 + 2] - H[k + NX * 2]) * fx;
  return clamp((p + (q - p) * fz) * 6) * WARP;
}
// Ground height in metres: cubic B-spline over the grid, shifted sideways and roughened by the relief noise.
export function groundY(x, z) {
  rel(x / R1, z / R1);
  const r0 = _r[0], g = shift(x / AE, z / AE), u = x / AE + (_r[1] - 0.5) * g, v = z / AE + (_r[2] - 0.5) * g;
  rel(x / R2, z / R2);
  const i = Math.floor(u), j = Math.floor(v);
  spline(wx, u - i); spline(wz, v - j);
  let h = 0, a = 0;
  for (let n = 0; n < 4; n++) {
    const row = clamp(j + n - 1, 0, NZ - 1) * NX;
    for (let m = 0; m < 4; m++) {
      const k = (row + clamp(i + m - 1, 0, NX - 1)) * 2, w = wx[m] * wz[n];
      h += H[k] * w; a += H[k + 1] * w;
    }
  }
  return h + a * (r0 - 0.5 + 0.7 * (_r[0] - 0.5));
}
export const GROUND_Y = `
uniform highp sampler2D gH;uniform sampler2D gRel;uniform vec2 gEye;
vec2 hAt(ivec2 p){p=abs(p);p=min(p,2*ivec2(${NX - 1},${NZ - 1})-p);return texelFetch(gH,p,0).rg;}
vec4 bsp(float f){float g=1.-f;return vec4(g*g*g,4.-6.*f*f+3.*f*f*f,4.-6.*g*g+3.*g*g*g,f*f*f)/6.;}
float groundY(vec2 w){
 vec3 r=textureLod(gRel,w/${R1.toFixed(2)},0.).rgb;float q=textureLod(gRel,w/${R2.toFixed(2)},0.).r;
 vec2 u=w/${AE},i=floor(u),f=u-i;ivec2 c=ivec2(i);
 float g=mix(mix(hAt(c).g,hAt(c+ivec2(1,0)).g,f.x),mix(hAt(c+ivec2(0,1)).g,hAt(c+1).g,f.x),f.y);
 u+=(r.gb-.5)*min(g*6.,1.)*${WARP};i=floor(u);vec4 a=bsp(u.x-i.x),b=bsp(u.y-i.y);ivec2 k=ivec2(i)-1;vec2 s=vec2(0.);
 for(int n=0;n<4;n++)s+=b[n]*(a.x*hAt(k+ivec2(0,n))+a.y*hAt(k+ivec2(1,n))+a.z*hAt(k+ivec2(2,n))+a.w*hAt(k+ivec2(3,n)));
 return s.x+s.y*(r.r-.5+.7*(q-.5));
}
`;

// Wet margin and light lost on its way through the creek. Needs LIGHT.
export const WET = `
uniform sampler2D gRel;
void soak(inout vec3 al,inout float rough,float edge,float spread){
 // slop from the reservoir keeps the foot of the riprap dark
 if(wp.y>15.&&wp.y<17.6&&wp.z<max(650.-.155*wp.x,949.-.976*wp.x)-6.){float k=1.-smoothstep(16.3,17.1,wp.y+spread*1.5);al*=mix(1.,.5,k);rough=mix(rough,.35,k);}
 float wet=1.-smoothstep(0.,.085,edge),damp=1.-smoothstep(.02,.3,edge+spread);
 if(wp.y>3.)return;
 al*=mix(vec3(1.),vec3(.62,.59,.55),damp)*mix(vec3(1.),vec3(.72,.7,.66),wet);
 rough=mix(mix(mix(rough,rough*.8,damp),.32,wet),1.,smoothstep(0.,.02,water-wp.y)); // no gloss below the surface
}
vec3 drown(vec3 c,vec3 V,float sh){
 float D=water-wp.y;if(D<=0.||mirroring>.5||wp.y>3.)return c;
 float path=D*(1./max(sqrt(1.-(1.-V.y*V.y)*.566),.3)+1.22);
 vec2 u=wp.xz*.27;
 float ca=abs(textureLod(gRel,u+time*vec2(.011,.007),0.).a-textureLod(gRel,u.yx*1.13-time*vec2(.006,.012),0.).a);
 ca=pow(1.-smoothstep(0.,.3,ca),2.5)*(1.-smoothstep(6.,20.,distance(wp,cameraPosition)))-.18; // moving net of light on the bed
 return c*exp(-path*vec3(1.35,1.15,2.3))*(1.+ca*sh*smoothstep(0.,.12,D)*exp(-D*2.));
}
// light from the sunlit ground and trees around, in place of some of the blue sky
`;

// What lies where. w: 0 gravel, 1 mud, 2 small leaves, 3 broad leaves, 4 dead grass, 5 crushed stone, 6 stony silt
const WOOD0 = 0.14, WOOD1 = 0.44;
const ZONES = `
uniform sampler2D gCell,gTrail;uniform vec4 gTrailBox;
float w[7],stone=0.;vec4 cell,n1,n2,n3;
void zones(vec3 p,float steep){
 cell=texture2D(gCell,(p.xz/${AE}+.5)/vec2(${NX}.,${NZ}.));
 n1=texture2D(gRel,p.xz/9.7);n2=texture2D(gRel,p.zx/41.);n3=texture2D(gRel,p.xz/2.9);
 float T=cell.r*51.-13.,S=cell.b*15.94-5.,n=(n1.g-.5)+(n2.g-.5)*1.3+(n3.g-.5)*.3;
 float up=smoothstep(2.1,3.6,T+n*3.4+min(p.y,1.6)*.9);
 float grav=smoothstep(-.06,.14,(n2.b-.5)+(n1.b-.5)*.7-steep*1.2+.07);
 float sil=smoothstep(-.1,.16,(n1.a-.5)*.8+(n2.a-.5)*.6);
 float wood=smoothstep(WOOD0,WOOD1,cell.g+n*.34+(n1.b-.5)*.2);
 float mix3=smoothstep(.42,.6,n2.a*.6+n1.b*.4);
 float drift=smoothstep(.12,.34,n1.g-.5+(n2.r-.5)*.5)*smoothstep(.12,.4,p.y); // leaves blown onto the bar
 float near=1.-smoothstep(7.,13.,T);
 float mud=max(smoothstep(.09,.24,steep+(n1.b-.5)*.2),smoothstep(.1,.3,n1.a-.5+(n2.b-.5)*.9)*.8)*near;
 float outlet=step(p.x,520.),basin=cell.a*(1.-outlet);
 wood=max(wood,near*smoothstep(-.25,.15,n));
 for(int i=0;i<7;i++)w[i]=0.;
 w[0]=(1.-up)*grav;w[6]=(1.-up)*(1.-grav)*sil;w[1]=(1.-up)*(1.-grav)*(1.-sil);
 w[2]=up*wood*(1.-mix3);w[3]=up*wood*mix3;w[4]=up*(1.-wood);
 w[2]=max(w[2],(1.-up)*drift*.75);
 w[0]*=1.-drift*.5;
 w[1]=max(w[1],mud*.85);w[2]*=1.-mud*.6;w[3]*=1.-mud*.6;w[4]*=1.-mud*.8;
 float bare=n2.b*.62+n1.a*.34+n3.b*.2-.58;
 w[1]+=up*(1.-wood)*smoothstep(.02,.2,bare+basin*.1)*(.5+.35*basin);w[4]*=1.-.35*smoothstep(.05,.3,bare+basin*.1);
 float rubble=cell.a*outlet*smoothstep(.1,.5,p.y);
 if(rubble>0.){for(int i=0;i<7;i++)w[i]*=1.-rubble;w[0]+=rubble;w[1]+=rubble*.25;stone=rubble;}
 float road=1.-smoothstep(.1,.9,S+(n1.b-.5)*1.1);
 vec2 tu=(p.xz-gTrailBox.xy)*gTrailBox.zw;
 if(tu.x>0.&&tu.y>0.&&tu.x<1.&&tu.y<1.){
  float f=texture2D(gTrail,tu).r;
  road=max(0.,smoothstep(.3,.62,f+(n1.b-.5)*.55+(n1.a-.5)*.2));
  road=max(road,1.-smoothstep(.1,.9,S+(n1.b-.5)*1.1));
 }
 if(road>0.){
  float worn=smoothstep(.35,.65,n1.g*.5+n2.r*.3+n3.b*.25);
  float leafy=smoothstep(.3,.62,cell.g+(n1.b-.5)*.25); // under trees the path is trodden leaves, here and there worn to the soil
  for(int i=0;i<7;i++)w[i]*=1.-road;
  w[5]+=road*(.5+.5*worn)*(1.-leafy);w[1]+=road*.62*(1.-worn)*(1.-leafy);w[2]+=road*cell.g*.35*n1.b*(1.-leafy);
  w[2]+=road*leafy*(.95-.2*worn);w[1]+=road*leafy*(.3+.35*worn);
 }
}
`.replace(/WOOD(.)/g, (_, k) => [WOOD0, WOOD1][k].toFixed(2));

let CELL;
const R = (u, v) => ((Math.floor(v * RN) & (RN - 1)) * RN + (Math.floor(u * RN) & (RN - 1))) * 4;
// the same rules in short for loose things: [leaf litter, gravel] at a point, 0..1
export function looseAt(x, z, y, out) {
  const i = clamp(Math.round(x / AE), 0, NX - 1), j = clamp(Math.round(z / AE), 0, NZ - 1), o = (j * NX + i) * 4;
  const T = CELL[o] / 5 - 13, S = CELL[o + 2] / 16 - 5, tree = CELL[o + 1] / 255;
  const a = R(x / 9.7, z / 9.7), b = R(z / 41, x / 41); // noise texels
  const n = REL[a + 1] / 255 - 0.5 + (REL[b + 1] / 255 - 0.5) * 1.3, up = smooth(2.1, 3.6, T + n * 3.4 + Math.min(y, 1.6) * 0.9);
  const clear = Math.max(smooth(0.1, 0.9, S + (REL[a + 2] / 255 - 0.5) * 1.1), 0.72 * smooth(0.3, 0.6, tree)), wood = smooth(WOOD0, WOOD1, tree + n * 0.34);
  const drift = smooth(0.08, 0.3, REL[a + 1] / 255 - 0.5 + (REL[b + 0] / 255 - 0.5) * 0.5) * smooth(0.1, 0.35, y);
  out[0] = clear * (up * (0.05 + 0.95 * Math.max(wood, (1 - smooth(7, 13, T)) * smooth(-0.25, 0.15, n))) + (1 - up) * (0.06 + 0.7 * drift)) * smooth(0.02, 0.1, y);
  out[1] = clear * (1 - up) * (0.25 + 0.75 * smooth(-0.06, 0.14, REL[b + 2] / 255 - 0.43 + (REL[a + 2] / 255 - 0.5) * 0.7));
  return out;
}
const SCALE = [2.16, 1.45, 2.1, 1.5, 2.3, 1.7, 2.9];
const DEEP = [0.045, 0.05, 0.03, 0.025, 0.035, 0.01, 0.035];
const arr = (a) => `float[7](${a.map((x) => x.toFixed(3)).join(",")})`;

const TERRAIN_V = `
varying vec3 vN;
// beyond the surveyed map the painted country takes over, woods included
float landY(vec2 w){
 float h=groundY(w),o=outside(w);if(o<=0.)return h;
 vec2 f=textureLod(farH,farUV(w),0.).rg;
 return mix(h,f.r,smoothstep(30.,260.,o))+f.g*smoothstep(60.,300.,o);
}
void main(){
 float c=modelMatrix[0][0];vec2 g=position.xz,w=(modelMatrix*vec4(g.x,0.,g.y,1.)).xz;
 float d=max(abs(w.x-gEye.x),abs(w.y-gEye.y))/(c*HALF),m=smoothstep(.66,.93,d);
 w-=fract(g*.5)*2.*c*m;
 float h=landY(w);wp=vec3(w.x,h,w.y);
 #ifndef DEPTH
 float e=c*(1.+m);
 vN=normalize(vec3(h-landY(w+vec2(e,0.)),e,h-landY(w+vec2(0.,e))));
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;

const TERRAIN_F = SHADOW + LIGHT + WET + GUST + FAR + `
precision highp sampler2DArray;
varying vec3 vN;
uniform sampler2D gAir;uniform sampler2DArray gAlb,gNrh;
` + ZONES + `
const float SC[7]=${arr(SCALE)};const float DP[7]=${arr(DEEP)};
vec3 cA;vec3 cN;vec2 Vt;float cH,cW,cS;
// one scanned layer; two shifted copies hide the tiling, the higher surface wins where they meet
void layer(int i,vec3 p,vec2 dx,vec2 dy,float near){
 float wi=w[i];if(wi<.012)return;
 float s=1./SC[i],deep=DP[i],L=float(i);if(i==0&&stone>.5){s*=.4;deep*=1.4;} // river cobbles enlarged stand in for broken rock
 float l=n2.a*9.+n1.a*2.5+L*.37,f=fract(l),ia=floor(l);
 vec2 u=p.xz*s,a=u+fract(sin(vec2(3.1,7.3)*(ia+L*5.))*17.3),b=u+fract(sin(vec2(3.1,7.3)*(ia+1.+L*5.))*17.3);
 dx*=s;dy*=s;
 vec3 h,al;float sh=1.;
 float ha=textureGrad(gNrh,vec3(a,L),dx,dy).b,hb=textureGrad(gNrh,vec3(b,L),dx,dy).b,k=f+(hb-ha)*.3;
 if(near>0.){
  // close to the eye: look into the relief, then see whether the sun reaches that point
  vec2 q=k>.5?b:a,st=Vt*deep*s*near;
  q+=st*.55;float d=1.,hh=textureGrad(gNrh,vec3(q,L),dx,dy).b,pd=1.,ph=hh;
  for(int n=0;n<9&&hh<d;n++){pd=d;ph=hh;d-=.125;q-=st*.125;hh=textureGrad(gNrh,vec3(q,L),dx,dy).b;}
  float r=clamp((pd-ph)/max((pd-ph)+(hh-d),.001),0.,1.);q+=st*.125*(1.-r)*step(d,.99);
  h=textureGrad(gNrh,vec3(q,L),dx,dy).rgb;al=textureGrad(gAlb,vec3(q,L),dx,dy).rgb;
  vec2 sd=normalize(sun.xz)*s;float t=sun.y/length(sun.xz);
  float h1=textureGrad(gNrh,vec3(q+sd*deep*.45,L),dx,dy).b,h2=textureGrad(gNrh,vec3(q+sd*deep*1.2,L),dx,dy).b;
  sh=mix(1.,1.-smoothstep(-.02,.16,max(h1-h.b-.45*t,h2-h.b-1.2*t)),near);
 }else{
  k=smoothstep(.4,.6,k);
  h=mix(textureGrad(gNrh,vec3(a,L),dx,dy),textureGrad(gNrh,vec3(b,L),dx,dy),k).rgb;
  al=mix(textureGrad(gAlb,vec3(a,L),dx,dy),textureGrad(gAlb,vec3(b,L),dx,dy),k).rgb;
 }
 float W=wi*wi*exp2(h.b*7.);
 cA+=al*W;cN+=vec3(h.rg*2.-1.,0.)*W;cH+=h.b*W;cS+=sh*W;cW+=W;
}
void main(){
 vec3 V=cameraPosition-wp;float dist=length(V);V/=dist;
 vec3 G=normalize(vN);
 float steep=1.-G.y;
 zones(wp,steep);
 DAM
 float off=outside(wp.xz);if(off>0.){float k=smoothstep(0.,20.,off);for(int i=0;i<7;i++)w[i]*=1.-k;w[4]+=k;}
 vec2 dx=dFdx(wp.xz),dy=dFdy(wp.xz);
 cA=vec3(0.);cN=vec3(0.);cH=cW=cS=0.;
 float near=(1.-smoothstep(NEAR,dist))*(1.-.9*stone);Vt=V.xz/max(dot(V,G),.2);
 if(dist<460.)for(int i=0;i<7;i++)layer(i,wp,dx,dy,near);
 else{cA=vec3(.2,.17,.125);cW=1.;cH=.5;cS=1.;} // only the aerial picture counts out here
 vec3 al=cA/cW;vec2 tn=cN.xy/cW;float ht=cH/cW,ms=cS/cW;
 // large-scale colour from the aerial photograph
 vec3 air=texture2D(gAir,(wp.xz/${AE}+.5)/vec2(${NX}.,${NZ}.)).rgb;
 if(off>0.){vec3 f=texture(farC,farUV(wp.xz)).rgb;air=mix(air,f*f*1.25,smoothstep(0.,110.,off));}
 // the photograph is washed out: deepen it, take the woods down to winter grey-brown
 float la=lum(air),crown=smoothstep(.25,.75,cell.g)*step(off,0.);
 {float deep=smoothstep(60.,300.,dist);air=mix(air,mix(vec3(la),air,1.12)*vec3(.98,.93,.86)*mix(.60,.92,smoothstep(.06,.34,la)),deep);
 air=mix(air,la*vec3(.86,.79,.72),crown*deep*.7);}
 float far1=smoothstep(28.,150.,dist)*airK;
 al*=mix(vec3(1.),clamp(air/.2,.6,1.45),.35*airK*(1.-.8*min(w[5],1.)));
 float mid=texture(gNrh,vec3(wp.xz/13.7,4.)).b+texture(gNrh,vec3(wp.zx/37.,3.)).b;
 al*=(.84+.3*n2.g+.12*(n1.a-.5))*mix(.76+.26*mid,.56+.47*mid,smoothstep(10.,60.,dist));
 // the gravel bar: damp, dusty and blotched, not one pale sheet
 al*=mix(vec3(1.),vec3(.80,.77,.71)*(.72+.62*n3.g),clamp(w[0]+w[6],0.,1.)*(1.-stone));
 float gw=w[4]/(w[0]+w[1]+w[2]+w[3]+w[4]+w[5]+w[6]+.001);
 al*=mix(vec3(1.),mix(vec3(1.05,1.,.93),vec3(.84,.9,.84),smoothstep(.35,.7,n2.a*.7+n1.g*.3)),gw*.8);
 al*=mix(vec3(1.),vec3(.75,.715,.72),clamp((w[2]+w[3])/(w[0]+w[1]+w[2]+w[3]+w[4]+w[5]+w[6]+.001),0.,1.)); // old leaves, damp and grey-brown
 al*=mix(vec3(1.),vec3(.5,.49,.5),stone)*mix(vec3(1.),vec3(1.03,1.,.93),min(w[5],1.));
 air*=mix(1.,.45+.57*mid,far1);
 al=mix(al,air*(.72+.55*lum(al)/.17*.5)*vec3(.98,.96,.94),far1);
 if(dam>0.){
  // crest road of grey crushed limestone; the mown slope takes the colour of the grass that stands nearer by
  al*=mix(vec3(1.),vec3(.84,.865,.93),dam*min(w[5],1.)*(1.-gw));al*=mix(vec3(1.),vec3(.88,.90,.97),dam*gw);
  float t=dam*gw*smoothstep(22.,80.,dist);
  vec3 sod=mix(vec3(.258,.203,.118),vec3(.184,.168,.085),smoothstep(.42,.64,n2.g*.6+n1.b*.4))*(.62+.9*n1.g*n2.a+.35*n3.b);
  sod=mix(sod,vec3(.285,.228,.142),smoothstep(.45,.7,n2.r*.6+n1.a*.4)*.7);
  al=mix(al,sod*(.62+.26*mid),t*.9);
 }
 // bare clay and drift line where the lake has dropped
 if(wp.y<18.&&wp.y>14.&&dam*gw<.5&&wp.z<max(650.-.155*wp.x,949.-.976*wp.x)-8.){
  float k=(1.-smoothstep(16.5,17.3,wp.y+(n1.b-.5)*1.4+(n2.g-.5)*1.2))*(1.-stone);
  al=mix(al,mix(vec3(.215,.175,.125),vec3(.15,.125,.09),n3.b)*(.75+.5*n1.g),k*.85);gw*=1.-k;
 }
 // grass laid over by the gusts shows its pale side: bands that run down from the crest
 {float gale=smoothstep(9.,18.,wp.y)*smoothstep(3.,20.,dist)*(1.-smoothstep(500.,900.,dist))*min(gw,1.)*(1.-slab);
  if(gale>.01)al*=1.+gale*.55*(gustAt(wp.xz,time)-.42);}
 if(slab>0.){
  vec2 jt=abs(fract(fl/vec2(8.76,10.5)+.5)-.5)*vec2(8.76,10.5)*${AE};float seam=min(jt.x,jt.y);
  float tone=texture(gAlb,vec3(wp.xz/5.3,1.)).g*.5+texture(gAlb,vec3(wp.zx/1.9,1.)).g*.35+texture(gRel,fl*vec2(.05,.006)).g*.16+n2.b*.1;
  float runs=texture(gRel,fl*vec2(.011,.19)).g*.5+texture(gRel,fl*vec2(.19,.007)+.3).b*.5; // silt in lines across the chute, drips down it
  vec3 con=mix(vec3(.30,.262,.210),vec3(.205,.165,.122),smoothstep(.38,.66,runs))*(.45+1.6*tone)*(1.-.55*(1.-smoothstep(.02,.05+dist*.0012,seam)))*(1.-.35*smoothstep(33.,35.2,abs(fl.x)));
  al=mix(al,con,slab);tn*=1.-slab;ms=mix(ms,1.,slab);ht=mix(ht,.8,slab);
 }
 float str=1.-.6*smoothstep(20.,90.,dist);
 vec3 N=normalize(G+vec3(tn.x,0.,-tn.y)*1.05*str);
 float ao=mix(1.,.42+.66*ht,.85*(1.-.6*far1));
 // water margin
 float dw=wp.y-water,edge=dw+(n1.r-.5)*.05-ht*.035;
 float rough=.92;soak(al,rough,edge,(n1.b-.5)*.18);
 float sh=sunshade(wp+G*.03)*ms;
 vec3 c=surf(al,N,V,rough,ao,sh);
 gl_FragColor=vec4(haze(drown(c,V,sh)),1.);
}`;

// Bardwell Dam: gravel crest road, dark rock on the lake side, mown grass on the other, concrete spillway
const DAM = `
 float airK=1.,slab=0.,dam=0.;vec2 fl=vec2(0.);
 vec2 mp=wp.xz/${AE};
 if(mp.y<646.&&mp.y>180.){
  float east=427.716-.15536*mp.x,west=624.5-.976*mp.x,bend=max(0.,1.-abs(east-west)/15.);
  float axis=max(east,west)+3.75*bend*bend,sl=mix(.15536,.976,clamp(.5+(west-east)/30.,0.,1.));
  float cd=(mp.y-axis)*${AE}*inversesqrt(1.+sl*sl);
  vec2 dl=mp-vec2(122.,543.);fl=vec2(dot(dl,vec2(.714,-.7)),dot(dl,vec2(.7,.714)));
  if(abs(fl.x)<35.3&&fl.y>=-35.5&&fl.y<42.)slab=1.;
  if(fl.x>34.7&&cd>-40.&&cd<117.&&wp.y>6.){
   float wd=abs(cd+.4)+(n1.b-.5)*.8,road=1.-smoothstep(2.7,3.3,wd);
   float rock=(1.-smoothstep(-.3,.3,cd))*(1.-road);
   float bench=(1.-smoothstep(1.5,2.1,abs(cd-64.5)+(n1.b-.5)*.9))*smoothstep(249.,267.,mp.x);
   float cov=smoothstep(6.,8.,wp.y)*(1.-smoothstep(82.,117.,cd))*smoothstep(34.7,36.,fl.x);
   for(int i=0;i<7;i++)w[i]*=1.-cov;
   float lane=smoothstep(.5,1.,abs(wd-.96));
   road=max(road,bench);
   w[5]+=cov*road*(.55+.45*lane);w[4]+=cov*(1.-road)*(1.-rock)+cov*road*(1.-lane)*.3*n1.g;w[1]+=cov*road*.25;
   w[0]+=cov*rock;airK=1.-cov*.5;stone=max(stone,cov*rock);dam=cov;
  }
 }
`;

function strip(tex, srgb) { // stacked webp -> texture array
  const im = tex.image, w = im.width, n = im.height / w, c = document.createElement("canvas");
  c.width = w; c.height = im.height;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const t = new ye.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, w, im.height).data.buffer), w, w, n);
  t.format = ye.RGBAFormat; t.wrapS = t.wrapT = ye.RepeatWrapping;
  t.magFilter = ye.LinearFilter; t.minFilter = ye.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  if (srgb) t.colorSpace = ye.SRGBColorSpace;
  t.needsUpdate = true;
  tex.dispose(); im.close?.(); c.width = 1;
  return t;
}

// Nested square grids, each twice as coarse as the one inside it, always centred on the viewer.
const LEVELS = 11, HIGH = 8, // levels from HIGH on reach to the horizon and are drawn from high places only
  CELL0 = 0.095;
const rings = [];
let N = 144, parts;
function gridParts() {
  const pos = new Float32Array((N + 1) * (N + 1) * 3);
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k += 3) (pos[k] = i), (pos[k + 2] = j);
  const p = new ye.BufferAttribute(pos, 3), h = N / 2, q = N / 4;
  const make = (x0, z0, hole) => {
    const ix = [];
    for (let j = z0; j < z0 + h; j++) for (let i = x0; i < x0 + h; i++) {
      if (hole && i >= q + hole[0] && i < 3 * q + hole[0] && j >= q + hole[1] && j < 3 * q + hole[1]) continue;
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      (i + j) & 1 ? ix.push(a, c, b, b, c, d) : ix.push(a, c, d, a, d, b);
    }
    const g = new ye.BufferGeometry();
    g.setAttribute("position", p); g.setIndex(new ye.BufferAttribute(new Uint16Array(ix), 1));
    return g;
  };
  const quads = [[0, 0], [h, 0], [0, h], [h, h]];
  return [null, [0, 0], [1, 0], [0, 1], [1, 1]].map((hole) => quads.map(([x, z]) => make(x, z, hole)));
}

export function buildGround(scene, St, { rt, trail, trailSize, trailBox, shade, cover, tex, along }) {
  const mobile = matchMedia("(pointer:coarse)").matches;
  N = mobile ? 96 : 144;
  Object.assign(St, groundUniforms);
  Object.assign(St, farUniforms);
  const cell = new Uint8Array(NX * NZ * 4);
  for (let i = 0, k = 0, o = 0; i < NX * NZ; i++, k += 6, o += 4)
    (cell[o] = rt[k + 2]), (cell[o + 1] = Math.max(rt[k + 3], Math.min(255, shade[i] * 1.3), cover[i])), (cell[o + 2] = rt[k + 4]), (cell[o + 3] = rt[k + 5]);
  for (let t = 3; t < 92; t++) for (let d = -15; d <= 15; d++) {
    const [x, z] = along(t, d), o = (Math.round(z / AE) * NX + Math.round(x / AE)) * 4;
    cell[o + 3] = 255 * (1 - smooth(70, 92, t)) * smooth(3.5, 5.5, Math.abs(d)) * (1 - smooth(13 - t * 0.06, 15 - t * 0.06, Math.abs(d)));
  }
  for (const [x, z] of [[674.24, 749], [709.17, 693.7]]) for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { // leaf litter under the photographed plants
    const o = (Math.round(z + j) * NX + Math.round(x + i)) * 4 + 1;
    cell[o] = Math.max(cell[o], 255 * (1 - smooth(1.5, 4.2, Math.hypot(i, j))));
  }
  CELL = cell;
  const data = (d, w, h, f) => {
    const t = new ye.DataTexture(d, w, h, f);
    t.magFilter = ye.LinearFilter; t.minFilter = ye.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  };
  const air = tex.g_air;
  air.colorSpace = ye.SRGBColorSpace; air.wrapS = air.wrapT = ye.MirroredRepeatWrapping; air.anisotropy = 8;
  const u = {
    ...St, gCell: { value: data(cell, NX, NZ, ye.RGBAFormat) }, gTrail: { value: data(trail, trailSize, trailSize, ye.RedFormat) },
    gTrailBox: { value: new ye.Vector4(trailBox[0], trailBox[1], 1 / trailBox[2], 1 / trailBox[2]) },
    gAir: { value: air }, gAlb: { value: strip(tex.g_alb, true) }, gNrh: { value: strip(tex.g_nrh, false) },
  };
  const vs = GROUND_Y + FAR + "varying vec3 wp;" + TERRAIN_V.replace("HALF", (N / 2).toFixed(1));
  const mat = new ye.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: TERRAIN_F.replace("DAM", DAM).replace("NEAR", mobile ? "3.,6." : "7.,15.") });
  mat.userData.depth = new ye.ShaderMaterial({
    uniforms: u, defines: { DEPTH: 1 }, side: ye.DoubleSide, colorWrite: false, vertexShader: vs, fragmentShader: "void main(){gl_FragColor=vec4(1.);}",
  });
  parts = gridParts();
  for (let k = 0; k < LEVELS; k++) {
    const c = CELL0 * 2 ** k, ms = [0, 1, 2, 3].map((q) => {
      const m = new ye.Mesh(parts[k ? 1 : 0][q], mat);
      m.boundingSphere = new ye.Sphere(new ye.Vector3((q & 1 ? 0.75 : 0.25) * N, 0, (q >> 1 ? 0.75 : 0.25) * N), N * 0.36 + 9 / c);
      m.scale.set(c, 1, c);
      m.matrixAutoUpdate = false;
      scene.add(m);
      return m;
    });
    rings.push({ c, ms, x: NaN, z: NaN });
  }
}

// every frame: keep the grids centred; cheap when nothing moved
export function updateGround(x, z, high = false) {
  groundUniforms.gEye.value.set(x, z);
  let fx = 0, fz = 0, y = NaN;
  for (let k = 0; k < LEVELS; k++) {
    const r = rings[k];
    if (k >= HIGH) { if (r.on !== high) for (const m of r.ms) m.visible = high; r.on = high; if (!high) { r.x = NaN; continue; } }
    const s = r.c * 2, cx = Math.floor(x / s) * s, cz = Math.floor(z / s) * s;
    const v = k ? 1 + (fx - cx > r.c * 0.5 ? 1 : 0) + (fz - cz > r.c * 0.5 ? 2 : 0) : 0;
    fx = cx; fz = cz;
    if (r.x === cx && r.z === cz && r.v === v) continue;
    r.x = cx; r.z = cz; r.v = v;
    if (y !== y) y = groundY(x, z);
    for (let q = 0; q < 4; q++) {
      const m = r.ms[q];
      m.geometry = parts[v][q];
      m.position.set(cx - (N / 2) * r.c, y, cz - (N / 2) * r.c);
      m.updateMatrix(); m.updateMatrixWorld(true);
    }
  }
}
