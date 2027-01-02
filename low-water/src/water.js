// Water: creek, Heron Lake and the spillway pool share one shader; Bardwell Lake has its own (reservoir.js).
// Colour out is premultiplied: reflection * F + scatter * (1-T), alpha 1 - T*(1-F), so the ground shows through by T.
// Slopes come from a small tile of real waves (dispersion relation) redrawn every frame; its mips keep the slope variance,
// which becomes blur of the reflection and width of the sun glitter.
import * as ye from "three";
import { SHADOW, LIGHT } from "./light.js";
import { farUniforms } from "./far.js";
import { RES_FRAG, RES_LEVEL, CHOP } from "./reservoir.js";

const POOL_LEVEL = 2.53;
const NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}`;

const VERT = `varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;

const FRAG = SHADOW + LIGHT + NOISE + `
uniform sampler2D ref,waves,bed,flowMap,low_w_leaves,low_w_film;
uniform vec2 res,proj;uniform vec4 bedBox,flowBox;uniform float refOn;uniform vec3 rings[6];uniform vec3 piers[8];
// one octave of the wave tile: slope xz and its second moment
vec3 oct(vec2 p,float size,float c,float s,float bias){vec2 q=vec2(c*p.x+s*p.y,c*p.y-s*p.x)/size;vec3 t=texture2D(waves,q,bias).xyz;return vec3(c*t.x-s*t.y,s*t.x+c*t.y,t.z);}
void add(inout vec2 S,inout float var,vec3 t,float a){S+=t.xy*a;var+=max(t.z-dot(t.xy,t.xy),0.)*a*a;}
// marbled foam: ridges of warped noise, smeared along the current
float foam(vec2 p,vec2 dir){
 vec2 w=vec2(vn(p*.7+time*.13),vn(p*.7+19.-time*.13))*1.5;float s=0.;
 for(int i=0;i<4;i++){
  vec2 q=p+dir*(float(i)-1.5)*.42;
  float a=1.-abs(2.*vn(q*.8+w)-1.),b=1.-abs(2.*vn(q*2.3+w*1.6+5.)-1.),c=1.-abs(2.*vn(q*5.7+w*2.)-1.);
  s+=a*a*a*.5+b*b*b*.45*(.3+a)+c*c*.3*b;
 }
 return s*.25;
}
vec3 mirror(vec2 u,float lod){u=clamp(1.-abs(1.-abs(u)),.002,.998);return min(textureLod(ref,u,lod).rgb,vec3(5.));}
void main(){
 vec3 toEye=cameraPosition-wp;float d=length(toEye);vec3 V=toEye/d;
 vec2 p=wp.xz;float px=d*.0011/max(V.y,.03);
 float ground=texture2D(bed,(p-bedBox.xy)*bedBox.zw).r;
 float depth=wp.y-ground;
 float fade=smoothstep(0.,.014+px*.05,depth);
 if(fade<.004)discard;
 float s=sunshade(wp);
 float shallow=smoothstep(.0,.3,depth);
 vec2 dir=vec2(.707),F2=vec2(0.);float side=1.;
 #ifdef CREEK
 vec4 fm=texture2D(flowMap,(p-flowBox.xy)*flowBox.zw);
 dir=normalize(fm.xy*2.-1.+1e-4);side=fm.z;
 float run=smoothstep(.045,.5,flow)*(1.-.75*smoothstep(.1,.5,side))*smoothstep(.1,.8,depth)*1.5;
 #else
 float run=0.;
 #endif
 // calm slicks and ruffled patches
 float big=vn(p*.045+time*.011),mid=vn(p*.19-time*.023+7.);
 float ruff=smoothstep(.34,.82,big*.62+mid*.38);
 #ifdef LAKE
 float a0=.006+.006*ruff,a1=.003+.026*ruff,a2=.0015+.03*ruff*ruff;
 #elif defined(POOL)
 float a0=.006,a1=.012+.016*ruff,a2=.01+.022*ruff;
 #else
 float a0=.0035+.014*run,a1=.0022+.010*ruff+.046*run,a2=.0012+.014*ruff*ruff+.05*run;
 a1*=.25+.75*shallow;a2*=.3+.7*shallow;
 #endif
 vec2 S=vec2(0.),G=vec2(0.);float var=4e-6,w=1.;
 float ph=time*.19,f0=fract(ph),f1=fract(ph+.5);
 vec2 o0=p-dir*run*(f0-.5)*5.3,o1=p-dir*run*(f1-.5)*5.3+2.7*step(.001,run);
 float w0=1.-abs(f0*2.-1.),w1=1.-w0;
 if(run<.002){w0=1.;w1=0.;}
 add(S,var,oct(o0,19.,.87,.49,0.),a0);
 vec3 t1=oct(o0,4.7,.96,-.28,0.)*vec3(w0,w0,w0),t2=oct(o0,1.31,.55,.83,0.)*vec3(w0,w0,w0);
 if(w1>0.){t1+=oct(o1,4.7,.96,-.28,0.)*w1;t2+=oct(o1,1.31,.55,.83,0.)*w1;}
 add(S,var,t1,a1);add(S,var,t2,a2);
 G=S;
 G=S+(oct(o0,1.31,.55,.83,-1.5).xy-t2.xy)*a2*w0;
 #ifdef CREEK
 // rings from skipped stones and feet
 for(int i=0;i<6;i++){
  float age=time-rings[i].z;if(age<0.||age>6.)continue;
  vec2 v=p-rings[i].xy;float r=length(v)+1e-4;
  float e1=(r-.235*age)/(.05+.045*age),e2=(r-.34*age)/(.1+.1*age);
  float k=(cos(74.*(r-.30*age))*exp(-e1*e1)*.5+cos(27.*(r-.58*age))*exp(-e2*e2)*.34)*exp(-age*.75)/(.55+1.6*r)*smoothstep(0.,.05,age);
  S+=v/r*k;G+=v/r*k;
 }
 // wakes behind the bridge columns
 if(flow>.03)for(int i=0;i<8;i++){
  vec2 v=p-piers[i].xy;float a=dot(v,dir),b=abs(dot(v,vec2(-dir.y,dir.x))),r=piers[i].z;
  if(abs(a)>9.||b>5.)continue;
  float q=b-r-max(a,0.)*.36,k=cos(q*16.)*exp(-q*q*7.)*exp(-max(a,0.)*.3)*smoothstep(-.8,.1,a)*min(flow*1.4,.5)*.3;
  S+=vec2(-dir.y,dir.x)*sign(dot(v,vec2(-dir.y,dir.x)))*k-dir*k*.4;
 }
 #endif
 // floating leaves, seeds and scum gather in the slow water and along the edges
 float leaf=0.,seed=0.;vec3 lc=vec3(0.);
 #ifdef FLOATS
 {
  float calm=(1.-.8*smoothstep(.05,.45,flow));
  float edge=1.-smoothstep(.08,.75,depth);
  vec2 c=p+dir*(vn(p*.9)*.5);
  float drift=smoothstep(.45,.78,vn(c*.33+3.1)*.55+vn(c*.11+9.)*.45);
  float lane=side<.99?smoothstep(.62,.86,vn(vec2(vn(p*.06)*6.,side*21.+vn(p*.21)*2.3))):0.;
  float cs=clamp(.1+.72*drift+.45*lane+.22*edge,0.,.96)*calm,cl=clamp(.04+.3*drift+.42*lane*drift+.42*edge*edge,0.,.8)*calm;
  vec2 q=mat2(.8,.6,-.6,.8)*o0/1.9;
  float far2=smoothstep(.006,.03,px);
  float f=texture2D(low_w_film,q).r;
  seed=mix(smoothstep(1.-cs,1.08-cs,f)*step(.02,f),f*cs*1.5,far2);
  vec2 lq=mat2(.53,.85,-.85,.53)*o0/2.14;
  vec4 L=texture2D(low_w_leaves,lq);
  leaf=mix(smoothstep(1.-cl,1.06-cl,L.a)*step(.02,L.a),L.a*cl*.8,far2);
  lc=lin(L.rgb);
  if(d<14.){ // water climbs the rim of each leaf
   float e=.0035,b=2.;
   float m=texture2D(low_w_leaves,lq,b).a,mx=texture2D(low_w_leaves,lq+vec2(e,0.),b).a,my=texture2D(low_w_leaves,lq+vec2(0.,e),b).a;
   vec2 g=vec2(mx-m,my-m)*mat2(.53,.85,-.85,.53);
   S+=g*.5*smoothstep(1.,.6,abs(m-.5)*2.)*smoothstep(14.,6.,d)*smoothstep(.25,.5,cl);
  }
 }
 #endif
 // meniscus where the sheet meets the mud
 if(px<.02&&depth<.05){vec2 e=vec2(.3,0.);
  vec2 g=vec2(texture2D(bed,(p+e.xy-bedBox.xy)*bedBox.zw).r,texture2D(bed,(p+e.yx-bedBox.xy)*bedBox.zw).r)-ground;
  S+=normalize(g+1e-5)*.3*exp(-depth*260.);}
 vec3 N=normalize(vec3(-S.x,1.,-S.y));
 float sg=sqrt(var);
 float nv=max(dot(V,N),.012);
 float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
 // reflection: look up the mirrored picture, tilted by the slope; waves stretch it along the view
 vec2 fwd=normalize(-V.xz+1e-5),rt=vec2(-fwd.y,fwd.x);
 float sF=dot(S,fwd)+min(var/(V.y+sg+.02),.12),sR=dot(S,rt);
 vec3 R=reflect(-V,normalize(vec3(-fwd.x*sF-rt.x*sR,1.,-fwd.y*sF-rt.y*sR)));R.y=max(R.y,.012);
 vec3 refl;
 if(refOn>.5){
  vec2 u=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y)+vec2(sR*V.y*proj.x,sF*proj.y);
  float sv=sg*.75*proj.y,sh=sv*max(V.y,.12);
  float lod=clamp(log2(max(sh*res.x,sv*res.y*.45)*REFSCALE),0.,6.);
  float j=ign(gl_FragCoord.xy)-.5;
  refl=vec3(0.);float ws=0.;
  for(int i=0;i<TAPS;i++){float t=(float(i)+.5+j*.9)/float(TAPS)*2.-1.;t*=1.6;float g=exp(-t*t);refl+=mirror(u+vec2(0.,t*sv),lod)*g;ws+=g;}
  refl/=ws;
 }else{
  refl=skyLod(R,min(1.+sg*26.,6.));
  #ifdef POOL
  refl=mix(vec3(.16,.13,.085)+.1*hazeColor(dot(R,sun)),refl,smoothstep(.01,.07,R.y));
  #else
  refl=mix(vec3(.11,.092,.07)+.05*hazeColor(dot(R,sun)),refl,smoothstep(.06,.24,R.y+(vn(p*.3+R.xz*9.)-.5)*.1));
  #endif
 }
 // light coming back out of the silty water
 vec3 up=skyLight(vec3(0.,1.,0.))+sunColor*.035;
 vec3 E=sunColor*sun.y*s+up,Ew=sunColor*sun.y*(.1+.9*s)+up; // silt spreads sunlight into the shade
 #ifdef LAKE
 vec3 body=vec3(.072,.070,.034);float k=.95;
 #elif defined(POOL)
 vec3 body=vec3(.030,.060,.056);float k=1.1;
 #else
 float mud=max(smoothstep(.05,.75,flow),smoothstep(.25,1.3,water));
 vec3 body=mix(vec3(.088,.078,.036),vec3(.150,.112,.068),mud);float k=mix(2.7,8.,mud);
 body*=.88+.3*vn(p*.16+dir*time*.05)*(.4+mud);
 #endif
 float cw=sqrt(1.-(1.-V.y*V.y)/1.777);
 float T=exp(-depth*k*(1./cw+1.1));
 // sun glitter: how much of the wave slope distribution faces halfway between eye and sun
 vec3 H=normalize(sun+V);vec2 z=-H.xz/H.y-G;
 float v2=var*.5+3.5e-5;
 float D=exp(-min(dot(z,z)/(2.*v2),40.))/(6.2832*v2);
 float Fs=.02+.98*pow(1.-max(dot(V,H),0.),5.);
 vec3 spec=min(sunColor*PI*Fs*D/(4.*pow(H.y,4.)*max(V.y,.07))*s,vec3(38.));
 vec3 c=refl*F+spec;
 c+=body*Ew*(1.-T)*(1.-F);
 float a=1.-T*(1.-F);
 #ifdef CREEK
 // foam lines drawn out by the current
 if(run>.01){
  float race=exp(-distance(p,vec2(381.5,681.0))/48.)*smoothstep(.2,.6,flow); // white water below the outlet
  float q=foam(o0,dir)*w0+foam(o1,dir)*w1;
  float fo=smoothstep(.22,.62,q*(.35+.9*smoothstep(.35,.8,vn(p*.14-dir*time*.3)))+.2*run)*min(run*.9,.55);
  fo=max(fo,race*smoothstep(.3,.8,q*(.6+.8*vn(p*.45-dir*time*.5))+.16*race));
  {float q2=texture2D(low_w_film,o0*.7).r*w0+texture2D(low_w_film,o1*.7).r*w1;fo*=.7+.5*smoothstep(.0,.3,q2);}
  c=mix(c,mix(vec3(.42,.37,.29),vec3(.68,.66,.6),race)*E,fo);a=mix(a,1.,fo);
 }
 #endif
 if(seed+leaf>.001){
  float wet=.55+.45*smoothstep(.2,.9,vn(p*23.));
  vec3 sc=mix(vec3(.47,.42,.25),vec3(.33,.32,.15),vn(p*1.7+4.))*(.7+.5*vn(p*90.));
  c=mix(c,sc*(E+up*vec3(.25,.04,-.3)),min(seed,1.)*.93);a=mix(a,1.,min(seed,1.)*.93);
  float gl=pow(max(dot(H,normalize(vec3(-S.x*3.+lc.r*.5-.05,1.,-S.y*3.+lc.g*.4-.04))),0.),60.)*.28*s;
  c=mix(c,lc*wet*1.9*(E+up*vec3(.25,.02,-.25))+sunColor*gl*.35+refl*(.03+.25*pow(1.-nv,4.)),leaf);a=mix(a,1.,leaf);
 }
 #ifdef EDGE
 fade*=EDGE;
 #endif
 gl_FragColor=vec4(haze(c/max(a,.004))*a*fade,a*fade);
}`;

// The tile of waves
class Waves {
  // N waves of `from`..`to` periods per tile of `metres`, spread over the directions; `steep` sharpens the crests
  constructor(size, { N = 44, from = 1.4, to = 23, spread = 1.9, metres = 2.4, steep = 0.18, falloff = 0.02, back = 0.12 } = {}) {
    const w = [];
    let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const sum = [];
    while (w.length < N) {
      const m = Math.exp(Math.log(from) + rnd() * Math.log(to / from));
      const t = (rnd() + rnd() + rnd() - 1.5) * spread + (rnd() < back ? Math.PI : 0);
      const x = Math.round(m * Math.cos(t)), y = Math.round(m * Math.sin(t));
      if (!x && !y) continue;
      w.push([x, y, rnd() * 6.283]); sum.push(1 / (1 + Math.hypot(x, y) * falloff));
    }
    const e = Math.sqrt(sum.reduce((a, b) => a + (b * b) / 2, 0));
    this.w = w.map(([x, y, p], i) => {
      const k = (2 * Math.PI * Math.hypot(x, y)) / metres;
      return { x, y, p, a: sum[i] / e, om: Math.sqrt(9.81 * k + 7.3e-5 * k ** 3) };
    });
    this.v = this.w.map((q) => new ye.Vector4(q.x * 2 * Math.PI, q.y * 2 * Math.PI, q.a / Math.hypot(q.x, q.y), q.p));
    const hr = Math.sqrt(this.v.reduce((a, q) => a + (q.z * q.z) / 2, 0)).toFixed(4); // the fourth channel is the height, rms 1
    this.target = new ye.WebGLRenderTarget(size, size, { type: ye.HalfFloatType, depthBuffer: !1, generateMipmaps: !0, minFilter: ye.LinearMipmapLinearFilter, magFilter: ye.LinearFilter, wrapS: ye.RepeatWrapping, wrapT: ye.RepeatWrapping, anisotropy: 4 });
    this.cam = new ye.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new ye.Scene();
    const q = new ye.Mesh(new ye.PlaneGeometry(2, 2), new ye.ShaderMaterial({
      uniforms: { w: { value: this.v } }, depthTest: !1, depthWrite: !1,
      vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 u;uniform vec4 w[${N}];void main(){vec2 s=vec2(0.);float h=0.;for(int i=0;i<${N};i++){vec4 q=w[i];float f=dot(u,q.xy)-q.w;h+=q.z*sin(f);s+=q.xy*.15915494*q.z*(cos(f)+${steep}*${steep > 0.3 ? "sin" : "cos"}(2.*f));}gl_FragColor=vec4(s,dot(s,s),h/${hr});}`,
    }));
    q.frustumCulled = !1;
    this.scene.add(q);
  }
  update(r, t) {
    for (let i = 0; i < this.w.length; i++) this.v[i].w = (this.w[i].p + this.w[i].om * t) % 6.2831853;
    r.setRenderTarget(this.target); r.render(this.scene, this.cam);
  }
}

const half = (data, w, h) => {
  const t = new ye.DataTexture(data, w, h, ye.RedFormat, ye.HalfFloatType);
  t.minFilter = t.magFilter = ye.LinearFilter; t.needsUpdate = !0;
  return t;
};

// env: St, scene, ground(x,z), rt, cell, path (creek centre line in cells), lakeLevel
export function initWater(env) {
  const { St, scene, ground, rt, cell, path, lakeLevel } = env;
  const mobile = matchMedia("(pointer:coarse)").matches;
  const H = ye.DataUtils.toHalfFloat;
  const raw = (x, z) => (rt[(z * 1e3 + x) * 6] * 256 + rt[(z * 1e3 + x) * 6 + 1]) * 0.02 - 5;
  const off = (x, z) => rt[(z * 1e3 + x) * 6 + 2] / 5 - 13; // metres from the creek

  // ground heights under the creek and lake, twice as fine as the terrain
  const bx = 200, bz = 400, bw = 660, bh = 719, dry = H(40);
  const fine = new Uint16Array(bw * 2 * bh * 2).fill(dry);
  for (let z = 0; z < bh; z++) for (let x = 0; x < bw; x++) {
    const X = x + bx, Z = z + bz;
    if (!(off(X, Z) < 27.5 || (X > 594 && X < 752 && Z > 597 && Z < 772))) continue;
    if (raw(X, Z) > 7) continue;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) fine[(z * 2 + j) * bw * 2 + x * 2 + i] = H(ground((X + i / 2) * cell, (Z + j / 2) * cell));
  }
  const fineBox = new ye.Vector4((bx - 0.25) * cell, (bz - 0.25) * cell, 1 / (bw * cell), 1 / (bh * cell));
  // coarse heights for the reservoir shore and the spillway pool
  const cw = 1000, ch = 620, coarse = new Uint16Array(cw * ch).fill(H(-10));
  for (let z = 0; z < ch; z++) for (let x = 0; x < cw; x++) coarse[z * cw + x] = H(z > 2 && x > 2 ? ground(x * cell, z * cell) : -10);
  const coarseBox = new ye.Vector4(-0.5 * cell, -0.5 * cell, 1 / (cw * cell), 1 / (ch * cell));
  // direction of the current and distance from mid-stream
  const fs = 2, fw = bw / fs, fh = Math.ceil(bh / fs), flow = new Uint8Array(fw * fh * 4).fill(128), near = new Float32Array(fw * fh).fill(1e9);
  for (let t = 4; t < path.length - 4; t++) {
    const [x, z] = path[t], a = path[t - 4], b = path[t + 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    const cx = Math.round((x - bx) / fs), cz = Math.round((z - bz) / fs);
    for (let j = cz - 10; j <= cz + 10; j++) for (let i = cx - 10; i <= cx + 10; i++) {
      if (i < 0 || j < 0 || i >= fw || j >= fh) continue;
      const r = Math.hypot((i + 0.5) * fs + bx - x, (j + 0.5) * fs + bz - z), k = j * fw + i;
      if (r >= near[k]) continue;
      near[k] = r;
      flow.set([128 + dx * 126, 128 + dz * 126, Math.min(255, ((r * cell) / 20) * 255), 255], k * 4);
    }
  }
  const flowMap = new ye.DataTexture(flow, fw, fh); flowMap.minFilter = flowMap.magFilter = ye.LinearFilter; flowMap.needsUpdate = !0;
  const flowBox = new ye.Vector4(bx * cell, bz * cell, 1 / (bw * cell), 1 / (fh * fs * cell));

  const waves = new Waves(mobile ? 256 : 512), chop = new Waves(mobile ? 128 : 256, { N: 40, from: 2.2, to: 21, spread: 1.15, metres: CHOP, steep: 0.42, falloff: 0.05, back: 0 });
  const mirror = new ye.WebGLRenderTarget(64, 64, { type: ye.HalfFloatType, generateMipmaps: !0, minFilter: ye.LinearMipmapLinearFilter, samples: mobile ? 0 : 4 });
  const share = { waves: { value: waves.target.texture }, ref: { value: mirror.texture }, res: { value: new ye.Vector2(1, 1) }, proj: { value: new ye.Vector2(1, 1) }, flowMap: { value: flowMap }, flowBox: { value: flowBox } };
  const none = () => Array.from({ length: 6 }, () => new ye.Vector3(0, 0, -99));
  const scale = mobile ? 0.45 : 0.7;
  const mat = (defines, bed, box, more = {}) => {
    const m = new ye.ShaderMaterial({
      defines: { ...defines, TAPS: mobile ? 3 : 5, REFSCALE: scale.toFixed(2) },
      uniforms: { ...St, ...share, bed: { value: bed }, bedBox: { value: box }, refOn: { value: 0 }, rings: { value: none() }, piers: { value: Array.from({ length: 8 }, () => new ye.Vector3(0, -1e4, 1)) }, ...more },
      vertexShader: VERT, fragmentShader: defines.RESERVOIR ? RES_FRAG : FRAG, transparent: !0, side: ye.DoubleSide,
      blending: ye.CustomBlending, blendSrc: ye.OneFactor, blendDst: ye.OneMinusSrcAlphaFactor, blendSrcAlpha: ye.OneFactor, blendDstAlpha: ye.OneMinusSrcAlphaFactor,
    });
    m.userData.skip = !0;
    return m;
  };
  const fineT = half(fine, bw * 2, bh * 2), coarseT = half(coarse, cw, ch);
  const grid = (cells, step) => {
    const pos = [], idx = [];
    for (const [x, z] of cells) {
      const m = pos.length / 3;
      for (const [a, b] of [[x, z], [x, z + step], [x + step, z + step], [x + step, z]]) pos.push(a * cell, 0, b * cell);
      idx.push(m, m + 1, m + 2, m, m + 2, m + 3);
    }
    const g = new ye.BufferGeometry();
    g.setAttribute("position", new ye.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    return g;
  };
  const put = (g, m) => { const o = new ye.Mesh(g, m); o.frustumCulled = !1; scene.add(o); return o; };

  const cells = [];
  for (let z = 409; z < 1115; z += 2) for (let x = 208; x < 850; x += 2) {
    if (off(x + 1, z + 1) > 25) continue;
    let low = 99;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) low = Math.min(low, raw(x + i, z + j));
    if (low < 3.2) cells.push([x, z]);
  }
  const creek = put(grid(cells, 2), mat({ CREEK: 1, FLOATS: 1 }, fineT, fineBox));

  // Heron Lake: everything below the lake level that connects to its middle
  const todo = [[680, 685]], seen = new Set(), wet = new Set();
  while (todo.length) {
    const [x, z] = todo.pop(), k = z * 1e3 + x;
    if (seen.has(k) || x < 597 || x > 749 || z < 601 || z > 766 || raw(x, z) > lakeLevel + 0.025) continue;
    seen.add(k);
    for (let j = -2; j <= 1; j++) for (let i = -2; i <= 1; i++) wet.add(k + i + j * 1e3);
    todo.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
  }
  const lake = put(grid([...wet].map((k) => [k % 1e3, Math.floor(k / 1e3)]), 1), mat({ LAKE: 1, FLOATS: 1 }, fineT, fineBox, { flow: { value: 0.012 } }));
  lake.visible = !1; lake.position.y = lakeLevel;

  const big = put(new ye.PlaneGeometry(13600, 7000).translate(0, 2850, 0), mat({ RESERVOIR: 1 }, coarseT, coarseBox, { chop: { value: chop.target.texture }, ...farUniforms }));
  big.rotation.order = "YXZ"; big.rotation.set(-Math.PI / 2, 0.16, 0); big.position.set(675, RES_LEVEL + 0.14, -114); // lifted a little: the shader lets the swash run up and down

  const pool = put(new ye.PlaneGeometry(72 * cell, 67 * cell), mat({ POOL: 1 }, coarseT, coarseBox));
  pool.rotation.set(-Math.PI / 2, 0.7754, 0, "YXZ");
  const c = Math.cos(0.7754), s = Math.sin(0.7754), pz = 74 * cell;
  pool.position.set(122 * cell + s * pz, POOL_LEVEL, 543 * cell + c * pz);

  // wisps of mist standing on the cold water, seen only from some way off and against the light
  const wisp = new ye.InstancedBufferGeometry(), q0 = new ye.PlaneGeometry(1, 1), spot = [];
  wisp.setAttribute("position", q0.attributes.position); wisp.setIndex(q0.index);
  for (let t = 10; t < path.length - 10; t += 5) {
    const a = (t * 0.618034) % 1, b = (t * 0.754877) % 1, [x, z] = path[t];
    spot.push((x + (a - 0.5) * 4) * cell, (z + (b - 0.5) * 4) * cell, a, b);
  }
  wisp.setAttribute("spot", new ye.InstancedBufferAttribute(new Float32Array(spot), 4));
  wisp.instanceCount = spot.length / 4;
  const mist = put(wisp, new ye.ShaderMaterial({
    uniforms: St, transparent: !0, depthWrite: !1, blending: ye.CustomBlending, blendSrc: ye.OneFactor, blendDst: ye.OneMinusSrcAlphaFactor, side: ye.DoubleSide,
    vertexShader: `attribute vec4 spot;uniform float water,mirroring,time;varying vec3 wp;varying vec3 k;
void main(){
 vec3 c=vec3(spot.x,water,spot.y);vec2 v=cameraPosition.xz-c.xz;float d=length(v);
 float a=smoothstep(9.,24.,d)*smoothstep(95.,55.,d)*(1.-mirroring)*step(cameraPosition.y-water,9.);
 if(a<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 r=vec2(v.y,-v.x)/d;
 wp=c+vec3(r.x,0.,r.y)*position.x*(5.+5.*spot.z)+vec3(0.,(position.y+.5)*(.7+1.1*spot.w),0.);
 wp.xz+=r*sin(time*.05+spot.z*40.)*.8;
 k=vec3(position.x*2.,position.y+.5,a);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,
    fragmentShader: LIGHT + NOISE + `varying vec3 k;
void main(){
 vec2 q=vec2(dot(wp.xz,vec2(.8,.6)),wp.y);
 float n=vn(q*vec2(.9,1.6)+vec2(time*.05,-time*.11))*.6+vn(q*vec2(2.6,3.9)+vec2(-time*.07,-time*.2))*.4;
 float a=k.z*(1.-k.x*k.x)*smoothstep(0.,.12,k.y)*pow(1.-k.y,1.5)*smoothstep(.3,.85,n)*.16;
 float s=max(dot(normalize(wp-cameraPosition),sun),0.);
 gl_FragColor=vec4(haze(hazeColor(s)*(.75+.9*pow(s,3.)))*a,a);
}`,
  }));
  mist.renderOrder = 3; mist.material.userData.skip = !0;

  const sheets = [creek, lake, big, pool], eye = new ye.PerspectiveCamera(), plane = new ye.Plane(), v4 = new ye.Vector4(), q4 = new ye.Vector4();
  let fresh = !1, ring = 0, last = -1, lastChop = -1;
  // which sheet the one mirror serves
  // is any of the creek in front of the lens and near enough to show a reflection?
  const frustum = new ye.Frustum(), pv = new ye.Matrix4(), at = new ye.Vector3(), ball = new ye.Sphere(at, 7);
  const creekSeen = (cam, level) => {
    const x = cam.position.x, z = cam.position.z, far = cam.position.y > level + 9 ? 260 : 105;
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let i = 0; i < path.length; i += 5) {
      const q = path[i], dx = q[0] - x, dz = q[1] - z;
      if (dx * dx + dz * dz < far * far && frustum.intersectsSphere((at.set(q[0], level, q[1]), ball))) return !0;
    }
    return !1;
  };
  const pick = (p) => {
    if (lake.visible && p.y < 40 && Math.hypot(p.x / cell - 674, p.z / cell - 671) < 125) return lake;
    if (p.y < 32 && Math.hypot(p.x - pool.position.x, p.z - pool.position.z) < 190) return pool;
    if (p.y > RES_LEVEL + 0.5 && p.z / cell < 470) return big;
    return creek;
  };
  return {
    creek, lake, reservoir: big, pool,
    stale() { fresh = !1; },
    ring(x, z, t) { creek.material.uniforms.rings.value[ring++ % 6].set(x, z, t); },
    piers(list) { list.forEach((p, i) => i < 8 && creek.material.uniforms.piers.value[i].copy(p)); },
    // draws the waves, and the mirrored world when asked or when the view changed sheet
    update(r, camera, w, h, level, redraw) {
      const t = St.time.value;
      creek.position.y = level;
      if (t !== last) waves.update(r, (last = t));
      share.res.value.set(w, h);
      const e = camera.projectionMatrix.elements;
      share.proj.value.set(e[0], e[5]);
      big.visible = camera.position.y > 12;
      if (big.visible && t !== lastChop) chop.update(r, (lastChop = t));
      const on = pick(camera.position);
      if (on.material.uniforms.refOn.value < 1) { for (const o of sheets) o.material.uniforms.refOn.value = +(o === on); fresh = !1; }
      // the lake is too rough to mirror anything but the sky
      if (on === big || (on === creek && !creekSeen(camera, level))) { on.material.uniforms.refOn.value = 0; r.setRenderTarget(null); return; }
      if (redraw || !fresh) {
        fresh = !0;
        mirror.setSize(Math.max(8, Math.floor(w * scale)), Math.max(8, Math.floor(h * scale)));
        const y = on.position.y;
        eye.copy(camera);
        eye.layers.disable(1); // near grass blades are not worth drawing twice
        eye.position.y = 2 * y - camera.position.y; eye.rotation.set(-camera.rotation.x, camera.rotation.y, 0, "YXZ"); eye.updateMatrixWorld();
        // clip everything below the water
        plane.normal.set(0, 1, 0); plane.constant = 0.025 - y; plane.applyMatrix4(eye.matrixWorldInverse);
        const m = eye.projectionMatrix.elements, c = v4.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
        q4.set((Math.sign(c.x) + m[8]) / m[0], (Math.sign(c.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
        c.multiplyScalar(2 / c.dot(q4)); m[2] = c.x; m[6] = c.y; m[10] = c.z + 1; m[14] = c.w;
        const show = sheets.map((o) => o.visible);
        for (const o of sheets) o.visible = !1;
        St.mirroring.value = 1; r.setRenderTarget(mirror); r.render(scene, eye);
        St.mirroring.value = 0; sheets.forEach((o, i) => (o.visible = show[i]));
      }
      r.setRenderTarget(null);
    },
  };
}
