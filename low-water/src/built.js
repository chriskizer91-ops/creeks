// Built things: bridge and gauge, outlet works, intake tower, spillway, wildlife blinds, trailhead.
// Pieces are bevelled boxes, tubes and extrusions, merged per structure and per material.
// Every vertex carries metres-based uv, a tint and `aux` = (occlusion, rust or moss, ground height, metres below the nearest ledge).
import * as ye from "three";
import { SHADOW, LIGHT } from "./light.js";

const V = (x, y, z) => new ye.Vector3(x, y, z);
const mats = {};
const NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}`;
const VS = `attribute vec3 tint;attribute vec4 aux;varying vec3 wp,wn,vt;varying vec2 st;varying vec4 ax;
void main(){wp=(modelMatrix*vec4(position,1.)).xyz;wn=mat3(modelMatrix)*normal;st=uv;vt=tint;ax=aux;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;

function material(St, kind, map) {
  const key = kind + (map ? map.uuid : "");
  if (mats[key]) return mats[key];
  const tex = { concrete: "s_concrete", wood: "s_wood", asphalt: "s_asphalt", metal: "s_rust" }[kind];
  return (mats[key] = new ye.ShaderMaterial({
    side: ye.DoubleSide, defines: { [kind.toUpperCase()]: 1, ...(map ? { MAP: 1 } : {}) },
    uniforms: { ...St, map: { value: map || null }, tex: { value: St["low_" + tex].value }, texN: { value: St["low_" + tex + "_n"].value } },
    vertexShader: VS,
    fragmentShader: SHADOW + LIGHT + NOISE + `
varying vec3 wn,vt;varying vec2 st;varying vec4 ax;uniform sampler2D map,tex,texN;
void main(){
 vec3 N=normalize(wn),V=normalize(cameraPosition-wp);if(dot(N,V)<0.)N=-N;
 float dist=distance(cameraPosition,wp);
 vec3 dp1=dFdx(wp),dp2=dFdy(wp);vec2 d1=dFdx(st),d2=dFdy(st);
 vec3 c1=cross(dp2,N),c2=cross(N,dp1),Tg=c1*d1.x+c2*d2.x,Bt=c1*d1.y+c2*d2.y;
 float inv=inversesqrt(max(max(dot(Tg,Tg),dot(Bt,Bt)),1e-20));
 vec2 sm=st;
 #ifdef MAP
 sm=vec2(wp.x+wp.z,wp.y);
 #endif
 float up=N.y,h=wp.y-water,g=wp.y-ax.z,ao=ax.x,drop=ax.w,metal=0.;
 vec3 a;vec3 t;float bump=1.,rough;
 float n1=vn(sm*.7+3.),n2=vn(sm*3.1),n3=vn(sm*13.);
 #ifdef CONCRETE
 vec2 q=sm/2.2;
 a=tex3(tex,q)*.72+tex3(tex,q.yx*.31+.37)*.28;a=mix(vec3(lum(a)),a,.8)*vec3(1.10,1.03,.92)*1.5;
 t=texture2D(texN,q).xyz;bump=1.15;
 a*=.78+.34*n1;
 // rain streaks below ledges, grey-black with a little lichen
 float side=1.-abs(up);
 float run=vn(vec2(sm.x*5.5,sm.y*.22+7.))*.6+vn(vec2(sm.x*17.,sm.y*.5))*.4;
 float streak=smoothstep(.40,.72,run)*exp(-drop*(.42+.9*n1))*side;
 a*=1.-.62*streak;
 a=mix(a,vec3(.20,.105,.05)*(.7+.6*run),smoothstep(.62,.9,vn(vec2(sm.x*2.3+11.,sm.y*.1)))*exp(-drop*.55)*side*ax.y);
 a*=1.-.35*smoothstep(.45,.9,n1*.6+n2*.4)*max(up,0.); // dirt lies on flat tops
 #elif defined(WOOD)
 vec2 q=vec2(sm.x,sm.y*.5)/.62;
 a=tex3(tex,q);float l=lum(a);a=mix(a,vec3(l),.45)*1.55;
 t=texture2D(texN,q).xyz;bump=1.1;
 a*=.72+.5*vn(vec2(sm.x*3.,sm.y*.35));
 a*=1.-.35*smoothstep(.55,.95,vn(vec2(sm.x*26.,sm.y*1.3)));
 #elif defined(ASPHALT)
 vec2 q=sm/2.9;
 a=tex3(tex,q)*1.5*vec3(1.05,1.,.94);t=texture2D(texN,q).xyz;
 a*=.8+.4*n1;a=mix(a,vec3(.27,.235,.18),.5*smoothstep(.45,.9,n1*.5+n2*.5+ax.y*.4)); // dust
 #else
 vec2 q=sm/1.1;
 vec3 ru=tex3(tex,q);float m=clamp((ru.r-ru.b)*2.2/(ru.r+.05)-.15,0.,1.);
 t=texture2D(texN,q).xyz;
 float drip=vn(vec2(sm.x*14.,sm.y*.5))*.6+vn(vec2(sm.x*3.,sm.y*.25))*.4;
 m=smoothstep(1.06-ax.y,1.5-ax.y,m*.62+drip*.5+n1*.2);
 a=mix(vec3(1.),vec3(.78,.8,.84),n2*.5+n3*.25)*(.86+.2*n1);
 a*=1.-.25*smoothstep(.5,.9,drip);
 metal=1.-m;
 #endif
 rough=t.z;
 #ifdef ASPHALT
 if(vt.r>2.){float wear=smoothstep(.42,.62,vn(st*9.)*.35+vn(st*41.)*.3+lum(a)*3.2);a=mix(a*.9,vt*.055,wear*.85);}else
 #endif
 a*=vt;
 #ifdef METAL
 a=mix(a,mix(vec3(.150,.068,.034),vec3(.070,.038,.026),n3)*(.7+.6*n2),m);rough=mix(.42,.92,m);
 #endif
 #ifdef MAP
 {vec4 k=texture2D(map,st);vec3 kk=lin(k.rgb);
  #ifdef WOOD
  a=kk*(.45+2.6*l)*(.8+.35*vn(vec2(sm.x*40.,sm.y*3.)));
  #else
  a=mix(kk*(.82+.2*vn(wp.xy*7.)),a,m*.9);a*=1.-.35*smoothstep(.55,.9,vn(wp.xy*vec2(14.,2.)));
  #endif
 }
 #endif
 // splash dirt and moss near the ground, silt left by high water
 float foot=smoothstep(.55,.02,g+(n2-.5)*.45);
 #ifndef METAL
 a=mix(a,a*.45+vec3(.030,.024,.014),foot*.75);
 a=mix(a,vec3(.060,.068,.022)*(.6+.8*n3),.55*smoothstep(.62,.88,n2*.55+n1*.35+foot*.35-.2*max(dot(N,sun),0.))*smoothstep(1.6,.1,g));
 #endif
 if(wp.y<8.){
  float line=smoothstep(2.1,.2,h+(n1-.5)*1.1+(n2-.5)*.3);
  a=mix(a,a*vec3(.56,.50,.38)+vec3(.018,.015,.008),line*.8);
  float wet=smoothstep(.16,.02,h+(n2-.5)*.1);
  a*=mix(1.,.45,wet);rough=mix(rough,.28,wet);
  float scum=smoothstep(.05,.0,abs(h-.02))*.5;a=mix(a,vec3(.05,.055,.02),scum);
 }
 N=normalize(N+((Tg*(t.x*2.-1.)+Bt*(t.y*2.-1.))*inv)*bump*smoothstep(60.,12.,dist));
 ao*=mix(.62,1.,smoothstep(0.,.35,g+.02));
 float sh=sunshade(wp+normalize(wn)*.03);
 vec3 c=surf(a,N,V,clamp(rough,.2,1.),ao,sh);
 c+=a*ao*skyLight(N)*mix(vec3(.55,.05,-.42),vec3(.16,.0,-.2),smoothstep(.45,1.,ao))*clamp(N.y*.7+.55,0.,1.); // light bounced off dry ground warms the shade
 #ifdef METAL
 {vec3 R=reflect(-V,N);float e=mix(.35,1.,smoothstep(-.1,.2,R.y));
  c=mix(c,c*.35+a*1.25*skyLod(vec3(R.x,max(R.y,.03),R.z),4.2)*ao*e,metal*.55*GALV);}
 #endif
 gl_FragColor=vec4(haze(c),1.);
}`.replace("GALV", map ? "0.15" : "step(.3,min(vt.r,vt.b))"),
  }));
}

// Chain-link mesh: wire pattern whose coverage is kept when it gets too fine to see
function linkMat(St) {
  return (mats.link ||= new ye.ShaderMaterial({
    uniforms: St, side: ye.DoubleSide, transparent: !0, depthWrite: !1, vertexShader: VS,
    fragmentShader: SHADOW + LIGHT + NOISE + `varying vec3 wn,vt;varying vec2 st;varying vec4 ax;
void main(){
 vec2 q=vec2(st.x+st.y,st.x-st.y)/.085;vec2 w=max(fwidth(q),1e-4);
 vec2 e=abs(fract(q)-.5);const float r=.038;
 vec2 k=clamp((r-(.5-e))/w+.5,0.,1.);
 float a=mix(max(k.x,k.y),r*3.6,smoothstep(.35,1.1,max(w.x,w.y)));
 if(a<.01)discard;
 vec3 V=normalize(cameraPosition-wp),N=normalize(normalize(wn)*(gl_FrontFacing?1.:-1.)+vec3(0.,.5,0.));
 vec3 c=surf(mix(vec3(.30,.31,.31),vec3(.16,.09,.05),smoothstep(.5,.9,vn(st*.7))),N,V,.5,1.,sunshade(wp));
 gl_FragColor=vec4(haze(c),a);
}`,
  }));
}

export class Kit {
  constructor(St, ground) { this.St = St; this.ground = ground; this.parts = {}; this.m = new ye.Matrix4(); this.seed = 4711; }
  rnd(a = 0, b = 1) { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return a + ((b - a) * this.seed) / 4294967296; }
  at(x, y, z, yaw = 0) { this.m.makeRotationY(yaw).setPosition(x, y, z); return this; }
  under(x, z) { const e = this.m.elements; return this.ground(e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14]); }
  part(kind) { return (this.parts[kind] ||= { p: [], n: [], u: [], t: [], a: [], i: [] }); }
  // one vertex, already in structure space
  vert(P, pos, nor, u, v, o) {
    const e = this.m.elements, { x, y, z } = pos, { x: i, y: j, z: l } = nor; // rotation about y and a shift
    const wx = e[0] * x + e[8] * z + e[12], wy = y + e[13], wz = e[2] * x + e[10] * z + e[14];
    P.p.push(wx, wy, wz); P.n.push(e[0] * i + e[8] * l, j, e[2] * i + e[10] * l); P.u.push(u, v);
    const t = o.tint || [1, 1, 1], k = o.k ?? 1;
    P.t.push(t[0] * k, t[1] * k, t[2] * k);
    const ao = typeof o.ao === "function" ? o.ao(pos) : o.ao ?? 1;
    P.a.push(ao, o.rust ?? 0, o.ground ?? this.ground(wx, wz), Math.max(0, (o.ledge ?? pos.y) - pos.y));
    return P.p.length / 3 - 1;
  }
  // box with softened edges: 24 shared vertices whose normals blend over the bevel
  box(kind, x, y, z, w, h, d, o = {}) {
    const P = this.part(kind), s = [w / 2, h / 2, d / 2], b = Math.min(o.bevel ?? 0.012, ...s.map((e) => e * 0.45));
    const q = new ye.Quaternion().setFromEuler(new ye.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), c = V(x, y, z);
    const long = o.grain ?? s.indexOf(Math.max(...s)), ou = this.rnd(0, 7), ov = this.rnd(0, 7), k = o.k ?? this.rnd(0.86, 1.1);
    const id = {}, top = y + s[1];
    if (w + d < 8 && o.ground === undefined) o = { ...o, ground: this.under(x, z) };
    for (let a = 0; a < 3; a++) for (const sg of [-1, 1]) for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const e = (a + 1) % 3, f = (a + 2) % 3, l = [0, 0, 0], n = [0, 0, 0];
      l[a] = sg * s[a]; l[e] = i * (s[e] - b); l[f] = j * (s[f] - b); n[a] = sg;
      if (o.taper && l[1] > 0) { l[0] *= o.taper; l[2] *= o.taper; }
      const raw = [l[0], l[1], l[2]];
      const pos = V(...l).applyQuaternion(q).add(c), nor = V(...n).applyQuaternion(q);
      // v runs along the grain for wood, upward for the rest
      let u, v;
      if (kind === "wood") { const r = a === long ? [e, f] : e === long ? [f, e] : [e, f]; u = raw[r[0]]; v = raw[r[1]]; }
      else if (a === 1) { u = raw[0]; v = raw[2]; } else { u = raw[a === 0 ? 2 : 0]; v = raw[1]; }
      if (o.flush) { u += x; v += a === 1 ? z : y; } else { u += ou; v += ov; }
      const sides = [0, 0, 0]; sides[a] = sg; sides[e] = i; sides[f] = j;
      id[a + ":" + sides.join()] = this.vert(P, pos, nor, u, v, { ...o, k, ledge: o.ledge ?? top });
    }
    const g = (a, sd) => id[a + ":" + sd.join()];
    const tri = (A, B, C, out) => {
      const p = (i) => V(P.p[i * 3], P.p[i * 3 + 1], P.p[i * 3 + 2]), a = p(A), nn = p(B).sub(a).cross(p(C).sub(a));
      nn.dot(out) < 0 ? P.i.push(A, C, B) : P.i.push(A, B, C);
    };
    const dir = (l) => V(...l).applyQuaternion(q).transformDirection(this.m);
    for (let a = 0; a < 3; a++) for (const sg of [-1, 1]) {
      const e = (a + 1) % 3, f = (a + 2) % 3, m = (i, j) => { const r = [0, 0, 0]; r[a] = sg; r[e] = i; r[f] = j; return g(a, r); }, n = [0, 0, 0]; n[a] = sg;
      if (o.skip?.includes("xyz"[a] + (sg > 0 ? "+" : "-"))) continue;
      tri(m(-1, -1), m(1, -1), m(1, 1), dir(n)); tri(m(-1, -1), m(1, 1), m(-1, 1), dir(n));
    }
    if (b > 0.0015) {
      for (let a = 0; a < 3; a++) { // edge running along axis a, between faces e and f
        const e = (a + 1) % 3, f = (a + 2) % 3;
        for (const i of [-1, 1]) for (const j of [-1, 1]) {
          const r = (k) => { const l = [0, 0, 0]; l[a] = k; l[e] = i; l[f] = j; return l; }, n = [0, 0, 0]; n[e] = i; n[f] = j;
          const A = g(e, r(-1)), B = g(e, r(1)), C = g(f, r(1)), D = g(f, r(-1));
          tri(A, B, C, dir(n)); tri(A, C, D, dir(n));
        }
      }
      for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) tri(g(0, [i, j, l]), g(1, [i, j, l]), g(2, [i, j, l]), dir([i, j, l]));
    }
    return this;
  }
  // tube from a to b
  tube(kind, a, b, r0, r1 = r0, seg = 10, o = {}) {
    const P = this.part(kind), d = b.clone().sub(a), L = d.length(); d.normalize();
    const s = (Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(d).normalize(), t = d.clone().cross(s), ou = this.rnd(0, 7), k = o.k ?? this.rnd(0.88, 1.1);
    if (L < 8 && o.ground === undefined) o = { ...o, ground: this.under(a.x, a.z) };
    const rings = o.rings || 1, base = P.p.length / 3, top = Math.max(a.y, b.y);
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
      const f = j / rings, an = (i / seg) * 2 * Math.PI, n = s.clone().multiplyScalar(Math.cos(an)).addScaledVector(t, Math.sin(an));
      const r = (r0 + (r1 - r0) * f) * (o.wave ? 1 + o.wave * Math.cos(j * Math.PI) : 1);
      this.vert(P, a.clone().addScaledVector(d, L * f).addScaledVector(n, r), n, (i / seg) * Math.max(0.3, 2 * Math.PI * r0) + ou, L * f + ou, { ...o, k, ledge: o.ledge ?? top });
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i; P.i.push(q, q + 1, q + seg + 2, q, q + seg + 2, q + seg + 1); }
    if (o.cap !== !1) for (const [e, sg, r] of [[a, -1, r0], [b, 1, r1]]) {
      const n = d.clone().multiplyScalar(sg), c0 = this.vert(P, e, n, ou, ou, { ...o, k });
      for (let i = 0; i < seg; i++) { const an = (i / seg) * 2 * Math.PI; this.vert(P, e.clone().addScaledVector(s, Math.cos(an) * r).addScaledVector(t, Math.sin(an) * r), n, ou + Math.cos(an) * r, ou + Math.sin(an) * r, { ...o, k }); }
      for (let i = 0; i < seg; i++) sg > 0 ? P.i.push(c0, c0 + 1 + i, c0 + 1 + ((i + 1) % seg)) : P.i.push(c0, c0 + 1 + ((i + 1) % seg), c0 + 1 + i);
    }
    return this;
  }
  // profile [[y, out]...] carried along a straight line a to b; `out` points along `side`
  sweep(kind, a, b, side, prof, o = {}) {
    const P = this.part(kind), d = b.clone().sub(a), L = d.length(); d.normalize();
    const upv = side.clone().cross(d).normalize(); if (upv.y < 0) upv.negate();
    const k = o.k ?? this.rnd(0.9, 1.08), ou = this.rnd(0, 5), base = P.p.length / 3, n = prof.length;
    let run = 0;
    for (let i = 0; i < n; i++) {
      const p0 = prof[Math.max(0, i - 1)], p1 = prof[Math.min(n - 1, i + 1)], ny = -(p1[1] - p0[1]), no = p1[0] - p0[0];
      const nor = side.clone().multiplyScalar(no).addScaledVector(upv, ny).normalize();
      if (i) run += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]);
      for (let e = 0; e < 2; e++) this.vert(P, (e ? b : a).clone().addScaledVector(upv, prof[i][0]).addScaledVector(side, prof[i][1]), nor, e * L + ou, run + ou, { ...o, k });
    }
    for (let i = 0; i < n - 1; i++) { const q = base + i * 2; P.i.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    return this;
  }
  // wall: outline [[along, y]...] (convex or a strip top/bottom) extruded by thickness t across
  slab(kind, strip, origin, along, across, t, o = {}) {
    const P = this.part(kind), ou = this.rnd(0, 5), A = along.clone().normalize(), B = across.clone().normalize();
    const pt = (s, y, e) => origin.clone().addScaledVector(A, s).addScaledVector(B, e * t / 2).add(V(0, y, 0));
    let first = !0;
    for (let i = 1; i < strip.length; i++) { // strip entries: [s, yBottom, yTop]
      const [s0, b0, t0] = strip[i - 1], [s1, b1, t1] = strip[i], k = o.k ?? this.rnd(0.94, 1.05);
      const quad = (c, n, uvs, ledge) => { const q = c.map((p, j) => this.vert(P, p, n, uvs[j][0] + ou, uvs[j][1] + ou, { ...o, k, ledge: ledge[j] })); const a = c[1].clone().sub(c[0]).cross(c[2].clone().sub(c[0])); a.dot(n) > 0 ? P.i.push(q[0], q[1], q[2], q[0], q[2], q[3]) : P.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); };
      for (const e of [-1, 1]) { const c = [pt(s0, b0, e), pt(s1, b1, e), pt(s1, t1, e), pt(s0, t0, e)]; quad(c, B.clone().multiplyScalar(e), [[s0, b0], [s1, b1], [s1, t1], [s0, t0]], [c[3].y, c[2].y, c[2].y, c[3].y]); }
      const tn = V(0, s1 - s0, 0).addScaledVector(A, t0 - t1).normalize(), c = [pt(s0, t0, -1), pt(s1, t1, -1), pt(s1, t1, 1), pt(s0, t0, 1)];
      quad(c, tn, [[s0, 0], [s1, 0], [s1, t], [s0, t]], c.map((p) => p.y));
      if (first || i === strip.length - 1) for (const [s, b, tp, sg] of [[s0, b0, t0, -1], [s1, b1, t1, 1]]) {
        if ((sg < 0) !== first && strip.length > 2) continue;
        const c2 = [pt(s, b, -1), pt(s, b, 1), pt(s, tp, 1), pt(s, tp, -1)];
        quad(c2, A.clone().multiplyScalar(sg), [[0, b], [t, b], [t, tp], [0, tp]], c2.map(() => c2[2].y));
      }
      first = !1;
    }
    return this;
  }
  // flat rectangle facing n (signs, plates, mesh)
  sheet(kind, c, n, w, h, o = {}) {
    const P = this.part(kind), r = V(0, 1, 0).cross(n).normalize(), u = n.clone().cross(r), b = P.p.length / 3, [u0, v0, u1, v1] = o.uv || [0, 0, 1, 1];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.vert(P, c.clone().addScaledVector(r, (i * w) / 2).addScaledVector(u, (j * h) / 2), n, i < 0 ? u0 : u1, j < 0 ? v0 : v1, { k: 1, ...o });
    P.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    return this;
  }
  quad(kind, pts, uvs, n, o = {}) {
    const P = this.part(kind), b = P.p.length / 3;
    pts.forEach((p, i) => this.vert(P, p, n, uvs[i][0], uvs[i][1], { k: 1, ...o }));
    P.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    return this;
  }
  // a bolt head or nail
  bolt(p, n, r = 0.014, o = {}) { return this.tube("metal", p, p.clone().addScaledVector(n, r * 0.6), r, r * 0.8, 6, { tint: [0.24, 0.22, 0.2], rust: 0.55, ...o }); }
  // finish: one mesh per material, in world space
  done(scene, list, maps = {}) {
    for (const [kind, P] of Object.entries(this.parts)) {
      const g = new ye.BufferGeometry();
      for (const [k, a, n] of [["position", P.p, 3], ["normal", P.n, 3], ["uv", P.u, 2], ["tint", P.t, 3], ["aux", P.a, 4]]) g.setAttribute(k, new ye.Float32BufferAttribute(a, n));
      g.setIndex(P.i); g.computeBoundingSphere();
      const map = maps[kind], m = new ye.Mesh(g, kind === "link" ? linkMat(this.St) : material(this.St, map ? map.kind : kind, map?.map));
      scene.add(m); list?.push(m);
    }
    this.parts = {};
  }
}

// colours, linear tints
const GREY = [0.52, 0.53, 0.52], STEEL = [0.34, 0.35, 0.35], DARK = [0.1, 0.095, 0.09], RUSTY = [0.3, 0.27, 0.24];
const texture = (c) => { const t = new ye.CanvasTexture(c); t.anisotropy = 8; return t; };
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

// routed and painted wooden name board
export function nameBoard(text, small = "T O N K A W A   T R A I L") {
  const c = canvas(1024, 220), x = c.getContext("2d");
  x.fillStyle = "#4b3829"; x.fillRect(0, 0, 1024, 220);
  x.strokeStyle = "#b9a888"; x.lineWidth = 5; x.strokeRect(20, 20, 984, 180);
  x.textAlign = "center"; x.textBaseline = "middle";
  const put = (s, y, f, col, w) => { x.font = f; x.fillStyle = "#1d140d"; x.fillText(s, 514, y + 3, w); x.fillStyle = col; x.fillText(s, 512, y, w); };
  put(small, 60, "bold 28px sans-serif", "#c3b18b", 900);
  put(text, 134, "bold 82px Georgia, serif", "#ded6c0", 900);
  // flaking paint
  x.globalCompositeOperation = "source-atop"; x.fillStyle = "#4b3829";
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { x.globalAlpha = 0.25 + r() * 0.5; x.fillRect(r() * 1024, r() * 220, 2 + r() * 16, 1 + r() * 2); }
  return texture(c);
}

// enamelled staff gauge: feet and tenths of stage
function staffTexture(lo, hi) {
  const H = 3072, c = canvas(144, H), x = c.getContext("2d"), y = (f) => H - ((f - lo) / (hi - lo)) * H, ft = H / (hi - lo);
  x.fillStyle = "#d9d8d0"; x.fillRect(0, 0, 144, H); x.fillStyle = "#17181a";
  x.textBaseline = "middle"; x.textAlign = "center";
  for (let t = Math.ceil(lo * 10); t <= hi * 10; t++) {
    const f = t / 10, big = t % 10 === 0, mid = t % 5 === 0;
    x.fillRect(0, y(f) - ft * 0.05, big ? 62 : mid ? 46 : 32, ft * 0.05);
    if (big) { x.font = `bold ${ft * 0.42}px Arial, sans-serif`; x.fillStyle = "#a3281c"; x.fillText(t / 10, 103, y(f), 76); x.fillStyle = "#17181a"; }
    else if (t % 2 === 0) { x.font = `bold ${ft * 0.15}px Arial, sans-serif`; x.fillText(((t % 10) + 10) % 10, 84, y(f), 40); }
  }
  x.fillStyle = "#6b675c"; for (let f = Math.ceil(lo / 3.4) * 3.4; f < hi; f += 3.4) x.fillRect(0, y(f), 144, 2.5); // plate joints
  return texture(c);
}

const WBEAM = [[-0.155, 0], [-0.135, 0.02], [-0.105, 0.075], [-0.06, 0.083], [-0.03, 0.035], [0, 0.012], [0.03, 0.035], [0.06, 0.083], [0.105, 0.075], [0.135, 0.02], [0.155, 0]];

// Road bridge and the stream gauge beside it. Local x runs along the road, y = 0 is the old deck datum (4.56 m).
export function bridge(St, ground, scene, list, at) {
  const k = new Kit(St, ground); k.at(at.x, at.y, at.z, at.yaw);
  const C = "concrete", span = [-20, -14, -5, 5, 14, 20];
  // deck in spans with open joints, a kerb each side
  for (let i = 1; i < span.length; i++) {
    const a = span[i - 1] + 0.015, b = span[i] - 0.015, m = (a + b) / 2, L = b - a;
    k.box(C, m, -0.175, 0, L, 0.22, 7.7, { bevel: 0.02, rust: 0.5 });
    k.box("asphalt", m, -0.04, 0, L - 0.03, 0.07, 6.72, { bevel: 0.01, flush: 1, k: 1 });
    for (const s of [-1, 1]) {
      k.box(C, m, 0.05, s * 3.62, L, 0.3, 0.44, { bevel: 0.035, rust: 0.45 });
      k.box("asphalt", m, 0.006, s * 3.22, L - 0.03, 0.03, 0.34, { bevel: 0.012, flush: 1, rust: 1 }); // silt along the kerb
      for (let x = a + 1.4; x < b - 0.5; x += 3.1) { // drains
        k.tube("metal", V(x, -0.02, s * 3.83), V(x, -0.78, s * 3.83), 0.055, 0.055, 9, { tint: RUSTY, rust: 0.5 });
        k.box("metal", x, -0.3, s * 3.855, 0.16, 0.05, 0.03, { tint: RUSTY, rust: 0.7, bevel: 0.004 });
      }
    }
    for (const z of [-3, -1.5, 0, 1.5, 3]) { // prestressed girders
      const o = { bevel: 0.02, rust: 0.25, ao: 0.62, ledge: -0.285 };
      k.box(C, m, -0.345, z, L - 0.06, 0.12, 0.42, o); k.box(C, m, -0.6, z, L - 0.06, 0.4, 0.17, { ...o, ao: 0.5 }); k.box(C, m, -0.855, z, L - 0.06, 0.16, 0.46, { ...o, bevel: 0.05 });
    }
    for (const z of [-2.25, -0.75, 0.75, 2.25]) k.box(C, m, -0.56, z, 0.2, 0.44, 1.3, { ao: 0.5 });
  }
  for (const x of [-14, -5, 5, 14]) {
    for (const z of [-3, -1.5, 0, 1.5, 3]) for (const s of [-1, 1]) k.box("metal", x + s * 0.24, -0.955, z, 0.22, 0.045, 0.34, { tint: DARK, rust: 0.3, bevel: 0.004, ao: 0.5 });
    k.box(C, x, -1.29, 0, 1.02, 0.62, 7.5, { bevel: 0.05, rust: 0.9 });
    for (const z of [-3, -1.5, 0, 1.5, 3]) k.box(C, x, -0.965, z, 0.8, 0.03, 0.5, { ao: 0.5, bevel: 0.005 });
    for (const z of [-2.9, 2.9]) {
      k.tube(C, V(x, -7.2, z), V(x, -1.58, z), 0.4, 0.4, 26, { rings: 3, cap: !1, rust: 0.5, ledge: -1.58 });
      const w = V(x, 0, z).applyMatrix4(k.m), g = ground(w.x, w.z) - at.y;
      k.tube(C, V(x, g - 0.5, z), V(x, g + 0.12, z), 0.62, 0.58, 18, { ao: 0.6 });
    }
    for (const s of [-1, 1]) k.box("metal", x, 0.02, s * 3.3, 0.07, 0.03, 0.3, { tint: DARK, rust: 0.4 });
    k.box("metal", x, 0.001, 0, 0.1, 0.012, 6.7, { tint: [0.05, 0.05, 0.05], rust: 0.25, bevel: 0.002 });
  }
  for (const s of [-1, 1]) {
    k.box(C, s * 20.35, -2.4, 0, 0.7, 4.6, 8, { bevel: 0.03, rust: 0.6 });
    for (const z of [-1, 1]) k.slab(C, [[0, -4.6, 0.02], [3.6, -4, -0.3], [7, -3, -1.3]], V(s * 20.6, 0, z * 3.98), V(s, 0, 0), V(0, 0, 1), 0.32, { rust: 0.3 });
    k.box("asphalt", s * 23.7, -0.05, 0, 7.4, 0.09, 7.3, { bevel: 0.02, flush: 1, k: 1 });
    k.box(C, s * 23.7, -0.4, 0, 7.4, 0.62, 7.5, { bevel: 0.02 });
  }
  // faded centre line, edge lines
  for (let x = -26; x < 27; x += 3.6) for (const z of [-0.11, 0.11]) k.box("asphalt", x, -0.003, z, 3.45, 0.006, 0.1, { bevel: 0, tint: [5.2, 3.7, 1.25], k: 0.9 });
  for (const z of [-3.02, 3.02]) k.box("asphalt", 0, -0.003, z, 52, 0.006, 0.1, { bevel: 0, tint: [4.4, 4.3, 4], k: 0.85 });
  // steel posts, W-beam and a pipe rail on top
  for (const s of [-1, 1]) {
    for (let x = -20; x <= 20; x += 2.5) {
      k.box("metal", x, 0.215, s * 3.66, 0.26, 0.02, 0.24, { tint: STEEL, rust: 0.55, bevel: 0.003 });
      for (const f of [-1, 1]) { k.box("metal", x, 0.62, s * 3.66 + f * 0.07, 0.13, 0.8, 0.012, { tint: GREY, rust: 0.34, bevel: 0.002, ledge: 1.02 }); for (const e of [-1, 1]) k.bolt(V(x + e * 0.095, 0.225, s * 3.66 + f * 0.085), V(0, 1, 0), 0.016); }
      k.box("metal", x, 0.62, s * 3.66, 0.012, 0.8, 0.13, { tint: GREY, rust: 0.34, bevel: 0.002, ledge: 1.02 });
      k.bolt(V(x, 0.58, s * 3.47), V(0, 0, -s), 0.02);
    }
    for (let x = -27.5; x < 27.4; x += 3.93) {
      const a = V(x, 0.58, s * 3.57), b = V(x + 3.97, 0.58, s * 3.57 + 0.006 * s);
      k.sweep("metal", a, b, V(0, 0, -s), WBEAM, { tint: GREY, rust: 0.2, ledge: 0.74 });
      k.sweep("metal", b.clone().setZ(s * 3.573), a.clone().setZ(s * 3.573), V(0, 0, s), WBEAM.map(([y, o]) => [y, -o]), { tint: STEEL, rust: 0.4, ledge: 0.74 });
    }
    for (let x = 21.9; x < 28; x += 1.9) for (const e of [-1, 1]) k.box("wood", e * x, -0.1, s * 3.72, 0.17, 1.75, 0.19, { bevel: 0.012, tint: [0.8, 0.72, 0.62] });
    k.tube("metal", V(-20.2, 1.0, s * 3.66), V(20.2, 1.0, s * 3.66), 0.045, 0.045, 10, { tint: GREY, rust: 0.3, rings: 8 });
  }
  gauge(k, at);
  k.done(scene, list, { plate: k.plate, label: k.label });
}

function gauge(k, at) {
  const n = 4.33, M = "metal", paint = [0.36, 0.38, 0.33];
  // bracketed grating platform
  for (let i = -14; i <= 14; i++) k.box(M, n + i * 0.105, 0.05, 4.5, 0.012, 0.05, 1.42, { tint: STEEL, rust: 0.4, bevel: 0 });
  for (let j = 0; j < 8; j++) k.box(M, n, 0.058, 3.86 + j * 0.18, 3, 0.03, 0.012, { tint: STEEL, rust: 0.4, bevel: 0 });
  for (const z of [3.84, 5.2]) k.box(M, n, 0.02, z, 3.06, 0.12, 0.07, { tint: STEEL, rust: 0.45 });
  for (const x of [-1.5, 0, 1.5]) {
    k.box(M, n + x, -0.07, 4.5, 0.08, 0.13, 1.42, { tint: STEEL, rust: 0.45 });
    k.tube(M, V(n + x, -0.95, 3.9), V(n + x, -0.12, 5.1), 0.035, 0.035, 8, { tint: STEEL, rust: 0.5 });
  }
  for (const x of [-1.47, 1.47]) for (const z of [3.9, 5.18]) k.tube(M, V(n + x, 0.05, z), V(n + x, 1.13, z), 0.024, 0.024, 8, { tint: GREY, rust: 0.3 });
  for (const y of [0.6, 1.1]) {
    for (const x of [-1.47, 1.47]) k.tube(M, V(n + x, y, 3.9), V(n + x, y, 5.18), 0.02, 0.02, 8, { tint: GREY, rust: 0.3 });
    for (const s of [-1, 1]) k.tube(M, V(n + s * 1.47, y, 5.18), V(n + s * 0.78, y, 5.18), 0.02, 0.02, 8, { tint: GREY, rust: 0.3 });
  }
  // the shelter: folded steel, louvred, with a door toward the creek
  const zc = 4.42, o = { tint: paint, rust: 0.2, bevel: 0.015 };
  k.box(M, n, 1.16, zc, 1.42, 2.12, 1.24, { ...o, k: 1 });
  k.box(M, n, 0.13, zc, 1.5, 0.08, 1.32, { ...o, rust: 0.5 });
  k.box(M, n, 2.3, zc + 0.02, 1.7, 0.05, 1.56, { tint: GREY, rust: 0.34, rx: 0.06 });
  k.box(M, n, 2.25, zc + 0.02, 1.62, 0.07, 1.46, { ...o, rx: 0.06 });
  k.box(M, n, 1.12, zc + 0.632, 1.0, 1.92, 0.03, { ...o, k: 0.95, rust: 0.24 });
  for (const s of [-1, 1]) { k.box(M, n + s * 0.535, 1.12, zc + 0.636, 0.05, 2.0, 0.025, { ...o, k: 0.8 }); for (const y of [0.45, 1.75]) if (s < 0) k.box(M, n - 0.51, y, zc + 0.655, 0.05, 0.13, 0.025, { tint: STEEL, rust: 0.5 }); }
  k.box(M, n + 0.4, 1.05, zc + 0.665, 0.05, 0.16, 0.05, { tint: STEEL, rust: 0.2 });
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) k.box(M, n + e * 0.715, 1.72 + i * 0.045, zc, 0.03, 0.02, 0.5, { ...o, rz: e * 0.5, bevel: 0.003 });
  for (let i = 0; i < 6; i++) k.box(M, n - 0.1, 0.34 + i * 0.045, zc + 0.652, 0.46, 0.02, 0.025, { ...o, rx: -0.5, bevel: 0.003, k: 0.9 });
  // station plate
  const c = canvas(512, 224), x = c.getContext("2d");
  x.fillStyle = "#d8d6ca"; x.fillRect(0, 0, 512, 224); x.strokeStyle = "#1e3b2c"; x.lineWidth = 8; x.strokeRect(10, 10, 492, 204);
  x.fillStyle = "#1e3b2c"; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = "bold 50px Arial, sans-serif"; x.fillText("STREAM GAUGE", 256, 62, 460); x.font = "bold 44px Arial, sans-serif"; x.fillText("08063800", 256, 122, 460);
  x.font = "26px Arial, sans-serif"; x.fillText("Waxahachie Ck nr Bardwell", 256, 176, 460);
  k.label = { kind: "metal", map: texture(c) };
  k.sheet("label", V(n, 1.62, zc + 0.652), V(0, 0, 1), 0.62, 0.27, { rust: 0.2 });
  // mast, satellite antenna, solar panel
  k.tube(M, V(n - 0.62, 0.2, zc + 0.02), V(n - 0.62, 4.1, zc + 0.02), 0.03, 0.026, 9, { tint: GREY, rust: 0.2 });
  const b0 = V(n - 0.75, 3.95, zc), dir = V(0.25, 0.55, 0.9).normalize();
  k.tube(M, b0, b0.clone().addScaledVector(dir, 1.25), 0.012, 0.012, 6, { tint: GREY });
  for (let i = 0; i < 8; i++) { const p = b0.clone().addScaledVector(dir, 0.06 + i * 0.165), e = 0.2 - i * 0.008, r = V(1, 0, -0.27).normalize(); k.tube(M, p.clone().addScaledVector(r, -e), p.clone().addScaledVector(r, e), 0.004, 0.004, 4, { tint: GREY }); }
  const sx = n + 0.25, sy = 2.94, sz = 4.55, rx = 0.72;
  k.box(M, sx, sy, sz, 1.14, 0.035, 0.7, { rx, tint: GREY, rust: 0.05 });
  k.box(M, sx, sy + 0.016, sz + 0.011, 1.09, 0.012, 0.65, { rx, tint: [0.012, 0.018, 0.045], rust: 0, bevel: 0.003, k: 1 });
  const q = new ye.Quaternion().setFromEuler(new ye.Euler(rx, 0, 0));
  for (let i = 1; i < 9; i++) k.box(M, ...V(-0.545 + i * 0.1211, 0.0385 - 0.002, 0).applyQuaternion(q).add(V(sx, sy, sz)).toArray(), 0.004, 0.003, 0.64, { rx, tint: GREY, bevel: 0 });
  k.tube(M, V(sx, 2.28, sz - 0.1), V(sx, sy, sz), 0.028, 0.028, 8, { tint: GREY, rust: 0.2 });
  // corrugated stilling well down into the creek, straps, intake pipe
  const zw = 4.42;
  k.tube(M, V(n, -7.2, zw), V(n, 0.02, zw), 0.335, 0.335, 22, { tint: [0.4, 0.4, 0.39], rust: 0.3, rings: 210, wave: 0.02, cap: !1, ledge: 0.02 });
  for (const y of [-0.35, -2.1]) k.box(M, n, y, zw - 0.3, 0.8, 0.09, 0.09, { tint: STEEL, rust: 0.6 });
  // staff gauge: plank with enamelled plates, facing the creek
  const bot = -6.05, top = 0.41 + 0.0, lo = (bot + at.y) / 0.3048 + 15.52, hi = (top + at.y) / 0.3048 + 15.52, zp = zw + 0.4;
  k.box("wood", n, (bot + top) / 2, zp, 0.36, top - bot + 0.1, 0.06, { tint: [0.75, 0.7, 0.62], bevel: 0.008, ledge: top });
  for (let y = -0.2; y > bot; y -= 1.5) k.box(M, n, y, zp - 0.05, 0.42, 0.07, 0.03, { tint: STEEL, rust: 0.6 });
  k.plate = { kind: "metal", map: staffTexture(lo, hi) };
  k.sheet("plate", V(n, (bot + top) / 2, zp + 0.034), V(0, 0, 1), 0.3, top - bot, { rust: 0.16 });
  for (let y = top - 0.05; y > bot; y -= 0.518) for (const s of [-1, 1]) k.bolt(V(n + s * 0.13, y, zp + 0.034), V(0, 0, 1), 0.01);
  // the lowest plates stand in the creek on a bridge column
  for (const x of [-5, 5]) {
    const w = V(x, 0, 3.3).applyMatrix4(k.m); if (k.ground(w.x, w.z) > -0.05) continue;
    const a = -5.3, b = -2.28, z = 3.345;
    k.box("wood", x, (a + b) / 2, z - 0.03, 0.34, b - a + 0.08, 0.05, { tint: [0.75, 0.7, 0.62], bevel: 0.006 });
    for (const y of [-4.1, -2.5]) k.box(M, x, y, z - 0.06, 0.5, 0.06, 0.05, { tint: STEEL, rust: 0.55 });
    const v = (y) => (y - bot) / (top - bot);
    k.sheet("plate", V(x, (a + b) / 2, z), V(0, 0, 1), 0.28, b - a, { rust: 0.2, uv: [0, v(a), 1, v(b)] });
    break;
  }
  // conduit from the shelter to the bridge
  k.tube(M, V(n + 0.5, 0.05, 3.9), V(n + 0.5, -0.5, 3.9), 0.022, 0.022, 7, { tint: GREY, rust: 0.3 });
}

const fence = (k, a, b, h, o = {}) => { // chain-link with posts, top rail and barbed arms; a and b are at ground level
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 3)), side = V(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(o.lean ?? 1);
  const p = (i, y = 0, out = 0) => a.clone().lerp(b, i / n).add(V(0, y, 0)).addScaledVector(side, out);
  for (let i = 0; i <= n; i++) {
    const r = i === 0 || i === n ? 0.045 : 0.03;
    k.tube("metal", p(i, -0.1), p(i, h), r, r, 8, { tint: GREY, rust: 0.3 });
    if (o.barbs) k.tube("metal", p(i, h - 0.02), p(i, h + 0.27, 0.24), 0.016, 0.016, 5, { tint: GREY, rust: 0.35 });
  }
  k.tube("metal", p(0, h), p(n, h), 0.021, 0.021, 7, { tint: GREY, rust: 0.3 });
  if (o.barbs) for (let j = 1; j <= 3; j++) k.tube("metal", p(0, h + 0.08 * j, 0.075 * j), p(n, h + 0.08 * j, 0.075 * j), 0.005, 0.005, 3, { tint: DARK, rust: 0.5, cap: !1 });
  const up = V(0, 1, 0);
  k.quad("link", [p(0, 0.03), p(n, 0.03), p(n, h), p(0, h)], [[0, a.y], [L, b.y], [L, b.y + h], [0, a.y + h]], side.clone().normalize());
};
const pipeRail = (k, a, b, h, every = 2) => {
  const n = Math.max(1, Math.round(a.distanceTo(b) / every)), p = (i, y) => a.clone().lerp(b, i / n).add(V(0, y, 0)), o = { tint: GREY, rust: 0.34 };
  for (let i = 0; i <= n; i++) { k.tube("metal", p(i, 0), p(i, h), 0.026, 0.026, 8, o); k.box("metal", ...p(i, 0.008).toArray(), 0.14, 0.016, 0.14, { ...o, bevel: 0.003, rust: 0.6 }); }
  for (const y of [h, h * 0.5]) k.tube("metal", p(0, y), p(n, y), 0.024, 0.024, 8, { ...o, rings: 2 });
};

// Outlet works below the dam: a headwall with two gated conduits, flared side walls. z points downstream.
export function outlet(St, ground, scene, list, at) {
  const k = new Kit(St, ground); k.at(at.x, at.y, at.z, at.yaw);
  const C = "concrete", fl = { flush: 1, rust: 0.55 }, deep = (p) => Math.max(0.04, Math.min(1, 1 + (p.z - 2.7) * 0.27));
  k.box(C, 0, 4.6, -2.4, 19, 10, 1.8, { ...fl, bevel: 0.05 });
  for (const s of [-1, 1]) k.box(C, s * 7.6, 4.6, 0.6, 3.8, 10, 4.2, { ...fl, bevel: 0.05, ao: (p) => (Math.abs(p.x) < 5.8 ? deep(p) : 1), ledge: 9.6, k: 1 });
  k.box(C, 0, 7.45, 0.6, 11.4, 4.3, 4.2, { ...fl, bevel: 0.05, ao: (p) => (p.y < 5.5 ? deep(p) : 1), k: 1.0, rust: 0.8 });
  k.box(C, 0, 2.4, 0.9, 0.8, 5.9, 4.2, { ...fl, bevel: 0.12, ao: deep, rust: 0.4 });
  // coping and construction joints
  k.box(C, 0, 9.68, -0.25, 19.3, 0.2, 6.3, { ...fl, bevel: 0.04 });
  for (const y of [5.38, 7.5]) k.box(C, 0, y, 2.705, 19, 0.025, 0.02, { k: 0.45, bevel: 0 });
  for (const x of [-5.75, 5.75]) k.box(C, x, 7.5, 2.705, 0.025, 4.2, 0.02, { k: 0.45, bevel: 0 });
  // conduit mouths and the slide gates hung above them
  for (const s of [-1, 1]) {
    k.box(C, s * 3.05, 2.4, -1.45, 5.3, 6, 0.1, { k: 0.25, ao: 0.1 });
    k.box("metal", s * 3.05, 4.35, 0.5, 5.28, 1.9, 0.16, { tint: RUSTY, rust: 0.62, ao: 0.45, bevel: 0.02 });
    for (let i = -2; i <= 2; i++) k.box("metal", s * 3.05 + i * 1.15, 4.35, 0.63, 0.12, 1.86, 0.12, { tint: RUSTY, rust: 0.65, ao: 0.5 });
    for (const y of [3.5, 4.3, 5.1]) k.box("metal", s * 3.05, y, 0.64, 5.2, 0.14, 0.14, { tint: RUSTY, rust: 0.65, ao: 0.5 });
    k.tube("metal", V(s * 3.05, 5.2, 0.5), V(s * 3.05, 10.6, 0.5), 0.05, 0.05, 10, { tint: STEEL, rust: 0.5 });
    k.box("metal", s * 3.05, 10.15, 0.5, 0.7, 0.75, 0.7, { tint: [0.1, 0.16, 0.13], rust: 0.3, bevel: 0.04 }); // gate lift
    k.tube("metal", V(s * 3.05 + 0.35, 10.2, 0.5), V(s * 3.05 + 0.62, 10.2, 0.5), 0.26, 0.26, 16, { tint: [0.1, 0.16, 0.13], rust: 0.3 });
    for (const e of [-2.68, 2.68]) k.box("metal", s * 3.05 + e, 2.6, 0.5, 0.1, 5.4, 0.35, { tint: RUSTY, rust: 0.8, ao: 0.4 });
  }
  k.box(C, 0, 5.53, 3.0, 14, 0.5, 0.75, { ...fl, bevel: 0.05, rust: 0.7 });
  // side walls falling away downstream, with counterforts and a pipe rail
  const top = (z) => 5.15 - Math.max(0, z - 5) * 0.2;
  for (const s of [-1, 1]) {
    const strip = []; for (let i = 0; i <= 6; i++) { const z = i * 3; strip.push([z, -1.2, top(z)]); }
    k.slab(C, strip, V(s * 8.5, 0, 0.2), V(0, 0, 1), V(1, 0, 0), 0.62, { rust: 0.6 });
    for (let i = 0; i < 6; i++) { k.box(C, s * 8.5, (top(i * 3) + top(i * 3 + 3)) / 2 + 0.07, 1.7 + i * 3, 0.82, 0.16, 3.03, { ...fl, bevel: 0.03, rx: Math.atan2(top(i * 3) - top(i * 3 + 3), 3) }); k.box(C, s * 8.18, top(i * 3) * 0.5 - 0.6, 0.2 + i * 3, 0.012, top(i * 3) + 1, 0.03, { k: 0.4, bevel: 0 }); }
    for (let b = 1; b < 4; b++) { const z = b * 5 + 0.2; k.box(C, s * 8.1, top(z) / 2 - 0.7, z, 0.5, top(z) + 0.9, 0.5, { ...fl, bevel: 0.05 }); }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.tube("metal", V(s * 8.3, 0.9 + j * 1.5, 3 + i * 5), V(s * 8.1, 0.88 + j * 1.5, 3 + i * 5), 0.05, 0.05, 9, { tint: DARK, rust: 0.7 }); // weep holes
    pipeRail(k, V(s * 8.5, top(0) + 0.14, 0.4), V(s * 8.5, top(5) + 0.14, 5.2), 1.07);
    pipeRail(k, V(s * 8.5, top(5.2) + 0.14, 5.2), V(s * 8.5, top(18) + 0.14, 18), 1.07);
  }
  fence(k, V(-9.4, 9.78, 2.55), V(9.4, 9.78, 2.55), 1.15);
  fence(k, V(-9.4, 9.78, -3.2), V(-9.4, 9.78, 2.55), 1.15); fence(k, V(9.4, 9.78, -3.2), V(9.4, 9.78, 2.55), 1.15);
  for (let i = 0; i < 26; i++) for (const e of [-0.2, 0.2]) { if (e > 0) k.tube("metal", V(6.9 - 0.2, 0.6 + i * 0.33, 2.86), V(6.9 + 0.2, 0.6 + i * 0.33, 2.86), 0.011, 0.011, 6, { tint: GREY, rust: 0.5 }); else for (const q of [-0.2, 0.2]) if (!i) k.tube("metal", V(6.9 + q, 0.3, 2.86), V(6.9 + q, 10.6, 2.86), 0.02, 0.02, 7, { tint: GREY, rust: 0.45 }); }
  k.done(scene, list);
}

// Intake tower in the lake with its service bridge. Origin at the deck, bridge runs along +z.
export function intake(St, ground, scene, list, at) {
  const k = new Kit(St, ground); k.at(at.x, at.y, at.z, at.yaw);
  const C = "concrete", far = { ground: -50 }, f = { flush: 1, rust: 0.6, ...far };
  k.box(C, 0, -7.6, 0, 4.18, 15, 4.07, { ...f, bevel: 0.08 });
  k.box(C, 0, -10.3, 0, 5.9, 2.2, 6.1, { ...f, bevel: 0.1 });
  for (let y = -2.4; y > -9; y -= 2.1) k.box(C, 0, y, 0, 4.2, 0.03, 4.09, { k: 0.45, bevel: 0, ...far });
  for (const y of [-3.6, -6.6]) for (const s of [-1, 1]) { // intake ports with trash racks
    k.box("metal", s * 2.1, y, 0, 0.06, 1.7, 1.5, { tint: [0.02, 0.02, 0.02], rust: 0.1, ...far });
    for (let i = -3; i <= 3; i++) k.box("metal", s * 2.15, y, i * 0.22, 0.05, 1.8, 0.03, { tint: RUSTY, rust: 0.7, ...far });
    k.box(C, s * 2.16, y + 0.98, 0, 0.16, 0.18, 1.9, { ...f, bevel: 0.03 });
  }
  k.box(C, 0, -0.45, 0, 4.9, 0.5, 5.1, { ...f, bevel: 0.06 });
  k.box(C, 0, -0.1, 0.4, 5.9, 0.28, 6.5, { ...f, bevel: 0.04 });
  // control house
  k.box(C, 0, 1.2, -0.5, 4.2, 2.35, 3.0, { ...f, bevel: 0.03, k: 1.12 });
  k.box(C, 0, 2.5, -0.3, 5.0, 0.24, 4.0, { ...f, bevel: 0.03 });
  k.box("metal", -0.6, 1.07, 1.02, 0.96, 2.05, 0.06, { tint: [0.14, 0.17, 0.16], rust: 0.34, ...far });
  k.box("metal", -0.6, 1.1, 1.0, 1.1, 2.2, 0.05, { tint: STEEL, rust: 0.4, ...far });
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) k.box("metal", s * 2.13, 1.3 + i * 0.09, -0.5, 0.05, 0.05, 1.0, { tint: STEEL, rust: 0.4, rz: s * 0.6, ...far });
  k.tube("metal", V(1.3, 2.6, -1.4), V(1.3, 4.5, -1.4), 0.03, 0.03, 8, { tint: GREY, rust: 0.3, ...far });
  k.box("metal", 1.3, 4.5, -1.1, 0.3, 0.12, 0.7, { tint: STEEL, rust: 0.2, ...far });
  // ladder with hoops
  for (const e of [-0.24, 0.24]) k.tube("metal", V(1.56 + e, -9.6, 2.28), V(1.56 + e, 1.1, 2.28), 0.024, 0.024, 7, { tint: GREY, rust: 0.45, ...far });
  for (let i = 0; i < 34; i++) k.tube("metal", V(1.32, 0.9 - i * 0.305, 2.28), V(1.8, 0.9 - i * 0.305, 2.28), 0.011, 0.011, 5, { tint: GREY, rust: 0.45, ...far });
  const R = (a, b) => pipeRail(k, a, b, 1.1, 1.6);
  for (const s of [-1, 1]) R(V(s * 2.85, 0.04, -2.75), V(s * 2.85, 0.04, 3.55));
  R(V(-2.85, 0.04, -2.75), V(2.85, 0.04, -2.75)); for (const s of [-1, 1]) R(V(s * 2.85, 0.04, 3.55), V(s * 1.5, 0.04, 3.55));
  // service bridge: weathered plate girders, concrete deck, one braced bent
  const a = 3.2, n = 5, L = 45 / n;
  for (let i = 0; i < n; i++) {
    const z = a + L * (i + 0.5);
    k.box(C, 0, -0.07, z, 3.1, 0.2, L - 0.03, { ...f, bevel: 0.025 });
    for (const s of [-1, 1]) {
      k.box("metal", s * 1.12, -0.58, z, 0.018, 0.82, L, { tint: RUSTY, rust: 0.66, ao: 0.8, bevel: 0.002, ...far });
      for (const y of [-0.19, -0.98]) k.box("metal", s * 1.12, y, z, 0.3, 0.03, L, { tint: RUSTY, rust: 0.7, ao: 0.8, bevel: 0.003, ...far });
      for (let j = 0; j < 6; j++) k.box("metal", s * 1.12, -0.58, z + (j - 2.5) * L / 6, 0.27, 0.78, 0.012, { tint: RUSTY, rust: 0.66, ao: 0.75, bevel: 0.002, ...far });
    }
    for (const e of [-0.25, 0.25]) k.box("metal", 0, -0.6, z + e * L, 2.2, 0.14, 0.08, { tint: RUSTY, rust: 0.7, ao: 0.5, ...far });
  }
  for (const s of [-1, 1]) pipeRail(k, V(s * 1.46, 0.03, 3.3), V(s * 1.46, 0.03, 48), 1.1, 2.25);
  for (const s of [-1, 1]) k.box(C, s * 1.22, -5.9, 24, 0.58, 9.8, 0.62, { ...f, bevel: 0.04 });
  for (const y of [-1.3, -5.2]) k.box(C, 0, y, 24, 3.2, 0.6, 0.66, { ...f, bevel: 0.05 });
  k.box(C, 0, -10.4, 24, 4.2, 1.4, 2.2, { ...f, bevel: 0.08 });
  for (const s of [-1, 1]) k.box("metal", 0, -3.2, 24 + s * 0.3, 0.09, 4.0, 0.03, { rz: s * 0.62, tint: RUSTY, rust: 0.7, ...far });
  k.box(C, 0, -1.9, 48.2, 4.4, 3.6, 1.2, { ...f, bevel: 0.05 });
  k.done(scene, list);
}

// Service spillway: side walls following the chute, fence on top, a power line across the crest.
export function spillway(St, ground, scene, list, at, cell) {
  const k = new Kit(St, ground); k.at(at.x, at.y, at.z, at.yaw);
  const half = 34.62 * cell, path = [[-36, 21.1], [-29, 25.7], [-25, 25.7], [-14, 20.2], [10, 13.6], [34, 7.74], [60, 7.21], [72, 5.5]];
  const yAt = (z) => { let i = 1; while (i < path.length - 1 && path[i][0] * cell < z) i++; const [a, p] = path[i - 1], [b, q] = path[i]; return p + ((q - p) * (z / cell - a)) / (b - a); };
  const z0 = -36 * cell, z1 = 72 * cell, n = Math.round((z1 - z0) / 7.3), step = (z1 - z0) / n;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) { // wall panels with open joints
      const a = z0 + i * step + 0.012, b = a + step - 0.024, x = s * half, strip = [];
      for (let j = 0; j <= 2; j++) { const z = a + ((b - a) * j) / 2; strip.push([z - a, yAt(z) - 6.9, yAt(z) - 0.1]); }
      k.slab("concrete", strip, V(x, 0, a), V(0, 0, 1), V(1, 0, 0), 0.62, { rust: 0.35, k: k.rnd(0.9, 1.08) });
      k.slab("concrete", strip.map(([q, , t]) => [q, t, t + 0.16]), V(x, 0, a), V(0, 0, 1), V(1, 0, 0), 0.86, { rust: 0.2, k: k.rnd(0.95, 1.1) });
    }
    for (let i = 1; i < path.length; i++) {
      const [a, p] = path[i - 1], [b, q] = path[i]; if (a >= 34) continue;
      fence(k, V(s * half, p + 0.06, a * cell), V(s * half, q + 0.06, b * cell), 1.85, { barbs: 1, lean: s });
    }
    // pole
    const pz = -27 * cell, wood = { tint: [0.62, 0.52, 0.42], rings: 4 };
    k.tube("wood", V(s * half, 24.5, pz), V(s * half, 34.6, pz), 0.17, 0.115, 12, wood);
    k.box("wood", s * half, 33.78, pz + 0.14, 2.7, 0.12, 0.1, { ...wood, rings: 1 });
    for (const e of [-1, 1]) k.tube("metal", V(s * half + e * 0.75, 33.72, pz + 0.17), V(s * half, 33.1, pz + 0.17), 0.016, 0.016, 5, { tint: GREY, rust: 0.4 });
    for (const e of [-1.2, 0.35, 1.2]) { k.tube("metal", V(s * half + e, 33.84, pz + 0.14), V(s * half + e, 33.95, pz + 0.14), 0.014, 0.014, 5, { tint: STEEL }); k.tube("metal", V(s * half + e, 33.95, pz + 0.14), V(s * half + e, 34.07, pz + 0.14), 0.05, 0.035, 8, { tint: [0.3, 0.27, 0.25], rust: 0 }); }
    k.tube("metal", V(s * half, 31.6, pz + 0.38), V(s * half, 32.6, pz + 0.38), 0.24, 0.24, 14, { tint: [0.34, 0.36, 0.36], rust: 0.25 }); // transformer
  }
  for (const e of [-1.2, 0.35, 1.2]) for (let i = 0; i < 14; i++) {
    const p = (t) => V(-half + e + 2 * half * t, 34.05 - 4 * 2.1 * t * (1 - t), -27 * cell + 0.14);
    k.tube("metal", p(i / 14), p((i + 1) / 14), 0.011, 0.011, 4, { tint: DARK, rust: 0.1, cap: !1 });
  }
  k.done(scene, list);
}

// Trail shelters and overlooks. Local frame: x along the back rail, z toward the view.
const TIMBER = [[0.95, 0.9, 0.84], [0.82, 0.77, 0.72], [1.02, 0.99, 0.95], [0.9, 0.82, 0.73], [1.06, 1.0, 0.92], [0.76, 0.72, 0.68], [0.98, 0.95, 0.92]];
export function blind(St, ground, scene, list, at, roof, name) {
  const k = new Kit(St, ground); k.seed = Math.abs(Math.round(at.x * 91 + at.z * 13)); k.at(at.x, at.y, at.z, at.yaw);
  const W = "wood", t = () => TIMBER[Math.floor(k.rnd(0, 6.99))], post = { tint: [0.86, 0.8, 0.72], bevel: 0.01 }, nail = { tint: [0.1, 0.08, 0.07], rust: 0.5 };
  for (let m = 0; m < 17; m++) { // deck boards, never quite even
    const z = (m - 8) * 0.16, dx = k.rnd(-0.035, 0.035);
    k.box(W, dx, -0.019 + k.rnd(-0.003, 0.003), z, 4.31, 0.038, 0.146 - k.rnd(0, 0.006), { tint: t(), ao: roof ? 0.6 : 1, bevel: 0.005, ry: k.rnd(-0.0012, 0.0012), rx: k.rnd(-0.014, 0.014), ledge: 99 });
    for (const x of [-2, -1, 0, 1, 2]) for (const e of [-0.045, 0.045]) k.tube("metal", V(x + k.rnd(-0.012, 0.012), -0.01, z + e), V(x, 0.0025, z + e), 0.0055, 0.0045, 5, { ...nail, ao: 1 });
  }
  for (const m of [-2, -1, 0, 1, 2]) k.box(W, m, -0.135, 0, 0.045, 0.19, 2.66, { tint: t(), ao: 0.6 });
  for (const m of [-1.34, 1.34]) { k.box(W, 0, -0.135, m, 4.36, 0.2, 0.045, { tint: t() }); for (const x of [-1.5, -0.5, 0.5, 1.5]) k.bolt(V(x, -0.13, m + Math.sign(m) * 0.022), V(0, 0, Math.sign(m)), 0.012); }
  const H = roof ? 2.4 : 1.07;
  for (const m of [-1, 1]) {
    for (const f of [-1, 1]) {
      k.box(W, m * 2, (H - 1.0) / 2, f * 1.24, 0.14, H + 1.0, 0.14, post);
      const w = V(m * 2, 0, f * 1.24).applyMatrix4(k.m), g = Math.min(-0.1, ground(w.x, w.z) - at.y);
      k.tube("concrete", V(m * 2, g - 0.4, f * 1.24), V(m * 2, g + 0.06, f * 1.24), 0.19, 0.18, 14, { k: 0.85 });
      for (const y of [0.9, -0.13]) k.bolt(V(m * 2 + m * 0.072, y, f * 1.24), V(m, 0, 0), 0.016);
      if (roof) { k.box(W, m * 1.725, 2.03, f * 1.24, 0.07, 0.78, 0.09, { ...post, rz: m * 0.77 }); k.box(W, m * 2, 2.07, f * 0.99, 0.09, 0.74, 0.07, { ...post, rx: -f * 0.77 }); }
    }
    const rows = roof ? 5 : 2;
    for (let f = 0; f < rows; f++) {
      const y = roof ? 0.186 + f * 0.175 : 0.36 + f * 0.47, h = roof ? 0.14 : 0.114;
      k.box(W, m * 2.09, y, 0, 0.036, h, 2.56, { tint: t(), bevel: 0.005, rx: k.rnd(-0.004, 0.004) });
      if (m === 1) k.box(W, k.rnd(-0.01, 0.01), y, -1.33, 4.2, h, 0.036, { tint: t(), bevel: 0.005, rz: k.rnd(-0.003, 0.003) });
      for (const z of [-1.24, 1.24]) k.bolt(V(m * 2.109, y, z), V(m, 0, 0), 0.007, nail);
    }
    k.box(W, m * 2.03, 1.0, 0, 0.19, 0.04, 2.66, { tint: t(), bevel: 0.006 });
    // bench
    for (const f of [-0.67, 0.67]) { for (const e of [-0.15, 0.15]) k.box(W, m * 1.54 + e, 0.215, f, 0.088, 0.43, 0.088, post); k.box(W, m * 1.54, 0.4, f + 0.06, 0.42, 0.088, 0.04, post); }
    for (const f of [-1, 0, 1]) { k.box(W, m * 1.54 + f * 0.146, 0.462, 0, 0.138, 0.04, 1.96, { tint: t(), bevel: 0.006 }); for (const z of [-0.67, 0.67]) for (const e of [-0.04, 0.04]) k.tube("metal", V(m * 1.54 + f * 0.146 + e, 0.475, z), V(m * 1.54 + f * 0.146 + e, 0.4838, z), 0.006, 0.005, 5, nail); }
  }
  k.box(W, 0, 1.0, -1.27, 4.24, 0.04, 0.19, { tint: t(), bevel: 0.006 });
  for (const m of [-1, 0, 1]) k.box(W, m * 1.03, 0.49, -1.262, 0.088, 0.98, 0.088, post);
  const maps = {};
  if (roof) {
    const an = 0.307, ca = Math.cos(an), sa = Math.sin(an), ry = 3.02, run = 1.86;
    for (const m of [-1, 1]) {
      k.box(W, 0, 2.43, 1.24 * m, 4.9, 0.19, 0.09, { ...post, tint: t() });
      for (let v = -3; v <= 3; v++) k.box(W, v * 0.78, ry - 0.11 - (run / 2) * sa, (m * run * ca) / 2, 0.045, 0.14, run, { rx: m * an, tint: t(), ao: 0.7 });
      for (const q of [0.35, 0.95, 1.6]) k.box(W, 0, ry - 0.03 - q * sa, m * q * ca, 4.96, 0.03, 0.09, { rx: m * an, tint: t(), ao: 0.6 });
      k.box(W, 0, ry - 0.09 - run * sa, m * (run * ca + 0.005), 5, 0.14, 0.03, { tint: t() });
      k.box(W, m * 2, 2.44, 0, 0.09, 0.14, 2.5, { ...post });
      // corrugated sheets
      const P = k.part("metal"), base = P.p.length / 3, pitch = 0.0762, n = Math.round(5.14 / pitch) * 6, rows = [0.02, 0.98, 1.02, run + 0.05];
      const nn = V(0, ca, m * sa);
      for (const q of rows) for (let i = 0; i <= n; i++) {
        const x = -2.57 + (i / n) * 5.14, ph = (x / pitch) * 2 * Math.PI, e = 0.009 * Math.cos(ph) + (q > 1 ? 0 : 0.006);
        k.vert(P, V(x, ry - q * sa + e * ca, m * (q * ca) + e * m * sa), V(Math.sin(ph) * 0.74, 0, 0).add(nn).normalize(), x, q * 1.0, { tint: [0.46, 0.47, 0.47], rust: 0.47 + 0.1 * Math.sin(Math.floor((x + 9) / 0.66) * 7.1), k: 0.92 + 0.1 * Math.sin(Math.floor((x + 9) / 0.66) * 3.7), ledge: 9 });
      }
      for (const r of [0, 2]) for (let i = 0; i < n; i++) { const q = base + r * (n + 1) + i, w = q + n + 1; m > 0 ? P.i.push(q, w, q + 1, q + 1, w, w + 1) : P.i.push(q, q + 1, w, q + 1, w + 1, w); }
      k.box("metal", 0, ry + 0.012 - 0.07 * sa, m * 0.075, 5.16, 0.006, 0.17, { rx: m * an, tint: GREY, rust: 0.45, bevel: 0.001 });
    }
    for (const m of [-1, 1]) { k.box(W, 2.46 * m, 2.66, 0, 0.022, 0.16, 2.2, { tint: t() }); k.box(W, 2.46 * m, 2.84, 0, 0.022, 0.16, 1.1, { tint: t() }); }
    k.box(W, 0, 2.17, 1.34, 1.66, 0.42, 0.045, { tint: [0.6, 0.5, 0.42], bevel: 0.01 });
    maps.label = { kind: "wood", map: nameBoard(name) };
    k.sheet("label", V(0, 2.17, 1.3645), V(0, 0, 1), 1.55, 0.33);
    for (const x of [-0.72, 0.72]) k.bolt(V(x, 2.17, 1.366), V(0, 0, 1), 0.016);
  }
  k.done(scene, list, maps);
}

// Trailhead: round-rail fence and the big name board.
export function trailhead(St, ground, scene, list, x, z) {
  const k = new Kit(St, ground), W = "wood";
  for (const u of [-1, 1]) {
    let p = null;
    for (let h = 0; h < 5; h++) {
      const b = u * (2.3 + 3.25 * h), g = x + b * 0.84, m = z + b * 0.54, f = V(g, ground(g, m) + 0.53, m), o = { tint: [0.84, 0.78, 0.7], rings: 1 };
      k.tube(W, V(g, f.y - 0.95, m), V(g, f.y + 0.1, m), 0.075, 0.07, 12, o);
      if (p) k.tube(W, p, f, 0.052, 0.046, 12, { ...o, rings: 3 });
      p = f;
    }
  }
  const s = x + 3.45, o = z + 1.82, l = ground(s, o);
  k.at(s, l, o, 0.14);
  for (const u of [-1.12, 1.12]) { k.box(W, u, 0.62, 0, 0.14, 2.3, 0.14, { bevel: 0.012, tint: [0.8, 0.72, 0.63] }); k.box(W, u, 1.79, 0, 0.17, 0.035, 0.17, { tint: [0.9, 0.85, 0.8] }); }
  for (const y of [1.15, 1.36, 1.57]) k.box(W, 0, y, 0.095, 2.84, 0.205, 0.05, { tint: [0.6, 0.5, 0.42], bevel: 0.008 });
  for (const u of [-1.12, 1.12]) for (const y of [1.15, 1.57]) k.bolt(V(u, y, 0.12), V(0, 0, 1), 0.018);
  k.sheet("label", V(0, 1.36, 0.1225), V(0, 0, 1), 2.7, 0.575);
  k.done(scene, list, { label: { kind: "wood", map: nameBoard("Buffalo Creek Wetland") } });
}
