// The animals: meshes and skins are baked from CC0 photographs by tools/wildlife (see NOTES.md).
// A mesh is posed with a short chain of bones on the GPU; every vertex follows two of them.
import * as ye from "three";
import { SHADOW, LIGHT } from "./light.js";

let St, At, tex, head, bytes, qi;
const geos = {};
const { sin, cos, PI, max, min, floor } = Math;
const ease = (x) => x * x * (3 - 2 * x), clamp = (x, a = 0, b = 1) => max(a, min(b, x));

// hand over the packed meshes (wildlife.bin), textures and uniforms
export function wildlifeInit(o) {
  ({ St, scene: At, tex, decoder: qi } = o);
  bytes = o.bytes;
  const n = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n)));
  bytes = bytes.subarray(4 + n);
}

function geometry(name) {
  if (geos[name]) return geos[name];
  const h = head[name], n = h.n, raw = new Uint8Array(n * 20), idx = new Uint32Array(h.k);
  qi.decodeVertexBuffer(raw, n, 20, bytes.subarray(h.v[0], h.v[0] + h.v[1]));
  qi.decodeIndexBuffer(new Uint8Array(idx.buffer), h.k, 4, bytes.subarray(h.i[0], h.i[0] + h.i[1]));
  const s16 = new Int16Array(raw.buffer), u16 = new Uint16Array(raw.buffer);
  const P = new Int16Array(n * 3), N = new Int8Array(n * 3), U = new Uint16Array(n * 2), B = new Uint8Array(n * 4), C = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = i * 10, b = i * 20;
    P[i * 3] = s16[a]; P[i * 3 + 1] = s16[a + 1]; P[i * 3 + 2] = s16[a + 2];
    let x = (raw[b + 6] << 24 >> 24) / 127, y = (raw[b + 7] << 24 >> 24) / 127, z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(q)) * (y < 0 ? -1 : 1); }
    const l = 127 / Math.hypot(x, y, z); N[i * 3] = x * l; N[i * 3 + 1] = y * l; N[i * 3 + 2] = z * l;
    U[i * 2] = u16[a + 4]; U[i * 2 + 1] = u16[a + 5];
    for (let k = 0; k < 4; k++) { B[i * 4 + k] = raw[b + 12 + k]; C[i * 4 + k] = raw[b + 16 + k]; }
  }
  const g = new ye.BufferGeometry();
  g.setIndex(new ye.BufferAttribute(n < 65536 ? new Uint16Array(idx) : idx, 1));
  g.setAttribute("position", new ye.BufferAttribute(P, 3, true));
  g.setAttribute("normal", new ye.BufferAttribute(N, 3, true));
  g.setAttribute("uv", new ye.BufferAttribute(U, 2, true));
  g.setAttribute("bone", new ye.BufferAttribute(B, 4));
  g.setAttribute("tint", new ye.BufferAttribute(C, 4, true));
  g.boundingSphere = new ye.Sphere(new ye.Vector3(0, 0.4 * h.size, 0), h.size * 1.6);
  g.userData = { near: h.near, far: h.k - h.near };
  g.setDrawRange(0, h.near);
  return (geos[name] = g);
}

const VERT = (n) => `
attribute vec4 bone,tint;uniform mat4 bones[${n}];uniform float size;
varying vec3 wp,wn,vRel;varying vec2 vUv2;varying vec4 vTint;varying float kind;
void main(){
 mat4 A=bones[int(bone.x+.5)],B=bones[int(bone.y+.5)];float w=bone.z/255.;
 vec4 p=vec4(position*size,1.);
 vec3 q=mix((A*p).xyz,(B*p).xyz,w),n=mix(mat3(A)*normal,mat3(B)*normal,w);
 wp=(modelMatrix*vec4(q,1.)).xyz;vRel=wp-cameraPosition;wn=mat3(modelMatrix)*n;
 vUv2=uv;vTint=vec4(tint.rgb*tint.rgb,tint.a);kind=bone.w/255.;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;

// kind: 0 loose tuft, .15 feather or fur, .4 skin, .6 horn, 1 eye
const FRAG = SHADOW + LIGHT + `
varying vec3 wn,vRel;varying vec2 vUv2;varying vec4 vTint;varying float kind;
uniform sampler2D map;uniform vec2 texel;uniform float bump,wet,lid,legs,lift,shell;
float hgt(vec2 u){return lum(texture2D(map,u).rgb)-lum(texture2D(map,u,3.).rgb);}
void main(){
 vec4 t=texture2D(map,vUv2),loose=texture2D(map,vUv2,-1.7);
 if(kind<.08)t=vec4(loose.rgb,loose.a*.75); // loose feathers stay filaments instead of filling up to a tile
 float a=t.a*(1.+.35*clamp(log2(max(length(dFdx(vUv2)/texel),length(dFdy(vUv2)/texel))+.001),0.,4.)*step(.08,kind));
 if(t.a<.06||!(a>mix(.16,.4,mirroring)))discard;
 vec3 V=normalize(cameraPosition-wp),N=normalize(wn);
 if(dot(N,V)<-.02&&(kind<.08||bump==0.))N=-N;
 vec3 alb=lin(t.rgb)*vTint.rgb;
 float foot=max(length(dFdx(vUv2)/texel),length(dFdy(vUv2)/texel)); // texels per pixel
 float ao=vTint.a,eye=smoothstep(.8,.95,kind),skin=smoothstep(.22,.38,kind)*(1.-eye),tuft=1.-smoothstep(.04,.1,kind);
 // a carapace is olive brown; the scan's sky glare on its top does not belong in the skin colour
 alb=mix(alb,min(alb,vec3(.13,.112,.075)*(.55+1.1*lum(alb)/.2)),shell*smoothstep(.1,.3,lum(alb)));
 // wading legs: dusty olive grey, paler at the joints, not the black of the photograph's shadow
 float leg=skin*(1.-smoothstep(.40,.50,wp.y-water))*legs;
 alb=mix(alb,mix(vec3(.115,.112,.085),vec3(.30,.27,.20),smoothstep(.02,.16,lum(alb))),leg*.85);
 ao=mix(ao,max(ao,.8),leg);
 if(lid>.5){alb=mix(alb,vec3(.16,.15,.14),eye);eye=0.;} // blink
 // relief from the fine tones of the photograph
 if(tuft<.5&&eye<.5){
  vec3 px=dFdx(vRel),py=dFdy(vRel);vec2 ux=dFdx(vUv2),uy=dFdy(vUv2);
  float h=hgt(vUv2),hx=hgt(vUv2+ux)-h,hy=hgt(vUv2+uy)-h;
  vec3 r1=cross(py,N),r2=cross(N,px);float det=dot(px,r1);
  vec3 g=(hx*r1+hy*r2)*sign(det)*bump*smoothstep(.25,.9,foot)*(1.-smoothstep(1.,3.,foot));
  N=normalize(abs(det)*N-clamp(g,-abs(det),abs(det)));
 }
 float sh=sunshade(wp+normalize(wn)*.006);
 float damp=wet*(1.-smoothstep(.01,.07,wp.y-water));
 alb*=1.-.35*damp;
 float rough=mix(mix(mix(.78,.5,skin),.3,smoothstep(.45,.6,kind)),.08,eye);
 rough=mix(rough,.22,damp*.8);
 vec3 c;
 if(tuft>.5)c=leafSurf(alb,N,V,ao,sh,.5);
 else{
  c=surf(alb,N,V,rough,ao,sh);
  float rim=pow(1.-max(dot(N,V),0.),3.);
  c+=(1.-skin)*(1.-eye)*rim*ao*(alb*.5+.02)*(skyLight(N)+sunColor*sh*.25*pow(max(dot(-V,sun),0.),2.));
  // the clear surface of the eye mirrors sky and bank
  vec3 R=reflect(-V,N);
  c+=eye*skyLod(vec3(R.x,max(R.y,.02),R.z),2.)*.07*smoothstep(.1,.5,R.y);
 }
 // under trees much of the blue sky is replaced by light off grass and mud
 vec3 amb=skyLight(N);
 c+=ao*alb*(mix(amb,lum(amb)*vec3(1.06,1.,.90),.65)*1.3-amb);
 // the sunlit bar and the bright water throw light up under a bird or turtle that stands against the sun
 c+=ao*alb*(1.-eye)*(sunColor*.16+.10)*vec3(1.03,1.,.93)*(.75-.35*N.y)*(1.-.5*max(dot(N,sun),0.))*lift;
 gl_FragColor=vec4(haze(c),clamp(a*1.25,0.,1.));
}`;

let white;
const plain = () => { if (!white) { white = new ye.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = !0; } return white; };
function material(name, bones, o = {}) {
  const map = tex["a_" + name] || plain(), im = map.image, N = bones.length;
  map.wrapS = map.wrapT = ye.ClampToEdgeWrapping; map.anisotropy = 8;
  const uniforms = { ...St, bones: { value: bones }, map: { value: map }, size: { value: head[name].size }, texel: { value: new ye.Vector2(1 / im.width, 1 / im.height) }, bump: { value: o.bump ?? 0.004 }, wet: { value: o.wet ?? 1 }, legs: { value: o.legs ?? 0 }, lift: { value: o.lift ?? 0 }, shell: { value: o.shell ?? 0 }, lid: { value: 0 } };
  const m = new ye.ShaderMaterial({ uniforms, side: ye.DoubleSide, alphaToCoverage: !0, vertexShader: VERT(N), fragmentShader: FRAG });
  m.userData.depth = new ye.ShaderMaterial({ uniforms, side: ye.DoubleSide, colorWrite: !1, vertexShader: VERT(N), fragmentShader: "varying vec2 vUv2;uniform sampler2D map;void main(){if(texture2D(map,vUv2).a<.4)discard;gl_FragColor=vec4(1.);}" });
  return m;
}

// ---- posing: each joint turns about its pivot, carried by the one before it
const M1 = new ye.Matrix4(), M2 = new ye.Matrix4(), E1 = new ye.Euler();
function joint(out, parent, p, rx, ry, rz, dx = 0, dy = 0) {
  E1.set(rx, ry, rz, "YZX");
  M1.makeTranslation(p[0] + dx, p[1] + dy, p[2]).multiply(M2.makeRotationFromEuler(E1)).multiply(M2.makeTranslation(-p[0], -p[1], -p[2]));
  out.multiplyMatrices(parent, M1);
}
// repeatable random numbers from an integer
const rnd = (n) => { const x = sin(n * 127.1 + 3.7) * 43758.5453; return x - floor(x); };
// a value that holds still, then moves to a new one: what a watching animal does with its head
function glance(t, every, quick, seed) {
  const k = floor(t / every), f = ((t / every) % 1) * every, d = every * 0.55 * rnd(k + seed * 7.3);
  const a = rnd(k - 1 + seed) * 2 - 1, b = rnd(k + seed) * 2 - 1;
  return a + (b - a) * ease(clamp((f - d) / quick));
}
const pulse = (t, every, len) => { const f = t % every; return f < len ? ease(sin((f / len) * PI)) : 0; };

const ACT = {
  heron(t, b, p) {
    const breathe = sin(t * 1.5), sway = sin(t * 0.31) * 0.5 + sin(t * 0.17 + 1);
    // now and then the neck rises to look around, then folds back to the hunting stoop
    const f = t % 41, up = ease(clamp((f - 14) / 2.8)) - ease(clamp((f - 29) / 3.4)), turn = glance(t, 7.3, 0.9, 2), nod = glance(t, 5.1, 0.5, 9);
    joint(b[1], b[0], p[0], 0.008 * sway, 0.012 * sway, 0.006 * breathe - 0.03 * up);
    joint(b[2], b[1], p[1], 0, 0.05 * turn, 0.20 * up + 0.004 * breathe);
    joint(b[3], b[2], p[2], 0, 0.08 * turn, 0.27 * up);
    joint(b[4], b[3], p[3], 0, 0.1 * turn, -0.10 * up);
    joint(b[5], b[4], p[4], 0.04 * turn, 0.16 * turn, -0.17 * up + 0.03 * nod);
    joint(b[6], b[5], p[5], 0.05 * turn, 0.22 * turn, 0.16 * up + 0.07 * nod);
  },
  kingfisher(t, b, p) {
    const turn = glance(t, 3.7, 0.22, 3), nod = glance(t, 2.9, 0.18, 8), bob = pulse(t + 2, 6.1, 0.42) + pulse(t + 0.6, 17.3, 0.5), flick = pulse(t + 1.4, 6.1, 0.3);
    joint(b[2], b[0], p[1], 0, 0.03 * turn, 0.05 * bob + 0.006 * sin(t * 2.6));
    joint(b[1], b[2], p[0], 0, 0, -0.26 * flick - 0.02 * sin(t * 2.6));
    joint(b[3], b[2], p[2], 0.05 * nod, 0.75 * turn, 0.10 * nod - 0.05 * bob, 0, 0.006 * bob);
  },
  turtle(t, b, p) {
    const out = ease(clamp(glance(t, 11, 2.4, 4) * 0.8 + 0.5)), turn = glance(t, 8.3, 1.3, 6), gulp = sin(t * 2.1) * (sin(t * 0.37) > 0.2 ? 1 : 0.2);
    joint(b[1], b[0], p[0], 0, 0, 0.004 * sin(t * 0.9));
    joint(b[2], b[1], p[1], 0, 0.10 * turn, 0.10 - 0.16 * out, -0.012 * (1 - out), -0.004 * (1 - out));
    joint(b[3], b[2], p[2], 0, 0.22 * turn, 0.14 * out + 0.008 * gulp);
    joint(b[4], b[3], p[3], 0.06 * turn, 0.30 * turn, -0.05 * out - 0.06 * glance(t, 6.1, 0.8, 2));
  },
  deer(t, b, p) {
    // head up and listening, with long still spells
    joint(b[1], b[0], p[0], 0, 0, 0.003 * sin(t * 1.9));
    joint(b[2], b[1], p[1], 0, 0.5 * glance(t, 9.7, 0.7, 4), 0.10 * glance(t, 12.3, 1.1, 7) - 0.04);
  },
  vulture(t, b, p) {
    // wings held in a shallow V, rocking; a few slow beats now and then
    const beat = pulse(t, 23, 2.6) * sin(t * 7.2) * 0.38, d = 0.20 + 0.035 * sin(t * 1.7);
    joint(b[1], b[0], p[0], -d - beat, 0, 0);
    joint(b[2], b[0], p[1], d + beat, 0, 0);
  },
};

export function animal(name) {
  const h = head[name], bones = Array.from({ length: h.pivots.length + 1 }, () => new ye.Matrix4());
  const g = new ye.Group(), m = new ye.Mesh(geometry(name), material(name, bones, OPT[name]));
  g.name = name; g.add(m);
  g.userData.animate = (t, eye) => {
    ACT[name](t, bones, h.pivots);
    m.material.uniforms.lid.value = (t + 3) % 4.7 < 0.13 && rnd(floor((t + 3) / 4.7)) > 0.2 ? 1 : 0;
    if (!eye) return;
    // beyond arm's reach of detail the loose feathers and most triangles are dropped
    const r = m.geometry.userData, far = r.far && eye.position.distanceToSquared(g.position) * eye.fov * eye.fov > FAR2;
    m.geometry.setDrawRange(far ? r.near : 0, far ? r.far : r.near);
  };
  g.userData.animate(0);
  return g;
}
const FAR2 = (26 * 65) ** 2; // 26 m at the normal lens
const OPT = { heron: { bump: 0.004, legs: 1, lift: 1 }, kingfisher: { bump: 0.0015, wet: 0, lift: 0.5 }, turtle: { bump: 0.0022, lift: 0.9, shell: 1 }, deer: { bump: 0, wet: 0 }, vulture: { bump: 0, wet: 0 } };

// ---- fish: shoals in the pools, seen from above through brown-green water
const FISH_V = `
attribute vec4 bone;attribute vec2 beat;uniform float level,size;
varying vec2 st;varying vec3 wn,wp;
void main(){
 float flex=bone.z/255.;vec3 p=position*size;
 p.x+=sin(beat.x-5.*flex)*(.012+.095*flex*flex)*beat.y*size*1.1;
 vec4 w=instanceMatrix*vec4(p,1.);
 wp=w.xyz;wn=mat3(instanceMatrix)*normal;st=uv;
 mat4 PV=projectionMatrix*viewMatrix;gl_Position=cameraPosition.y<level?vec4(2.,2.,2.,1.):PV*w;
 // depth of the spot on the surface where it shows, so the sheet does not hide it but logs and stones do
 float u=clamp((cameraPosition.y-level-.004)/max(cameraPosition.y-w.y,.01),0.,1.);vec4 s=PV*vec4(mix(cameraPosition,w.xyz,u),1.);
 if(cameraPosition.y>=level)gl_Position.z=s.z/s.w*gl_Position.w;
}`;
const FISH_F = SHADOW + LIGHT + `
uniform sampler2D map;uniform float level;varying vec2 st;varying vec3 wn;
void main(){
 vec4 t=texture2D(map,st);if(t.a<.45)discard;
 vec3 N=normalize(wn)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-wp);
 // dark backs, pale sides: from above little but a moving shade
 vec3 a=lin(t.rgb)*mix(1.,.38,smoothstep(.0,.75,N.y));
 float sh=sunshade(wp)*.75,down=(level-wp.y)*(1.+1./max(V.y,.3));
 // rippled light from the surface
 float web=sin(wp.x*31.+time*1.3+sin(wp.z*17.-time))*sin(wp.z*27.-time*1.1+sin(wp.x*19.));
 vec3 c=surf(a,N,V,.42,1.,sh*(1.+.45*web));
 c=mix(vec3(.060,.062,.030)*(.35+.65*sh),c*1.35,exp(-down*vec3(1.6,1.35,2.5)));
 float F=.02+.98*pow(1.-max(V.y,0.),5.); // what the surface mirrors instead
 gl_FragColor=vec4(haze(c),exp(-down*1.9)*(1.-F)*(1.-F)*.85*smoothstep(13.,5.,distance(cameraPosition,wp))*smoothstep(.45,.7,t.a));
}`;
const POOLS = [925.8, 43, 95, 166, 265, 342, 425, 505, 596, 683, 734, 805, 874, 981, 1036, 1092, 1147, 1195, 1261, 1316, 1396, 1465, 1516, 1597, 1650, 1715];

// Fish, deer and vultures. along(t) gives creek coordinates, ground(x,z) the terrain height.
// Returns the per-frame update(time, water level, camera).
export function wildGame({ along, ground, lake, cell }) {
  const level = { value: 0 }, o3 = new ye.Object3D();
  const school = (name, n) => {
    const g = geometry(name), map = tex["a_" + name], phase = new ye.InstancedBufferAttribute(new Float32Array(2 * n), 2);
    phase.setUsage(ye.DynamicDrawUsage); g.setAttribute("beat", phase);
    const m = new ye.ShaderMaterial({ uniforms: { ...St, level, map: { value: map }, size: { value: head[name].size } }, side: ye.DoubleSide, transparent: !0, vertexShader: FISH_V, fragmentShader: FISH_F });
    m.userData.skip = !0; // no shadow pass: they are under water and would shade the bed twice
    const batch = new ye.InstancedMesh(g, m, n);
    batch.frustumCulled = !1; batch.renderOrder = 1; batch.count = 0; batch.instanceMatrix.setUsage(ye.DynamicDrawUsage); At.add(batch);
    return { batch, phase, n };
  };
  const big = school("sunfish", 12), small = school("minnow", 42);
  const pools = POOLS.map((t, i) => {
    const [x, z] = along(t), [a, b] = along(t + 1), d = Math.atan2(b - z, a - x);
    return { x, z, tx: cos(d), tz: sin(d), seed: i * 3.759, t: i * 2.83, flight: 0 };
  });
  const deer = [[619, 671, 2.3, 1], [625.5, 671.5, 0.4, 0.93], [612, 711, 5.2, 0.97]].map(([x, z, a, s]) => {
    const g = animal("deer"), y = ground(x * cell, z * cell);
    g.position.set(x * cell, y - 0.02, z * cell); g.rotation.y = a; g.scale.setScalar(s); g.visible = !1; At.add(g); return g;
  });
  const birds = [[0, 0, 34, 42, 0.17, 0], [22, -31, 44, 58, 0.13, 2.4], [-38, 20, 29, 50, 0.19, 4.4]].map((p) => { const g = animal("vulture"); g.traverse((m) => (m.frustumCulled = !1)); At.add(g); return { g, p }; });
  let last = -1;
  return function (t, y, cam) {
    const eye = cam.position, dt = last < 0 ? 0 : clamp(t - last, 0, 0.14);
    last = t; level.value = y; big.batch.count = small.batch.count = 0;
    if (eye.y - y < 13)
      for (const R of pools) {
        const H = (eye.x - R.x) ** 2 + (eye.z - R.z) ** 2;
        if (H > 361) continue;
        R.flight += (max(0, 1 - H / 6) - R.flight) * (1 - Math.exp(-4 * dt)); R.t += dt * (1 + R.flight * 2.8);
        for (let k = 0; k < 11; k++) {
          const F = k >= 3, B = F ? small : big;
          if (B.batch.count >= B.n || (F && H > 121)) continue;
          const i = B.batch.count++, Q = R.seed + k * 2.42, J = R.t * (F ? 0.54 : 0.31 + 0.036 * k) + R.seed + (F ? 0.06 * k : k * 2.8),
            u = F ? 1.1 + 0.4 * cos(Q) + 0.54 * sin(J) : -0.15 + 0.53 * k + 0.58 * sin(J), v = F ? 0.07 + 0.27 * sin(Q) + 0.73 * sin(J + 0.64) : 0.12 + 0.2 * k + 0.69 * cos(J + 0.91),
            du = (F ? 0.54 : 0.58) * cos(J), dv = F ? 0.73 * cos(J + 0.64) : -0.69 * sin(J + 0.91), w = sin(R.t * 1.14 + Q);
          o3.position.set(R.x + R.tx * u - R.tz * v, y - (F ? 0.067 : 0.139 + 0.018 * k) + w * 0.015, R.z + R.tz * u + R.tx * v);
          o3.rotation.set(0.066 * w, Math.atan2(-(R.tx * du - R.tz * dv), -(R.tz * du + R.tx * dv)), 0.11 * sin(J + Q), "YXZ");
          o3.scale.setScalar((F ? 1.79 : 1.98) + 0.21 * cos(Q)); o3.updateMatrix();
          B.batch.setMatrixAt(i, o3.matrix); B.phase.setXY(i, R.t * (F ? 16 : 8.7) + Q + 0.67 * w, 0.7 + 0.46 * R.flight);
        }
      }
    for (const { batch, phase } of [big, small]) if ((batch.visible = batch.count > 0)) { batch.instanceMatrix.needsUpdate = !0; phase.needsUpdate = !0; }
    for (let i = 0; i < deer.length; i++) {
      const g = deer[i], d = eye.distanceToSquared(g.position);
      // they have slipped into the trees before anyone gets near, and leave when the basin floods
      g.visible = d > 900 && d < 48400 && g.position.y > y && !lake();
      if (g.visible) g.userData.animate(t + i * 31, cam);
    }
    for (const { g, p } of birds) {
      const a = t * p[4] + p[5], cx = 682 * cell + p[0], cz = 668 * cell + p[1];
      g.visible = St.far.value > 0.5;
      g.position.set(cx + cos(a) * p[2], 8 + p[3] + 4 * sin(a * 0.37 + p[5]), cz + sin(a) * p[2]);
      g.rotation.set(-0.30 - 0.06 * sin(t * 0.9 + p[5]), -a - PI / 2, 0, "YXZ");
      if (g.visible) g.userData.animate(t + p[5] * 9);
    }
  };
}
