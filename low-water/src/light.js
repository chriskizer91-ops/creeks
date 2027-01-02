// Lighting shared by every surface, and the camera pipeline (HDR -> occlusion, sun shafts, bloom, film curve).
//
// Contract for shaders: work in LINEAR light. Put LIGHT (after SHADOW) in the fragment shader, give the material
// `uniforms: {...St, yours}` and a `varying vec3 wp` in world space, then
//     gl_FragColor = vec4(haze(surf(albedo, N, V, roughness, ao, sunshade(wp))), 1.);
// Colour textures hold sRGB values: decode with tex3(map, uv).
import * as ye from "three";
import sky from "./sky.json";

const SUN_AZ = 146; // degrees from north, about 10:30 am on January 1 at 32 N
export const sunDir = (() => {
  const e = (sky.elev * Math.PI) / 180, a = (SUN_AZ * Math.PI) / 180;
  return new ye.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a));
})();

const v3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(",")})`;

export const lightUniforms = () => ({
  low_sky_dome: { value: null },
  sunColor: { value: new ye.Color(1, 1, 1) }, // set every frame by passingClouds()
  sunGate: { value: 1 },
  cloudNow: { value: new ye.Vector2(0, 1) }, // time and sunGate, for the shadows of the same clouds further off
  depthFar: { value: null },
  toSunFar: { value: new ye.Matrix4() },
});

// The sun comes and goes behind fast broken cloud: 0.2 (veiled) .. 1 (a gap passes)
export function passingClouds(St, t) {
  const n = 0.5 + 0.28 * Math.sin(t * 0.105 + 0.9) + 0.17 * Math.sin(t * 0.243 + 2) + 0.05 * Math.sin(t * 0.61), k = Math.min(1, Math.max(0, (n - 0.2) / 0.6)), g = 0.2 + 0.8 * k * k * (3 - 2 * k);
  St.sunGate.value = g;
  St.cloudNow.value.set(t, g);
  St.sunColor.value.setRGB(2.3 * g, 2.06 * g, 1.7 * g);
}

// Wind blows from Bardwell Lake over the dam crest. Gusts are fronts that run with it at 9 m/s, 0 (lull) .. 1; the same
// numbers in GLSL and JS, so grass, drifting leaves and the push on the camera agree.
export const WIND = [0.22, 0.975];
export const GUST = `
float gustAt(vec2 p,float t){
 float a=dot(p,vec2(${WIND})),b=dot(p,vec2(${WIND[1]},-${WIND[0]})),w=a*.16-t*1.45+1.3*sin(b*.045+t*.11)+.7*sin(b*.13-a*.03);
 float e=.5+.5*sin(a*.031-t*.28+2.*sin(b*.017+t*.05)),f=.5+.5*sin(a*.52-t*4.7+1.7*sin(b*.21+2.*sin(w))),r=.5+.5*sin(w);
 return (.5+.5*e)*(.24+.76*pow(r,1.4))*(.74+.26*f);
}`;
export function gustAt(x, z, t) {
  const { sin } = Math, a = x * WIND[0] + z * WIND[1], b = x * WIND[1] - z * WIND[0], w = a * 0.16 - t * 1.45 + 1.3 * sin(b * 0.045 + t * 0.11) + 0.7 * sin(b * 0.13 - a * 0.03);
  const e = 0.5 + 0.5 * sin(a * 0.031 - t * 0.28 + 2 * sin(b * 0.017 + t * 0.05)), r = 0.5 + 0.5 * sin(w);
  return (0.5 + 0.5 * e) * (0.24 + 0.76 * r ** 1.4) * 0.87;
}

// Sun visibility: a sharp near map and a wide far map. Needs depthSun/toSun/depthFar/toSunFar.
export const SHADOW = `
uniform mat4 toSun,toSunFar;
uniform sampler2D depthSun,depthFar;
uniform vec2 cloudNow;
// Shadows of the passing clouds, as a share of the sun that reaches the viewer now (sunColor already holds sunGate).
// A cloud seen upwind arrives here when passingClouds() says so; clouds travel with the wind at 13 m/s.
float cloudLit(vec3 p){
 vec2 q=p.xz-cameraPosition.xz;float d=length(q);if(d<25.)return 1.;
 float a=dot(q,vec2(.22,.975)),b=dot(q,vec2(.975,-.22)),u=cloudNow.x-a/13.;
 u+=6.*sin(b*.0063)+2.6*sin(b*.019)*(1.+.5*sin(u*.2));
 float n=.5+.28*sin(u*.105+.9)+.17*sin(u*.243+2.)+.05*sin(u*.61)+.17*sin(b*.0125)*sin(u*.33+1.7)+.09*sin(b*.037)*sin(u*.8);
 return mix(1.,(.2+.8*smoothstep(.2,.8,n))/cloudNow.y,smoothstep(25.,110.,d));
}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float shTap(sampler2D m,vec3 l,vec2 o,float soft){
 vec2 q=(l.xy+o)*2048.-.5,f=fract(q),a=(floor(q)+.5)/2048.;const float e=1./2048.;
 vec4 d=vec4(texture2D(m,a).r,texture2D(m,a+vec2(e,0.)).r,texture2D(m,a+vec2(0.,e)).r,texture2D(m,a+e).r);
 vec4 s=smoothstep(vec4(-soft),vec4(soft),d-l.z);
 return mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y);
}
float farShadeRaw(vec3 p){
 vec3 l=(toSunFar*vec4(p+vec3(0.,.16,0.),1.)).xyz*.5+.5;
 float edge=smoothstep(.42,.5,max(abs(l.x-.5),abs(l.y-.5)));
 if(edge>.999||l.z>.9995)return .8;
 return mix(shTap(depthFar,l-vec3(0.,0.,.0006),vec2(0.),.0004),.8,edge);
}
float sunFarShade(vec3 p){return farShadeRaw(p)*cloudLit(p);}
float sunshade(vec3 p){
 vec3 l=(toSun*vec4(p+vec3(0.,.03,0.),1.)).xyz*.5+.5;
 float fade=smoothstep(.42,.49,max(abs(l.x-.5),abs(l.y-.5)));
 if(fade>.999)return sunFarShade(p);
 const vec2 r=vec2(1.35,.55)/2048.; // four fixed taps, each already smooth over two texels: no dots
 l.z-=.0002;
 float lit=.25*(shTap(depthSun,l,r,.0003)+shTap(depthSun,l,-r,.0003)+shTap(depthSun,l,vec2(-r.y,r.x),.0003)+shTap(depthSun,l,vec2(r.y,-r.x),.0003));
 return (fade>0.?mix(lit,farShadeRaw(p),fade):lit)*cloudLit(p);
}
`;

// Sky light, sun light, reflections and air.
export const LIGHT = `
#define PI 3.14159265
uniform vec3 sun,sunColor,fog;
uniform float time,water,flow,mirroring,far;
uniform sampler2D low_sky_dome;
varying vec3 wp;
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 tex3(sampler2D t,vec2 u){return lin(texture2D(t,u).rgb);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 toSky(vec3 d){vec2 s=normalize(sun.xz);return vec3(d.x*s.y-d.z*s.x,d.y,dot(d.xz,s));}
vec3 skyLod(vec3 dir,float lod){
 vec3 d=toSky(dir);
 vec2 u=vec2(.5+atan(d.x,d.z)/(2.*PI),1.-asin(clamp(d.y,0.,1.))/(.5*PI));
 vec3 e=textureLod(low_sky_dome,vec2(u.x,clamp(u.y,.0008,.994)),lod).rgb;
 return (exp2(e*${Math.log2(1 + sky.M * sky.K).toFixed(5)})-1.)/${sky.K.toFixed(1)};
}
// diffuse sky + ground bounce arriving at a surface facing n (multiply by albedo)
vec3 skyLight(vec3 n){
 vec3 d=toSky(n);
 return max(vec3(0.),${[
   "0.282095", ".488603*d.y", ".488603*d.z", ".488603*d.x", "1.092548*d.x*d.y", "1.092548*d.y*d.z",
   ".315392*(3.*d.z*d.z-1.)", "1.092548*d.x*d.z", ".546274*(d.x*d.x-d.y*d.y)",
 ].map((b, i) => `${v3(sky.sh[i])}*(${b})`).join("+")});
}
vec3 hazeColor(float shine){return mix(${v3(sky.hazeAway.map((x) => x * 0.62))},${v3(sky.hazeSun.map((x) => x * 0.6))}*vec3(1.05,.98,.9),pow(max(shine,0.),5.)*.9+.1*max(shine,0.));}
// the sky just over the horizon, all the way round: what distant land fades into when you stand high
vec3 horizonColor(vec3 dir){
 vec3 d=toSky(dir);vec2 a=normalize(d.zx+1e-5);
 return vec3(.442,.497,.605)+a.x*vec3(.216,.178,.083)+a.y*vec3(.055,0.,-.059)+(a.x*a.x-a.y*a.y)*vec3(.035,.038,.041)-2.*a.x*a.y*vec3(.042,.042,.02);
}
float highUp(){return smoothstep(.9,.3,far);}
vec3 haze(vec3 col){
 vec3 delta=wp-cameraPosition;
 float dist=length(delta);
 float shine=dot(delta/dist,sun);
 float low=exp(-max(0.,min(wp.y,cameraPosition.y)-water)*.12);
 float blend=1.-exp(-dist*(.0009+.0013*low)*far),up=highUp();
 vec3 air=hazeColor(shine);if(up>0.)air=mix(air,horizonColor(delta/dist),up*smoothstep(0.,700.,dist));
 col=mix(col,air,blend);
 return mix(col,air,smoothstep(620.,930.,dist)*(1.-up));
}
// physically based surface: sun (GGX + Lambert) and sky
vec3 surf(vec3 albedo,vec3 N,vec3 V,float rough,float ao,float sh){
 float nl=max(dot(N,sun),0.),nv=max(dot(N,V),.02);
 vec3 H=normalize(sun+V);
 float a=rough*rough,a2=a*a,nh=max(dot(N,H),0.),d=nh*nh*(a2-1.)+1.;
 float D=a2/(PI*d*d),k=(rough+1.)*(rough+1.)*.125;
 float G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
 float F=.04+.96*pow(1.-max(dot(V,H),0.),5.);
 vec3 c=sunColor*nl*sh*(albedo+min(D*G*F*PI,12.));
 vec3 R=reflect(-V,N);float fr=.04+(max(1.-rough,.04)-.04)*pow(1.-nv,5.);
 c+=ao*(albedo*skyLight(N)+(R.y>-.1?fr*skyLod(vec3(R.x,max(R.y,.02),R.z),rough*7.+1.)*(1.-.75*rough):vec3(0.)));
 return c;
}
// thin leaves and blades: light from both sides plus transmission
vec3 leafSurf(vec3 albedo,vec3 N,vec3 V,float ao,float sh,float thin){
 float nl=dot(N,sun);
 vec3 c=albedo*sunColor*sh*(max(nl,0.)*.8+.12+thin*(max(-nl,0.)*.55+.5*pow(max(dot(-V,sun),0.),4.)));
 return c+ao*albedo*skyLight(normalize(N+vec3(0.,.35,0.)));
}
`;

// World-space triplanar albedo + bump for anything built from boxes and tubes
const STD_V = `
varying vec3 wp,wn,vc;varying vec2 vUv2;
#ifdef USE_COLOR
#endif
void main(){
 vec4 p=vec4(position,1.);vec3 n=normal;
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
 #endif
 wp=(modelMatrix*p).xyz;wn=mat3(modelMatrix)*n;vUv2=uv;
 vc=vec3(1.);
 #ifdef USE_COLOR
 vc*=color;
 #endif
 #ifdef USE_INSTANCING_COLOR
 vc*=instanceColor;
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
// opts: color, map, vertexColors, rough, detail (albedo texture), detailN, scale, flat, side, tint
export function stdMat(St, o = {}) {
  const def = {};
  if (o.map) def.MAP = 1;
  if (o.detail) def.DETAIL = 1;
  if (o.detailN) def.DETAILN = 1;
  if (o.flat) def.FLAT = 1;
  return new ye.ShaderMaterial({
    defines: def, side: o.side ?? ye.DoubleSide, vertexColors: !!o.vertexColors,
    uniforms: { ...St, base: { value: new ye.Color(o.color ?? 0xffffff) }, map: { value: o.map || null }, rough: { value: o.rough ?? 0.85 },
      detail: { value: o.detail || null }, detailN: { value: o.detailN || null }, scale: { value: o.scale ?? 0.5 }, amount: { value: o.amount ?? 1 }, mean: { value: o.mean ?? 0.18 } },
    vertexShader: STD_V,
    fragmentShader: SHADOW + LIGHT + `
varying vec3 wn,vc;varying vec2 vUv2;
uniform vec3 base;uniform float rough,scale,amount,mean;uniform sampler2D map,detail,detailN;
vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
void main(){
 vec3 N=normalize(wn);
 #ifdef FLAT
 N=normalize(cross(dFdx(wp),dFdy(wp)));
 #endif
 vec3 V=normalize(cameraPosition-wp);if(dot(N,V)<0.)N=-N;
 vec3 a=base*vc;
 #ifdef MAP
 a*=texture2D(map,vUv2).rgb;
 #endif
 vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;
 #ifdef DETAIL
 a*=mix(vec3(1.),lin(tri(detail,wp*scale,w))/mean,amount);
 #endif
 #ifdef DETAILN
 vec3 t=tri(detailN,wp*scale,w)*2.-1.;
 N=normalize(N+(w.y>.5?vec3(t.x,0.,-t.y):w.x>.5?vec3(0.,t.y,t.x):vec3(t.x,t.y,0.))*.9);
 #endif
 gl_FragColor=vec4(haze(surf(a,N,V,rough,1.,sunshade(wp+N*.03))),1.);
}`,
  });
}

const QUAD_V = "varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}";
const half = (w, h, o = {}) => new ye.WebGLRenderTarget(w, h, { type: ye.HalfFloatType, depthBuffer: !1, ...o });

// The camera: takes the lit scene and finishes it like a photograph.
export class Camera {
  constructor(St, mobile) {
    this.St = St;
    this.mobile = mobile;
    const depth = new ye.DepthTexture(2, 2, ye.UnsignedIntType);
    this.main = half(2, 2, { depthBuffer: !0, samples: mobile ? 2 : 4, depthTexture: depth });
    this.ao = new ye.WebGLRenderTarget(2, 2, { depthBuffer: !1 });
    this.aoB = new ye.WebGLRenderTarget(2, 2, { depthBuffer: !1 });
    this.levels = [1, 2, 3, 4, 5].map(() => half(2, 2));
    this.scene = new ye.Scene();
    this.cam = new ye.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new ye.Mesh(new ye.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = !1;
    this.scene.add(this.quad);
    const mat = (uniforms, fragmentShader, extra) => new ye.ShaderMaterial({ uniforms, vertexShader: QUAD_V, fragmentShader, depthTest: !1, depthWrite: !1, toneMapped: !1, ...extra });
    const u = (this.u = {
      tDepth: { value: depth }, tCol: { value: this.main.texture }, tAO: { value: null }, tBloom: { value: null }, tSrc: { value: null },
      px: { value: new ye.Vector2() }, aoPx: { value: new ye.Vector2() }, srcPx: { value: new ye.Vector2() },
      inv: { value: new ye.Matrix4() }, cw: { value: new ye.Matrix4() }, proj: { value: new ye.Vector2() }, nf: { value: new ye.Vector2() }, eye: { value: new ye.Vector3() }, exposure: { value: 1.16 },
    });
    const DEPTH = `uniform sampler2D tDepth;uniform vec2 nf,proj;
float zAt(vec2 p){float d=texture2D(tDepth,p).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));}
vec3 posAt(vec2 p){float z=zAt(p);return vec3((p*2.-1.)*proj*z,-z);}`;
    this.mAO = mat({ ...St, ...u }, SHADOW + DEPTH + `
varying vec2 uv0;uniform vec2 px;uniform mat4 cw;uniform vec3 eye,sun;uniform float water;
void main(){
 vec3 P=posAt(uv0);float z=-P.z;
 vec3 r=posAt(uv0+vec2(px.x,0.))-P,l=P-posAt(uv0-vec2(px.x,0.)),t=posAt(uv0+vec2(0.,px.y))-P,b=P-posAt(uv0-vec2(0.,px.y));
 vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
 float n=ign(floor(gl_FragCoord.xy)),o=0.,w=0.;
 if(z<140.){
  float R=clamp(.55+z*.02,.55,2.2);
  for(int i=0;i<${mobile ? 7 : 12};i++){
   float f=(float(i)+n)/${mobile ? "7." : "12."},a=f*6.2832*${mobile ? "3." : "5."}+n*6.2832;
   vec2 q=uv0+vec2(cos(a),sin(a))*f*R/(z*proj);
   vec3 v=posAt(q)-P;float d2=dot(v,v);
   o+=max(0.,dot(v,N)-.012*z*.12-.01)/(d2+.03)*step(d2,R*R*2.5)*R;
  }
  o/=${mobile ? "7." : "12."};
 }
 float ao=clamp(1.-o*1.25,0.,1.);ao=mix(ao,1.,smoothstep(90.,140.,z));
 // light scattered by damp air between the branches
 vec3 dir=(cw*vec4(P,0.)).xyz;float far=min(length(dir),42.);dir=normalize(dir);
 float s=0.;
 for(int i=0;i<${mobile ? 5 : 9};i++){
  float d=far*(float(i)+n)/${mobile ? "5." : "9."};vec3 p=eye+dir*d;
  vec3 k=(toSun*vec4(p,1.)).xyz*.5+.5;
  float v=max(abs(k.x-.5),abs(k.y-.5))<.49?step(k.z-.0004,texture2D(depthSun,k.xy).r):.7;
  s+=v*exp(-max(p.y-water,0.)*.22);
 }
 s*=far/42./${mobile ? "5." : "9."};
 gl_FragColor=vec4(ao,s,clamp(z/200.,0.,1.),1.);
}`);
    this.mBlur = mat(u, `varying vec2 uv0;uniform sampler2D tSrc;uniform vec2 aoPx;
void main(){vec3 c=texture2D(tSrc,uv0).rgb;vec2 s=vec2(0.);float w=0.;
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec3 t=texture2D(tSrc,uv0+vec2(x,y)*aoPx).rgb;float k=exp(-abs(t.b-c.b)*200./(.15+c.b*12.));s+=t.rg*k;w+=k;}
 gl_FragColor=vec4(s/w,c.b,1.);}`);
    this.mDown = mat(u, `varying vec2 uv0;uniform sampler2D tSrc;uniform vec2 srcPx;
void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)*2.-1.);vec3 t=min(texture2D(tSrc,uv0+o*srcPx).rgb,vec3(30.));c+=t;}gl_FragColor=vec4(c*.25,1.);}`);
    this.mUp = mat(u, `varying vec2 uv0;uniform sampler2D tSrc;uniform vec2 srcPx;
void main(){vec3 c=texture2D(tSrc,uv0).rgb*4.;for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)*2.-1.);c+=texture2D(tSrc,uv0+o*srcPx).rgb*2.;c+=texture2D(tSrc,uv0+(i<2?vec2(o.x,0.):vec2(0.,i==2?-1.:1.))*srcPx*1.6).rgb;}gl_FragColor=vec4(c/16.,1.);}`,
      { blending: ye.CustomBlending, blendSrc: ye.OneFactor, blendDst: ye.OneFactor, transparent: !0 });
    this.mOut = mat({ ...St, ...u }, `varying vec2 uv0;uniform sampler2D tCol,tAO,tBloom;uniform vec2 px;uniform mat4 cw;uniform vec3 eye,sun;uniform float exposure,time;
${DEPTH}
vec3 agx(vec3 v){
 v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;
 v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);
 vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
 float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.3));l=dot(v,vec3(.2126,.7152,.0722));v=l+1.13*(v-l);
 v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;
 return clamp(v,0.,1.);
}
vec3 grab(vec2 p){
 vec3 c=texture2D(tCol,p).rgb;vec3 a=texture2D(tAO,p).rgb;
 float k=mix(a.r,1.,smoothstep(.9,2.6,max(c.r,max(c.g,c.b)))*.75);
 c*=mix(vec3(k),vec3(1.),vec3(.06,.03,0.)*(1.-k));
 return c;
}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
 vec3 c=grab(uv0);
 ${mobile ? "" : "vec3 m=(grab(uv0+vec2(px.x,0.))+grab(uv0-vec2(px.x,0.))+grab(uv0+vec2(0.,px.y))+grab(uv0-vec2(0.,px.y)))*.25;c=clamp(c+(c-m)*.35,min(c,m)*.8,max(c,m)*1.25);"}
 vec3 dir=normalize((cw*vec4(posAt(uv0),0.)).xyz);
 float s=texture2D(tAO,uv0).g,mu=max(dot(dir,sun),0.);
 c+=s*(vec3(1.,.83,.62)*(.035+.5*pow(mu,7.)+.16*pow(mu,2.)))*.62;
 c=mix(c,texture2D(tBloom,uv0).rgb*.2,.055);
 vec2 q=uv0-.5;c*=1.-dot(q,q)*.42;
 c=agx(c*exposure);
 float g=h12(gl_FragCoord.xy+fract(time*7.3)*311.)+h12(gl_FragCoord.yx+fract(time*3.1)*173.)-1.;
 c+=g*.016*(1.-.6*c);
 gl_FragColor=vec4(c,1.);
}`);
  }
  size(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    this.main.setSize(w, h);
    const a = [Math.ceil(w / 2), Math.ceil(h / 2)];
    this.ao.setSize(...a); this.aoB.setSize(...a);
    this.levels.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    this.u.px.value.set(1 / w, 1 / h); this.u.aoPx.value.set(1 / a[0], 1 / a[1]);
  }
  pass(r, m, to, src) {
    if (src) { this.u.tSrc.value = src.texture; this.u.srcPx.value.set(1 / src.width, 1 / src.height); }
    this.quad.material = m;
    r.setRenderTarget(to);
    r.render(this.scene, this.cam);
  }
  render(r, scene, camera, w, h) {
    this.size(w, h);
    const u = this.u, e = camera.projectionMatrix.elements;
    r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    u.cw.value.copy(camera.matrixWorld); u.eye.value.copy(camera.position);
    u.proj.value.set(1 / e[0], 1 / e[5]); u.nf.value.set(camera.near, camera.far);
    const auto = r.autoClear; r.autoClear = !1;
    this.pass(r, this.mAO, this.ao); this.pass(r, this.mBlur, this.aoB, this.ao); u.tAO.value = this.aoB.texture;
    let s = this.main;
    for (const l of this.levels) { this.pass(r, this.mDown, l, s); s = l; }
    for (let i = this.levels.length - 1; i > 0; i--) this.pass(r, this.mUp, this.levels[i - 1], this.levels[i]);
    u.tBloom.value = this.levels[0].texture;
    this.pass(r, this.mOut, null);
    r.autoClear = auto;
  }
}
