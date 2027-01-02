// Lichens. ROSETTES paints shield lichen on any bark (shader only); makeLichen() builds the golden-eye lichen seen on
// January 1, 2027, standing among shield and strap lichen on leaning limbs beside the trail.
import * as ye from "three";
import { SHADOW, LIGHT } from "./light.js";
import { rng } from "./grow.js";

// u: metres along the bark, load: 0..1. rgb colour, a cover. Needs h1() and vn().
export const ROSETTES = `
vec4 rosettes(vec2 u,float load){
 vec4 o=vec4(.28,.32,.28,0.);
 float fw=max(length(dFdx(u)),length(dFdy(u)));
 if(load<.02)return o;
 float n=vn(u*310.)-.5+(vn(u*1100.)-.5)*.7*smoothstep(.0009,.0002,fw),n2=vn(u*90.+3.)-.5,mean=min(.8,load*.55);
 for(int k=0;k<2;k++){
  float c=k==0?.062:.021,d=1.-smoothstep(.16,.42,fw/c),cov=0.;
  if(d>0.){
   vec2 p=u/c+float(k)*17.3,i=floor(p),s=step(.5,p-i)-1.;
   for(int j=0;j<4;j++){
    vec2 q=i+s+vec2(j&1,j>>1);float r=h1(q+3.7),r2=h1(q*1.7+11.);
    if(r>load*1.25)continue;
    vec2 e=p-q-.5-(vec2(r2,fract(r2*37.))-.5)*.5;float l=length(e),a=atan(e.y,e.x);
    vec2 w=e/max(l,1e-3);float z=fract(r2*91.);
    float R=(.12+.42*z*z)*(.75+.65*load)*(1.+.8*(vn(w*2.1+r*90.)-.5)+.5*(vn(w*6.+r2*70.)-.5)+n*.30+n2*.5);
    float in1=R-l,v=smoothstep(0.,.03+fw/c,in1)*smoothstep(-.3,-.1,n2*.6+(vn(p*3.1+r*9.)-.5)+.25*l/R);
    // grey-green lobes, worn and darker in the middle, a thin shadow under the rim
    vec3 col=mix(vec3(.215,.27,.225),vec3(.345,.385,.335),smoothstep(-.4,.4,n+n2+.5*(vn(vec2(a*4.,l*6.)+r*30.)-.5)))*(.74+.42*r2);
    col=mix(col,vec3(.19,.20,.165),smoothstep(.55,1.,1.-l/R)*.55*step(.4,fract(r2*53.)));
    col*=mix(.62,1.,smoothstep(0.,.09,in1));
    o.rgb=mix(o.rgb,col,v);cov=max(cov,v);
   }
  }
  o.a=max(o.a,mix(mean*(k==0?.75:.5),cov,d));
 }
 return o;
}`;


const { sin, cos, PI, min, max, abs, pow, sqrt, floor } = Math, TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t, mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// sRGB, read off the photograph
const GOLD = { base: [0.40, 0.39, 0.31], low: [0.46, 0.44, 0.28], mid: [0.53, 0.46, 0.24], tip: [0.69, 0.52, 0.25], rim: [0.72, 0.55, 0.27], disc: [0.84, 0.4, 0.13], under: [0.49, 0.45, 0.25] };
const SHIELD = { pale: [0.64, 0.71, 0.66], green: [0.42, 0.55, 0.46], grey: [0.55, 0.61, 0.57], worn: [0.5, 0.47, 0.41] }, STRAP = [0.68, 0.72, 0.6];
const LIMB = 0.046; // limb radius the clusters are modelled on, metres

// lite: 0 within arm's reach, 1 to 7 m, 2 beyond. One cluster lying on a limb along x: shield lichen all round, tufts of golden-eye on top, strap lichen beside them.
function cluster(seed, lite) {
  const R = rng(seed), r2 = (a, b) => a + (b - a) * R(), P = [], C = [], A = [], I = [];
  const v = (x, y, z, c, ao, kind, thin) => (P.push(x, y, z), C.push(c[0] * 255, c[1] * 255, c[2] * 255, 255), A.push(ao * 255, kind * 255, thin * 255, 255), P.length / 3 - 1);
  const nrm = (d) => { const l = 1 / (Math.hypot(d[0], d[1], d[2]) || 1); return [d[0] * l, d[1] * l, d[2] * l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const on = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
  const turn = (d, k) => nrm([d[0] + (R() - 0.5) * k, d[1] + (R() - 0.5) * k, d[2] + (R() - 0.5) * k]);
  // round branchlet through points
  const rod = (pts, rad, n, col, ao) => {
    let u = nrm(cross(nrm([pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]]), [0.31, 0.2, 0.93])), at = 0;
    pts.forEach((p, i) => {
      const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], t = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), w = nrm(cross(t, u));
      u = cross(w, t);
      const k0 = P.length / 3;
      for (let k = 0; k < n; k++) { const g = (k / n) * TAU, c = cos(g) * rad[i], s = sin(g) * rad[i] * 0.72; v(p[0] + u[0] * c + w[0] * s, p[1] + u[1] * c + w[1] * s, p[2] + u[2] * c + w[2] * s, col[i], ao[i], 0, 0.5); }
      if (i) for (let k = 0; k < n; k++) { const q = (k + 1) % n; I.push(at + k, at + q, k0 + k, k0 + k, at + q, k0 + q); }
      at = k0;
    });
  };
  const spine = (p, d, L, r, c) => { // one hair of the fringe
    const s = nrm(cross(d, [0.4, 0.7, 0.6])), w = cross(d, s), e = on(p, d, L), a = v(p[0] + s[0] * r, p[1] + s[1] * r, p[2] + s[2] * r, c, 0.95, 0, 0.6);
    v(p[0] - s[0] * r * 0.5 + w[0] * r * 0.87, p[1] - s[1] * r * 0.5 + w[1] * r * 0.87, p[2] - s[2] * r * 0.5 + w[2] * r * 0.87, c, 0.95, 0, 0.6);
    v(p[0] - s[0] * r * 0.5 - w[0] * r * 0.87, p[1] - s[1] * r * 0.5 - w[1] * r * 0.87, p[2] - s[2] * r * 0.5 - w[2] * r * 0.87, c, 0.95, 0, 0.6);
    v(e[0], e[1], e[2], mixc(c, [0.5, 0.3, 0.12], 0.3), 1, 0, 0.7);
    I.push(a, a + 1, a + 3, a + 1, a + 2, a + 3, a + 2, a, a + 3);
  };
  // the eye: a shallow cup with a golden rim and an orange disc
  const eye = (p, d, q) => {
    const s = nrm(cross(d, [0.2, 0.3, 0.93])), w = cross(d, s), n = lite ? 5 : 9, tone = r2(0.88, 1.08), dc = mixc(GOLD.disc, [0.76, 0.35, 0.17], R()).map((x) => x * tone), wob = R() * 6, oval = r2(0.86, 1);
    const rings = [[0.3, -0.42, GOLD.under, 0.7], [0.72, -0.24, GOLD.under, 0.75], [1, 0, GOLD.rim, 1], [0.96, 0.15, GOLD.rim, 1], [0.87, 0.07, GOLD.rim, 0.95], [0.84, 0.03, dc, 0.9], [0.3, -0.02, dc, 1]];
    let at = -1;
    for (const [rr, h, c, ao] of lite ? [rings[2], rings[5]] : [rings[0], rings[2], rings[3], rings[4], rings[5]]) {
      const k0 = P.length / 3;
      for (let k = 0; k < n; k++) { const g = (k / n) * TAU, e = q * rr * (1 + 0.07 * sin(g * 2 + wob) + 0.04 * sin(g * 5 + wob * 2)), a = cos(g) * e, b = sin(g) * e * oval; v(p[0] + s[0] * a + w[0] * b + d[0] * h * q, p[1] + s[1] * a + w[1] * b + d[1] * h * q, p[2] + s[2] * a + w[2] * b + d[2] * h * q, c, ao, c === dc ? 0.5 : 0, 0.3); }
      if (at >= 0) for (let k = 0; k < n; k++) { const z = (k + 1) % n; I.push(at + k, at + z, k0 + k, k0 + k, at + z, k0 + z); }
      at = k0;
    }
    const m = v(p[0], p[1], p[2], dc, 1, 0.5, 0.3);
    for (let k = 0; k < n; k++) I.push(at + k, at + ((k + 1) % n), m);
    if (!lite && R() < 0.5) for (let k = 0; k < 5; k++) { const g = R() * TAU, o = nrm([s[0] * cos(g) + w[0] * sin(g) + d[0] * 0.3, s[1] * cos(g) + w[1] * sin(g) + d[1] * 0.3, s[2] * cos(g) + w[2] * sin(g) + d[2] * 0.3]); spine(on(p, o, q * 0.92), o, q * r2(0.4, 1.1), 0.00018, GOLD.tip); }
  };
  // a tuft: flattened branchlets forking four or five times, thick and grey below, golden and fringed above
  const tuft = (p0, up, H, stems) => {
    const s = nrm(cross(up, [0.9, 0.1, 0.4])), w = cross(up, s), fat = lite > 1 ? 3.4 : lite ? 2.5 : 1, tone = (h, k) => { const c = h < 0.3 ? mixc(GOLD.base, GOLD.low, h / 0.3) : h < 0.65 ? mixc(GOLD.low, GOLD.mid, (h - 0.3) / 0.35) : mixc(GOLD.mid, GOLD.tip, min(1, (h - 0.65) / 0.35)); return c.map((x) => x * k); };
    const grow = (p, d, L, r, deep, k) => {
      const q = on(p, d, L * 0.5), d2 = turn([d[0] + up[0] * 0.16, d[1] + up[1] * 0.16, d[2] + up[2] * 0.16], deep < 3 ? 1.05 : 0.7), e = on(q, d2, L * 0.5);
      const at = (x) => min(1, Math.hypot(x[0] - p0[0], x[1] - p0[1], x[2] - p0[2]) / H), h0 = at(p), h1 = at(q), h2 = at(e), last = deep === 0;
      rod([p, q, e], [r * fat, r * 0.86 * fat, r * (last ? 0.5 : 0.84) * fat], lite || deep < 2 ? 3 : 4, [tone(h0, k), tone(h1, k), tone(h2, k)], [0.3 + 0.7 * h0, 0.3 + 0.7 * h1, 0.34 + 0.66 * h2]);
      if (!lite) for (let i = 0, n = deep < 2 ? 4 : deep < 3 ? 2 : 1; i < n; i++) { const o = turn(d2, 1.9); spine(on(R() < 0.5 ? q : e, o, r * 0.4), o, r2(0.0012, 0.004), 0.00019, tone(min(1, h2 + 0.12), k * 1.04)); }
      if (last) {
        if (R() < 0.42) eye(e, turn([d2[0] + up[0] * 0.5, d2[1] + up[1] * 0.5, d2[2] + up[2] * 0.5], 1.1), H * mix(0.018, 0.056, pow(R(), 1.5)) * (lite > 1 ? 2.6 : lite ? 1.75 : 1));
        else if (!lite) for (let i = 0; i < 3; i++) { const o = turn(d2, 1.5); spine(e, o, r2(0.0012, 0.003), 0.00024, GOLD.tip.map((x) => x * k)); }
        return;
      }
      if (deep < 3 && R() < 0.2) eye(on(e, d2, 0.0006), turn([d2[0] + up[0], d2[1] + up[1], d2[2] + up[2]], 0.9), H * r2(0.026, 0.052) * (lite ? 1.7 : 1));
      const a = turn(cross(d2, up), 1.2), f = r2(0.42, 0.75);
      for (const g of [f, -f * r2(0.7, 1.2)]) grow(e, nrm([d2[0] + a[0] * g, d2[1] + a[1] * g, d2[2] + a[2] * g]), L * r2(0.6, 0.95), r * 0.8, deep - 1, k * r2(0.95, 1.06));
    };
    // the old grey tangle it stands in
    for (let i = 0; i < (lite > 1 ? 0 : lite ? 3 : 11); i++) { const g = R() * TAU, b = [s[0] * cos(g) + w[0] * sin(g), s[1] * cos(g) + w[1] * sin(g), s[2] * cos(g) + w[2] * sin(g)], p = on(p0, b, H * 0.1 * R()), d = nrm([b[0] + up[0] * r2(0.1, 1), b[1] + up[1] * r2(0.1, 1), b[2] + up[2] * r2(0.1, 1)]), e = on(p, d, H * r2(0.1, 0.2)), c = GOLD.base.map((x) => x * r2(0.6, 0.95)); rod([p, e, on(e, turn(d, 1.6), H * r2(0.08, 0.16))], [H * 0.014 * fat, H * 0.011 * fat, H * 0.005 * fat], lite ? 3 : 4, [c, c, mixc(c, GOLD.low, 0.6)], [0.3, 0.45, 0.6]); }
    for (let i = 0; i < stems; i++) {
      const g = i * 2.4 + R(), q = pow((i + 0.4) / stems, 0.62) * 1.32, c = cos(q), b = sin(q), d = [up[0] * c + (s[0] * cos(g) + w[0] * sin(g)) * b, up[1] * c + (s[1] * cos(g) + w[1] * sin(g)) * b, up[2] * c + (s[2] * cos(g) + w[2] * sin(g)) * b];
      grow(on(on(p0, d, 0.001), up, -0.002), nrm(d), H * r2(0.2, 0.33) * (1.08 - 0.25 * q), H * 0.0155 + 0.00012, (lite > 1 ? 1 : lite ? 2 : 3) + (q < 1.05 && i % 2 && H > 0.03 ? 1 : 0) - (H < 0.03 ? 1 : 0), r2(0.86, 1.06));
    }
  };
  // point on the limb: x along it, g round it (0 = top), h above the bark
  const skin = (x, g, h) => [x, cos(g) * (LIMB * 1.05 + h), sin(g) * (LIMB * 1.05 + h)];
  // leaf-like lobes of shield lichen: fans with scalloped, lifted rims
  const lobe = (x, g, a, L, lift) => {
    const nr = lite ? 1 : 3, na = lite ? 5 : 32, sc = 3 + Math.floor(R() * 3), ph = R() * 6, r = L * 0.55, wid = r2(0.8, 1.2), c0 = mixc(mixc(SHIELD.green, SHIELD.grey, R()), SHIELD.worn, R() < 0.14 ? 0.7 : 0), c1 = mixc(SHIELD.pale, SHIELD.grey, R() * 0.5), k = r2(0.84, 1.06);
    const put = (t, q, c, ao) => {
      const e = r * t * (1 + t * (0.12 * sin(q * 3 + ph) + (lite ? 0 : 0.24 * (Math.sqrt(abs(sin(q * sc * 0.5 + ph))) - 0.75) * t + 0.08 * sin(q * 5 + ph * 2.3)) + 0.03 * (R() - 0.5))), fw = L * 0.4 + cos(q) * e, ac = sin(q) * e * wid, out = max(0, cos(q * 0.7));
      const p = skin(x + cos(a) * fw - sin(a) * ac, g + (sin(a) * fw + cos(a) * ac) / LIMB, lift[0] * (0.5 + 0.5 * out) + 0.0009 * sin(q * 4 + ph) * t + (lite ? 0 : 0.0011 * (0.5 - abs(sin(q * sc * 0.5 + ph))) * t * t) + lift[1] * t * t * out * (0.6 + 0.4 * sin(q * 3 + ph)));
      return v(p[0], p[1], p[2], c.map((z) => z * k), ao, 1, 0.25);
    };
    const mid = put(0, 0, c0, 0.34);
    for (let i = 1; i <= nr; i++) for (let j = 0; j < na; j++) {
      const t = i / nr, q = (j / na) * TAU - PI, e = put(t, q, mixc(c0, c1, t * t * t), 0.34 + 0.66 * t), n = (j + 1) % na, b = mid + 1 + (i - 1) * na;
      if (i === 1) I.push(mid, b + n, b + j); else I.push(b - na + j, b - na + n, b + j, b - na + n, b + n, b + j);
    }
  };
  const ros = Array.from({ length: 9 }, (_, i) => [(i / 8 - 0.5) * 0.32 + r2(-0.02, 0.02), r2(-1.9, 1.9), r2(0.03, 0.055)]);
  ros.forEach(([x, g, S], z) => { for (let i = 0, n = lite > 1 ? 4 : lite ? 9 : 52; i < n; i++) { const a = i * 2.4 + R() * 0.5, d = S * sqrt((i + 0.5) / n); lobe(x + cos(a) * d * 0.75, g + (sin(a) * d * 0.75) / LIMB, a + r2(-0.5, 0.5), r2(0.0062, 0.0135) * (lite > 1 ? 2.6 : lite ? 1.7 : 1), [0.0006 + 0.0011 * R() + z * 0.0002 + (1 - i / n) * 0.0012, R() < 0.3 ? r2(0.003, 0.008) : r2(0.0005, 0.003)]); } });
  // strap lichen: stiff pale ribbons, forked at the end
  const strap = (p, d, L, wd) => {
    const s = nrm(cross(d, turn([0.2, 0.3, 0.9], 1.5))), c = STRAP.map((x) => x * r2(0.9, 1.06)), run = (p, d, L, w0, w1, n) => {
      let at = -1;
      for (let i = 0; i <= n; i++) {
        const t = i / n, w = mix(w0, w1, t) * (1 + 0.16 * sin(t * 9 + w0 * 9e3)), f = cross(d, s), m = on(on(p, d, L * t), f, L * 0.22 * t * t), k0 = P.length / 3;
        for (const u of [-1, 0, 1]) { const q = on(on(m, s, u * w), f, abs(u) * w * 0.35); v(q[0], q[1], q[2], u ? c : c.map((x) => x * 0.9), 0.5 + 0.5 * t, 0.25, 0.7); }
        if (at >= 0) for (const k of [0, 1]) I.push(at + k, at + k + 1, k0 + k, k0 + k, at + k + 1, k0 + k + 1);
        at = k0;
      }
      return on(on(p, d, L), cross(d, s), L * 0.22);
    };
    const e = run(p, d, L * 0.6, wd * 0.6, wd, lite ? 1 : 4);
    for (const k of [-1, 1]) run(on(e, s, k * wd * 0.45), nrm(on(d, s, k * r2(0.2, 0.6))), L * r2(0.3, 0.55), wd * 0.55, wd * 0.24, lite ? 1 : 4);
  };
  for (let k = lite > 1 ? 4 : 0; k < 4; k++) { const x = r2(-0.15, 0.15), g = r2(-1.1, 1.1); for (let i = 0, n = lite ? 4 : 8; i < n; i++) { const p = skin(x + r2(-0.007, 0.007), g + r2(-0.15, 0.15), -0.001), o = nrm([0, cos(g), sin(g)]); strap(p, turn(o, 1.3), r2(0.012, 0.027), r2(0.0017, 0.0031)); } }
  // the gold: one big tuft, two middling, a few seedlings
  const spots = [[r2(-0.015, 0.015), r2(-0.35, 0.35), 0.064, 22], [r2(0.055, 0.075), r2(-0.7, 0.5), 0.05, 13], [r2(-0.085, -0.06), r2(-0.4, 0.8), 0.044, 10]];
  for (let k = 0; k < 4; k++) spots.push([r2(-0.15, 0.15), r2(-1.5, 1.5), r2(0.012, 0.022), 5]);
  for (const [x, g, H, n] of spots) tuft(skin(x, g, 0), nrm([r2(-0.2, 0.2), cos(g) + 0.25, sin(g)]), H, lite ? Math.ceil(n * (lite > 1 ? 0.35 : 0.6)) : n);
  const o = new ye.BufferGeometry();
  o.setAttribute("position", new ye.BufferAttribute(Float32Array.from(P), 3)); o.setAttribute("tone", new ye.BufferAttribute(Uint8Array.from(C, (x) => max(0, min(255, x))), 4, true)); o.setAttribute("aux", new ye.BufferAttribute(Uint8Array.from(A), 4, true));
  o.setIndex(I); o.computeVertexNormals();
  return o;
}

const VS = `
attribute vec4 tone,aux;varying vec3 wp,n,c,q;varying vec3 k;
void main(){wp=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;c=tone.rgb;k=aux.xyz;q=position;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
const FS = SHADOW + LIGHT + `
varying vec3 n,c,q;varying vec3 k;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);
 return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z);}
void main(){
 vec3 V=cameraPosition-wp;float dist=length(V);V/=dist;
 vec3 N=normalize(n);float back=dot(N,V)<0.?1.:0.;if(back>.5)N=-N;
 vec3 a=lin(c);
 float shield=smoothstep(.7,.9,k.y),near=1.-smoothstep(.5,1.6,dist);
 float g=n3(q*420.);
 a*=.68+.44*mix(.5,g,near);
 if(shield>.5){
  // tiny white pores, dark spots, black-brown underside
  if(near>0.){vec3 p=q*760.,i=floor(p);float r=h3(i+5.),d=length(p-i-.5-.3*(vec3(h3(i+1.),h3(i+2.),h3(i+3.))-.5));
   a=mix(a,vec3(.62,.66,.62),near*.6*step(.4,r)*smoothstep(.1+.3*fract(r*13.),0.,d-.05));
   // creases between the folds of the lobe
   a*=mix(1.,.80+.24*smoothstep(.0,.16,abs(n3(q*330.+3.)-.5))+.14*(n3(q*1300.)-.5),near);
   a*=1.-near*.55*step(.93,n3(q*260.+7.));}
  a=mix(lum(a)*vec3(.99,1.,.95),a,.62);
  a=mix(a,mix(vec3(.20,.27,.215),a,.45),smoothstep(.45,.75,n3(q*95.))*.5);
  a=mix(a,vec3(.05,.04,.032),back*.85);
 }
 float sh=sunshade(wp+N*.012+sun*.02),ao=k.x;
 vec3 s=mix(surf(a,N,V,.72,ao,sh),leafSurf(a,N,V,ao,sh,k.z),.35+.4*k.z);
 // light finding its way through the tuft
 s+=a*sunColor*sh*.10*ao;
 gl_FragColor=vec4(haze(s),1.);
}`;

// where the limbs stand: foot (metres), direction it leans, points [along, up], radii, clusters [place along the limb 0..1, end for end, size, turn]
const LIMBS = [
  { at: 866, off: 2.1, lean: [0.2, 1], p: [[0, -0.3], [0.28, 0.35], [0.8, 0.86], [1.5, 1.2], [2.3, 1.46], [3.2, 1.9], [4.2, 2.65], [5, 3.5]], r: [0.085, 0.07, 0.06, 0.05, 0.041, 0.032, 0.02, 0.007], on: [[0.4, 0, 1, 0], [0.49, 1, 0.9, 0.3], [0.29, 1, 1, -0.5], [0.6, 0, 0.75, 0.5]], side: 7 },
  { xz: [1125.9, 1027.1], lean: [0.62, -0.79], p: [[0, -0.15], [0.35, 0.3], [0.9, 0.55], [1.6, 0.7], [2.4, 1.0], [3.3, 1.6]], r: [0.06, 0.052, 0.046, 0.038, 0.026, 0.008], on: [[0.42, 1, 1, 0.1], [0.55, 0, 0.8, -0.3]], side: 6 },
  { xz: [948.9, 1003.1], lean: [-0.25, 0.97], p: [[0, -0.2], [0.2, 0.4], [0.6, 0.95], [1.2, 1.3], [1.9, 1.55], [2.8, 2.1], [3.6, 3]], r: [0.07, 0.06, 0.052, 0.044, 0.034, 0.022, 0.007], on: [[0.45, 0, 0.95, 0.2], [0.56, 1, 0.75, -0.4]], side: 6 },
];

export function makeLichen({ St, scene, Trees, ground, trail }) {
  const m = new ye.ShaderMaterial({ uniforms: St, side: ye.DoubleSide, vertexShader: VS, fragmentShader: FS });
  m.userData.skip = true;
  const geo = [null, cluster(41, 1), cluster(41, 2)], fine = [], spots = [], limbs = [];
  for (const b of LIMBS) {
    let x, z, [lx, lz] = b.lean;
    if (b.xz) [x, z] = b.xz;
    else { // beside the trail, leaning along it: lean = [away from the trail, along it]
      const p = trail[b.at], q = trail[b.at + 6], l = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l;
      const ox = tz, oz = -tx, s = ox * St.sun.value.x + oz * St.sun.value.z > 0 ? -1 : 1; // the far side from the sun: whoever comes by on the trail sees it lit
      x = p[0] + ox * s * b.off; z = p[1] + oz * s * b.off; const [u, w] = [lx, lz]; lx = ox * s * u + tx * w; lz = oz * s * u + tz * w;
    }
    const l = Math.hypot(lx, lz); lx /= l; lz /= l;
    const y = ground(x, z), pts = b.p.map(([a, h], i) => [lx * a - lz * 0.07 * sin(i * 1.9), h, lz * a + lx * 0.07 * sin(i * 1.9)]), o = new ye.Vector3(x, y, z);
    limbs.push({ mesh: Trees.snag([{ pts, r: b.r, side: b.side, from: 0.66, len: 0.95 }], 9, o, 0.9275, true), x, z, d2: 2500 });
    const cv = new ye.CatmullRomCurve3(pts.map((p) => new ye.Vector3(...p).add(o))), T = new ye.Vector3(), U = new ye.Vector3(), S = new ye.Vector3();
    for (const [t, k, size, turn] of b.on) {
      const P = cv.getPoint(t), f = t * (b.r.length - 1), j = floor(f), R = mix(b.r[j], b.r[j + 1], f - j), q = (R / LIMB) * 1.05;
      T.copy(cv.getTangent(t)); S.crossVectors(T, U.set(0, 1, 0)).normalize(); U.crossVectors(S, T).normalize();
      const u = U.clone().multiplyScalar(cos(turn)).addScaledVector(S, sin(turn)), s = new ye.Vector3().crossVectors(T, u), lod = new ye.LOD();
      fine.push(new ye.Mesh(geo[1], m)); lod.addLevel(fine[fine.length - 1], 0); lod.addLevel(new ye.Mesh(geo[1], m), 1.7 / size); lod.addLevel(new ye.Mesh(geo[2], m), 7); lod.addLevel(new ye.Object3D(), 34);
      lod.matrixAutoUpdate = false; lod.matrix.makeBasis(T.clone().multiplyScalar(k ? -q : q), u.multiplyScalar(q), s.multiplyScalar(k ? -q : q)).setPosition(P);
      lod.updateMatrixWorld(true); scene.add(lod);
      s.normalize(); if (s.dot(St.sun.value) < 0) s.negate();
      spots.push({ p: P, side: s, up: u.normalize() });
    }
  }
  // the close model is made once the title is up, so the start does not wait for it
  setTimeout(() => { const g = cluster(41, 0); for (const f of fine) f.geometry = g; }, 300);
  return { spots, limbs };
}
