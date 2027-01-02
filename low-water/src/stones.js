// Loose things on the ground: scanned stones (creek cobbles, limestone blocks, riprap of the dam) and, close to the
// viewer, pebbles, curled dead leaves and twigs that are recycled as you walk.
import * as ye from "three";
import { SHADOW, LIGHT } from "./light.js";
import { groundY, looseAt, WET } from "./ground.js";
import INFO from "./stones.json";

const AE = 1.52;
let seed = 90210;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const pick = (a, b) => a + (b - a) * rnd();

const geos = {};
function geo(bin, model, lod) {
  return (geos[model + "_" + lod] ||= (() => {
    const [n, ni, p, t, i] = INFO[model].lods[lod], g = new ye.BufferGeometry(), at = bin.byteOffset;
    const cut = (T, o, c) => new T(bin.buffer.slice(at + o, at + o + c * T.BYTES_PER_ELEMENT));
    g.setAttribute("position", new ye.BufferAttribute(cut(Int16Array, p, n * 4), 4, true)); // 30000 = 1 m
    g.setAttribute("uv", new ye.BufferAttribute(cut(Uint16Array, t, n * 2), 2, true));
    g.setIndex(new ye.BufferAttribute(cut(Uint16Array, i, ni), 1));
    return g;
  })());
}

const SHADE = SHADOW + LIGHT + WET + `
uniform sampler2D low_st_alb,low_st_nrm,low_st_leaf;
`;
const stoneF = SHADE + `
varying vec2 st;varying vec3 tone;flat varying vec3 m0,m1,m2;
void main(){
 vec3 V=cameraPosition-wp;float dist=length(V);V/=dist;
 vec3 n=texture2D(low_st_nrm,st).rgb*2.-1.;float blunt=clamp(1.-length(n),0.,1.);
 vec3 N=normalize(m0*n.x+m1*n.y+m2*n.z);
 if(dot(N,V)<-.3)N=normalize(N+V*.3);
 vec3 al=lin(texture2D(low_st_alb,st).rgb);
 float g=lum(al),up=wp.y-tone.z;
 al=mix(al,g*vec3(1.13,1.,.8),clamp(tone.y,0.,1.))*tone.x;
 float low=1.-smoothstep(.0,.07,up+.02*sin(wp.x*31.)*sin(wp.z*27.));
 al=mix(al,vec3(.115,.088,.058),low*.6); // mud at the foot
 // silt dried on top and in the hollows, so no two neighbours share a tone
 float dust=sin(wp.x*9.+3.*sin(wp.z*7.))*sin(wp.z*11.+2.*sin(wp.x*5.))*.5+.5;
 al=mix(al,vec3(.20,.168,.122),.45*dust*smoothstep(.2,.9,N.y)*(1.-smoothstep(.1,.9,up*6.)*.5));
 float rough=.86;soak(al,rough,wp.y-water,0.);
 rough=max(rough,mix(.3,.62,smoothstep(2.,22.,dist))+blunt*.5); // what the pixel cannot resolve must not glitter
 float ao=mix(.4,1.,smoothstep(-.02,.12,up))*(.6+.4*smoothstep(-.6,.5,N.y));
 float sh=sunshade(wp+N*.02);
 vec3 c=surf(al,N,V,rough,ao,sh);
 gl_FragColor=vec4(haze(drown(c,V,sh)),1.);
}`;
// r brightness, g warm grey share, b ground height
const stoneV = `
varying vec2 st;varying vec3 wp,tone;flat varying vec3 m0,m1,m2;
void main(){
 mat3 M=mat3(instanceMatrix);vec3 k=vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2]));
 m0=M[0]/k.x;m1=M[1]/k.y;m2=M[2]/k.z;
 wp=(instanceMatrix*vec4(position*1.0922333,1.)).xyz;st=uv;tone=instanceColor;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;

const CELL = 10, R_FAR = 105;
const grid = new Map();
let batches = [], lastX = NaN, lastZ, lastA;
const o3 = new ye.Object3D(), qa = new ye.Quaternion(), up = new ye.Vector3(0, 1, 0), nv = new ye.Vector3();
const list = { m: [], c: [], k: [], s: [], x: [], z: [] };
// lie: 0 level, 1 follows the slope; sink: part of the height below ground
function put(model, x, z, size, sink, lie, bright, warm, squash = 1) {
  const y = groundY(x, z), e = 0.3, I = INFO[model];
  nv.set((y - groundY(x + e, z)) * lie, e, (y - groundY(x, z + e)) * lie).normalize();
  o3.quaternion.setFromUnitVectors(up, nv).multiply(qa.setFromEuler(new ye.Euler(pick(-0.22, 0.22), pick(0, 6.283), pick(-0.22, 0.22))));
  o3.scale.set(size * pick(0.85, 1.15), size * pick(0.85, 1.1) * squash, size * pick(0.85, 1.15));
  o3.position.set(x, y + I.h * size * squash * (0.5 - sink), z);
  o3.updateMatrix();
  const i = list.k.length, key = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  list.m.push(...o3.matrix.elements); list.c.push(bright, warm, y); list.k.push(model); list.s.push(size); list.x.push(x); list.z.push(z);
  grid.has(key) ? grid.get(key).push(i) : grid.set(key, [i]);
}
const models = (k) => INFO.map((s, i) => (s.kind === k ? i : -1)).filter((i) => i >= 0);

function placeStones(along, rt) {
  const creek = models("creek"), rip = models("rip"), lime = models("lime")[0], any = (a) => a[(rnd() * a.length) | 0];
  const tmp = [0, 0], T = (x, z) => rt[(Math.round(z / AE) * 1000 + Math.round(x / AE)) * 6 + 2] / 5 - 13;
  // cobbles sorted by the current: coarse patches with finer ones around them
  for (let n = 104; n < 1738; n += 0.55) {
    const side = rnd() < 0.5 ? -1 : 1, patch = 0.5 + 0.5 * Math.sin(n * 0.21 + side * 2) * Math.sin(n * 0.083);
    if (rnd() > 0.14 + patch * 0.72) continue;
    const [cx, cz] = along(n, side * pick(1.2, 6.2)), big = 0.055 + 0.1 * patch * rnd();
    for (let c = 0; c < 6; c++) {
      const a = pick(0, 6.283), r = Math.sqrt(rnd()) * 1.1, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, t = T(x, z);
      if (t > 5.5 || groundY(x, z) > 1.1 || rnd() > looseAt(x, z, groundY(x, z), tmp)[1] * 1.15 + (t < 0 ? 0.25 : 0.02)) continue;
      // mostly small, a few cobbles the size of a loaf; the big ones sit deep in the silt
      const s = Math.min(0.46, big * (0.5 + 0.5 * rnd()) * (1 - rnd() * 0.985) ** -0.5), rock = rnd();
      put(rnd() < 0.12 && s > 0.16 ? lime : any(creek), x, z, s * pick(0.8, 1.25), pick(0.22, 0.5) + Math.min(0.2, s * 0.6), 0.7, rock < 0.16 ? pick(0.3, 0.45) : rock > 0.9 ? pick(1, 1.25) : pick(0.5, 0.9), rock < 0.16 ? pick(0, 0.3) : pick(0.35, 1), pick(0.55, 1.05));
    }
  }
  // limestone blocks in the gully where the turtle photograph was taken: the lowest spots of a small area
  const low = Array.from({ length: 260 }, () => {
    const a = pick(0, 6.283), r = pick(0.5, 13), x = 774.5 * AE + Math.cos(a) * r, z = 678 * AE + Math.sin(a) * r;
    return [groundY(x, z) + pick(0, 0.35), x, z];
  }).sort((a, b) => a[0] - b[0]);
  for (let c = 0; c < 46; c++) put(c % 4 ? lime : any(rip), low[c][1], low[c][2], pick(0.25, 1) * (c % 3 ? 0.55 : 1), pick(0.3, 0.55), 0.6, pick(1.15, 1.6), 0.8, pick(0.8, 1.2));
  // riprap around the outlet basin: dark below, pale blocks above
  for (let n = 0; n < 7000; n++) {
    const d = (n & 1 ? -1 : 1) * (4.4 + 10.5 * rnd() ** 0.9), t = pick(4, 90);
    if (Math.abs(d) > 14.5 - t * 0.06 || rnd() < (t - 60) / 30) continue;
    const [x, z] = along(t, d), y = groundY(x, z), s = pick(0.3, 0.62) * (1 + 0.5 * rnd() ** 6), pale = y > 2.2 + 1.2 * Math.sin(t * 0.4);
    put(rnd() < 0.2 ? lime : any(rip), x, z, s * 1.25, pick(0.12, 0.38), 0.9, pale ? pick(1.2, 1.75) : pick(0.5, 0.95), pick(0.5, 1), pick(0.8, 1.15));
  }
  // dam face toward the lake
  const axis = (c) => Math.max(427.716 - 0.15536 * c, 624.5 - 0.976 * c) + 3.75 * Math.max(0, 1 - Math.abs(427.716 - 0.15536 * c - 624.5 + 0.976 * c) / 15) ** 2;
  for (let n = 0; n < 46000; n++) {
    const g = pick(130, 993), m = n % 11 ? 3.3 + 24.5 * rnd() ** 1.2 : 2.8 + 2 * rnd(), f = axis(g - 0.5) - axis(g + 0.5), v = m / Math.hypot(1, f), x = g * AE - v * f, z = axis(g) * AE - v;
    if (x / AE < 110 || groundY(x, z) < 15.5) continue;
    const y = groundY(x, z), s = pick(0.42, 1) * Math.min(1, 0.62 + (m - 3.3) * 0.3), lo = y < 16.7 + rnd() * 0.6;
    put(any(rip), x, z, s, pick(0.15, 0.4), 1, lo ? pick(1, 1.4) : pick(0.36, 0.78), lo ? 0.8 : rnd() < 0.25 ? 0.1 : 0.75, pick(0.7, 1));
  }
}

// Things kept in a square around the viewer; whatever falls off one side comes back on the other.
class Field {
  constructor(scene, geometry, material, n, size, place) {
    const g = new ye.InstancedBufferGeometry();
    g.index = geometry.index; for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]);
    this.base = Float32Array.from({ length: n * 2 }, rnd);
    this.seed = Float32Array.from({ length: n }, rnd);
    this.A = new Float32Array(n * 8).fill(1e9); // x y z size, ground normal x z, turn, seed
    this.a = new ye.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.b = new ye.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.a.setUsage(ye.DynamicDrawUsage); this.b.setUsage(ye.DynamicDrawUsage);
    g.setAttribute("spot", this.a); g.setAttribute("lay", this.b); g.instanceCount = 0;
    this.n = n; this.size = size; this.place = place; this.x = NaN;
    this.mesh = new ye.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.userData.ground = 1;
    scene.add(this.mesh);
  }
  update(cx, cz) {
    if (Math.abs(cx - this.x) < 0.5 && Math.abs(cz - this.z) < 0.5) return;
    this.x = cx; this.z = cz;
    const L = this.size, A = this.A, P = this.a.array, Q = this.b.array;
    let c = 0;
    for (let i = 0, k = 0; i < this.n; i++, k += 8) {
      const x = cx + wrap(this.base[i * 2] * L - cx, L), z = cz + wrap(this.base[i * 2 + 1] * L - cz, L);
      if (Math.abs(A[k] - x) > 0.01 || Math.abs(A[k + 2] - z) > 0.01) {
        const y = groundY(x, z), s = this.place(x, z, y, this.seed[i]);
        A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = s;
        if (s > 0) {
          const p = y - groundY(x + 0.08, z), q = y - groundY(x, z + 0.08), l = 1 / Math.hypot(p, 0.08, q);
          A[k + 4] = p * l; A[k + 5] = q * l; A[k + 6] = this.seed[i] * 97; A[k + 7] = this.seed[i];
        }
      }
      if (A[k + 3] > 0) { // pack the visible ones
        for (let e = 0; e < 4; e++) { P[c + e] = A[k + e]; Q[c + e] = A[k + 4 + e]; }
        c += 4;
      }
    }
    this.mesh.geometry.instanceCount = c / 4; this.mesh.visible = c > 0;
    for (const a of [this.a, this.b]) { a.clearUpdateRanges(); a.addUpdateRange(0, c); a.needsUpdate = true; }
    this.mesh.material.uniforms.mid.value.set(cx, cz);
  }
}
const wrap = (v, L) => v - L * Math.floor(v / L + 0.5);

const LAY = `
attribute vec4 spot,lay;uniform vec2 mid;uniform float reach,mirroring;
varying vec3 wp;
mat3 layOn(float tilt){
 vec3 n=vec3(lay.x,0.,lay.y);n.y=sqrt(max(0.,1.-dot(n,n)));
 n=normalize(n+tilt*vec3(sin(lay.z*7.),0.,cos(lay.z*5.)));
 vec3 t=normalize(vec3(cos(lay.z),0.,sin(lay.z))-n*(n.x*cos(lay.z)+n.z*sin(lay.z)));
 return mat3(t,n,cross(t,n));
}
float grow(){vec2 d=abs(spot.xz-mid);return spot.w*(1.-smoothstep(.82,1.,max(d.x,d.y)/reach))*(1.-step(.5,mirroring));}
`;
function leafGeometry(R) { // curled blade, R rows of two quads
  const pos = [], uv = [], nor = [], ix = [];
  const curl = 0.55, fold = 0.5;
  for (let r = 0; r <= R; r++) {
    const t = r / R, w = (R > 2 ? [0.1, 0.9, 0.86, 0.04] : [0.12, 1, 0.05])[r] * 0.47, a = (t - 0.45) * curl * 3.2;
    const px = Math.sin(a) / (curl * 3.2), py = (1 - Math.cos(a)) / (curl * 3.2), tx = Math.cos(a), ty = Math.sin(a);
    for (const s of [-1, 0, 1]) {
      const up = Math.abs(s) * w * 0.52 * fold * 1.25;
      pos.push(px - ty * up, py + tx * up, s * w * 0.5); uv.push(0.5 + s * w, t);
      const ny = 1, nz = -s * fold; const l = Math.hypot(ny, nz);
      nor.push((-ty * ny) / l, (tx * ny) / l, nz / l);
    }
    if (r < R) for (let c = 0; c < 2; c++) { const q = r * 3 + c; ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
  }
  const g = new ye.BufferGeometry();
  g.setAttribute("position", new ye.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new ye.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new ye.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return g;
}
function twigGeometry() {
  const pos = [], nor = [], uv = [], ix = [];
  const tube = (pts, r0) => {
    const b = pos.length / 3;
    pts.forEach((p, i) => {
      const t = i / (pts.length - 1), r = r0 * (1 - t * 0.75);
      for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283 + 0.5; pos.push(p[0], p[1] + Math.cos(a) * r, p[2] + Math.sin(a) * r); nor.push(0, Math.cos(a), Math.sin(a)); uv.push(k / 3, t); }
      if (i) for (let k = 0; k < 3; k++) { const q = b + (i - 1) * 3, n = (k + 1) % 3; ix.push(q + k, q + 3 + k, q + n, q + n, q + 3 + k, q + 3 + n); }
    });
  };
  tube([[-0.5, 0.01, 0], [-0.2, 0.03, 0.04], [0.12, 0.02, 0.01], [0.5, 0.06, 0.1]], 0.016);
  tube([[-0.08, 0.025, 0.03], [0.12, 0.05, -0.1], [0.3, 0.03, -0.2]], 0.009);
  tube([[0.18, 0.03, 0.03], [0.34, 0.08, 0.14]], 0.006);
  const g = new ye.BufferGeometry();
  g.setAttribute("position", new ye.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new ye.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new ye.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return g;
}

const fields = [];
function pair(St, size, vertexShader, fragmentShader, side) {
  const uniforms = { ...St, mid: { value: new ye.Vector2() }, reach: { value: size / 2 } };
  const m = new ye.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side });
  m.userData.depth = new ye.ShaderMaterial({ uniforms, vertexShader, side: ye.DoubleSide, colorWrite: false, fragmentShader: "void main(){gl_FragColor=vec4(1.);}" });
  return m;
}
const LEAF_V = LAY + `
varying vec3 n;varying vec2 st;varying vec3 info;
void main(){
 float s=grow(),q=lay.w*10.,curl=fract(lay.w*31.7);mat3 M=layOn(.55*(fract(lay.w*57.3)-.35));
 float flip=fract(lay.w*13.1)<.45?-1.:1.;
 vec3 p=position;p.y*=mix(.25,1.7,curl*curl);p.z*=mix(.8,1.1,fract(lay.w*7.7))*(1.-.35*curl*curl);p.y*=flip;if(flip<0.)p.y+=.1+.16*curl;
 wp=spot.xyz+M*(p*s)+vec3(0.,.004+.012*fract(lay.w*91.),0.);
 n=M*normalize(vec3(normal.x*curl,normal.y*flip,normal.z*mix(.5,1.2,curl)));
 st=vec2((uv.x+floor(mod(q*7.,5.)))/5.,(uv.y*.96+.02+floor(mod(q*3.,2.)))/2.);
 info=vec3(fract(lay.w*41.),fract(lay.w*23.),position.y*flip);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const LEAF_F = SHADE + `
varying vec3 n;varying vec2 st;varying vec3 info;
void main(){
 vec3 V=normalize(cameraPosition-wp),N=normalize(n);if(!gl_FrontFacing)N=N;if(dot(N,V)<0.)N=-N;
 vec3 al=lin(texture2D(low_st_leaf,st).rgb);float g=lum(al);
 vec3 tint=mix(vec3(1.15,.97,.82),vec3(1.06,.99,.95),info.x);
 al=mix(al,g*tint,.8)*mix(.3,.95,info.y*info.y*info.y);
 float rough=.7;soak(al,rough,wp.y-water,0.);
 float sh=sunshade(wp+N*.012),ao=.62+.38*clamp(N.y,0.,1.);
 vec3 c=leafSurf(al,N,V,ao,sh,.75);
 gl_FragColor=vec4(haze(drown(c,V,sh)),1.);
}`;
const TWIG_V = LAY + `
varying vec3 n;varying vec2 st;varying vec3 info;
void main(){float s=grow();mat3 M=layOn(.12);vec3 p=position;p.yz*=mix(.7,1.5,fract(lay.w*17.));p.z*=fract(lay.w*33.)*2.-.6;
 wp=spot.xyz+M*(p*s)+vec3(0.,.006,0.);n=M*normal;st=uv;info=vec3(fract(lay.w*41.),fract(lay.w*23.),0.);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
const TWIG_F = SHADE + `
varying vec3 n;varying vec2 st;varying vec3 info;
void main(){vec3 V=normalize(cameraPosition-wp),N=normalize(n);
 vec3 al=mix(vec3(.13,.105,.08),vec3(.34,.32,.285),info.x)*(.7+.5*fract(sin(floor(st.y*23.)*7.+info.y*90.)*41.));
 float rough=.85;soak(al,rough,wp.y-water,0.);float sh=sunshade(wp+N*.01);
 gl_FragColor=vec4(haze(drown(surf(al,N,V,rough,.8,sh),V,sh)),1.);}`;
const PEB_V = LAY + `
varying vec2 st;varying vec3 tone;flat varying vec3 m0,m1,m2;
void main(){mat3 M=layOn(.5);float s=grow();m0=M[0];m1=M[1];m2=M[2];
 wp=spot.xyz+M*(position*1.0922333*vec3(1.,.75,1.)*s)+vec3(0.,s*.08,0.);st=uv;
 tone=vec3(mix(.55,1.15,fract(lay.w*41.)),fract(lay.w*23.),spot.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;

export function buildStones(scene, St, { along, rt, bin }) {
  const mobile = matchMedia("(pointer:coarse)").matches, k = mobile ? 0.4 : 1;
  placeStones(along, rt);
  for (const key of ["m", "c", "s", "x", "z"]) list[key] = Float32Array.from(list[key]);
  list.k = Uint8Array.from(list.k);
  const mat = new ye.ShaderMaterial({ uniforms: St, vertexShader: stoneV, fragmentShader: stoneF });
  batches = INFO.map((_, m) => [0, 1, 2].map((l) => {
    const cap = INFO[m].kind === "rip" ? [120, 500, 1500][l] : [220, 700, 900][l];
    const b = new ye.InstancedMesh(geo(bin, m, l), mat, cap);
    b.instanceColor = new ye.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    b.instanceMatrix.setUsage(ye.DynamicDrawUsage); b.instanceColor.setUsage(ye.DynamicDrawUsage);
    b.frustumCulled = false; b.count = 0; b.userData.ground = 1;
    scene.add(b);
    return b;
  }));
  const t = [0, 0], twig = twigGeometry();
  const leafOn = (x, z, y, s) => (looseAt(x, z, y, t)[0] > ((s * 7.13) % 1) ? 0.036 + 0.05 * ((s * 31.7) % 1) ** 1.5 : 0);
  for (const [n, L, rows] of [[9000, 6, 3], [7000, 17, 2]]) fields.push(new Field(scene, leafGeometry(rows), pair(St, L, LEAF_V, LEAF_F, ye.DoubleSide), (n * k) | 0, L, leafOn));
  fields.push(new Field(scene, twig, pair(St, 15, TWIG_V, TWIG_F, ye.FrontSide), (1100 * k) | 0, 15, (x, z, y, s) => (looseAt(x, z, y, t)[0] > ((s * 7.13) % 1) ? 0.1 + 0.35 * ((s * 31.7) % 1) ** 2 : 0)));
  const peb = pair(St, 9, PEB_V, stoneF, ye.FrontSide);
  for (const m of models("creek")) fields.push(new Field(scene, geo(bin, m, 2), peb, (560 * k) | 0, 9, (x, z, y, s) => (y > -0.5 && looseAt(x, z, y, t)[1] > ((s * 7.13) % 1) ? 0.022 + 0.05 * ((s * 31.7) % 1) ** 3 : 0)));
}

export function updateStones(x, z, yaw, high) {
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  for (const f of fields) if (high) { f.mesh.visible = false; f.x = NaN; } else f.update(x + dx * f.size * 0.33, z + dz * f.size * 0.33);
  if (Math.hypot(x - lastX, z - lastZ) < 3 && Math.abs(yaw - lastA) < 0.3) return;
  lastX = x; lastZ = z; lastA = yaw;
  for (const b of batches) for (const l of b) l.count = 0;
  const c = Math.ceil(R_FAR / CELL), ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
  for (let j = -c; j <= c; j++) for (let i = -c; i <= c; i++) {
    const g = grid.get((ix + i) * 4096 + iz + j);
    if (!g) continue;
    for (const s of g) {
      const ex = list.x[s] - x, ez = list.z[s] - z, d = Math.hypot(ex, ez), size = list.s[s];
      if (d > 14 && ex * dx + ez * dz < d * 0.15) continue;
      const q = d / size; // distance in stone sizes
      if (q > 330 || d > R_FAR) continue;
      const b = batches[list.k[s]][q < 9 ? 0 : q < 26 ? 1 : 2];
      if (b.count >= b.instanceMatrix.count) continue;
      const n = b.count++, M = b.instanceMatrix.array, C = b.instanceColor.array;
      for (let a = 0, o = n * 16, w = s * 16; a < 16; a++) M[o + a] = list.m[w + a];
      C[n * 3] = list.c[s * 3]; C[n * 3 + 1] = list.c[s * 3 + 1]; C[n * 3 + 2] = list.c[s * 3 + 2];
    }
  }
  for (const r of batches) for (const b of r) {
    b.visible = b.count > 0;
    if (!b.count) continue;
    for (const [a, w] of [[b.instanceMatrix, 16], [b.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, b.count * w); a.needsUpdate = true; }
  }
}

// Top of the highest placed stone over this point, or -99.
export function stoneTop(x, z) {
  let top = -99;
  for (let i = Math.floor((x - 1.2) / CELL); i <= Math.floor((x + 1.2) / CELL); i++) for (let j = Math.floor((z - 1.2) / CELL); j <= Math.floor((z + 1.2) / CELL); j++) {
    const g = grid.get(i * 4096 + j);
    if (g) for (const s of g) {
      const r = list.s[s] * 0.62, q = ((list.x[s] - x) ** 2 + (list.z[s] - z) ** 2) / (r * r);
      if (q < 1) top = Math.max(top, list.m[s * 16 + 13] + INFO[list.k[s]].h * Math.hypot(list.m[s * 16 + 4], list.m[s * 16 + 5], list.m[s * 16 + 6]) * 0.55 * Math.sqrt(1 - q));
    }
  }
  return top;
}
