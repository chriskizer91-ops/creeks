// Dead wood from scans: drift logs, root wads, stumps and sticks on the ground (instanced), and the logs lying in the creek.
import * as ye from "three";
import { SHADOW, LIGHT } from "./light.js";
import index from "./wood.json";

const KIND = { driftlog: ["log", "snag"], rootwad: ["roots"], sticks: ["sticks"], stump: ["stump"] };
const NEAR = { log: [16, 75], snag: [18, 90], roots: [20, 100], stump: [14, 70], sticks: [60, 60] };

// the scans are dark forest wood; drift on a Texas creek is sun-bleached
const TINT = { log: [2.7, 2.5, 2.25], snag: [1.7, 1.64, 1.55], roots: [1.75, 1.6, 1.45], stump: [1.5, 1.42, 1.32], sticks: [1.6, 1.52, 1.42] };

// place = x,y,z,scale  turn = cos,sin of yaw, slope along the log, seed
const VS = `
#ifdef MANY
attribute vec4 place,turn;
#endif
#ifndef MANY
attribute vec2 grain;
#endif
varying vec3 wp,vN;varying vec2 vU,vG;varying float vSeed;varying vec3 vRel;
void main(){
 vec3 p=position,n=normal;
 #ifdef MANY
 vG=vec2(position.x,abs(atan(position.z,position.y))*.12)*place.w;
 float s=turn.z,c=sqrt(1.-s*s);
 p=vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z)*place.w;n=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z);
 p=vec3(turn.x*p.x+turn.y*p.z,p.y,turn.x*p.z-turn.y*p.x)+place.xyz;
 n=vec3(turn.x*n.x+turn.y*n.z,n.y,turn.x*n.z-turn.y*n.x);
 vSeed=turn.w;
 #else
 p=(modelMatrix*vec4(p,1.)).xyz;vSeed=.5;vG=grain;
 #endif
 wp=p;vRel=p-cameraPosition;vN=n;vU=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const FS = SHADOW + LIGHT + `
varying vec3 vN;varying vec2 vU,vG;varying float vSeed;varying vec3 vRel;uniform sampler2D map,nrm,low_s_wood;uniform vec3 tint;
// bump from a height difference: dh/dx, dh/dy on screen
vec3 push(vec3 N,float hx,float hy){vec3 p=dFdx(vRel),q=dFdy(vRel),r1=cross(q,N),r2=cross(N,p);float d=dot(p,r1);return normalize(abs(d)*N-sign(d)*(hx*r1+hy*r2));}
void main(){
 vec3 V=normalize(cameraPosition-wp),G=normalize(vN),N=G;
 if(!gl_FrontFacing)G=N=-N;
 vec3 a=tex3(map,vU);float l=lum(a);
 // old silver wood, browner where it is freshly washed out
 a=mix(vec3(l),a,mix(.45,.95,vSeed))*tint*mix(.85,1.15,fract(vSeed*7.));
 vec3 dp=dFdx(vRel),dq=dFdy(vRel);vec2 du=dFdx(vU),dv=dFdy(vU);
 vec3 b=cross(dq,G),t=cross(G,dp),T=b*du.x+t*dv.x,B=b*du.y+t*dv.y;
 float k=inversesqrt(max(dot(T,T),dot(B,B))+1e-20);vec2 g=texture2D(nrm,vU).xy*2.-1.;
 N=normalize(N+(T*g.x-B*g.y)*k);
 // the scan is soft at arm's length: fine weathered grain along the log takes over there
 float close=1.-smoothstep(3.,9.,distance(wp,cameraPosition));
 if(close>0.){
  vec2 u=vG.yx*vec2(1.,1.)*1.6,ux=dFdx(u),uy=dFdy(u);
  float g0=lum(textureGrad(low_s_wood,u,ux,uy).rgb),gx=lum(textureGrad(low_s_wood,u+ux,ux,uy).rgb)-g0,gy=lum(textureGrad(low_s_wood,u+uy,ux,uy).rgb)-g0;
  float gm=lum(textureLod(low_s_wood,u,6.).rgb);
  a*=mix(1.,clamp(pow(g0/gm,1.7),.35,1.7),close*.8);
  N=push(N,clamp(gx,-.2,.2)*.012*close,clamp(gy,-.2,.2)*.012*close);
 }
 float h=wp.y-water,wet=1.-smoothstep(.015,.07,h);
 // a pale tide line of silt, then dark wet wood and a green film under water
 a=mix(a,vec3(.30,.27,.215),.3*smoothstep(.3,.12,h)*(1.-wet));
 a*=mix(1.,.38,wet);a=mix(a,a*vec3(.72,.85,.5),smoothstep(0.,-.1,h)*.7);
 float ao=.62+.38*smoothstep(-.7,.5,G.y);
 vec3 c=surf(a,N,V,mix(.85,.32,wet),ao,sunshade(wp+G*.03)),am=skyLight(N);
 // under trees: less blue sky, more light off leaves, mud and water
 c+=ao*a*(lum(am)*vec3(1.12,1.,.84)*.75-am*.6+(sunColor*.11+.05)*vec3(1.05,1.,.9)*(.8-.4*N.y));
 gl_FragColor=vec4(haze(c),1.);
}`;

export function makeWood({ St, scene, tex, bytes, decoder, ground }) {
  const geos = {}, mats = {};
  // positions in metres, one geometry per range
  function load(name) {
    return (geos[name] ||= index[name].l.map(([n, o, c, m, oi, ci]) => {
      const v = new Uint8Array(n * 16), ix = new Uint32Array(m), s = index[name].s;
      decoder.decodeVertexBuffer(v, n, 16, bytes.subarray(o, o + c));
      decoder.decodeIndexBuffer(new Uint8Array(ix.buffer), m, 4, bytes.subarray(oi, oi + ci));
      const d = new DataView(v.buffer), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const q = i * 16;
        for (let k = 0; k < 3; k++) { P[i * 3 + k] = (d.getInt16(q + k * 2, true) / 32767) * s; N[i * 3 + k] = d.getInt8(q + 8 + k) / 127; }
        U[i * 2] = d.getUint16(q + 12, true) / 65535; U[i * 2 + 1] = d.getUint16(q + 14, true) / 65535;
      }
      return { P, N, U, I: new Uint16Array(ix) };
    }));
  }
  const mat = (name, many) => (mats[name + many] ||= (() => {
    const o = { uniforms: { ...St, map: { value: tex["w_" + name] }, nrm: { value: tex["w_" + name + "_n"] }, tint: { value: new ye.Vector3(...TINT[name]) } }, vertexShader: VS, defines: many ? { MANY: 1 } : {}, side: ye.DoubleSide };
    const m = new ye.ShaderMaterial({ ...o, fragmentShader: FS });
    if (many) m.userData.depth = new ye.ShaderMaterial({ ...o, fragmentShader: "void main(){gl_FragColor=vec4(1.);}", colorWrite: false });
    return m;
  })());
  const ball = new ye.Sphere(new ye.Vector3(), 1e6), fams = {}, items = [];
  const fam = (name) => (fams[name] ||= load(name).map((g) => {
    const cap = name === "sticks" ? 500 : 60, o = new ye.InstancedBufferGeometry(), A = (k, a, n) => o.setAttribute(k, new ye.BufferAttribute(a, n));
    A("position", g.P, 3); A("normal", g.N, 3); A("uv", g.U, 2); o.setIndex(new ye.BufferAttribute(g.I, 1));
    const a = new ye.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new ye.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    a.setUsage(ye.DynamicDrawUsage); b.setUsage(ye.DynamicDrawUsage);
    o.setAttribute("place", a); o.setAttribute("turn", b); o.boundingSphere = ball; o.instanceCount = 0;
    const m = new ye.Mesh(o, mat(name, true));
    m.frustumCulled = false; scene.add(m);
    return { m, o, a, b, cap, n: 0 };
  }));
  let count = 0, sticks = 0;
  return {
    add(kind, x, z, size, yaw, sink = 0.04) {
      if (kind === "sticks") { if (sticks++ % 4) return; size *= 0.55 + 0.3 * Math.sin(x * 9); }
      const set = KIND[kind], name = set[(count++ * 7) % set.length], b = index[name], s = size * (kind === "rootwad" ? 0.55 : kind === "driftlog" ? 0.95 : 0.9), L = b.max[0] * s * 0.7;
      const h1 = ground(x + Math.cos(yaw) * L, z - Math.sin(yaw) * L), h0 = ground(x - Math.cos(yaw) * L, z + Math.sin(yaw) * L);
      const slope = kind === "stump" ? 0 : Math.max(-0.6, Math.min(0.6, (h1 - h0) / (2 * L)));
      fam(name);
      items.push({ x, y: (kind === "stump" ? ground(x, z) : (h0 + h1) / 2) - sink * s, z, s, c: Math.cos(yaw), q: Math.sin(yaw), slope, seed: (Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1 * 0.5 + 0.5, name });
    },
    update(x, z, hidden) {
      for (const k in fams) for (const l of fams[k]) l.n = 0;
      for (const i of items) {
        const dx = i.x - x, dz = i.z - z, d2 = dx * dx + dz * dz, r = NEAR[i.name];
        if (d2 > r[1] * r[1] || (d2 > 500 && hidden(i.x, i.z))) continue;
        const l = fams[i.name][d2 < r[0] * r[0] ? 0 : 1];
        if (l.n >= l.cap) continue;
        l.a.setXYZW(l.n, i.x, i.y, i.z, i.s); l.b.setXYZW(l.n++, i.c, i.q, i.slope, i.seed);
      }
      for (const k in fams) for (const l of fams[k]) { l.o.instanceCount = l.n; l.m.visible = l.n > 0; l.a.needsUpdate = l.b.needsUpdate = true; }
    },
    // a log in the water from p to q; top = a point that has to lie exactly on its upper side
    log(p, q, name = "log", top = null, flip = false) {
      const g = load(name)[0], b = index[name], n = g.P.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), E = new Float32Array(n * 2);
      const dir = q.clone().sub(p), L = dir.length(), s = (L * 1.08) / (b.max[0] - b.min[0]), x0 = flip ? b.max[0] : b.min[0];
      dir.divideScalar(L);
      const side = new ye.Vector3(-dir.z, 0, dir.x).normalize(), up = side.clone().cross(dir).multiplyScalar(-1);
      if (up.y < 0) up.negate();
      const my = (b.min[1] + b.max[1]) / 2, mz = (b.min[2] + b.max[2]) / 2, f = flip ? -1 : 1;
      let hi = -1e9;
      for (let i = 0; i < n; i++) {
        const a = (g.P[i * 3] - x0) * f * s - L * 0.04, u = (g.P[i * 3 + 1] - my) * s, v = (g.P[i * 3 + 2] - mz) * f * s;
        const x = p.x + dir.x * a + up.x * u + side.x * v, y = p.y + dir.y * a + up.y * u + side.y * v, z = p.z + dir.z * a + up.z * u + side.z * v;
        P.set([x, y, z], i * 3);
        E[i * 2] = a; E[i * 2 + 1] = Math.abs(Math.atan2(v, u)) * 0.16;
        const na = g.N[i * 3] * f, nu = g.N[i * 3 + 1], nv = g.N[i * 3 + 2] * f;
        N.set([dir.x * na + up.x * nu + side.x * nv, dir.y * na + up.y * nu + side.y * nv, dir.z * na + up.z * nu + side.z * nv], i * 3);
        if (top && (x - top.x) ** 2 + (z - top.z) ** 2 < 0.0144) hi = Math.max(hi, y);
      }
      if (top && hi > -1e8) for (let i = 1; i < P.length; i += 3) P[i] += top.y - hi;
      const o = new ye.BufferGeometry();
      o.setAttribute("position", new ye.BufferAttribute(P, 3)); o.setAttribute("normal", new ye.BufferAttribute(N, 3)); o.setAttribute("uv", new ye.BufferAttribute(g.U, 2)); o.setAttribute("grain", new ye.BufferAttribute(E, 2)); o.setIndex(new ye.BufferAttribute(g.I, 1));
      const m = new ye.Mesh(o, mat(name, false));
      scene.add(m);
      return m;
    },
  };
}
