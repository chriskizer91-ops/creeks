/* Draws the stream table: the short reach of creek as a block cut out of the land, standing on a wooden table in late October light.
   Only looks. No game rules, no buttons, and it never changes the land: it reads the pictures the engine keeps on the graphics chip
   (sim.views()) and draws them. The contract is in docs/STREAM_TABLE.md:

     view = new Creek.BenchView(gl, run, {quality: 'auto' | 'low' | 'high'})     ask for the canvas with antialias and depth, no alpha
     view.setRun(run)  resize(cssW, cssH, dpr)  draw({time, dt, lens, brush, slice, line})  pick(px, py)  project(x, y)
     view.orbit(dx, dy)  pan(dx, dy)  zoom(factor, px, py)  fit()  setInsets({top, right, bottom, left})  dispose()

   How a frame is made:
     prep     the engine's one-number-per-square data becomes smooth pictures: height and slope, kinds of ground, plants, water.
              Water levels are carried a little way under the banks, so the shoreline is a smooth curve and not a staircase.
     light    how much open sky each spot sees (dark down in the channel, dark under trees); only when the land changed
     shadow   what the sun sees: land, trees, willows; only when the land changed or the camera moved a good way
     scene    table, cut sides, land, trees, willows, grass, stones, then the water over it, drawn see-through
   Now and then (about twice a second) heights and plants come back to the processor without waiting for them. Trees are placed from
   that, and pick() uses it.

   Drawing space: x = east, y = up, z = south (downstream), metres, the middle of the block at 0. Heights are stretched VEX times so that
   a 1.4 m bank reads from across the valley. Heights are kept as "above or below the valley floor", which small numbers do best. */
(function () {
  'use strict';
  const VEX = 2.5;                                                  // height stretch
  const TANH = Math.tan(15 * Math.PI / 180);                        // half the camera's view from top to bottom on a wide screen (an upright phone gets a wider one)
  const SUN = (() => { const v = [-0.74, 0.60, 0.34], l = Math.hypot(...v); return v.map((a) => a / l); })();      // late afternoon, from the west-southwest
  const PICS = ['gravel', 'chalk', 'shale', 'silt', 'soil', 'litter', 'grass', 'prairie', 'wood'];
  const MEAN = [[158, 150, 132], [214, 206, 184], [94, 96, 100], [160, 141, 108], [118, 90, 66], [116, 88, 48], [93, 86, 42], [124, 94, 49], [89, 59, 39]];
  // px = most picture dots per CSS dot; ss = prep dots per metre; shadow = size of the shadow map; tris = land triangles to aim for;
  // tuft = grass clumps across the window; every = land pictures renewed every n frames; shEvery = the same for shadows
  const QUALITY = {
    low:  { px: 1.65, maxPx: 1.25e6, ss: 1.5, shadow: 1024, taps: 4, tris: 110e3, tuft: 80, peb: 56, every: 2, shEvery: 12, trees: 450, shrubs: 900, far: 170, fine: 0 },
    high: { px: 2.0, maxPx: 3.4e6, ss: 2, shadow: 2048, taps: 8, tris: 300e3, tuft: 112, peb: 64, every: 1, shEvery: 4, trees: 600, shrubs: 2600, far: 420, fine: 1 }
  };

  // ------------------------------------------------------------------------------------------------ shaders
  const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow;\n';
  const FULL = HEAD + 'void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }';

  // two little repeating pictures of noise. A: clouds | cells | web of light | fine clouds.  B: slope of ripples x | y | height | foam
  const NOISE = HEAD + `
layout(location=0) out vec4 a; layout(location=1) out vec4 b;
float h1(ivec2 p, int m, int s){ p = ((p % m) + m) % m; uint n = uint(p.x + p.y*157 + s*7919); n = (n<<13u) ^ n; n = n*(n*n*15731u + 789221u) + 1376312589u; return float(n & 0x7fffffffu)/2147483647.; }
float vn(vec2 u, int m, int s){ vec2 q = u*float(m); ivec2 i = ivec2(floor(q)); vec2 f = fract(q); f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h1(i,m,s),h1(i+ivec2(1,0),m,s),f.x), mix(h1(i+ivec2(0,1),m,s),h1(i+ivec2(1,1),m,s),f.x), f.y); }
float fb(vec2 u, int m, int s){ return (vn(u,m,s)*.5 + vn(u,m*2,s+1)*.25 + vn(u,m*4,s+2)*.125 + vn(u,m*8,s+3)*.0625)/.9375; }
vec2 wo(vec2 u, int m, int s){ vec2 q = u*float(m); ivec2 i = ivec2(floor(q)); vec2 f = fract(q); float d1 = 9., d2 = 9.;
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ ivec2 k = i+ivec2(x,y); vec2 r = vec2(x,y)+vec2(h1(k,m,s),h1(k,m,s+9))-f; float d = dot(r,r); if (d<d1){ d2 = d1; d1 = d; } else if (d<d2) d2 = d; }
  return sqrt(vec2(d1,d2)); }
float rp(vec2 u){ return fb(u,8,40)*.75 + fb(u.yx+.37,14,60)*.35; }
void main(){ vec2 u = gl_FragCoord.xy/256.; vec2 w = wo(u + .02*(vec2(fb(u,6,70),fb(u,6,80))-.5),10,20), w2 = wo(u,22,90);
  a = vec4(fb(u,5,1), w.x, 1.-smoothstep(0.,.42,w.y-w.x), fb(u,24,11));
  float e = 1./256.; vec2 s = vec2(rp(u+vec2(e,0.))-rp(u-vec2(e,0.)), rp(u+vec2(0.,e))-rp(u-vec2(0.,e)))*9.;
  b = vec4(s*.5+.5, rp(u), clamp((1.-w2.x)*.62 + fb(u,12,33)*.62 - .12, 0., 1.)); }`;

  // --- calm: slanting banks are staircases in the squares. Averaging along the bank, never across it, takes the stairs out and keeps the edge.
  const CALM = HEAD + `
uniform sampler2D uT; uniform vec4 uN; uniform vec2 uFl; layout(location=0) out vec4 o; ivec2 mx;   // uN, uFl: as in the prep pass
float at(ivec2 p){ p = clamp(p, ivec2(0), mx); return texelFetch(uT,p,0).r - uFl.x + uFl.y*uN.w*(float(p.y)+.5); }
float mid(vec2 q){ vec2 i = floor(q), f = q-i; ivec2 p = ivec2(i); return mix(mix(at(p),at(p+ivec2(1,0)),f.x), mix(at(p+ivec2(0,1)),at(p+ivec2(1,1)),f.x), f.y); }
void main(){
  mx = ivec2(uN.xy)-1; ivec2 c = ivec2(gl_FragCoord.xy); float h = at(c), lo = h, hi = h; vec2 g = vec2(0.);
  for (int j=-2;j<=2;j++) for (int i=-2;i<=2;i++){ float z = at(c+ivec2(i,j)); vec2 d = vec2(i,j); g += d*z*exp(-dot(d,d)*.22); if (abs(i)<2 && abs(j)<2){ lo = min(lo,z); hi = max(hi,z); } }
  float k = smoothstep(.20,.60,(hi-lo)/uN.w); if (k <= 0. || dot(g,g) < 1e-8) { o = vec4(h); return; }
  vec2 t = normalize(vec2(-g.y,g.x)), q = vec2(c); float s = h*.24 + (mid(q+t)+mid(q-t))*.20 + (mid(q+t*2.)+mid(q-t*2.))*.12 + (mid(q+t*3.)+mid(q-t*3.))*.06;
  o = vec4(mix(h, s, k));
}`;

  // --- prep: from squares to smooth pictures
  const PREP = (() => {
    let calls = '';
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = 'xyzw'[i], b = 'xyzw'[j]; calls += `  one(i+ivec2(${i - 1},${j - 1}), hx.${a}*hy.${b}, sx.${a}*sy.${b}, vec2(dx.${a}*hy.${b}, hx.${a}*dy.${b}));\n`; }
    return HEAD + `
uniform sampler2D uT, uW, uG, uH, uI, uNz, uS;   // uS: the calmed heights
uniform vec4 uN;                       // cells across, cells down, cells per dot here, metres per cell
uniform vec2 uFl;                      // valley floor at the top edge (m), its fall per metre
uniform vec3 uPh; uniform float uLens; // stones: size, roughness squared, Shields number that moves them
layout(location=0) out vec4 o0;        // height above the valley floor | slope east | slope south | what the lens shows
layout(location=1) out vec4 o1;        // gravel | fresh mud | bare rock | how grown the plants are
layout(location=2) out vec4 o2;        // prairie | trees | willow | log and rock step (pasture is what is left)
layout(location=3) out vec4 o3;        // water depth (below 0 = how far the ground stands above the water) | mud in it | velocity
ivec2 mx; float fl(int y){ return uFl.x - uFl.y*uN.w*(float(y)+.5); }
float sh = 0., cov = 0., sw = 0., et = 0., mu = 0., wr = 0.; vec2 gr = vec2(0.), vl = vec2(0.);
void one(ivec2 p, float w, float s, vec2 d){
  p = clamp(p, ivec2(0), mx); float c = texelFetch(uS,p,0).r; vec4 a = texelFetch(uW,p,0);
  sh += w*c; gr += d*c; float k = s*smoothstep(.010,.030,a.r); if (k <= 0.) return;
  float q = k*(min(a.r,.35)+.01); float h = texelFetch(uT,p,0).r - fl(p.y); cov += k; sw += q; et += q*(h+a.r); wr += k*a.r; mu += k*a.g; vl += k*a.r*a.ba;
}
vec4 g_m = vec4(0.), g_c = vec4(0.); float g_w = 0., g_l = 0.;
void kind(ivec2 p, float w){
  p = clamp(p, ivec2(0), mx); if (w <= 0.) return; w *= w*w; vec4 t = texelFetch(uT,p,0); vec2 g = texelFetch(uG,p,0).rg; int c = int(t.b+.5); g_w += w;
  bool veg = c==1||c==2||c==3||c==6||c==7||c==9;
  g_m += w*vec4(smoothstep(.015,.09,g.r), smoothstep(.003,.030,g.g), 1.-smoothstep(.02,.10,t.r-t.g-g.r-g.g), veg ? t.a : 0.);
  g_c += w*vec4(c==2?1.:0., c==3?1.:0., c==6?1.:0., c==8?1.:0.);
}
float lens(ivec2 p){ p = clamp(p, ivec2(0), mx);
  if (uLens < 1.5) return texelFetch(uT,p,0).r - texelFetch(uI,p,0).r;
  vec4 h = texelFetch(uH,p,0); if (h.a < .04) return 0.; return min(uPh.y*dot(h.rg,h.rg)/(1.65*uPh.x*pow(h.a,.3333)*uPh.z), 12.); }
void main(){
  mx = ivec2(uN.xy)-1; vec2 g = gl_FragCoord.xy*uN.z, q = g-.5; ivec2 i = ivec2(floor(q)); vec2 f = fract(q), f2 = f*f, f3 = f2*f, e = 1.-f;
  // two ways to draw a curve through the squares, mixed: one smooth (no staircase on slanting banks), one crisp (a bank stays a bank)
  vec4 sx = vec4(e.x*e.x*e.x, 3.*f3.x-6.*f2.x+4., -3.*f3.x+3.*f2.x+3.*f.x+1., f3.x)/6., sy = vec4(e.y*e.y*e.y, 3.*f3.y-6.*f2.y+4., -3.*f3.y+3.*f2.y+3.*f.y+1., f3.y)/6.;
  vec4 cx = vec4(-f3.x+2.*f2.x-f.x, 3.*f3.x-5.*f2.x+2., -3.*f3.x+4.*f2.x+f.x, f3.x-f2.x)*.5, cy = vec4(-f3.y+2.*f2.y-f.y, 3.*f3.y-5.*f2.y+2., -3.*f3.y+4.*f2.y+f.y, f3.y-f2.y)*.5;
  vec4 dsx = vec4(-e.x*e.x, 3.*f2.x-4.*f.x, -3.*f2.x+2.*f.x+1., f2.x)*.5, dsy = vec4(-e.y*e.y, 3.*f2.y-4.*f.y, -3.*f2.y+2.*f.y+1., f2.y)*.5;
  vec4 dcx = vec4(-3.*f2.x+4.*f.x-1., 9.*f2.x-10.*f.x, -9.*f2.x+8.*f.x+1., 3.*f2.x-2.*f.x)*.5, dcy = vec4(-3.*f2.y+4.*f.y-1., 9.*f2.y-10.*f.y, -9.*f2.y+8.*f.y+1., 3.*f2.y-2.*f.y)*.5;
  const float K = .55; vec4 hx = mix(sx,cx,K), hy = mix(sy,cy,K), dx = mix(dsx,dcx,K), dy = mix(dsy,dcy,K);
${calls}
  float dep = -.6; if (sw > 1e-5) dep = clamp(et/sw - sh, -.6, 9.) - .16*(1.-smoothstep(.10,.55,cov));
  vec2 wv = vl/max(wr,1e-4); o3 = vec4(dep, wr > 1e-4 ? clamp(mu/wr,0.,.3) : 0., wv*smoothstep(0.,.05,wr));
  // the kind of ground: the four nearest squares vote, nudged by noise, so edges wander like real ones
  vec2 m = g*uN.w; vec3 n = texture(uNz, m*.047).rgb*.6 + texture(uNz, m.yx*.19+.3).arg*.4 - .5; vec2 k = clamp(f + n.xy*1.3, 0., 1.);
  kind(i,(1.-k.x)*(1.-k.y)); kind(i+ivec2(1,0),k.x*(1.-k.y)); kind(i+ivec2(0,1),(1.-k.x)*k.y); kind(i+ivec2(1,1),k.x*k.y);
  o1 = g_m/g_w; o2 = g_c/g_w;
  float l = mix(mix(lens(i),lens(i+ivec2(1,0)),f.x), mix(lens(i+ivec2(0,1)),lens(i+ivec2(1,1)),f.x), f.y);
  o0 = vec4(sh, gr/uN.w, l);
}`;
  })();

  // --- how much open sky each spot sees
  const SKYSEEN = (() => {
    let s = ''; for (let k = 0; k < 8; k++) { const a = (k + 0.3) * Math.PI / 4, c = Math.cos(a), n = Math.sin(a), r = k % 2 ? [1.6, 5, 15] : [2.6, 8, 24]; s += '  e = 0.;' + r.map((d) => `e = max(e, up(vec2(${(c * d).toFixed(3)},${(n * d).toFixed(3)}), ${d.toFixed(2)}));`).join('') + ' s += e/sqrt(1.+e*e);\n'; }
    return HEAD + `
uniform sampler2D uP0; uniform vec4 uMap; uniform vec2 uSz; out vec4 o; vec2 m; float h;
float up(vec2 d, float l){ return (textureLod(uP0,(m+d)*uMap.zw,0.).r - h)*${VEX.toFixed(2)}/l; }
void main(){ m = gl_FragCoord.xy/uSz*uMap.xy; h = textureLod(uP0,m*uMap.zw,0.).r; float e, s = 0.;
${s}  float ao = 1.-s/8.; o = vec4(ao*ao, 1., 1., 1.); }`;
  })();

  // the light, the marks and the finish that everything on the table shares
  const COMMON = `
uniform vec4 uMap;                     // width, length (m), and one over them
uniform vec4 uZ;                       // valley floor at the top edge, its fall per metre, the height drawn at y = 0, bottom of the block (drawn)
uniform vec3 uEye, uSun; uniform float uTime, uLens; uniform float uFar; uniform mat4 uVP, uSM; uniform vec2 uShI;   // uShI: size of a shadow dot, how far to stand off
uniform sampler2D uP0, uP1, uP2, uP3, uLT, uNz, uRp; uniform sampler2DShadow uSh; uniform sampler2DArray uGr;
const float VEX = ${VEX.toFixed(2)};
const vec3 SUNC = vec3(3.45,2.63,1.70), SKYC = vec3(.42,.60,1.02), HORC = vec3(.78,.74,.66), GNDC = vec3(.36,.27,.16);
float sat(float x){ return clamp(x,0.,1.); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hash2(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float floorY(float z){ return (uZ.x - uZ.y*(z+.5*uMap.y) - uZ.z)*VEX; }        // the valley floor in drawing space
vec2 uvOf(vec2 xz){ return xz*uMap.zw+.5; }
float sunAt(vec3 p, vec3 n){                                                      // 1 = in the sun, 0 = in shadow
  vec3 q = (uSM*vec4(p+n*uShI.y,1.)).xyz*.5+.5; if (q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.||q.z>=1.) return 1.; float r = uShI.x;
#if TAPS > 4
  float v = texture(uSh,q)*2. + texture(uSh,vec3(q.xy+vec2(1.6,.5)*r,q.z)) + texture(uSh,vec3(q.xy+vec2(-.5,1.6)*r,q.z)) + texture(uSh,vec3(q.xy+vec2(-1.6,-.5)*r,q.z)) + texture(uSh,vec3(q.xy+vec2(.5,-1.6)*r,q.z))
    + texture(uSh,vec3(q.xy+vec2(2.6,-1.5)*r,q.z))*.5 + texture(uSh,vec3(q.xy+vec2(1.5,2.6)*r,q.z))*.5 + texture(uSh,vec3(q.xy+vec2(-2.6,1.5)*r,q.z))*.5 + texture(uSh,vec3(q.xy+vec2(-1.5,-2.6)*r,q.z))*.5; return v/8.;
#elif TAPS > 1
  return (texture(uSh,vec3(q.xy+vec2(.9,.35)*r,q.z)) + texture(uSh,vec3(q.xy+vec2(-.35,.9)*r,q.z)) + texture(uSh,vec3(q.xy+vec2(-.9,-.35)*r,q.z)) + texture(uSh,vec3(q.xy+vec2(.35,-.9)*r,q.z)))*.25;
#else
  return texture(uSh,q);
#endif
}
vec3 sky(vec3 n, float ao){ return (mix(GNDC, mix(HORC,SKYC,sat(n.y)), sat(n.y*.5+.5))*ao + GNDC*.35*(1.-ao))*.92; }
vec3 finish(vec3 c, vec3 p){                                                      // a breath of warm haze far off, then to screen colours
  float l = length(p-uEye); c = mix(c, vec3(.62,.55,.46), .20*(1.-exp(-max(l/uFar-.95,0.)*1.1)));
  c *= .76; c = clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); float g = dot(c,vec3(.25,.62,.13)); c = max(mix(vec3(g),c,1.05),0.);
  return pow(c, vec3(1./2.2)); }
`;
  // the brush ring, the cross-section line and the task line: ribbons laid over the land and the water, always the same few dots wide
  const LINE_VS = HEAD + `
uniform vec4 uMap, uZ, uR; uniform vec3 uKd; uniform vec2 uPx; uniform mat4 uVP; uniform sampler2D uP0, uP3; out float vS, vA;    // uR: x, z, radius, half length | uKd: 0 ring 1 across 2 down a cut side, steps, half width in dots | uPx: size of the picture
float top(vec2 p){ vec2 m = p+.5*uMap.xy, u = m*uMap.zw; return (uZ.x - uZ.y*m.y - uZ.z + textureLod(uP0,u,0.).r + max(textureLod(uP3,u,0.).r,0.))*${VEX.toFixed(2)} + .35; }
vec3 at(float i){ float t = i/uKd.y; if (uKd.x > 1.5){ float y = top(vec2(uR.x,uR.y)); return vec3(uR.x*1.0012, mix(y,uZ.w,t), uR.y); }
  vec2 p = uKd.x > .5 ? vec2(uR.x+(t*2.-1.)*uR.w, uR.y) : uR.xy + uR.z*vec2(cos(t*6.28319),sin(t*6.28319)); p = clamp(p, -.5*uMap.xy, .5*uMap.xy); return vec3(p.x, top(p), p.y); }
void main(){ float i = float(gl_VertexID>>1), s = float(gl_VertexID&1)*2.-1.; vec4 a = uVP*vec4(at(i),1.), b = uVP*vec4(at(i+1.),1.), c = uVP*vec4(at(i-1.),1.);
  vec2 d = (b.xy/b.w-c.xy/c.w)*uPx; d /= max(length(d),1e-4); a.xy += vec2(-d.y,d.x)*s*uKd.z*2./uPx*a.w; a.z -= .0016*a.w; gl_Position = a; vS = s; vA = uKd.x > .5 ? i/uKd.y*uR.w*2. : i; }`;
  const LINE_FS = HEAD + 'in float vS, vA; uniform vec4 uCo; uniform float uDa; out vec4 o; void main(){ float l = abs(vS), k = smoothstep(.62,.44,l), h = smoothstep(1.,.55,l)*.50; if (uDa > .5) { float g = smoothstep(.40,.44,abs(fract(vA/9.)-.5)); k *= 1.-g; h *= 1.-g; } o = vec4(mix(vec3(.07,.04,.02),uCo.rgb,k), max(k,h)*uCo.a); }';
  // ground pictures: a small print and a large print of the same picture multiplied, so the repeat never shows
  const PAINT = `
vec2 gX, gY;
vec3 pic(float l, vec2 q, float s){ return textureGrad(uGr, vec3(q*s,l), gX*s, gY*s).rgb; }
vec3 mat(float l, vec2 q, float s){ vec3 a = pic(l,q,s);
#if FINE
  vec3 b = pic(l, vec2(q.y,-q.x)+17., s*.31), m = textureLod(uGr, vec3(.5,.5,l), 9.).rgb; a *= mix(vec3(1.), b/max(m,.02), .55);
#else
  a *= .72 + .56*texture(uNz, q*s*.13).a;
#endif
  return a; }
float lum(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
uniform sampler2DArray uGn;
vec2 rel(float l, vec2 q, float s){ return textureGrad(uGn, vec3(q*s,l), gX*s, gY*s).xy*2.-1.; }     // which way the little bumps of a picture lean
`;
  // makes those: light and dark in a ground picture taken as high and low
  const RELIEF = HEAD + `
uniform sampler2DArray uGr; uniform float uLy; out vec4 o; float h(vec2 u){ vec3 c = textureLod(uGr,vec3(u,uLy),1.).rgb; return sqrt(dot(c,vec3(.3,.55,.15))); }
void main(){ vec2 u = gl_FragCoord.xy/256.; float e = 1./256.; vec2 s = vec2(h(u+vec2(e,0.))-h(u-vec2(e,0.)), h(u+vec2(0.,e))-h(u-vec2(0.,e))) + .5*vec2(h(u+vec2(2.*e,0.))-h(u-vec2(2.*e,0.)), h(u+vec2(0.,2.*e))-h(u-vec2(0.,2.*e))); o = vec4(clamp(s*2.2,-1.,1.)*.5+.5, h(u), 1.); }`;

  // a square piece of the land (or the water over it), 32 by 32 steps, drawn many times side by side
  const LAND_VS = HEAD + `
layout(location=0) in vec2 aO; uniform vec4 uMap, uZ; uniform mat4 uVP; uniform float uSt; uniform sampler2D uP0, uP3; out vec3 P;
void main(){ int id = gl_VertexID; vec2 m = (aO*32. + vec2(id%33, id/33))*uSt, u = m*uMap.zw; float h = textureLod(uP0,u,0.).r;
#ifdef WATER
  h += textureLod(uP3,u,0.).r;
#endif
  P = vec3(m.x-.5*uMap.x, (uZ.x - uZ.y*m.y - uZ.z + h)*${VEX.toFixed(2)}, m.y-.5*uMap.y); gl_Position = uVP*vec4(P,1.); }`;
  const NONE_FS = HEAD + 'void main(){}';

  const LAND_FS = COMMON + PAINT + `
in vec3 P; out vec4 o;
vec3 paper(vec3 N, float sun, float ao){ return (SUNC*vec3(.86,.96,1.14)*sun*sat(dot(N,uSun))*.66 + sky(N,ao)*vec3(1.05,.98,.88)*.92); }
void main(){
  vec2 uv = uvOf(P.xz); vec4 a = texture(uP0,uv), m = texture(uP1,uv), c = texture(uP2,uv), w = texture(uP3,uv), lt = texture(uLT,uv);
  vec3 N = normalize(vec3(-a.y*VEX, 1., -a.z*VEX)); float ao = lt.r*mix(.45,1.,lt.g), sun = sunAt(P,N), hr = a.x, d = w.x, st = length(a.yz);
  if (uLens > .5){                                                                 // the lenses: plain paper, with the numbers painted on
    vec3 al = vec3(.90,.85,.76), cc;
    if (uLens < 1.5){ float v = clamp(a.w,-1.,1.), k = pow(smoothstep(.02,1.,abs(v)),.62); cc = v < 0. ? mix(vec3(.93,.52,.38), vec3(.62,.045,.03), k) : mix(vec3(.50,.68,.90), vec3(.03,.13,.50), k); al = mix(al, cc, k*.4+.6*smoothstep(.0,.16,k)); }
    else { float v = a.w; al = vec3(.60,.58,.54); cc = mix(vec3(.22,.32,.42), vec3(.45,.56,.62), smoothstep(0.,.95,v)); cc = mix(cc, vec3(.98,.78,.20), smoothstep(.95,1.15,v)); cc = mix(cc, vec3(.93,.38,.06), smoothstep(1.4,2.8,v)); cc = mix(cc, vec3(.62,.04,.03), smoothstep(2.8,5.5,v)); al = mix(al, cc, smoothstep(.0,.05,d)); }
    vec3 q = al*paper(N,sun,ao)*.62; o = vec4(finish(q,P),1.); return;
  }
  // pictures lie flat on the ground, and hang down the face of a bank instead of smearing over it
  vec2 q = P.xz - N.xz*clamp(hr,-3.,.3)*VEX*.9*smoothstep(.45,1.05,st)*(1.-.85*sat(m.r*1.5)); gX = dFdx(q); gY = dFdy(q); float lim = 1.6; gX = clamp(gX,-lim,lim)*1.25; gY = clamp(gY,-lim,lim)*1.2;
  float n1 = texture(uNz,P.xz*.021).r, n2 = texture(uNz,P.xz*.11+.4).a, n3 = texture(uNz,P.zx*.37).a, big = n1-.5;
  float raw = smoothstep(.26,.52, st+.22*(n2-.5)-.45*smoothstep(.15,.7,hr)), grow = smoothstep(.05,.42, m.a+.30*(n2-.5))*(1.-raw*.92);
  float gv = smoothstep(.25,.75, m.r+.55*(n3-.5))*(1.-.35*raw), si = smoothstep(.25,.75, m.g+.5*(n2-.5))*(1.-raw), rk = smoothstep(.35,.65, m.b+.25*(n2-.5));
  vec3 al = vec3(0.); float ho = 0., left = 1.-grow*.96; vec2 lean = vec2(0.);
  if (left > .02){
    vec3 s = mat(4.,q,.115); ho = lum(s); lean = rel(4.,q,.115);
    float top = smoothstep(-.62,-.10, hr+.25*(n2-.5));                            // dark topsoil near the old valley floor, red-brown below it
    al = s*mix(vec3(.90,.66,.49), vec3(.50,.41,.35), top)*mix(1.,.90+.35*sin(hr*21.+n2*5.)*.35, raw); al = mix(al, al*1.25, (1.-top)*sat(-hr-1.2)*.6);
    if (rk > .01){ vec3 k = mat(1.,q,.09); al = mix(al, k*vec3(.84,.78,.67), rk); lean = mix(lean,rel(1.,q,.09),rk); }
    if (gv > .01){ vec3 k = mat(0.,q,.15); float e = sat(gv*1.7-.35+(lum(k)-.30)*.9*(1.-gv)*2.); al = mix(al, k*vec3(.86,.79,.665), e); ho = lum(k); lean = mix(lean,rel(0.,q,.15)*1.5,e); }
    if (si > .01){ vec3 k = mat(3.,q,.10); float e = si*mix(.94,.40,gv*smoothstep(.22,.42,ho)); al = mix(al, k*vec3(.74,.68,.585), e); lean = mix(lean,rel(3.,q,.10),e); }
    if (c.a > .02){ vec3 k = mat(1.,q.yx,.21); al = mix(al, k*vec3(.62,.55,.45), c.a); }
  }
  if (grow > .02){
    float pr = c.r, tr = c.g, wi = c.b, pa = sat(1.-pr-tr-wi); vec3 v = vec3(0.); float e = .5+big*1.3;
    if (pa > .02) v += pa*mat(6.,q,.13)*mix(vec3(1.02,1.22,.98), vec3(1.52,1.26,1.06), sat(e+n2*.5-.35));       // pasture going from green to straw
    if (pr > .02) v += pr*mat(7.,q,.075)*mix(vec3(.60,.55,.47), vec3(.58,.62,.47), sat(1.1-e));            // bluestem gone copper
    if (tr > .02) v += tr*mat(5.,q,.16)*vec3(.80,.76,.68);
    if (wi > .02) v += wi*mix(mat(6.,q,.16)*vec3(1.35,1.45,.75), mat(3.,q,.10)*.8, .35);
    al = mix(al, v, grow); lean = mix(lean, (c.r > .5 ? rel(7.,q,.075) : c.g > .5 ? rel(5.,q,.16) : rel(6.,q,.13)), grow);
  }
  al *= 1.+big*.28;
  // wet where the water has just been, darker and richer
  float wet = smoothstep(-.20,-.015, d+.10*(n3-.5)); al = mix(al, al*al*1.15+al*.34, wet*.9);
  vec3 Nb = normalize(N - vec3(lean.x,0.,lean.y)*.85);
  float nl = sat(dot(Nb,uSun))*smoothstep(-.02,.12,dot(N,uSun)); vec3 S = SUNC*sun*nl;
  if (d > .0){                                                                      // under water: light webs on the bed, reds and blues soaked up on the way
    float t = uTime*.05; vec2 r = P.xz*.16; float ca = min(texture(uNz,r+vec2(t,-t*.6)).b, texture(uNz,r.yx*1.23+vec2(-t*.7,t)).b); S *= mix(1., .62+1.5*ca, smoothstep(.02,.14,d)*exp(-d*1.1));
  }
  vec3 V = normalize(uEye-P), L = S + sky(Nb,ao) + SUNC*.05*ao; vec3 col = al*L;
  vec3 H = normalize(V+uSun); col += wet*(1.-step(0.,d))*sun*SUNC*pow(sat(dot(Nb,H)),60.)*.10;
  if (d > 0.){ float path = max(d-.06,0.)*(1.+.55/max(V.y,.35))*.5*VEX; col *= exp(-vec3(.95,.34,.52)*path*.50); }
  o = vec4(finish(col,P),1.);
}`;

  const WATER_FS = COMMON + `
in vec3 P; out vec4 o;
vec2 rip(vec2 u){ return texture(uRp,u).xy*2.-1.; }
float thread(vec2 p, vec2 d){ float a = 0., b = 0.; a = texture(uRp,(p-d*1.5)*.085).a+texture(uRp,(p-d*.5)*.085).a+texture(uRp,(p+d*.5)*.085).a+texture(uRp,(p+d*1.5)*.085).a; b = texture(uRp,(p-d*.9).yx*.23).a+texture(uRp,(p-d*.3).yx*.23).a+texture(uRp,(p+d*.3).yx*.23).a+texture(uRp,(p+d*.9).yx*.23).a; return .5+(a*.25*.58+b*.25*.46-.5)*1.45; }
void look(vec3 p, vec3 r, float t, inout float mir, inout float leaf){ vec3 q = p+r*t; vec2 uv = uvOf(q.xz); if (abs(uv.x-.5) > .5 || abs(uv.y-.5) > .5) return; float tr = 1.-textureLod(uLT,uv,0.).g, g = floorY(q.z)+textureLod(uP0,uv,0.).x*VEX, k = smoothstep(-.5,.7,g+tr*17.-q.y); leaf = max(leaf, k*smoothstep(.0,.6,q.y-g)*sat(tr*4.)); mir = max(mir,k); }
vec3 skyC(vec3 r){ float e = sat(r.y); vec3 c = mix(vec3(.92,.82,.66), vec3(.16,.33,.66), pow(e,.55)); float s = sat(dot(r,uSun)); c += SUNC*(.05*pow(s,6.)); float cl = texture(uNz, r.xz/(r.y+.35)*.10+.2).r; return mix(c, vec3(1.05,.97,.88), smoothstep(.50,.74,cl)*.55); }
void main(){
  vec2 uv = uvOf(P.xz); vec4 w = texture(uP3,uv); float d = w.x; if (d <= .004) discard;
  vec2 v = w.zw; float sp = length(v), mud = w.y; vec3 V = uEye-P; float far = length(V); V /= far; float mpp = max(length(dFdx(P.xz)),length(dFdy(P.xz)));
  // ripples ride along with the water for a while, then start again; two sets take turns so the restart never shows
  float ph = fract(uTime*.36), p2 = fract(uTime*.36+.5), bl = abs(ph*2.-1.); vec2 f1 = P.xz - v*(ph-.5)*3.2, f2 = P.xz - v*(p2-.5)*3.2 + 13.7;
  float amp = .10+min(sp,2.6)*.24, fade = 1./(1.+mpp*3.2);
  vec2 n = mix(rip(f1*.105),rip(f2*.105),bl)*amp + mix(rip(f1.yx*.30),rip(f2.yx*.30),bl).yx*amp*.8*fade + rip(P.xz*.045+uTime*.006)*mix(.10,.24,smoothstep(.004,.010,mud));
  float fr = sp/sqrt(9.81*max(d,.05)), up = texture(uP0,uv).x; 
  // standing waves where the water shoots: crests across the current
  vec2 dir = v/max(sp,.05); float s0 = smoothstep(.62,1.05,fr)*smoothstep(.7,1.6,sp), wl = clamp(sp*sp*.42,1.6,7.), wv = dot(P.xz,dir)*6.2832/wl; n += dir*cos(wv + 2.*texture(uNz,P.xz*.03).r*6.)*s0*.30*fade;
  vec3 N = normalize(vec3(-n.x,1.,-n.y)); float ao = texture(uLT,uv).r*mix(.5,1.,texture(uLT,uv).g), sun = sunAt(P+vec3(0.,.15,0.),vec3(0.,1.,0.));
  // the water itself: jade when clear, tan and thick when it carries mud
  float path = d*VEX*(1.+.5/max(V.y,.3))*.6, kc = .34, km = max(mud-.0048,0.)*260.; float thick = 1.-exp(-path*(kc+km)), mk = km/(kc+km);
  vec2 n0 = mix(rip(f1*.105),rip(f2*.105),bl)*min(amp,.40); float rl = clamp(1.+dot(-n0,uSun.xz)/uSun.y*.95, .5, 1.7); vec3 lit = SUNC*(.22+.78*sun)*.40*rl + sky(vec3(0.,1.,0.),ao)*.62; float swirl = mix(texture(uNz,f1*.026).r, texture(uNz,f2*.026).r, bl);
  vec3 jade = mix(vec3(.105,.195,.130), vec3(.030,.125,.095), smoothstep(.25,1.6,d)), tan_ = mix(vec3(.165,.094,.044), vec3(.300,.190,.098), smoothstep(.28,.74,swirl*.62+.38*mix(texture(uNz,f1*.085).a,texture(uNz,f2*.085).a,bl)));
  vec3 body = mix(jade,tan_,mk)*lit; float al = thick;
  // foam: where it runs fast and thin, in threads the current draws out
  vec2 al1 = dir*min(sp,2.5)*.62; float fo = 0.;
#if FINE
  fo = mix(thread(f1,al1), thread(f2,al1), bl);
#else
  fo = mix(texture(uRp,(f1-al1)*.085).a+texture(uRp,(f1+al1)*.085).a, texture(uRp,(f2-al1)*.085).a+texture(uRp,(f2+al1)*.085).a, bl)*.29 + mix(texture(uRp,f1.yx*.24).a, texture(uRp,f2.yx*.24).a, bl)*.45;
#endif
  float want = smoothstep(.55,1.15,fr)*smoothstep(.55,1.7,sp)*.85 + smoothstep(1.6,3.2,sp)*.30 + s0*.25*(.5+.5*sin(wv+1.2)); want *= smoothstep(.02,.09,d);
  float foam = smoothstep(1.02-want*.52, 1.32-want*.50, fo)*sat(want*2.2);
  // sky and sun on top
  vec3 R = reflect(-V,N); R.y = abs(R.y)+.02; R = normalize(R); float fz = mix(.05,.075,mk)+.88*pow(1.-sat(dot(N,V)),3.5);
  vec3 rf = skyC(R)*mix(.42,1.,ao*ao); rf = mix(rf, vec3(1.02,.96,.86)*dot(rf,vec3(.3,.5,.2)), mk*.75);      // over brown water a blue sky reads as cream, not as blue paint
  // the banks and trees on the far side, mirrored: four looks along the mirrored line of sight
  float mir = 0., leaf = 0.; look(P,R,1.2,mir,leaf); look(P,R,3.2,mir,leaf); look(P,R,7.,mir,leaf); look(P,R,14.,mir,leaf); rf = mix(rf, mix(vec3(.17,.105,.055), vec3(.25,.20,.055), leaf)*(.35+.65*rl), mir*.88);
  vec3 H = normalize(V+uSun); vec2 g2 = n*1.5 + (mix(rip(f1*.71),rip(f2*.71),bl))*.22; float gl = pow(sat(dot(normalize(vec3(-g2.x,1.,-g2.y)),H)), 260.*fade+60.);
  float sheen = pow(sat(dot(N,H)),22.)*.16*mk*sun; vec3 c = body*al*(1.-fz) + rf*fz + SUNC*(gl*.55*sun + sheen); float A = 1.-(1.-al)*(1.-fz); A = max(A, sat(gl*sun));
  vec3 fc = mix(vec3(.93,.92,.88), vec3(.86,.76,.60), mk*.75)*lit*.98; float fk = foam*.90; c = mix(c, fc, fk); A = mix(A, 1., fk);
  float edge = smoothstep(.004,.05,d); c *= edge; A *= edge;
  c /= max(A,1e-3);
  if (uLens > .5){ c = uLens < 1.5 ? vec3(.50,.62,.70)*lit*1.3 : vec3(.75,.8,.85)*lit; A = (uLens < 1.5 ? .22 : .06)*smoothstep(.02,.12,d) + fz*.25; }
  o = vec4(finish(c,P), sat(A));
}`;

  // the cut sides: a strip from the bottom of the block up to the ground (or the water)
  const WALL_VS = HEAD + `
uniform vec4 uMap, uZ, uWa; uniform mat4 uVP; uniform float uSt; uniform sampler2D uP0, uP3; out vec3 P;      // uWa: start corner, direction (m on the map)
void main(){ vec2 m = uWa.xy + uWa.zw*float(gl_VertexID>>1)*uSt, u = m*uMap.zw; float h = textureLod(uP0,u,0.).r, d = textureLod(uP3,u,0.).r;
  float y = (gl_VertexID&1)==1 ? uZ.w : (uZ.x - uZ.y*m.y - uZ.z + h + max(d,0.))*${VEX.toFixed(2)}; P = vec3(m.x-.5*uMap.x, y, m.y-.5*uMap.y); gl_Position = uVP*vec4(P,1.); }`;
  const WALL_FS = COMMON + PAINT + `
in vec3 P; out vec4 o; uniform vec3 uWn; uniform sampler2D uT, uG; uniform vec4 uN; uniform vec2 uSa;     // uSa: top of the shale (m above y = 0), 0
void main(){
  vec2 m = clamp(P.xz+.5*uMap.xy, vec2(.01), uMap.xy-.01), uv = m*uMap.zw; float s = abs(uWn.x) > .5 ? P.z : P.x;
  vec2 g = m/uN.w-.5; ivec2 i = ivec2(floor(g)), mx = ivec2(uN.xy)-1; vec2 f = fract(g); ivec2 e = abs(uWn.x) > .5 ? ivec2(0,1) : ivec2(1,0); float t = abs(uWn.x) > .5 ? f.y : f.x;
  ivec2 c0 = clamp(ivec2(m/uN.w - (abs(uWn.x) > .5 ? vec2(0.,.5) : vec2(.5,0.))), ivec2(0), mx), c1 = min(c0+e,mx);
  float rock = 0.; for (int k=-3;k<=3;k++){ ivec2 w = e*int(float(k)*1.5/uN.w); rock += mix(texelFetch(uT,clamp(c0+w,ivec2(0),mx),0).g, texelFetch(uT,clamp(c1+w,ivec2(0),mx),0).g, t); } rock /= 7.; float grav = mix(texelFetch(uG,c0,0).r, texelFetch(uG,c1,0).r, t), silt = mix(texelFetch(uG,c0,0).g, texelFetch(uG,c1,0).g, t);
  float h = texture(uP0,uv).x, dep = texture(uP3,uv).x, z = P.y/VEX + uZ.z, pl = uZ.x - uZ.y*m.y, r = z-pl, below = h-r;      // r: above the valley floor, below: under the ground
  float grow = texture(uP1,uv).a; vec4 c = texture(uP2,uv);
  vec2 q = vec2(s, -P.y); gX = dFdx(q); gY = dFdy(q); float n1 = texture(uNz,vec2(s*.013,.37)).r, n2 = texture(uNz,q*vec2(.05,.16)).r, n3 = texture(uNz,q*.21).a;
  float rt = rock-pl + .10*(n3-.5), sa = uSa.x - pl + .5*(n1-.5); vec3 al; vec2 lean; vec3 N = uWn, V = normalize(uEye-P);
  float sun = sunAt(P,N), px = fwidth(P.y);
  float ao = mix(.35,1.,smoothstep(0.,9.,P.y-uZ.w));                                // dark where the block meets the table
  if (below < 0. && dep > .0){                                                      // the creek cut through: a pane of jade glass
    float u = (h+dep-r)*VEX, k = max(texture(uP3,uv).y-.0048,0.)*260./.6; k = k/(1.+k); vec3 j = mix(vec3(.20,.42,.33), vec3(.035,.16,.13), 1.-exp(-u*.55)); j = mix(j, mix(vec3(.50,.35,.19),vec3(.30,.19,.09),1.-exp(-u*.4)), k);
    j *= .85+.4*texture(uNz,vec2(s*.05,-P.y*.12)+uTime*.01).r; float f0 = pow(1.-sat(dot(V,N)),4.); vec3 col = j*(SUNC*sun*sat(dot(N,uSun))*.55 + sky(N,1.)*.9 + .28) + vec3(.75,.82,.90)*f0*.4;
    col = mix(col, vec3(.92,1.,.96)*1.3, smoothstep(2.2*px,.6*px,u)*.75); o = vec4(finish(col,P),1.); return;
  }
  if (r > rt){                                                                      // soil: dark and full of roots on top, red-brown below, stones here and there
    vec3 k = mat(4.,q,.085); lean = rel(4.,q,.085); float old = smoothstep(-.75,-.25,h), top = (1.-smoothstep(.45,.80,below+.35*(n3-.5)))*mix(.15,1.,old);
    al = k*mix(vec3(.70,.47,.34), vec3(.66,.51,.40), n2); al = mix(al, al*vec3(1.18,1.16,1.12), smoothstep(.9,.0,r-rt)*.55);
    al = mix(al, k*vec3(.30,.24,.21), top*.94);
    float lag = smoothstep(.34,.10, r-rt+.18*(n2-.5))*.85, gr = max(smoothstep(-.03,.03, grav+.04*(n3-.5)-below)*step(.03,grav), lag);  // gravel under the creek, and an older line of it on the rock
    if (gr > .01){ vec3 b = mat(0.,q,.13); al = mix(al, b*vec3(1.08,.96,.78), gr*smoothstep(.0,.22,lum(b)+gr*.4-.25)); lean = mix(lean,rel(0.,q,.13)*1.4,gr); }
    if (silt > .02) al = mix(al, mat(3.,q,.10), smoothstep(.02,-.02,below-silt)*.8);
    float deep = c.g > .4 ? 1.7 : c.r > .4 ? 1.15 : .42, rd = below/deep; if (grow > .15 && rd < 1.){                               // roots: fine threads that thin out downward
      vec2 b = vec2(s*.55 + (texture(uNz,q*vec2(.03,.07)).r-.5)*3.2, below*.35), b2 = vec2(s*1.6 + (texture(uNz,q.yx*.06).a-.5)*3., below*.6); float w = .035+.10*(1.-rd), a1 = abs(texture(uNz,b*.11).r-.5), a2 = abs(texture(uNz,b2*.10+.5).a-.5);
      float rr = smoothstep(w*.55,w*.15,a1)+smoothstep(w*.5,w*.1,a2)*.7; al = mix(al, vec3(.52,.36,.20), sat(rr)*(1.-rd)*(1.-rd)*.75*grow); }
    al = mix(al, vec3(.10,.115,.03), smoothstep(.10,.02,below)*grow);
  } else if (r > sa){                                                               // chalk: pale beds with thin grey partings
    float y = (r-sa)*1.25 + .5*(n1-.5) + .10*(n3-.5); y += .34*sin(y*2.3+.6); float bed = fract(y), id = floor(y), nearb = 1.-smoothstep(.07,.24,px/VEX); vec3 k = mat(1.,q,.07); float hb = hash(vec2(id,3.)), part = (smoothstep(.16+.10*hb,.05,bed)+smoothstep(.985,1.,bed)*.5)*nearb;
    al = k*mix(vec3(.70,.64,.54), mix(vec3(.60,.53,.42), vec3(.80,.74,.63), hb), nearb); al = mix(al, vec3(.20,.17,.13), part*.80); lean = rel(1.,q,.07) + vec2(0.,-1.2)*smoothstep(.30,.16,bed)*step(.10,bed);
    float jn = smoothstep(.030,.0,abs(fract(s*.085+hash(vec2(id,9.)))-.5)*.5)*(1.-part); al *= 1.-.38*jn; al = mix(al, al*vec3(.80,.66,.46), smoothstep(.45,.0,rt-r)*.55);
  } else {                                                                          // shale: thin dark leaves of old sea mud
    vec3 k = mat(2.,q,.055); al = k*mix(vec3(.50,.52,.60), vec3(.74,.72,.72), n2); lean = rel(2.,q,.055)*1.3; al = mix(al, vec3(.30,.19,.10), smoothstep(.62,.80,texture(uNz,q*vec2(.012,.09)).r)*.5);
    al *= mix(.75,1.,smoothstep(0.,.10,sa-r)); }
  N = normalize(N - (abs(uWn.x) > .5 ? vec3(0.,-lean.y,lean.x) : vec3(lean.x,-lean.y,0.))*.8);
  vec3 L = SUNC*sun*sat(dot(N,uSun)) + sky(N,1.)*ao*1.05 + vec3(.62,.44,.28)*.34*ao; vec3 col = al*L;
  o = vec4(finish(col,P),1.);
}`;

  const TABLE_VS = HEAD + 'uniform vec4 uZ; uniform mat4 uVP; out vec3 P; void main(){ vec2 p = vec2((gl_VertexID&1)*2-1, (gl_VertexID>>1)*2-1)*1500.; P = vec3(p.x, uZ.w, p.y); gl_Position = uVP*vec4(P,1.); }';
  const TABLE_FS = COMMON + PAINT + `
in vec3 P; out vec4 o; uniform vec3 uBack; uniform float uTop;                    // uBack: colour of the room, uTop: height of the block
void main(){
  vec2 p = P.xz, h = .5*uMap.xy; float ca = .966, sa = .259; vec2 q = vec2(ca*p.x-sa*p.y, sa*p.x+ca*p.y); gX = dFdx(q); gY = dFdy(q);
  vec3 al = pic(8.,q,1./190.); al = mix(al, vec3(.098,.047,.022), .55); al *= .30+.75*texture(uNz,q*vec2(.0011,.006)).r; float ho = lum(al);
  // the shadow of a box is its outline swept away from the sun: nearest point along the sweep, softer the farther it falls
  vec2 s = -uSun.xz/uSun.y; float best = 1e3, soft = 1.; vec2 e; float dd;
  ${[0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map((t) => `e = abs(p - s*uTop*${t.toFixed(2)}) - h; dd = max(e.x,e.y)/(2.5+${(t * 9).toFixed(1)}); if (dd < best) best = dd;`).join(' ')}
  float sun = smoothstep(-1.,1.4,best); vec2 k = max(abs(p)-h,0.); float d = length(k), ao = 1.-.80*exp(-d/7.)-.32*exp(-d/45.);
  float pool = exp(-dot(p-vec2(-40.,30.),p-vec2(-40.,30.))/(430.*430.));
  vec3 c = al*(SUNC*sun*uSun.y*(.10+.62*pool) + vec3(.40,.44,.52)*.55*max(ao,0.)*(.35+.65*pool)); vec3 V = normalize(uEye-P), H = normalize(V+uSun); c += SUNC*sun*pow(sat(H.y),26.)*.030*pool*(.6+ho*2.);
  c = finish(max(c,0.),P); o = vec4(mix(uBack, c, smoothstep(1.,.35,length(p)/1250.)), 1.);
}`;

  // --- trees and willows: a small mesh per kind, drawn once per plant. aC + aO: a leaf is a middle and a corner, so leaves can shrink away
  const WINDY = `
float gust(vec2 p){ return .55+.45*sin(uTime*.61+p.x*.031+p.y*.017)*sin(uTime*.37-p.y*.041); }`;
  const TREE_VS = COMMON + WINDY + `
layout(location=0) in vec3 aC; layout(location=1) in vec3 aO; layout(location=2) in vec3 aN; layout(location=3) in vec4 aE;     // aE: leaf?, shade, own number, 0
layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iC;     // place on the map, size, turn | fallen by, which way, leaves left, own number | colour, height
out vec3 P, vN; out vec4 vE; out vec3 vC; out float vW;
void main(){
  vec3 p = aC + aO*(aE.x > .5 ? iB.z : 1.); p.y *= iC.w; float c = cos(iA.w), s = sin(iA.w); p.xz = mat2(c,s,-s,c)*p.xz; vec3 n = aN; n.xz = mat2(c,s,-s,c)*n.xz;
  float hy = p.y; p *= iA.z; vec2 m = iA.xy; float g = gust(m), k = sat(hy*.09); p.xz += vec2(.8,.25)*(g*.34+.10*sin(uTime*1.9+iB.w*40.))*k*k*iA.z*cos(iB.x); if (aE.x > .5) p += aN*sin(uTime*(2.3+aE.z*2.)+aE.z*50.)*.05*g;
  if (iB.x > 0.){ vec2 d = vec2(cos(iB.y),sin(iB.y)); float a = cos(iB.x), b = sin(iB.x), t = dot(p.xz,d), u = p.y; p.xz += d*(t*a+u*b-t); p.y = u*a-t*b; t = dot(n.xz,d); u = n.y; n.xz += d*(t*a+u*b-t); n.y = u*a-t*b; }
  vec2 uv = m*uMap.zw; float h = textureLod(uP0,uv,0.).x, dp = textureLod(uP3,uv,0.).x; float lie = sat(iB.x); h = mix(h, max(h, h+dp-.25), lie);
  vec3 b = vec3(m.x-.5*uMap.x, 0., m.y-.5*uMap.y); b.y = floorY(b.z) + h*VEX - .15 + lie*.25; P = b+p; vN = n; vE = aE; vC = iC.rgb; vW = b.y + (textureLod(uP3,uv,0.).x-(lie > .5 ? max(dp-.25,0.) : 0.))*VEX; gl_Position = uVP*vec4(P,1.); }`;
  const TREE_FS = COMMON + `
in vec3 P, vN; in vec4 vE; in vec3 vC; in float vW; out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uEye-P); float sun = sunAt(P,uSun*.25), nl = dot(N,uSun); vec3 al, L;
  if (vE.x > .5){ float j = vE.z; al = vC*mix(.72,1.35,j)*mix(vec3(1.),vec3(1.18,1.02,.70),step(.72,j)); 
    float thru = pow(sat(dot(-V,uSun)*.5+.5),3.)*.75;                                // low sun glowing through the leaves
    L = SUNC*sun*(sat(nl*.75+.25)*.95 + thru*sat(.6-nl)) + sky(N,1.)*(.35+.65*vE.y); L *= .30+.70*vE.y; }
  else { al = vec3(.165,.120,.082)*(.8+.5*vE.z); L = SUNC*sun*sat(nl*.85+.15) + sky(N,vE.y); }
  vec3 c = al*L; float u = vW-P.y; if (u > 0.) c = mix(vec3(.10,.10,.055), c, exp(-u*1.1));
  o = vec4(finish(c,P),1.); }`;

  // --- grass: a window of clumps around what you look at. Nothing is stored; each clump asks the land pictures what grows there
  const PLACE = `
uniform vec4 uGw; uniform vec4 uGk; uniform vec4 uSl;                                               // window: corner x, z, spacing (m), clumps across | grow-in, metres per dot at distance 1, look-at x, z
bool place(out vec2 m, out vec2 id, out float ed){ int n = int(uGw.w); vec2 ij = vec2(gl_InstanceID%n, gl_InstanceID/n); id = ij + floor(uGw.xy/uGw.z+.5); m = (id + .08+.84*hash2(id+uGw.z*31.))*uGw.z; 
  vec2 q = abs((ij+.5)/uGw.w*2.-1.); ed = 1.-smoothstep(.80,.98,max(q.x,q.y)); return m.x > .3 && m.y > .3 && m.x < uMap.x-.3 && m.y < uMap.y-.3 && ed > .01; }`;
  const GRASS_VS = COMMON + WINDY + PLACE + `
layout(location=0) in vec4 aV; out vec3 P, vC; out float vS;                       // aV: side of the blade, how far up it, which way it leans, own number
void main(){
  vec2 m, id; float ed; gl_Position = vec4(0.,0.,-3.,1.); P = vec3(0.); vC = vec3(0.); vS = 0.; if (!place(m,id,ed)) return;
  vec2 uv = m*uMap.zw; vec4 k = textureLod(uP1,uv,0.); if (k.a < .06) return; vec4 a = textureLod(uP0,uv,0.), c = textureLod(uP2,uv,0.), w = textureLod(uP3,uv,0.);
  if (uSl.y > .5 && abs(m.y-.5*uMap.y-uSl.x) < .5) return; vec2 r = hash2(id*1.7+3.), r2 = hash2(id*2.3+11.); if (r.x > smoothstep(.04,.40,k.a)*(1.-smoothstep(.28,.52,length(a.yz)-.45*smoothstep(.15,.7,a.x)))*(1.-.75*c.g)) return;
  float pr = c.r, wi = c.b, tr = c.g, pa = sat(1.-pr-wi-tr), sp = uGw.z, big = max(1.,sp/1.1);
  float hgt = (pr*1.35 + wi*.75 + tr*.45 + pa*.34)*(.45+.75*k.a)*(.65+.7*r.y)*1.25*uGk.x*ed*mix(1.,big,.35); if (hgt < .03) return;
  vec3 b = vec3(m.x-.5*uMap.x, 0., m.y-.5*uMap.y); b.y = floorY(b.z)+a.x*VEX; float mpp = uGk.y*length(uEye-b);
  float an = aV.z+r2.x*6.28, t = aV.y, ln = .25+.75*aV.w; vec2 d = vec2(cos(an),sin(an)); vec2 bend = d*ln*(.62+.20*pa)*hgt*t*t + vec2(.8,.25)*(gust(m)-.35)*.42*hgt*t*t;
  if (w.x > .05){ bend += w.zw*.45*hgt*t*min(w.x/max(hgt,.1),1.); }
  float wd = max((.030+.014*pr)*mix(1.,big,.8), mpp*.60)*(1.-t*.80); P = b + vec3(0., hgt*t*(1.-.18*ln*ln), 0.); P.xz += d*sp*.44*aV.w*(.6+.4*r2.y) + bend + vec2(-d.y,d.x)*aV.x*wd;
  vec3 gn = vec3(.105,.135,.042), st = vec3(.345,.250,.120), cp = vec3(.255,.105,.042), yl = vec3(.29,.29,.075); float pt = texture(uNz,m*.013).r+.6*(texture(uNz,m.yx*.05).a-.5);
  vec3 cc = pr*mix(mix(cp, st, smoothstep(.38,.66,pt+.5*(r2.y-.5))), gn*1.5, step(.86,r2.x)) + wi*yl + tr*mix(gn,yl,r2.y)*.8 + pa*mix(gn, st*.75, sat(r2.y*.8+(pt-.5)*1.6)); cc /= max(pr+wi+tr+pa,.01); cc = mix(cc, cc*vec3(.8,1.05,.65), aV.w*.5*(1.-t));
  vec4 lt = textureLod(uLT,uv,0.); vec3 n = normalize(vec3(-a.y*VEX*.6+d.x*.25,1.,-a.z*VEX*.6+d.y*.25)); vec3 L = SUNC*sunAt(P+vec3(0.,.3,0.),vec3(0.,1.,0.))*sat(dot(n,uSun)*.8+.22) + sky(n,lt.r*mix(.5,1.,lt.g));
  vC = cc*L*mix(.42,1.22,t); vS = w.x*VEX + b.y - P.y; gl_Position = uVP*vec4(P,1.); }`;
  const GRASS_FS = COMMON + 'in vec3 P, vC; in float vS; out vec4 o; void main(){ vec3 c = vC; if (vS > 0.) c = mix(vec3(.10,.12,.06), c, exp(-vS*1.2)); o = vec4(finish(c,P),1.); }';

  // --- stones you can see one by one on the bars when you are close, and the rocks of a log and rock step
  const STONE_VS = COMMON + PLACE + `
layout(location=0) in vec3 aC;
#ifdef BOULDER
layout(location=4) in vec4 iA;                                                     // place on the map, size, own number
#endif
out vec3 P, vN, vC; out float vS;
void main(){
  vec2 m, id; float ed = 1., s; gl_Position = vec4(0.,0.,-3.,1.); P = vec3(0.); vN = vec3(0.,1.,0.); vC = vec3(0.); vS = 0.;
#ifdef BOULDER
  m = iA.xy; id = vec2(iA.w*911., iA.w*377.); s = iA.z; vec2 uv = m*uMap.zw;
#else
  if (!place(m,id,ed)) return; vec2 uv = m*uMap.zw; vec4 k = textureLod(uP1,uv,0.); if (k.r < .15 || k.a > .5) return; vec2 z = hash2(id+5.); if (z.x > k.r) return; s = (.07+.10*z.y+.20*z.y*z.y*z.y*z.y*z.y)*uGk.x*ed*(.8+.25*uGw.z);
#endif
  vec4 a = textureLod(uP0,uv,0.), w = textureLod(uP3,uv,0.); vec2 r = hash2(id*3.1+1.), r2 = hash2(id*1.3+9.); float c = cos(r.x*6.28), d = sin(r.x*6.28);
  vec3 sq = vec3(1., .42+.33*r.y, .66+.30*r2.x), p = aC*sq*(1.+.16*sin(aC.zxy*2.6+r.x*20.)+.10*sin(aC.yzx*5.+r2.y*30.)), n = normalize(aC/sq); p.xz = mat2(c,d,-d,c)*p.xz; n.xz = mat2(c,d,-d,c)*n.xz;
  vec3 b = vec3(m.x-.5*uMap.x,0.,m.y-.5*uMap.y); b.y = floorY(b.z)+a.x*VEX; P = b + p*s*1.25 + vec3(0.,s*.08,0.); vN = n;
  vec3 g = mix(vec3(.26,.215,.15), vec3(.42,.37,.29), r2.y); if (r2.x > .90) g = vec3(.19,.185,.18); else if (r2.x < .12) g = vec3(.27,.145,.08);
#ifdef BOULDER
  g = mix(vec3(.29,.25,.18), vec3(.43,.38,.29), r2.y);
#endif
  vC = g*(.75+.5*sat(aC.y*.5+.5)); vS = b.y + w.x*VEX; gl_Position = uVP*vec4(P,1.); }`;
  // the log of a log step, lying from bank to bank. aC: how far along (-1 to 1), then round the trunk
  const LOG_VS = COMMON + `
layout(location=0) in vec3 aC; layout(location=1) in float aE; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; out vec3 P, vN, vC; out float vS;   // iA: middle on the map, half length, which way; iB: height, thickness, own number, how much it slopes
void main(){
  vec2 al = vec2(cos(iA.w),sin(iA.w)), ac = vec2(-al.y,al.x); float r = iB.y*(1.-.16*aC.x)*(1.+.07*sin(aC.x*9.+iB.z*6.)*(1.-aE)); vec2 m = iA.xy + al*aC.x*iA.z + ac*(aC.z*r + sin(aC.x*2.2+iB.z*6.)*.18);
  P = vec3(m.x-.5*uMap.x, iB.x+iB.w*aC.x*iA.z+aC.y*r*1.25, m.y-.5*uMap.y); vN = aE > .5 ? vec3(al.x,0.,al.y)*sign(aC.x) : normalize(vec3(ac.x*aC.z,aC.y,ac.y*aC.z)+1e-4);
  vC = aE > .5 ? mix(vec3(.30,.19,.09), vec3(.50,.36,.19), length(aC.yz)) : mix(vec3(.125,.085,.055), vec3(.23,.175,.12), sat(aC.y*.6+.4)); vS = floorY(P.z)+textureLod(uP0,m*uMap.zw,0.).x*VEX + textureLod(uP3,m*uMap.zw,0.).x*VEX; gl_Position = uVP*vec4(P,1.); }`;
  const STONE_FS = COMMON + `
in vec3 P, vN, vC; in float vS; out vec4 o;
void main(){ vec3 N = normalize(vN); vec4 lt = texture(uLT,uvOf(P.xz)); vec3 al = vC*(.8+.45*texture(uNz,P.xz*.6+P.y*.4).a); float u = vS-P.y, wet = smoothstep(-.30,-.02,u); al = mix(al, al*al*1.2+al*.35, wet);
  vec3 c = al*(SUNC*sunAt(P,N)*sat(dot(N,uSun)) + sky(N,lt.r*mix(.5,1.,lt.g)*sat(.55+.6*N.y))); if (u > 0.) c *= exp(-vec3(1.05,.30,.52)*u*.6); o = vec4(finish(c,P),1.); }`;

  // a soft dark spot in the sky light under each tree
  const SPOT_VS = HEAD + 'layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; uniform vec4 uMap; out vec2 q; void main(){ q = vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1); vec2 m = iA.xy + q*iA.z*6.2*(iB.x > .3 ? .4 : 1.); gl_Position = vec4(m*uMap.zw*2.-1.,0.,1.); }';
  const SPOT_FS = HEAD + 'in vec2 q; out vec4 o; void main(){ float k = 1.-smoothstep(.15,1.,length(q)); o = vec4(1.,1.-.62*k,1.,1.); }';

  // what comes back to the processor: four squares to a dot
  const SCAN = HEAD + `
uniform sampler2D uT, uW; uniform vec4 uN; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy)*2, mx = ivec2(uN.xy)-1; ivec2 b = min(p+ivec2(1,0),mx), c = min(p+ivec2(0,1),mx), d = min(p+ivec2(1),mx);
  vec4 A = texelFetch(uT,p,0), B = texelFetch(uT,b,0), C = texelFetch(uT,c,0), D = texelFetch(uT,d,0); o0 = vec4(A.r,B.r,C.r,D.r);
  o1 = (floor(vec4(A.b,B.b,C.b,D.b)+.5)*16. + floor(clamp(vec4(A.a,B.a,C.a,D.a),0.,1.)*15.+.5))/255.;
  o2 = clamp(vec4(texelFetch(uW,p,0).r,texelFetch(uW,b,0).r,texelFetch(uW,c,0).r,texelFetch(uW,d,0).r)/5.1,0.,1.); }`;

  // ------------------------------------------------------------------------------------------------ small helpers
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function hash(i, j, s) { let h = (i * 374761393 + j * 668265263 + (s || 0) * 1442695) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3]; return o; }

  // ------------------------------------------------------------------------------------------------ plants as meshes
  const VF = 13;                                       // numbers per corner: middle 3, corner 3, normal 3, leaf? | shade | own number | 0
  function tube(out, pts, sides, r) {                 // a branch: rings of corners along a line of [x, y, z, radius]
    const ring = [];
    pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], b = pts[Math.max(i - 1, 0)], d = norm([q[0] - b[0], q[1] - b[1], q[2] - b[2]]), u = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
      ring.push(Array.from({ length: sides }, (_, k) => { const a = k / sides * 6.2832, n = [u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a), u[2] * Math.cos(a) + v[2] * Math.sin(a)]; return { p: [p[0] + n[0] * p[3], p[1] + n[1] * p[3], p[2] + n[2] * p[3]], n }; })); });
    const id = r(), put = (c) => out.push(c.p[0], c.p[1], c.p[2], 0, 0, 0, c.n[0], c.n[1], c.n[2], 0, 0.8, id, 0);
    for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < sides; k++) { const a = ring[i][k], b = ring[i][(k + 1) % sides], c = ring[i + 1][k], d = ring[i + 1][(k + 1) % sides]; put(a); put(c); put(b); put(b); put(c); put(d); }
  }
  function leaf(out, c, n, size, ao, r, long) {        // one dab of leaves: two crossed pointed patches lying roughly across n
    const id = r(); for (let e = 0; e < 2; e++) {
      const j = norm([n[0] + (r() - 0.5) * 1.2, n[1] + (r() - 0.5) * 1.2, n[2] + (r() - 0.5) * 1.2]), u = norm(cross(j, [r() - 0.5, r() - 0.5, r() - 0.5])), v = cross(j, u), l = size * (long || 1) * (e ? 0.85 : 1.1), w = size * 0.42;
      const q = [[u[0] * l, u[1] * l, u[2] * l], [v[0] * w, v[1] * w, v[2] * w], [-u[0] * l, -u[1] * l, -u[2] * l], [-v[0] * w, -v[1] * w, -v[2] * w]], m = norm([n[0] * 1.5 + j[0], n[1] * 1.5 + j[1] + 0.25, n[2] * 1.5 + j[2]]);
      for (const k of [0, 1, 2, 0, 2, 3]) out.push(c[0], c[1], c[2], q[k][0], q[k][1], q[k][2], m[0], m[1], m[2], 1, ao, id, 0);
    }
  }
  /** kind 0 spreading oak, 1 tall pecan or cottonwood, 2 round elm, 3 cedar. detail 1 = near, 0 = far. About 11 m tall at size 1. */
  function treeMesh(kind, detail) {
    const r = rng(71 + kind * 13), out = [], blobs = [], H = [9.2, 12.5, 10, 7.5][kind];
    if (kind === 3) { for (let i = 0; i < 7; i++) { const t = i / 6; blobs.push([(r() - 0.5) * 0.5, 1.3 + t * 5.6, (r() - 0.5) * 0.5, lerp(2.1, 0.55, t), 0.85]); } }
    else {
      const n = [9, 8, 7][kind], R = [3.5, 2.3, 2.6][kind], y0 = [4.2, 4.2, 4.0][kind], y1 = [7.4, 10.8, 8.4][kind];
      for (let i = 0; i < n; i++) { const t = i / (n - 1), a = i * 2.4 + r() * 0.8, k = Math.sin((0.18 + t * 0.72) * Math.PI) * R; blobs.push([Math.cos(a) * k, lerp(y0, y1, t) + (r() - 0.5) * 0.5, Math.sin(a) * k, (kind === 0 ? 2.15 : 1.9) * (0.85 + r() * 0.35), 0.78]); }
      blobs.push([0, (y0 + y1) / 2 + 0.7, 0, R * 0.8, 0.95]);
    }
    const mid = blobs.reduce((s, b) => s + b[1], 0) / blobs.length, hy = H - mid;
    const S = detail ? 6 : 4, tr = [0.42, 0.36, 0.34, 0.24][kind], bend = (r() - 0.5) * 0.8;
    tube(out, [[0, -1.2, 0, tr * 1.7], [0, 0.3, 0, tr * 1.15], [bend * 0.4, 2.4, 0.1, tr * 0.85], [bend, mid, 0.2, tr * 0.5]], S, r);
    if (kind !== 3) blobs.slice(0, detail ? 7 : 3).forEach((b) => { const y = 2.1 + r() * 1.2; tube(out, [[bend * 0.4, y, 0.1, tr * 0.45], [b[0] * 0.5, lerp(y, b[1], 0.6), b[2] * 0.5, tr * 0.28], [b[0] * 0.95, b[1], b[2] * 0.95, tr * 0.10]], detail ? 5 : 3, r); });
    const per = detail ? 78 : 12, size = detail ? 0.40 : 0.98;
    blobs.forEach((b) => { for (let i = 0; i < per; i++) {
      const y = 1 - 2 * (i + r()) / per, a = i * 2.39996 + r(), s = Math.sqrt(Math.max(0, 1 - y * y)), n = [Math.cos(a) * s, y, Math.sin(a) * s], k = b[3] * (0.80 + r() * 0.26);
      if (n[1] < -0.55 && r() < 0.6) continue;
      const c = [b[0] + n[0] * k, b[1] + n[1] * k * b[4], b[2] + n[2] * k], o = norm([c[0], (c[1] - mid) * 1.1, c[2]]), m = norm([n[0] + o[0] * 0.9, n[1] + o[1] * 0.9, n[2] + o[2] * 0.9]);
      const depth = Math.min(1, Math.hypot(c[0], (c[1] - mid) * 0.8, c[2]) / (kind === 3 ? 2.2 : 4.2)), ao = clamp(0.25 + 0.45 * depth + 0.40 * (c[1] - mid) / hy + 0.12 * n[1], 0.12, 1);
      leaf(out, c, m, size * (0.75 + r() * 0.6), ao, r, kind === 3 ? 1.3 : 1);
    } });
    return new Float32Array(out);
  }
  /** A willow bush: a fan of whips with narrow leaves, about 3 m tall at size 1. */
  function willowMesh(detail) {
    const r = rng(5), out = [], n = detail ? 13 : 6;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832 + r(), ln = 0.25 + r() * 0.85, h = 1.9 + r() * 1.4, p = (t) => [Math.cos(a) * ln * t * (0.6 + t * 0.9), h * (t - 0.18 * t * t * ln), Math.sin(a) * ln * t * (0.6 + t * 0.9)];
      if (detail) tube(out, [[...p(-0.05), 0.035], [...p(0.5), 0.025], [...p(1), 0.008]], 3, r);
      const m = detail ? 12 : 6; for (let k = 0; k < m; k++) { const t = 0.22 + 0.8 * (k + r()) / m, c = p(t), d = norm([Math.cos(a) + (r() - 0.5), 0.5 + (r() - 0.3), Math.sin(a) + (r() - 0.5)]); c[0] += (r() - 0.5) * 0.35; c[2] += (r() - 0.5) * 0.35; leaf(out, c, d, detail ? 0.20 : 0.36, clamp(0.35 + t * 0.7, 0, 1), r, 1.7); }
    }
    return new Float32Array(out);
  }
  function stoneMesh(fine) {                           // a lumpy ball, 80 triangles or 20
    const t = (1 + Math.sqrt(5)) / 2; let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const key = {}, mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (key[k] == null) { key[k] = V.length; V.push(norm([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2])); } return key[k]; };
    if (fine) F = [].concat(...F.map(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }));
    V = V.map((v, i) => { const k = 0.84 + 0.30 * hash(i, 3, 1); return [v[0] * k, v[1] * k, v[2] * k]; }); return new Float32Array([].concat(...F.map((f) => [].concat(...f.map((i) => V[i])))));
  }

  // leaf colours in the last week of October: mostly green going gold, some rust and red, dark cedars
  const LEAVES = [
    [[0.155, 0.185, 0.045], [0.25, 0.235, 0.05], [0.34, 0.125, 0.032], [0.40, 0.255, 0.045]],
    [[0.46, 0.315, 0.045], [0.33, 0.285, 0.05], [0.50, 0.27, 0.038], [0.22, 0.24, 0.055]],
    [[0.36, 0.30, 0.055], [0.43, 0.19, 0.035], [0.20, 0.225, 0.05], [0.34, 0.085, 0.030]],
    [[0.060, 0.098, 0.045], [0.075, 0.105, 0.042], [0.055, 0.085, 0.045], [0.085, 0.110, 0.045]]
  ];
  const BRUSH = { dig: [1, 0.48, 0.30], pile: [0.42, 0.72, 1], gravel: [1, 0.93, 0.78], willow: [0.80, 0.95, 0.35], grass: [1, 0.80, 0.30], tree: [0.45, 0.90, 0.40], step: [0.95, 0.88, 0.75] };

  // ------------------------------------------------------------------------------------------------
  function BenchView(gl, run, o) {
    o = o || {}; this.gl = gl; this.want = o.quality || 'auto'; this.cssW = 800; this.cssH = 600; this.tanh = TANH; this.dpr = 1; this.scale = 1; this.ins = { top: 0, right: 0, bottom: 0, left: 0 };
    this.frame = 0; this.time = null; this.touched = false; this.cam = { x: 0, z: 0, yaw: 0.5, pitch: 0.8, dist: 600 }; this.P = {}; this.stats = { ms: 0, scale: 1 };
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); gl.getExtension('EXT_color_buffer_float');
    if (this.want === 'auto') { const w = window.innerWidth || 1000, h = window.innerHeight || 800, coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); this.level = coarse || Math.min(w, h) < 600 ? 'low' : 'high'; } else this.level = QUALITY[this.want] ? this.want : 'high';
    this.q = Object.assign({}, QUALITY[this.level]);
    this._programs(); this._statics(); this._pictures(); this.setRun(run);
  }
  const V = BenchView.prototype;

  // ---------------------------------------------------------------- setting up
  V._prog = function (name, vs, fs, defs) {
    const gl = this.gl, d = '#define TAPS ' + this.q.taps + '\n#define FINE ' + this.q.fine + '\n' + (defs || ''), put = (s) => (s.startsWith(HEAD) ? HEAD + d + s.slice(HEAD.length) : HEAD + d + s);
    const mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, put(s)); gl.compileShader(h); return h; }, a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs), p = gl.createProgram();
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); this.P[name] = { p, a, b, name, u: null };
  };
  const UNIT = { uP0: 0, uP1: 1, uP2: 2, uP3: 3, uLT: 4, uNz: 5, uSh: 6, uGr: 7, uRp: 8, uT: 9, uG: 10, uW: 11, uH: 12, uI: 13, uS: 7, uGn: 15 };
  /** Make a program current and give it its numbers. Checked for errors the first time it is used, so they can all be compiled at once. */
  V._use = function (name, vals) {
    const gl = this.gl, P = this.P[name];
    if (!P.u) {
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error('[stream table] ' + name + ': ' + (gl.getShaderInfoLog(P.a) || '') + (gl.getShaderInfoLog(P.b) || '') + (gl.getProgramInfoLog(P.p) || ''));
      P.u = {}; gl.useProgram(P.p); const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i), k = a.name.replace('[0]', ''); P.u[k] = { l: gl.getUniformLocation(P.p, a.name), t: a.type }; if (k in UNIT) gl.uniform1i(P.u[k].l, UNIT[k]); }
    }
    gl.useProgram(P.p); this.now = P; if (vals) this._set(vals);
  };
  V._set = function (vals) {
    const gl = this.gl, u = this.now.u;
    for (const k in vals) { const q = u[k], v = vals[k]; if (!q) continue;
      if (typeof v === 'number') gl.uniform1f(q.l, v); else if (v.length === 16) gl.uniformMatrix4fv(q.l, false, v); else if (v.length === 2) gl.uniform2fv(q.l, v); else if (v.length === 3) gl.uniform3fv(q.l, v); else gl.uniform4fv(q.l, v); }
  };
  V._bind = function (unit, tex, target) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, tex); };

  V._programs = function () {
    const p = (n, v, f, d) => this._prog(n, v, f, d);
    p('noise', FULL, NOISE); p('relief', FULL, RELIEF); p('calm', FULL, CALM); p('prep', FULL, PREP); p('skyseen', FULL, SKYSEEN); p('scan', FULL, SCAN); p('spot', SPOT_VS, SPOT_FS);
    p('land', LAND_VS, LAND_FS); p('landD', LAND_VS, NONE_FS); p('water', LAND_VS, WATER_FS, '#define WATER\n'); p('wall', WALL_VS, WALL_FS); p('table', TABLE_VS, TABLE_FS); p('line', LINE_VS, LINE_FS);
    p('tree', TREE_VS, TREE_FS); p('treeD', TREE_VS, NONE_FS); p('grass', GRASS_VS, GRASS_FS); p('stone', STONE_VS, STONE_FS); p('rock', STONE_VS, STONE_FS, '#define BOULDER\n'); p('rockD', STONE_VS, NONE_FS, '#define BOULDER\n'); p('log', LOG_VS, STONE_FS); p('logD', LOG_VS, NONE_FS);
  };

  V._tex = function (w, h, fmt, o) {
    const gl = this.gl, t = gl.createTexture(), F = { f16: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], f32: [gl.RGBA32F, gl.RGBA, gl.FLOAT], r32: [gl.R32F, gl.RED, gl.FLOAT], u8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], d24: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT] }[fmt], l = fmt === 'f32' || fmt === 'r32' ? gl.NEAREST : gl.LINEAR; o = o || {};
    this._bind(14, t); gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], null); const wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : l); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, l); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    if (fmt === 'd24') { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    return t;
  };
  V._fbo = function (texs, depth) {
    const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    texs.forEach((t, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    if (texs.length) gl.drawBuffers(texs.map((_, k) => gl.COLOR_ATTACHMENT0 + k)); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) console.error('[stream table] a drawing target is not usable: ' + s); return f;
  };

  /** Things that never change: noise, meshes, buffers. */
  V._statics = function () {
    const gl = this.gl, S = this.S = { bufs: [], vaos: [], texs: [], fbos: [] }, buf = (d, t, u) => { const b = gl.createBuffer(); gl.bindBuffer(t || gl.ARRAY_BUFFER, b); gl.bufferData(t || gl.ARRAY_BUFFER, d, u || gl.STATIC_DRAW); S.bufs.push(b); return b; }, vao = () => { const v = gl.createVertexArray(); gl.bindVertexArray(v); S.vaos.push(v); return v; };
    const attr = (l, n, stride, off, div) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(l, 1); };
    // a piece of land: 33 x 33 corners worked out from their number, so only the list of triangles is needed, and where each piece goes
    const ix = new Uint16Array(32 * 32 * 6); let k = 0; for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const a = j * 33 + i; ix[k++] = a; ix[k++] = a + 33; ix[k++] = a + 1; ix[k++] = a + 1; ix[k++] = a + 33; ix[k++] = a + 34; }
    S.land = vao(); S.landI = buf(ix, gl.ELEMENT_ARRAY_BUFFER); S.landB = buf(64 * 96 * 8, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); attr(0, 2, 8, 0, 1);
    S.none = vao();
    // plants. inst: 12 numbers per plant
    S.inst = buf(3200 * 48, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); S.instS = buf(3200 * 48, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    const plant = (m, inst) => { const v = vao(), b = buf(m); for (const [l, n, o] of [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 4, 36]]) attr(l, n, VF * 4, o); gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 4; i < 7; i++) attr(i, 4, 48, (i - 4) * 16, 1); return { v, b, n: m.length / VF, inst }; };
    S.trees = [0, 1, 2, 3].map((t) => [0, 1].map((d) => plant(treeMesh(t, d), S.inst))); S.willow = [0, 1].map((d) => plant(willowMesh(d), S.inst));
    S.treesS = S.trees.map((t) => { const v = vao(); gl.bindBuffer(gl.ARRAY_BUFFER, t[0].b); for (const [l, n, o] of [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 4, 36]]) attr(l, n, VF * 4, o); gl.bindBuffer(gl.ARRAY_BUFFER, S.instS); for (let i = 4; i < 7; i++) attr(i, 4, 48, (i - 4) * 16, 1); return { v, n: t[0].n, inst: S.instS }; });
    { const t = S.willow[0], v = vao(); gl.bindBuffer(gl.ARRAY_BUFFER, t.b); for (const [l, n, o] of [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 4, 36]]) attr(l, n, VF * 4, o); gl.bindBuffer(gl.ARRAY_BUFFER, S.instS); for (let i = 4; i < 7; i++) attr(i, 4, 48, (i - 4) * 16, 1); S.willowS = { v, n: t.n, inst: S.instS }; }
    { const v = vao(); gl.bindBuffer(gl.ARRAY_BUFFER, S.instS); for (let i = 4; i < 6; i++) attr(i, 4, 48, (i - 4) * 16, 1); S.spot = { v, inst: S.instS }; }
    // a clump of grass: blades of five corners
    const nb = this.level === 'low' ? 5 : 7, g = [], gi = [], r = rng(3); for (let b = 0; b < nb; b++) { const a = b * 2.39996 + r() * 0.6, w = r(), o = b * 5; g.push(-1, 0, a, w, 1, 0, a, w, -0.8, 0.5, a, w, 0.8, 0.5, a, w, 0, 1, a, w); gi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
    S.grass = { v: vao(), n: gi.length }; buf(new Float32Array(g)); attr(0, 4, 16, 0); buf(new Uint16Array(gi), gl.ELEMENT_ARRAY_BUFFER);
    { const v = [], N = 9, E = 6, put = (x, a, e) => v.push(x, Math.cos(a), Math.sin(a), e); for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832; for (let k = 0; k < E; k++) { const x = k / E * 2 - 1, y = (k + 1) / E * 2 - 1; put(x, a, 0); put(x, b, 0); put(y, a, 0); put(y, a, 0); put(x, b, 0); put(y, b, 0); } for (const x of [-1, 1]) { put(x, a, 1); put(x, b, 1); v.push(x, 0, 0, 1); } }
      const lb = buf(new Float32Array(v)); S.logB = buf(48 * 32, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); S.log = { v: vao(), n: v.length / 4 }; gl.bindBuffer(gl.ARRAY_BUFFER, lb); attr(0, 3, 16, 0); attr(1, 1, 16, 12); gl.bindBuffer(gl.ARRAY_BUFFER, S.logB); attr(4, 4, 32, 0, 1); attr(5, 4, 32, 16, 1); }
    const st = stoneMesh(this.q.fine); S.stone = { v: vao(), n: st.length / 3 }; const sb = buf(st); attr(0, 3, 12, 0); S.rockB = buf(600 * 16, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); S.rock = { v: vao(), n: st.length / 3 }; gl.bindBuffer(gl.ARRAY_BUFFER, sb); attr(0, 3, 12, 0); gl.bindBuffer(gl.ARRAY_BUFFER, S.rockB); attr(4, 4, 16, 0, 1);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    // noise
    S.nz = this._tex(256, 256, 'u8', { repeat: 1, mips: 1 }); S.rp = this._tex(256, 256, 'u8', { repeat: 1, mips: 1 }); const f = this._fbo([S.nz, S.rp]); this._plain(); gl.viewport(0, 0, 256, 256); this._use('noise'); gl.bindVertexArray(S.none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    for (const t of [S.nz, S.rp]) { this._bind(14, t); gl.generateMipmap(gl.TEXTURE_2D); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, this.q.fine ? 8 : 2); }
    S.texs.push(S.nz, S.rp); gl.deleteFramebuffer(f);
    S.sun = this._tex(this.q.shadow, this.q.shadow, 'd24'); S.sunF = this._fbo([], S.sun); S.texs.push(S.sun); S.fbos.push(S.sunF);
    S.light = this._tex(240, 360, 'u8'); S.lightF = this._fbo([S.light]); S.texs.push(S.light); S.fbos.push(S.lightF); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  /** The ground pictures: one stack of nine, plain colours until each picture has arrived. */
  V._pictures = function () {
    const gl = this.gl, T = gl.TEXTURE_2D_ARRAY, t = this.S.pics = gl.createTexture(); this.S.texs.push(t); this._bind(7, t, T); gl.texStorage3D(T, 10, gl.SRGB8_ALPHA8, 512, 512, PICS.length);
    const flat = new Uint8Array(512 * 512 * 4); PICS.forEach((_, i) => { for (let k = 0; k < flat.length; k += 4) { flat[k] = MEAN[i][0]; flat[k + 1] = MEAN[i][1]; flat[k + 2] = MEAN[i][2]; flat[k + 3] = 255; } gl.texSubImage3D(T, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, flat); });
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (this.aniso) gl.texParameterf(T, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, this.q.fine ? 8 : 3); gl.generateMipmap(T); this.waiting = [];
    const g = this.S.relief = gl.createTexture(); this.S.texs.push(g); this._bind(15, g, T); gl.texStorage3D(T, 9, gl.RGBA8, 256, 256, PICS.length); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); this._relief();
    const asset = Creek.asset || ((p) => (Creek.ASSETS && Creek.ASSETS[p]) || p); let left = PICS.length; this.ready = new Promise((done) => {
      const one = () => { if (--left === 0) done(); };
      PICS.forEach((n, i) => { const im = new Image(); im.onload = () => { this.waiting.push([i, im]); one(); }; im.onerror = one; im.src = asset('assets/ground/' + n + '.webp'); });
    });
  };
  V._pictureIn = function () {                        // one picture a frame, so nothing stutters
    const gl = this.gl, w = this.waiting.shift(); if (!w) return; const T = gl.TEXTURE_2D_ARRAY; this._bind(7, this.S.pics, T); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    try { gl.texSubImage3D(T, 0, 0, 0, w[0], 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, w[1]); } catch (e) { return; }        // a page opened from disk without its pictures packed in: keep the plain colour
    if (!this.waiting.length) { gl.generateMipmap(T); this._relief(); }
  };
  V._relief = function () {
    const gl = this.gl, T = gl.TEXTURE_2D_ARRAY, f = gl.createFramebuffer(); this._plain(); this._bind(15, null, T); this._bind(7, this.S.pics, T); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, 256, 256); this._use('relief'); gl.bindVertexArray(this.S.none);
    for (let i = 0; i < PICS.length; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.S.relief, 0, i); this._set({ uLy: i }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); this._bind(15, this.S.relief, T); gl.generateMipmap(T);
  };

  /** Everything off, the way the engine expects to find it. */
  V._plain = function () { const gl = this.gl; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.bindVertexArray(null); };

  /** Look at another reach (or the same one started over). */
  V.setRun = function (run) {
    const gl = this.gl; this.run = run; const s = run.sim, w = run.world.T; this.W = run.mapW; this.H = run.mapH;
    if (!this.D || this.D.nx !== s.nx || this.D.ny !== s.ny) {
      this._drop(); const D = this.D = { nx: s.nx, ny: s.ny, dx: s.dx }, pw = D.pw = Math.round(this.W * this.q.ss), ph = D.ph = Math.round(this.H * this.q.ss);
      D.p = [this._tex(pw, ph, 'f16'), this._tex(pw, ph, 'u8'), this._tex(pw, ph, 'u8'), this._tex(pw, ph, 'f16')]; D.pf = this._fbo(D.p); D.c = [this._tex(s.nx, s.ny, 'r32')]; D.cf = this._fbo(D.c);
      const sw = D.sw = Math.ceil(s.nx / 2), sh = D.sh = Math.ceil(s.ny / 2); D.s = [this._tex(sw, sh, 'f32'), this._tex(sw, sh, 'u8'), this._tex(sw, sh, 'u8')]; D.sf = this._fbo(D.s);
      D.pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, D.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, sw * sh * 24, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const n = s.nx * s.ny; D.h = new Float32Array(n); D.cov = new Uint8Array(n); D.gro = new Float32Array(n); D.dep = new Float32Array(n);
    }
    let rk = 1e9, tp = -1e9; for (let i = 0; i < w.length; i += 4) { if (w[i + 1] < rk) rk = w[i + 1]; if (w[i] > tp) tp = w[i]; }
    this.zTop = 10 + run.setup.fall * this.H; this.fall = run.setup.fall; this.zMid = this.zTop - this.fall * this.H / 2; this.shale = rk - 1.3; this.base = (rk - 1.3 - 2.8 - this.zMid) * VEX; this.top = (tp - this.zMid) * VEX;
    this.fresh = true; if (!this.camSet) this.fit();
    if (run.on) run.on('reset', () => { if (this.run === run) this.fresh = true; });
  };
  V._drop = function () { const gl = this.gl, D = this.D; if (!D) return; [].concat(D.p, D.s, D.c).forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(D.pf); gl.deleteFramebuffer(D.cf); gl.deleteFramebuffer(D.sf); gl.deleteBuffer(D.pbo); if (D.sync) gl.deleteSync(D.sync); this.D = null; };
  V.dispose = function () {
    const gl = this.gl, S = this.S; if (this.tqry) { if (this.timing) gl.endQuery(this.tq.TIME_ELAPSED_EXT); gl.deleteQuery(this.tqry); this.tqry = null; } this._drop(); for (const k in this.P) { gl.deleteProgram(this.P[k].p); gl.deleteShader(this.P[k].a); gl.deleteShader(this.P[k].b); }
    S.bufs.forEach((b) => gl.deleteBuffer(b)); S.vaos.forEach((v) => gl.deleteVertexArray(v)); S.texs.forEach((t) => gl.deleteTexture(t)); S.fbos.forEach((f) => gl.deleteFramebuffer(f)); this.P = {}; this.run = null; this.waiting = [];
  };

  // ---------------------------------------------------------------- the camera
  // cam: looks at (x, z) on the valley floor from `dist` away; yaw 0 = looking north (upstream); pitch = how far down it looks
  V._eye = function (c) {
    c = c || this.cam; const cp = Math.cos(c.pitch), f = [-Math.sin(c.yaw) * cp, -Math.sin(c.pitch), -Math.cos(c.yaw) * cp], ty = this._floor(c.z) - 2, t = [c.x, ty, c.z], e = [t[0] - f[0] * c.dist, t[1] - f[1] * c.dist, t[2] - f[2] * c.dist], r = norm(cross(f, [0, 1, 0])), u = cross(r, f); return { e, f, r, u, t };
  };
  V._floor = function (z) { return (this.zTop - this.fall * (z + this.H / 2) - this.zMid) * VEX; };
  V._shift = function () { const i = this.ins, W = this.cssW, H = this.cssH; return [(i.left - i.right) / W, (i.bottom - i.top) / H]; };       // the middle of the free part of the screen
  V._matrix = function (c) {
    const E = this._eye(c), a = this.cssW / this.cssH, s = this._shift(), near = Math.max(2, (c || this.cam).dist * 0.05), far = 5000, k = 1 / this.tanh;
    const V0 = new Float32Array([E.r[0], E.u[0], -E.f[0], 0, E.r[1], E.u[1], -E.f[1], 0, E.r[2], E.u[2], -E.f[2], 0, -dot(E.r, E.e), -dot(E.u, E.e), dot(E.f, E.e), 1]);
    const Pm = new Float32Array([k / a, 0, 0, 0, 0, k, 0, 0, -s[0], -s[1], -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]); E.vp = mul(Pm, V0); return E;
  };
  V._to = function (E, p) { const m = E.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * this.cssW, (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * 0.5) * this.cssH, w]; };
  V._ray = function (px, py, E) { E = E || this._eye(); const s = this._shift(), a = this.cssW / this.cssH, x = (px / this.cssW * 2 - 1 - s[0]) * this.tanh * a, y = (1 - py / this.cssH * 2 - s[1]) * this.tanh; return { o: E.e, d: norm([E.f[0] + E.r[0] * x + E.u[0] * y, E.f[1] + E.r[1] * x + E.u[1] * y, E.f[2] + E.r[2] * x + E.u[2] * y]) }; };
  V._onPlane = function (px, py, y, E) { const r = this._ray(px, py, E); if (r.d[1] > -0.02) return null; const t = (y - r.o[1]) / r.d[1]; return [r.o[0] + r.d[0] * t, r.o[2] + r.d[2] * t]; };

  V._limit = function () {
    const c = this.cam, z = clamp(1 - c.dist / (this.fitDist || 600), 0, 1); c.pitch = clamp(c.pitch, 0.20, 1.45); c.dist = clamp(c.dist, 26, (this.fitDist || 600) * 1.5);
    const mx = this.W / 2 * (0.35 + 0.65 * Math.min(1, z * 2)), mz = this.H / 2 * (0.35 + 0.65 * Math.min(1, z * 2)); c.x = clamp(c.x, -mx, mx); c.z = clamp(c.z, -mz, mz);
    // never inside a hill, never under the table
    for (let i = 0; i < 12; i++) { const e = this._eye().e, x = e[0] + this.W / 2, y = e[2] + this.H / 2, inside = x > 0 && y > 0 && x < this.W && y < this.H, low = inside ? this._surf(x, y) + 4 : this.base + 12; if (e[1] > low) break; c.pitch += 0.04; }
  };
  V.orbit = function (dx, dy) { this._user(); this.cam.yaw -= dx * 0.0062; this.cam.pitch += dy * 0.0050; this._limit(); };
  V.pan = function (dx, dy) {
    this._user(); const s = this._shift(), cx = (0.5 + s[0] / 2) * this.cssW, cy = (0.5 - s[1] / 2) * this.cssH, y = this._floor(this.cam.z), a = this._onPlane(cx, cy, y), b = this._onPlane(cx + dx * 0.5, cy + dy * 0.5, y), d = this._onPlane(cx - dx * 0.5, cy - dy * 0.5, y); if (!a) return;
    if (b && d) { this.cam.x += d[0] - b[0]; this.cam.z += d[1] - b[1]; } this._limit();
  };
  V.zoom = function (f, px, py) {
    this._user(); if (!(f > 0)) return; if (px == null) { const s = this._shift(); px = (0.5 + s[0] / 2) * this.cssW; py = (0.5 - s[1] / 2) * this.cssH; }
    const p = this.pick(px, py), y = p ? this._surf(p.x, p.y) : this._floor(this.cam.z), a = this._onPlane(px, py, y), d0 = this.cam.dist; this.cam.dist /= f; this._limit(); if (f > 1 && this.cam.dist > d0) this.cam.dist = d0;
    const b = this._onPlane(px, py, y); if (a && b) { this.cam.x += clamp(a[0] - b[0], -400, 400); this.cam.z += clamp(a[1] - b[1], -400, 400); this._limit(); }
  };
  V._user = function () { this.touched = true; this.glide = null; };

  /** The whole block, turned and placed for the shape of the free part of the screen. */
  V.fit = function () {
    const i = this.ins, w = Math.max(60, this.cssW - i.left - i.right), h = Math.max(60, this.cssH - i.top - i.bottom), t = smooth(0.62, 1.6, w / h);
    const c = { x: 0, z: 0, yaw: lerp(-0.16, -0.92, t), pitch: lerp(0.98, 0.66, t), dist: 600 }, W = this.W / 2, H = this.H / 2, X0 = i.left + w * 0.035, X1 = this.cssW - i.right - w * 0.035, Y0 = i.top + h * 0.03, Y1 = this.cssH - i.bottom - h * 0.03, pts = [];
    for (const x of [-W, W]) for (const z of [-H, H]) { pts.push([x, this.base, z]); pts.push([x, this._floor(z) + 15, z]); }
    const box = () => { const E = this._matrix(c); let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (const p of pts) { const q = this._to(E, p); if (q[2] < 1) return [-1e9, 1e9, -1e9, 1e9]; a = Math.min(a, q[0]); b = Math.max(b, q[0]); d = Math.min(d, q[1]); e = Math.max(e, q[1]); } return [a, b, d, e]; };
    for (let k = 0; k < 26; k++) {
      const b = box(), g = Math.max((b[1] - b[0]) / (X1 - X0), (b[3] - b[2]) / (Y1 - Y0)); c.dist *= clamp(g, 0.6, 1.6) ** 0.9;
      const s = 2 * c.dist * this.tanh / this.cssH, ex = ((b[0] + b[1]) / 2 - (X0 + X1) / 2) * s, ey = ((b[2] + b[3]) / 2 - (Y0 + Y1) / 2) * s / Math.sin(c.pitch), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); c.x += (cy * ex + sy * ey) * 0.8; c.z += (-sy * ex + cy * ey) * 0.8;
    }
    this.fitDist = c.dist; this.touched = false; if (this.camSet && this.frame > 1) this.glide = { from: Object.assign({}, this.cam), to: c, t: 0 }; else this.cam = c; this.camSet = true;
  };
  V.setInsets = function (o) { const n = Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, o), a = this.ins; if (n.top === a.top && n.right === a.right && n.bottom === a.bottom && n.left === a.left) return; this.ins = n; if (!this.touched) this.fit(); };
  V.resize = function (w, h, dpr) {
    w = Math.max(1, w); h = Math.max(1, h); const same = w === this.cssW && h === this.cssH; this.cssW = w; this.cssH = h; this.tanh = TANH * clamp(Math.sqrt(h / w), 1, 1.5); this.dpr = dpr || 1; this._size(); if (!same && !this.touched) { this.fit(); if (this.glide) { this.cam = this.glide.to; this.glide = null; } }
  };
  V._size = function () {                             // how many dots to draw: sharp enough for the screen, few enough for the chip
    const q = this.q; let k = Math.min(this.dpr, q.px); const n = this.cssW * this.cssH * k * k; if (n > q.maxPx) k *= Math.sqrt(q.maxPx / n); k *= this.scale;
    const cv = this.gl.canvas, w = Math.max(2, Math.round(this.cssW * k)), h = Math.max(2, Math.round(this.cssH * k)); if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h; this.k = k;
  };

  // ---------------------------------------------------------------- where is the finger?
  /** Height of what is on top at a spot on the map (ground, or water over it), in drawing units. */
  V._surf = function (x, y) {
    const D = this.D; if (!D || !D.h) return this._floor(y - this.H / 2); const u = clamp(x / D.dx - 0.5, 0, D.nx - 1.001), v = clamp(y / D.dx - 0.5, 0, D.ny - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * D.nx + i, h = (q) => D.h[q] + (D.dep[q] > 0.03 ? D.dep[q] : 0);
    return ((h(k) * (1 - f) + h(k + 1) * f) * (1 - g) + (h(k + D.nx) * (1 - f) + h(k + D.nx + 1) * f) * g - this.zMid) * VEX;
  };
  V.pick = function (px, py) {
    const r = this._ray(px, py), W = this.W, H = this.H, top = this.top + 6, o = r.o, d = r.d; let a = 0, b = 6000;
    for (const [p, v, m] of [[o[0] + W / 2, d[0], W], [o[2] + H / 2, d[2], H]]) { if (Math.abs(v) < 1e-6) { if (p < 0 || p > m) return null; continue; } const t0 = -p / v, t1 = (m - p) / v; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1)); }
    if (Math.abs(d[1]) > 1e-6) { const t0 = (this.base - o[1]) / d[1], t1 = (top - o[1]) / d[1]; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1)); } if (a >= b) return null;
    const at = (t) => o[1] + d[1] * t - this._surf(o[0] + d[0] * t + W / 2, o[2] + d[2] * t + H / 2), st = Math.max(0.35, (b - a) / 700); let t = a, was = at(a); if (was < 0) return null;       // it meets a cut side first
    for (t = a + st; t <= b + st; t += st) { const e = at(Math.min(t, b)); if (e <= 0) { let l = t - st, h = Math.min(t, b); for (let k = 0; k < 12; k++) { const m = (l + h) / 2; if (at(m) > 0) l = m; else h = m; } return { x: clamp(o[0] + d[0] * h + W / 2, 0, W), y: clamp(o[2] + d[2] * h + H / 2, 0, H) }; } was = e; }
    return null;
  };
  V.project = function (x, y) { const E = this._matrix(), p = this._to(E, [x - this.W / 2, this._surf(x, y), y - this.H / 2]); return { x: p[0], y: p[1], visible: p[2] > 0 && p[0] >= 0 && p[1] >= 0 && p[0] <= this.cssW && p[1] <= this.cssH }; };

  // ---------------------------------------------------------------- the land comes back to the processor
  V._scanFull = function () {                          // all at once: only when a reach is opened or started over
    const D = this.D, T = this.run.sim.readTerrain(), W = this.run.sim.readWater(); for (let i = 0; i < D.h.length; i++) { D.h[i] = T[i * 4]; D.cov[i] = Math.round(T[i * 4 + 2]); D.gro[i] = T[i * 4 + 3]; D.dep[i] = W[i * 4]; }
    if (D.sync) { this.gl.deleteSync(D.sync); D.sync = null; } this._plants(true); D.at = this.time;
  };
  V._scan = function (v) {
    const gl = this.gl, D = this.D, n = D.sw * D.sh;
    if (D.sync) {
      const st = gl.clientWaitSync(D.sync, 0, 0); if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED) return; gl.deleteSync(D.sync); D.sync = null;
      if (!D.b) { D.b = new ArrayBuffer(n * 24); D.bf = new Float32Array(D.b, 0, n * 4); D.b1 = new Uint8Array(D.b, n * 16, n * 4); D.b2 = new Uint8Array(D.b, n * 20, n * 4); }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, D.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, new Uint8Array(D.b)); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      for (let j = 0; j < D.sh; j++) for (let i = 0; i < D.sw; i++) { const q = (j * D.sw + i) * 4; for (let e = 0; e < 4; e++) { const x = i * 2 + (e & 1), y = j * 2 + (e >> 1); if (x >= D.nx || y >= D.ny) continue; const k = y * D.nx + x; D.h[k] = D.bf[q + e]; D.cov[k] = D.b1[q + e] >> 4; D.gro[k] = (D.b1[q + e] & 15) / 15; D.dep[k] = D.b2[q + e] * 0.02; } }
      this._plants(false); return;
    }
    if (this.time - (D.at || 0) < 0.5 && this.time >= (D.at || 0)) return; D.at = this.time;
    this._bind(9, v.T); this._bind(11, v.W); gl.bindFramebuffer(gl.FRAMEBUFFER, D.sf); gl.viewport(0, 0, D.sw, D.sh); this._use('scan', { uN: [D.nx, D.ny, 0, D.dx] }); gl.bindVertexArray(this.S.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, D.pbo); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, D.sw, D.sh, gl.RGBA, gl.FLOAT, 0); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, D.sw, D.sh, gl.RGBA, gl.UNSIGNED_BYTE, n * 16); gl.readBuffer(gl.COLOR_ATTACHMENT2); gl.readPixels(0, 0, D.sw, D.sh, gl.RGBA, gl.UNSIGNED_BYTE, n * 20);
    gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); D.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  };

  // ---------------------------------------------------------------- trees and willows: who stands where
  const STEP = 5.6, WSTEP = 2.2;
  V._plants = function (all) {
    const D = this.D, nx = Math.floor(this.W / STEP), ny = Math.floor(this.H / STEP), wx = Math.floor(this.W / WSTEP), wy = Math.floor(this.H / WSTEP);
    if (all || !this.tr) { this.tr = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (i + 0.14 + 0.72 * hash(i, j, 1)) * STEP, y = (j + 0.14 + 0.72 * hash(i, j, 2)) * STEP, u = hash(i, j, 3), near = Math.min(x, this.W - x, y, this.H - y); if (near < 1.2) continue;
        const kind = u < 0.40 ? 0 : u < 0.62 ? 1 : u < 0.86 ? 2 : 3, c = LEAVES[kind][Math.floor(hash(i, j, 4) * 3.999)], b = 0.85 + 0.3 * hash(i, j, 5); this.tr.push({ x, y, kind, c: [c[0] * b, c[1] * b, c[2] * b], s: 0.72 + 0.42 * hash(i, j, 6), yaw: hash(i, j, 7) * 6.28, id: hash(i, j, 8), tall: 0.9 + 0.25 * hash(i, j, 9), now: 0, to: 0, fall: 0, state: 0, h0: 0, age: 0, dir: 0, leaf: 1 }); } }
    if (all || !this.wi) { this.wi = []; for (let j = 0; j < wy; j++) for (let i = 0; i < wx; i++) { const b = hash(i, j, 15), g = hash(i, j, 16); this.wi.push({ x: (i + 0.1 + 0.8 * hash(i, j, 11)) * WSTEP, y: (j + 0.1 + 0.8 * hash(i, j, 12)) * WSTEP, id: hash(i, j, 13), yaw: hash(i, j, 14) * 6.28, s: 0.65 + 0.6 * b, c: g < 0.45 ? [0.40, 0.36, 0.065] : g < 0.8 ? [0.27, 0.30, 0.06] : [0.47, 0.32, 0.05], now: 0, to: 0 }); } }
    const cell = (x, y) => clamp(Math.floor(y / D.dx), 0, D.ny - 1) * D.nx + clamp(Math.floor(x / D.dx), 0, D.nx - 1);
    for (const t of this.tr) {
      const k = cell(t.x, t.y), h = D.h[k], is = D.cov[k] === 3 && D.gro[k] > 0.04; if (t.state) continue;                                       // already down
      if (is) { if (!t.to || t.h0 - h > 0.6) { if (t.to && t.now > 0.25 && t.h0 - h > 0.6) { this._topple(t); continue; } t.h0 = h; } t.to = Math.pow(D.gro[k], 0.6); t.h0 = Math.max(h, t.h0 - 0.01); }
      else if (t.to) { if (t.h0 - h > 0.18 && t.now > 0.12) this._topple(t); t.to = 0; }
      if (all) t.now = t.to;
    }
    for (const w of this.wi) { const k = cell(w.x, w.y); w.to = D.cov[k] === 6 ? 0.18 + 0.82 * D.gro[k] : 0; if (all) w.now = w.to; }
    // rocks of a log and rock step
    const r = []; for (let k = 0; k < D.cov.length && r.length < 2380; k++) if (D.cov[k] === 8) { const i = k % D.nx, j = (k / D.nx) | 0; for (let e = 0; e < (D.dx > 1.5 ? 4 : 1); e++) r.push((i + 0.2 + 0.6 * hash(i, j, 21 + e)) * D.dx, (j + 0.2 + 0.6 * hash(i, j, 31 + e)) * D.dx, 0.30 + 0.38 * hash(i, j, 41 + e), hash(i, j, 51 + e)); }
    const had = this.stepKey; this.rocks = r.length / 4; this.stepKey = this.rocks; if (this.rocks) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.S.rockB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(r)); const l = this._logs(); this.logs = l.length / 8; for (let k = 4; k < l.length; k += 8) this.stepKey += ' ' + l[k].toFixed(1); gl.bindBuffer(gl.ARRAY_BUFFER, this.S.logB); if (l.length) gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(l)); gl.bindBuffer(gl.ARRAY_BUFFER, null); }
    if (this.stepKey !== had) this.landNew = true;             // a log came, went or was raised: it needs its shadow, also while the table is paused
  };
  /** The logs of the log steps: every run of step squares gets one trunk along it, a crooked run gets several. */
  V._logs = function () {
    const D = this.D, seen = new Uint8Array(D.cov.length), out = [];
    const lay = (c, deep) => {
      if (out.length >= 48 * 8) return; let mx = 0, my = 0, h = 0, a = 0, b = 0, q = 0; for (const p of c) { mx += p.x; my += p.y; h += p.h; } mx /= c.length; my /= c.length; h /= c.length;
      for (const p of c) { const x = p.x - mx, y = p.y - my; a += x * x; b += y * y; q += x * y; } const way = 0.5 * Math.atan2(2 * q, a - b), ca = Math.cos(way), sa = Math.sin(way); let lo = 1e9, hi = -1e9, off = 0;
      for (const p of c) { const u = (p.x - mx) * ca + (p.y - my) * sa; lo = Math.min(lo, u); hi = Math.max(hi, u); } const bin = [0, 0, 0, 0, 0, 0, 0, 0], num = [0, 0, 0, 0, 0, 0, 0, 0];
      for (const p of c) { const u = (p.x - mx) * ca + (p.y - my) * sa, k = clamp(Math.floor((u - lo) / Math.max(hi - lo, 0.1) * 8), 0, 7); bin[k] += (p.y - my) * ca - (p.x - mx) * sa; num[k]++; } for (let k = 0; k < 8; k++) if (num[k]) off = Math.max(off, Math.abs(bin[k] / num[k]));
      if (hi - lo < 2.5) return; if (off > 1.6 && deep < 3) { const mid = (lo + hi) / 2, side = (p) => (p.x - mx) * ca + (p.y - my) * sa < mid; lay(c.filter(side), deep + 1); lay(c.filter((p) => !side(p)), deep + 1); return; }
      let uu = 0, uh = 0; for (const p of c) { const u = (p.x - mx) * ca + (p.y - my) * sa; uu += u * u; uh += u * (p.h - h); }
      const m = (lo + hi) / 2, tilt = clamp(uh / uu, -0.12, 0.12); out.push(mx + ca * m, my + sa * m + 0.35, (hi - lo) / 2 + 0.6, way, (h + 0.12 + tilt * m - this.zMid) * VEX, 0.42, hash(Math.round(mx * 3), Math.round(my * 3), 61), tilt * VEX);
    };
    for (let k = 0; k < D.cov.length; k++) if (D.cov[k] === 8 && !seen[k]) {
      const c = [], todo = [k]; seen[k] = 1; while (todo.length) { const n = todo.pop(), i = n % D.nx, j = (n / D.nx) | 0; c.push({ x: (i + 0.5) * D.dx, y: (j + 0.5) * D.dx, h: D.h[n] });
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const x = i + di, y = j + dj, o = y * D.nx + x; if (x >= 0 && y >= 0 && x < D.nx && y < D.ny && D.cov[o] === 8 && !seen[o]) { seen[o] = 1; todo.push(o); } } }
      lay(c, 0);
    }
    return out;
  };
  V._topple = function (t) {                          // toward the lowest ground nearby, which is the creek that undercut it
    let best = 1e9, dir = t.yaw; for (let a = 0; a < 16; a++) { const x = t.x + Math.cos(a * 0.3927) * 5, y = t.y + Math.sin(a * 0.3927) * 5; if (x < 0 || y < 0 || x > this.W || y > this.H) continue; const h = this._surf(x, y) + this._surf(t.x + Math.cos(a * 0.3927) * 2.5, t.y + Math.sin(a * 0.3927) * 2.5); if (h < best) { best = h; dir = a * 0.3927; } }
    const far = 7.5 * t.s, y0 = this._surf(t.x, t.y), y1 = this._surf(clamp(t.x + Math.cos(dir) * far, 0, this.W), clamp(t.y + Math.sin(dir) * far, 0, this.H)); t.rest = 1.5708 - clamp(Math.atan2(y1 - y0 + 0.5, far), -0.45, 0.7);        // it comes to rest on the ground it falls on
    t.state = 1; t.fall = 0.02; t.vel = 0.05; t.dir = dir; t.age = 0; t.to = 0;
  };
  V._grow = function (dt) {
    let moving = false; const e = 1 - Math.exp(-dt * 2.2);
    for (const t of this.tr) {
      if (!t.state) { if (Math.abs(t.to - t.now) > 0.002) t.now += (t.to - t.now) * e; continue; }
      t.age += dt; moving = true;
      if (t.state === 1) { t.vel += Math.sin(Math.max(t.fall, 0.12)) * 3.4 * dt; t.fall += t.vel * dt; if (t.fall > t.rest) { t.fall = t.rest; if (t.vel > 0.5) t.vel *= -0.16; else t.state = 2; } }
      else { t.leaf = clamp(1 - (t.age - 2.5) / 7, 0, 1); if (t.age > 16) { t.now *= Math.exp(-dt * 0.9); if (t.now < 0.03) { t.now = 0; t.state = 0; t.fall = 0; t.leaf = 1; t.to = 0; } } }
    }
    for (const w of this.wi) if (Math.abs(w.to - w.now) > 0.002) w.now += (w.to - w.now) * e;
    return moving;
  };
  /** Fill the plant buffer: [first, count] for every kind of tree, near and far, and for willows. pl = the six sides of what the camera sees. */
  V._gather = function (buf, pl, eye, nearAll) {
    const gl = this.gl, q = this.q, A = this.A || (this.A = new Float32Array(3200 * 12)), out = { t: [[0, 0], [0, 0], [0, 0], [0, 0]].map(() => [[0, 0], [0, 0]]), w: [[0, 0], [0, 0]] }; let n = 0;
    const seen = (x, y, z, r) => { if (!pl) return true; for (const p of pl) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
    const put = (t, s, leaf, tall) => { const o = n++ * 12; A[o] = t.x; A[o + 1] = t.y; A[o + 2] = s; A[o + 3] = t.yaw; A[o + 4] = t.fall || 0; A[o + 5] = t.dir || 0; A[o + 6] = leaf; A[o + 7] = t.id; A[o + 8] = t.c[0]; A[o + 9] = t.c[1]; A[o + 10] = t.c[2]; A[o + 11] = tall; };
    const vis = []; for (const t of this.tr) { if (t.now < 0.04) continue; const x = t.x - this.W / 2, z = t.y - this.H / 2; if (!seen(x, this._floor(z) + 6, z, 13)) continue; t.near = eye ? Math.hypot(x - eye[0], eye[1], z - eye[2]) < q.far : nearAll; vis.push(t); }
    for (let k = 0; k < 4; k++) for (let d = 0; d < 2; d++) { const a = n; for (const t of vis) if (t.kind === k && (t.near ? 1 : 0) === d && n < q.trees) put(t, t.s * t.now, t.leaf, t.tall); out.t[k][d] = [a, n - a]; }
    const ws = []; for (const w of this.wi) { if (w.now < 0.03) continue; const x = w.x - this.W / 2, z = w.y - this.H / 2; if (!seen(x, this._floor(z), z, 6)) continue; w.near = eye ? Math.hypot(x - eye[0], eye[1], z - eye[2]) < q.far * 0.5 : false; ws.push(w); }
    // too many bushes in view: each one's own number says whether it is drawn, so the same ones stay while the view moves (counting them off made them swap places)
    const keep = q.shrubs / Math.max(1, ws.length); for (let d = 0; d < 2; d++) { const a = n; for (const w of ws) if (w.id <= keep && (w.near ? 1 : 0) === d && n < 3200) put(w, w.s * w.now * 1.15, 1, 1); out.w[d] = [a, n - a]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, n * 12); gl.bindBuffer(gl.ARRAY_BUFFER, null); return out;
  };
  V._many = function (m, range, tris) {                // draw plants [first, count] with mesh m
    if (!range[1]) return; const gl = this.gl; gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); for (let i = 4; i < (tris ? 6 : 7); i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, range[0] * 48 + (i - 4) * 16);
    if (tris) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, range[1]); else gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, range[1]); this.tris += (tris ? 2 : m.n / 3) * range[1];
  };

  // ---------------------------------------------------------------- pieces of a frame
  V._prep = function (v, lens) {
    const gl = this.gl, D = this.D, B = Creek.CONFIG.bed; this._bind(9, v.T); this._bind(10, v.G); this._bind(11, v.W); this._bind(12, v.H); this._bind(13, v.I); this._bind(5, this.S.nz);
    gl.bindFramebuffer(gl.FRAMEBUFFER, D.cf); gl.viewport(0, 0, D.nx, D.ny); this._use('calm', { uN: [D.nx, D.ny, 1, D.dx], uFl: [this.zTop, this.fall] }); gl.bindVertexArray(this.S.none); gl.drawArrays(gl.TRIANGLES, 0, 3); this._bind(7, D.c[0]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, D.pf); gl.viewport(0, 0, D.pw, D.ph); this._use('prep', { uN: [D.nx, D.ny, D.nx / D.pw, D.dx], uFl: [this.zTop, this.fall], uPh: [B.grain, B.nGrain * B.nGrain, B.shields], uLens: lens }); gl.bindVertexArray(this.S.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /** Which pieces of land the camera sees, and how fine to draw them. */
  V._pieces = function (pl, tris) {
    const gl = this.gl, near = []; let n = 4; const list = (k) => { const s = this.W / k, o = []; for (let j = 0; j < Math.round(this.H / s); j++) for (let i = 0; i < k; i++) { const x = (i + 0.5) * s - this.W / 2, z = (j + 0.5) * s - this.H / 2, y = this._floor(z), r = s * 0.75 + 14; let ok = true; if (pl) for (const p of pl) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) { ok = false; break; } if (ok) o.push(i, j); } return o; };
    let best = list(n); for (const k of [6, 8, 12, 16, 24]) { const l = list(k); if (l.length / 2 * 2048 > tris) break; best = l; n = k; } near.push(...best);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.S.landB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(near)); gl.bindBuffer(gl.ARRAY_BUFFER, null); return { n: near.length / 2, step: this.W / n / 32, k: n };
  };
  V._land = function (pc) { const gl = this.gl; gl.bindVertexArray(this.S.land); gl.drawElementsInstanced(gl.TRIANGLES, 6144, gl.UNSIGNED_SHORT, 0, pc.n); this.tris += pc.n * 2048; };
  V._planes = function (m) { const r = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = r(3), o = []; for (let i = 0; i < 3; i++) { const a = r(i); for (const s of [1, -1]) { const p = [w[0] + s * a[0], w[1] + s * a[1], w[2] + s * a[2], w[3] + s * a[3]], l = Math.hypot(p[0], p[1], p[2]); o.push(p.map((x) => x / l)); } } return o; };

  /** What the sun must see for the part of the block on screen. */
  V._sunView = function (E) {
    const f = SUN.map((a) => -a), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), W = this.W / 2, H = this.H / 2; let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    const add = (x, y, z) => { const p = r[0] * x + r[1] * y + r[2] * z, q = u[0] * x + u[1] * y + u[2] * z; a = Math.min(a, p); b = Math.max(b, p); c = Math.min(c, q); d = Math.max(d, q); };
    let whole = false; if (this.cam.dist > (this.fitDist || 600) * 0.72) whole = true; else for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const p = this._onPlane(this.cssW * i / 4, this.cssH * j / 4, this._floor(this.cam.z), E); if (!p) { if (j < 2) { whole = this.cam.dist > 200; } const e = this._ray(this.cssW * i / 4, this.cssH * j / 4, E).d, l = 260; add(clamp(E.e[0] + e[0] * l, -W, W), 0, clamp(E.e[2] + e[2] * l, -H, H)); continue; } add(clamp(p[0], -W, W), this._floor(p[1]), clamp(p[1], -H, H)); }
    if (whole) { a = c = 1e9; b = d = -1e9; for (const x of [-W, W]) for (const z of [-H, H]) for (const y of [this.base, this.top]) add(x, y, z); } else { a -= 12; b += 12; c -= 14; d += 14; }
    const N = this.q.shadow, q = (v) => Math.pow(1.2, Math.ceil(Math.log(v) / Math.log(1.2))), w = Math.max(20, whole ? (b - a) / 2 : q((b - a) / 2)), h = Math.max(20, whole ? (d - c) / 2 : q((d - c) / 2)), tx = 2 * w / N * 8, ty = 2 * h / N * 8, x = Math.round((a + b) / 2 / tx) * tx, y = Math.round((c + d) / 2 / ty) * ty, z = 420;
    const m = new Float32Array([r[0] / w, u[0] / h, -SUN[0] / z, 0, r[1] / w, u[1] / h, -SUN[1] / z, 0, r[2] / w, u[2] / h, -SUN[2] / z, 0, -x / w, -y / h, 0, 1]); return { m, key: [w, h, x, y].map((v) => v.toFixed(2)).join(), dot: Math.max(w, h) * 2 / N };
  };
  V._shadow = function (sv, land) {
    const gl = this.gl, S = this.S, pl = this._planes(sv.m).slice(0, 4); this.shadowed = (this.shadowed || 0) + 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, S.sunF); gl.viewport(0, 0, this.q.shadow, this.q.shadow); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    const pc = this._pieces(pl, Math.min(this.q.tris, 200e3)), c = Object.assign({}, land, { uVP: sv.m }); this._use('landD', c); this._set({ uSt: pc.step }); this._land(pc);
    if (this.lens === 0) { const g = this._gather(S.instS, pl, null, false); this._use('treeD', c); for (let k = 0; k < 4; k++) this._many(S.treesS[k], g.t[k][0]); this._many(S.willowS, g.w[0]); if (this.rocks) { this._use('rockD', c); gl.bindVertexArray(S.rock.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, S.rock.n, this.rocks); this._use('logD', c); gl.bindVertexArray(S.log.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, S.log.n, this.logs); } }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST);
  };
  V._skylight = function (land) {
    const gl = this.gl, S = this.S; gl.bindFramebuffer(gl.FRAMEBUFFER, S.lightF); gl.viewport(0, 0, 240, 360); this._use('skyseen', { uMap: land.uMap, uSz: [240, 360] }); gl.bindVertexArray(S.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.lens === 0) { const g = this._gather(S.instS, null, null, false), n = g.w[0][0]; gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); this._use('spot', { uMap: land.uMap }); this._many(S.spot, [0, n], true); gl.disable(gl.BLEND); }
  };
  /** Clumps around what the camera looks at, spaced to suit how close it is: two sizes at once, the finer one growing in as you come closer. */
  V._window = function (E, across, sMin, sMax, reach) {
    const c = this.cam, view = c.dist * this.tanh * 2 * Math.max(1, this.cssW / this.cssH) * reach, want = clamp(view / across, sMin, sMax), lv = Math.log2(want / sMin), k = Math.floor(lv + 1e-6), s = sMin * Math.pow(2, k), f = lv - k, ahead = c.dist * 0.10 * Math.cos(c.pitch), cx = c.x + this.W / 2 + E.f[0] * ahead, cy = c.z + this.H / 2 + E.f[2] * ahead, o = [];
    const one = (sp, g) => { const w = sp * across, x = w > this.W * 1.05 ? this.W / 2 : cx, y = w > this.H * 1.05 ? this.H / 2 : cy; o.push({ uGw: [Math.floor((x - w / 2) / sp) * sp, Math.floor((y - w / 2) / sp) * sp, sp, across], uGk: [g, 2 * this.tanh / (this.gl.canvas.height || 1), 0, 0] }); };
    const wide = Math.max(this.W, this.H) * 1.24 / across;       // the widest window covers the whole block, with its soft rim outside it
    if (s * 2 < wide * 0.75) one(wide, 1); one(Math.min(s * 2, wide), 1); if (f < 0.98) one(s, 1 - f); return o;
  };

  // ---------------------------------------------------------------- one frame
  V.draw = function (o) {
    const gl = this.gl, S = this.S, D = this.D, q = this.q, sim = this.run.sim; o = o || {}; const dt = clamp((o.time || 0) - (this.time == null ? o.time || 0 : this.time), 0, 0.1); this.time = o.time || 0;        // growing, falling and gliding go by the clock; o.dt (0 while the table rests) is only for judging speed
     this.frame++; this.tris = 0; if (this.resized) { this.resized = false; this._size(); }
    if (this.glide) { const g = this.glide; g.t = Math.min(1, g.t + dt / 0.55); const k = g.t * g.t * (3 - 2 * g.t), y = Math.atan2(Math.sin(g.to.yaw - g.from.yaw), Math.cos(g.to.yaw - g.from.yaw)); this.cam = { x: lerp(g.from.x, g.to.x, k), z: lerp(g.from.z, g.to.z, k), yaw: g.from.yaw + y * k, pitch: lerp(g.from.pitch, g.to.pitch, k), dist: g.from.dist * Math.pow(g.to.dist / g.from.dist, k) }; if (g.t >= 1) this.glide = null; }
    const timing = this.timing = this._clockOn(); this._plain(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); if (this.waiting.length) this._pictureIn();
    const v = sim.views(), lens = o.lens === 'moved' ? 1 : o.lens === 'push' ? 2 : 0, fresh = this.fresh, turned = lens !== this.lens; this.lens = lens; if (fresh) { this._scanFull(); this.fresh = false; }
    // smooth pictures of the land, when it changed
    const moved = sim.stepCount !== this.seenStep || v.T !== this.seenT || v.W !== this.seenW, br = o.brush && o.brush.on; if (moved) this.dirty = true;
    if (fresh || turned || br || (this.dirty && this.frame % q.every === 0) || this.frame % 5 === 0) { this._prep(v, lens); if (this.dirty || br) this.landNew = true; this.dirty = false; this.seenStep = sim.stepCount; this.seenT = v.T; this.seenW = v.W; }
    this._scan(v); const falling = this._grow(dt); if (falling) this.landNew = true;
    [D.p[0], D.p[1], D.p[2], D.p[3], S.light, S.nz].forEach((t, i) => this._bind(i, t)); this._bind(6, S.sun); this._bind(7, S.pics, gl.TEXTURE_2D_ARRAY); this._bind(15, S.relief, gl.TEXTURE_2D_ARRAY); this._bind(8, S.rp); this._bind(9, v.T); this._bind(10, v.G);
    const E = this._matrix(), land = { uMap: [this.W, this.H, 1 / this.W, 1 / this.H], uZ: [this.zTop, this.fall, this.zMid, this.base], uEye: E.e, uSun: SUN, uTime: this.time, uFar: Math.max(this.cam.dist, 160), uLens: lens, uN: [D.nx, D.ny, 0, D.dx], uSa: [this.shale, 0] };
    const old = this.frame - (this.shAt || 0) >= (falling ? 2 : q.shEvery), sv = this._sunView(E);
    if (fresh || turned || !this.sv || (this.landNew && old) || (sv.key !== this.sv.key && (this.frame - this.shAt > 1 || !this.touched))) {
      if (fresh || turned || this.landNew) { this._bind(4, null); this._skylight(land); this._bind(4, S.light); } this._bind(6, null); this._shadow(sv, land); this._bind(6, S.sun); this.sv = sv; this.shAt = this.frame; this.landNew = false;
    }
    // --- the picture itself
    const sl = o.slice && o.slice.on, tl = o.line && o.line.on, bc = o.brush || {}, sh = q.shadow, back = [0.105, 0.078, 0.060];
    const all = Object.assign(land, { uVP: E.vp, uSM: this.sv.m, uShI: [1 / sh, this.sv.dot * 1.3], uSl: [sl ? o.slice.y - this.H / 2 : 0, sl ? 1 : 0, 0, 0], uBack: back, uTop: this.top - this.base - 8 });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearColor(back[0], back[1], back[2], 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const pl = this._planes(E.vp), pc = this._pieces(pl, q.tris);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); this._use('land', all); this._set({ uSt: pc.step }); this._land(pc); gl.disable(gl.CULL_FACE);
    // the cut sides that face us
    this._use('wall', all); gl.bindVertexArray(S.none); const seg = Math.round(this.W / pc.step), segH = Math.round(this.H / pc.step);
    for (const [n, a, d, c] of [[[0, 0, 1], [0, this.H], [1, 0], seg], [[0, 0, -1], [0, 0], [1, 0], seg], [[1, 0, 0], [this.W, 0], [0, 1], segH], [[-1, 0, 0], [0, 0], [0, 1], segH]]) { const x = n[0] * this.W / 2, z = n[2] * this.H / 2; if (n[0] * (E.e[0] - x) + n[2] * (E.e[2] - z) <= 0) continue; this._set({ uSt: pc.step, uWn: n, uWa: [a[0], a[1], d[0], d[1]] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (c + 1) * 2); }
    if (lens === 0) {
      const g = this._gather(S.inst, pl, E.e, false); this._use('tree', all); for (let k = 0; k < 4; k++) for (let d = 0; d < 2; d++) this._many(S.trees[k][d], g.t[k][d]); for (let d = 0; d < 2; d++) this._many(S.willow[d], g.w[d]);
      this._use('grass', all); gl.bindVertexArray(S.grass.v); for (const w of this._window(E, q.tuft, 0.42, 3.4, 1.05)) { this._set(w); gl.drawElementsInstanced(gl.TRIANGLES, S.grass.n, gl.UNSIGNED_SHORT, 0, q.tuft * q.tuft); this.tris += S.grass.n / 3 * q.tuft * q.tuft; }
      if (this.cam.dist < 260) { this._use('stone', all); gl.bindVertexArray(S.stone.v); const w = this._window(E, q.peb, 0.55, 1.1, 1).find((g) => g.uGw[2] < 2.5), s = smooth(260, 170, this.cam.dist);      // the wider of the two close windows, not the one over the whole block: its stones are giants
        w.uGk[0] = s; this._set(w); gl.drawArraysInstanced(gl.TRIANGLES, 0, S.stone.n, q.peb * q.peb); this.tris += S.stone.n / 3 * q.peb * q.peb; }
    }
    if (this.rocks) { this._use('rock', all); gl.bindVertexArray(S.rock.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, S.rock.n, this.rocks); this._use('log', all); gl.bindVertexArray(S.log.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, S.log.n, this.logs); }
    this._use('table', all); gl.bindVertexArray(S.none); if (E.e[1] > this.base) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this._use('water', all); this._set({ uSt: pc.step }); this._land(pc);
    if (sl || tl || br) {                               // marks: faint where something stands in front of them, clear where nothing does
      this._use('line', all); gl.bindVertexArray(S.none); const k = this.k, c = BRUSH[bc.tool] || [1, 0.95, 0.8], put = (r, kd, n, w, co, da) => { this._set({ uR: r, uKd: [kd, n, w * k], uPx: [gl.canvas.width, gl.canvas.height], uCo: co, uDa: da }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (n + 1) * 2); };
      for (const a of [0.5, 1]) { if (a === 1) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
        if (tl) put([0, o.line.y - this.H / 2, 0, this.W / 2], 1, 240, 2.6, [1, 0.76, 0.22, a], 1);
        if (sl) { const z = o.slice.y - this.H / 2; const part = o.slice.half > 0 && o.slice.half * 2 < this.W; put([0, z, 0, this.W / 2], 1, 240, part ? 1.8 : 2.8, [1, 0.98, 0.92, part ? a * 0.45 : a], 0); if (part) put([clamp(o.slice.x - this.W / 2, -this.W / 2 + o.slice.half, this.W / 2 - o.slice.half), z, 0, o.slice.half], 1, 160, 3.2, [1, 0.98, 0.92, a], 0); if (a === 1) for (const x of [-1, 1]) if (x * (E.e[0] - x * this.W / 2) > 0) put([x * this.W / 2, z, 0, 0], 2, 1, 2.8, [1, 0.98, 0.92, 1], 0); }
        if (br) put([(bc.x || 0) - this.W / 2, (bc.y || 0) - this.H / 2, bc.r || 4, 0], 0, 96, 3.0, [c[0], c[1], c[2], a], 0); }
    }
    // leave everything the way the engine expects it
    this._plain(); gl.bindBuffer(gl.ARRAY_BUFFER, null); for (let i = 0; i < 15; i++) this._bind(i, null); this._bind(7, null, gl.TEXTURE_2D_ARRAY); this._bind(15, null, gl.TEXTURE_2D_ARRAY); gl.activeTexture(gl.TEXTURE0);
    if (timing) { gl.endQuery(this.tq.TIME_ELAPSED_EXT); this.timing = false; } this._pace(o.dt || 0); this.stats.tris = this.tris; this.stats.scale = this.scale; this.stats.level = this.level;
  };

  // ---------------------------------------------------------------- keeping it smooth ('auto' only)
  /** Time the chip's own work where the browser lets us (it runs behind, so the answer comes a few frames later). */
  V._clockOn = function () {
    const gl = this.gl, x = this.tq; if (!x || this.want !== 'auto') return false;
    if (this.tqry) { if (!gl.getQueryParameter(this.tqry, gl.QUERY_RESULT_AVAILABLE)) return false; if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(this.tqry, gl.QUERY_RESULT) / 1e6; this.gpu = this.gpu ? lerp(this.gpu, ms, 0.12) : ms; this.stats.ms = this.gpu; } gl.deleteQuery(this.tqry); this.tqry = null; }
    if (this.frame % 3 || gl.getQuery(x.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return false; this.tqry = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, this.tqry); return true;
  };
  V._pace = function (dt) {
    if (this.want !== 'auto' || !dt) return; this.slow = lerp(this.slow || dt, dt, 0.05); if (this.frame < 60 || this.frame - (this.paceAt || 0) < 50) return;
    const ms = this.gpu, high = this.level === 'high', bad = ms ? ms > (high ? 11 : 12) : this.slow > 0.030, good = ms ? ms < (high ? 5.5 : 6.5) : this.slow < 0.0172 && (this.ups || 0) < 2; let s = this.scale;
    if (bad && s > 0.62) s = Math.max(0.62, s * 0.88); else if (good && s < 1) { s = Math.min(1, s * 1.08); this.ups = (this.ups || 0) + 1; } if (bad && s <= 0.63 && !this.thin) { this.thin = 1; this.q.tuft = Math.round(this.q.tuft * 0.7); this.q.peb = Math.round(this.q.peb * 0.6); this.q.every = 3; this.q.shEvery *= 2; }
    if (s !== this.scale) { this.scale = s; this.paceAt = this.frame; this.resized = true; }      // the canvas itself changes just before the next picture, or it would flash
  };

  BenchView.VEX = VEX;
  Creek.BenchView = BenchView;
})();
