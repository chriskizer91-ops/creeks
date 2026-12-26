/* The land-and-water engine. Runs on the graphics chip (WebGL2).
   It owns the data (textures) and knows nothing about how the map is drawn.
   The drawing code only ever reads sim.views().

   Method: "virtual pipes" shallow water (Mei, Decaudin & Hu 2007) with
   Manning-style drag. Limestone is a floor that never erodes. Organic matter in
   the soil helps it soak water in and hold together. The creek bed is worked by
   four things (docs/CREEK_BED.md explains them):
     mud      picked up and dropped by speed, carried in the water (pass "erode")
     gravel   rolls along the bed where the water pushes hard enough (Meyer-Peter and Muller); in a bend the
              spiral current sweeps it toward the inside bank, and it rolls downhill (pass "bed")
     banks    the current eats at the foot of a bank, most on the outside of a bend; roots hold it (pass "bed")
     slumps   banks steeper than they can stand fall in (pass "bed")

   Textures (RGBA32F, one texel per cell unless noted):
     T  terrain:  surface height | limestone height | cover type | plant growth
     W  water:    depth | soil carried (m of soil) | velocity x | velocity y
     F  flux:     water leaving to west | east | north | south   (m³/s)
     M  ground:   moisture | soil type | organic matter | field number
     C  record:   water soaked in (m) | - | deepest water seen (m) | fastest water seen (m/s)
     G  loose stuff on top of the soil (its height is already counted in T): gravel (m) | fresh mud (m) | - | -
     H  the current the bed feels (RGBA16F): smoothed velocity x | y | bend of the current (1/m, + turns toward the left-hand
        normal (-vy, vx)) | smoothed depth
     B  bank map (R32F): lowest ground within ~12 m (so a cell knows how tall its bank is)
     I  the land as it was at the start (never changes) — for "soil lost / gained" views
     S  (R32F) the ground height when the last storm began (sim.markStorm), so the drawing code can show what this storm cut
        away and dropped. Tools and undo move it with the land, so only the water's work shows.
     U  undo snapshots of T (several; sim.tex.U is the newest)
   Also here for other code to use: sim.restore(T, M) puts saved land back, sim.sampleLine(...) reads a straight
   line across the land (for cross-sections), sim.probe / read* read single spots or whole grids.  */
(function () {
  const C = Creek.CONFIG, S = C.sim, B = C.bed;
  const MMHR = 2.7778e-7;

  /** A small table as a shader function, NAME(i): halves the list until one number is left. Shader arrays read with a changing index are
      avoided on purpose: some phone chips are thought to get them wrong (see low-water/README.md). An index past the end gives the last number. */
  const tab = (name, a) => { const pick = (lo, hi) => { if (hi - lo === 1) return Number(a[lo]).toFixed(7); const mid = (lo + hi) >> 1; return '(i<' + mid + '?' + pick(lo, mid) + ':' + pick(mid, hi) + ')'; }; return 'float ' + name + '(int i){ return ' + pick(0, a.length) + '; }'; };
  const CONSTS = `
const float G = ${S.gravity.toFixed(3)}, FRMAX = ${B.froudeMax.toFixed(3)};
${tab('INFIL', C.cover.infil)}
${tab('MAN', C.cover.manning)}
${tab('ROOTD', C.cover.rootDepth)}
${tab('ROOTB', C.cover.rootBonus)}
${tab('SURF', C.cover.surfHold)}
${tab('RESID', C.cover.residue)}
${tab('FIXED', C.cover.fixed)}
${tab('I_WET', C.soil.infilWet.map(v => v * MMHR))}
${tab('I_DRY', C.soil.infilDry.map(v => v * MMHR))}
${tab('STORE', C.soil.storage)}
${tab('TAN_DRY', C.soil.tanDry)}
${tab('TAN_WET', C.soil.tanWet)}
${tab('ERODE', C.soil.erodible)}
${tab('CRIT', C.soil.critSpeed)}
const float SOM_INFIL = ${C.som.infil.toFixed(3)}, SOM_ERODE = ${C.som.erode.toFixed(3)}, SOM_STABLE = ${C.som.stable.toFixed(3)};
${tab('BURY', C.cover.bury)}
const float KSH = ${(S.Ksh * S.morph).toFixed(5)};
const float KC = ${(S.Kc * S.morph).toFixed(6)}, KS = ${S.Ks.toFixed(5)}, KD = ${S.Kd.toFixed(5)}, FALL = ${S.fall.toFixed(5)};
ivec2 side4(int k){ return k<2 ? (k<1 ? ivec2(-1,0) : ivec2(1,0)) : (k<3 ? ivec2(0,-1) : ivec2(0,1)); }      // left, right, up, down
bool isVeg(int c){ return c==1||c==2||c==3||c==6||c==7||c==9; }
const float ARMOUR = ${B.armour.toFixed(3)}, ROLL = ${B.roll.toFixed(3)};
const float GRAIN = ${B.grain.toFixed(4)}, NGRAIN2 = ${(B.nGrain * B.nGrain).toFixed(7)}, SHIELDS = ${B.shields.toFixed(4)};
${tab('GSHARE', B.gravelShare)}
${tab('BANKTAU', B.bankTau)}
uniform float u_fac;                    // how many times faster than real the land changes (1 on the ranch, more on the bench)
/** Fair dice, 0..1, for one cell and one throw. Whole numbers only: the usual fract() trick runs out of digits and rolls exactly 0 too often. */
float dice(ivec2 p, int turn){ uint h = uint(p.x)*374761393u + uint(p.y)*668265263u + uint(turn)*2246822519u; h = (h^(h>>13))*1274126177u; h = (h^(h>>15))*2246822519u; return float((h^(h>>16))&0xffffffu)/16777216.; }
// Heights are kept to about 4 thousandths of a millimetre, and a thin sheet of water takes less than that in one step. Left to rounding, the ground stayed as it was
// while the water filled with mud out of nowhere. So the ground changes in whole grains of that size, and the odds decide about the part of a grain that is left over.
const float GRAINS = 262144.;
float whole(float x, float odds){ return floor(x*GRAINS + odds)/GRAINS; }
// plants torn out where the ground is cut from under them, smothered where they are buried faster than they can grow through it (KEEPUP, m/s:
// about 5 inches an hour while it is coming down). A ploughed field is left alone: the farmer sows it again.
const float KEEPUP = 3.7e-5;
void hurtPlants(inout vec4 t, float dz){
  int c = int(t.b+.5); if (!isVeg(c) || c==9) return;
  t.a -= dz < 0. ? -dz/(0.15+0.35*ROOTD(c)) : max(dz-KEEPUP*u_fac*u_dt,0.)/BURY(c);
  if (t.a < 0.03){ t.a = 0.; if (dz != 0.) t.b = 0.; }
}
`;
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform ivec2 u_n; uniform float u_dx, u_dt;
` + CONSTS;
  const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

  const FS = {};
  FS.flux = HEAD + `
uniform sampler2D u_T, u_W, u_F; uniform float u_outSlope; out vec4 o;
/** Flow out of this cell (ground and cover t, water w, roughness n0, water level H) through side k, which carried f last time. m3/s */
float through(ivec2 p, int k, vec4 t, float depth, float n0, float H, float f){
  ivec2 q = p + side4(k); float hn, Hn, nn;
  if (q.x>=0 && q.y>=0 && q.x<u_n.x && q.y<u_n.y){
    vec4 tn = texelFetch(u_T,q,0); vec4 wn = texelFetch(u_W,q,0);
    hn = tn.r; Hn = hn + wn.r; nn = MAN(int(tn.b+.5));
  } else if (k==3){ hn = t.r - u_outSlope*u_dx; Hn = hn + depth; nn = n0; }   // open edge at the bottom: the creek carries on downhill at its own slope
  else return 0.;                                      // other edges are walls
  float dEff = max(max(H,Hn) - max(t.r,hn), 0.);
  // The step is chosen from the flow, so a deep pond at low water can be too deep for it: its waves would outrun the cells and the surface would
  // break up. There, and only there, waves are slowed to what the step can follow. Running creeks stay well under this limit.
  float wave = G*dEff*u_dt*u_dt/(u_dx*u_dx), g = G*min(1., 0.18/max(wave,1e-6));
  float fp = f + u_dt*g*dEff*(H-Hn);
  if (dEff < 1e-5 || fp <= 0.) return 0.;
  float nm = 0.5*(n0+nn);
  fp /= 1. + u_dt*G*nm*nm*fp/(u_dx*pow(max(dEff,1e-3),2.3333));
  return min(fp, FRMAX*dEff*u_dx*sqrt(G*dEff));        // rough creeks shed speed in jumps and rollers: hold them under this Froude number
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(u_T,p,0), w = texelFetch(u_W,p,0), f0 = texelFetch(u_F,p,0);
  float H = t.r + w.r, n0 = MAN(int(t.b+.5));
  vec4 fl = vec4(through(p,0,t,w.r,n0,H,f0.x), through(p,1,t,w.r,n0,H,f0.y), through(p,2,t,w.r,n0,H,f0.z), through(p,3,t,w.r,n0,H,f0.w));
  float sum = fl.x+fl.y+fl.z+fl.w, K = min(1., w.r*u_dx*u_dx/(sum*u_dt+1e-9));
  o = fl*K;
}`;

  FS.water = HEAD + `
uniform sampler2D u_T, u_W, u_F, u_M, u_C;
uniform float u_rain, u_srcMud; uniform vec4 u_src[8]; uniform float u_srcRate[8];
layout(location=0) out vec4 oW; layout(location=1) out vec4 oM; layout(location=2) out vec4 oC;
float conc(vec4 w){ return min(w.g/max(w.r,1e-4), 0.3); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(u_T,p,0), w = texelFetch(u_W,p,0), fo = texelFetch(u_F,p,0), m = texelFetch(u_M,p,0), cc = texelFetch(u_C,p,0);
  float inL=0.,inR=0.,inU=0.,inD=0., cL=0.,cR=0.,cU=0.,cD=0.;
  if (p.x>0)       { inL = texelFetch(u_F,p+ivec2(-1,0),0).g; cL = conc(texelFetch(u_W,p+ivec2(-1,0),0)); }
  if (p.x<u_n.x-1) { inR = texelFetch(u_F,p+ivec2(1,0),0).r;  cR = conc(texelFetch(u_W,p+ivec2(1,0),0)); }
  if (p.y>0)       { inU = texelFetch(u_F,p+ivec2(0,-1),0).a; cU = conc(texelFetch(u_W,p+ivec2(0,-1),0)); }
  if (p.y<u_n.y-1) { inD = texelFetch(u_F,p+ivec2(0,1),0).b;  cD = conc(texelFetch(u_W,p+ivec2(0,1),0)); }
  float out_ = fo.r+fo.g+fo.b+fo.a, k = u_dt/(u_dx*u_dx);
  float d = w.r, d1 = d + (inL+inR+inU+inD-out_)*k;
  float s1 = w.g + (inL*cL+inR*cR+inU*cU+inD*cD - out_*conc(w))*k;
  float qx = 0.5*((inL-fo.r)+(fo.g-inR)), qy = 0.5*((inU-fo.b)+(fo.a-inD));
  float dm = 0.5*(d+max(d1,0.));
  vec2 vel = dm>2e-3 ? vec2(qx,qy)/(u_dx*dm) : vec2(0.);
  float sp = length(vel); if (sp>9.) vel *= 9./sp;
  int ci = int(t.b+.5);
  if (ci != 4) d1 += u_rain*u_dt;                       // rain (roofs shed theirs to the ground beside them)
  vec2 c = vec2(p)+0.5;
  for (int i=0;i<8;i++){ vec4 r=u_src[i]; if (c.x>=r.x && c.x<r.z && c.y>=r.y && c.y<r.w) { d1 += u_srcRate[i]*u_dt; if (i==0) s1 += u_srcRate[i]*u_dt*u_srcMud; } }
  // soaking in: wet clay sheds, dry clay cracks and drinks; organic matter and living cover help
  float soil = m.g, moist = m.r, som = m.b;
  float gm = isVeg(ci) ? (0.6 + 0.8*t.a) : 1.0;
  float fcap = mix(mix(I_WET(0),I_WET(1),soil), mix(I_DRY(0),I_DRY(1),soil), pow(1.-moist,2.)) * INFIL(ci) * gm * (1. + SOM_INFIL*som);
  if (t.r - t.g < 0.02) fcap = 0.;                       // bare limestone sheds water
  float inf = min(max(d1,0.), fcap*u_dt);
  d1 -= inf; moist = clamp(moist + inf/(mix(STORE(0),STORE(1),soil)*(1.+0.8*som)), 0., 1.);
  float dOut = max(d1,0.);
  oW = vec4(dOut, max(s1,0.), vel);
  oM = vec4(moist, m.gba);
  oC = vec4(cc.r + inf, cc.g, max(cc.b, dOut), max(cc.a, length(vel)));
}`;

  // The current as the bed feels it: velocity averaged over 3 x 3 cells (weighted by how much water each carries), and how
  // sharply the current is bending. The bend is worked out from the last smoothed current, then carried downstream and blurred,
  // because the spiral flow in a bend takes a channel width or so to build up and to die away.
  FS.shear = HEAD + `
uniform sampler2D u_W, u_H; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), mx = u_n-ivec2(1);
  vec4 w = texelFetch(u_W,p,0);
  if (w.r < 0.03){ o = vec4(w.ba, 0., w.r); return; }
  vec2 q = vec2(0.); float qd = 0., ws = 0.;
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
    vec4 a = texelFetch(u_W, clamp(p+ivec2(i,j),ivec2(0),mx), 0); if (a.r < 0.03) continue;
    float k = float((2-abs(i))*(2-abs(j))); q += k*a.r*a.ba; qd += k*a.r; ws += k;
  }
  vec2 u = q/qd; float d = qd/ws, sp = length(u), bend = 0.;
  if (sp > 0.15){
    vec4 c = texelFetch(u_H,p,0);
    vec4 L = texelFetch(u_H,clamp(p+ivec2(-1,0),ivec2(0),mx),0), R = texelFetch(u_H,clamp(p+ivec2(1,0),ivec2(0),mx),0);
    vec4 U = texelFetch(u_H,clamp(p+ivec2(0,-1),ivec2(0),mx),0), D = texelFetch(u_H,clamp(p+ivec2(0,1),ivec2(0),mx),0);
    if (L.a < 0.05) L = c; if (R.a < 0.05) R = c; if (U.a < 0.05) U = c; if (D.a < 0.05) D = c;
    vec2 gx = (R.rg-L.rg)/(2.*u_dx), gy = (D.rg-U.rg)/(2.*u_dx);
    float raw = clamp((u.x*u.x*gx.y - u.y*u.y*gy.x + u.x*u.y*(gy.y-gx.x))/max(sp*sp*sp,0.01), -0.12, 0.12);
    ivec2 b = p - ivec2(round(u/sp)); float ks = 0., kw = 0.;
    for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
      vec4 a = texelFetch(u_H, clamp(b+ivec2(i,j),ivec2(0),mx), 0); if (a.a < 0.05) continue;
      ks += a.b; kw += 1.;
    }
    bend = mix(kw > 0. ? ks/kw : raw, raw, min(0.10*u_dx, 0.3));
  }
  o = vec4(u, bend, d);
}`;

  FS.erode = HEAD + `
uniform sampler2D u_T, u_W, u_M, u_B, u_G, u_H; uniform float u_soft; uniform int u_seed;
layout(location=0) out vec4 oT; layout(location=1) out vec4 oW; layout(location=2) out vec4 oG;
/** Water level in the cell at q, whose ground is at h. No water there: its ground if that lies lower than here (H), else no slope that way. */
float level(float h, ivec2 q, ivec2 mx, float H){ float d = texelFetch(u_W,clamp(q,ivec2(0),mx),0).r; return d > 0.005 ? h + d : min(h, H); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(u_T,p,0), w = texelFetch(u_W,p,0), m = texelFetch(u_M,p,0), g = texelFetch(u_G,p,0);
  int ci = int(t.b+.5); bool fixd = FIXED(ci) > .5; bool dam = ci==8;
  oG = g;
  if (fixd && !dam){ oT = t; oW = vec4(w.r, 0., w.ba); return; }
  float d = w.r, Sd = w.g, h0 = t.r; int soil = int(m.g+.5);
  float odds = dice(p, u_seed);
  if (d < 0.002){ float put = whole(Sd*u_fac, 0.); t.r += put; g.g += put; Sd -= put/u_fac; }
  else {
    ivec2 mx = u_n-ivec2(1);
    float hL = texelFetch(u_T,clamp(p+ivec2(-1,0),ivec2(0),mx),0).r, hR = texelFetch(u_T,clamp(p+ivec2(1,0),ivec2(0),mx),0).r;
    float hU = texelFetch(u_T,clamp(p+ivec2(0,-1),ivec2(0),mx),0).r, hD = texelFetch(u_T,clamp(p+ivec2(0,1),ivec2(0),mx),0).r;
    float slope = length(vec2(hR-hL, hD-hU))/(2.*u_dx);
    // the current is driven by how steeply the water itself runs downhill, not by the ground under it: the surface over a bump on the bed is flat,
    // and down a steep gully it is as steep as the gully. (A dry bank beside the water does not tilt it.)
    float H = h0 + d, sL = level(hL,p+ivec2(-1,0),mx,H), sR = level(hR,p+ivec2(1,0),mx,H), sU = level(hU,p+ivec2(0,-1),mx,H), sD = level(hD,p+ivec2(0,1),mx,H);
    float fallS = length(vec2(sR-sL, sD-sU))/(2.*u_dx), sinA = fallS/sqrt(1.+fallS*fallS);
    vec4 flow = texelFetch(u_H,p,0); float sp = length(flow.rg);
    // mud trades places with the bed as fast as it sinks: in deep water that takes longer, so it travels
    float trade = FALL/max(flow.a, d);
    float excess = max(sp - CRIT(soil), 0.);
    float hb = max(t.r - texelFetch(u_B,p,0).r, 0.12), gr = max(t.a, RESID(ci));
    float protect = SURF(ci)*gr*clamp(ROOTD(ci)*max(t.a,0.3*RESID(ci)*3.)/hb, 0., 1.);
    float bare = 1. - smoothstep(0., ARMOUR, g.r);                                // a skin of gravel shields the soil under it
    float soft = 1.3*(1.-protect), eroder = u_soft*ERODE(soil)*(1.-protect)*(1.-SOM_ERODE*m.b)*bare;
    // sheet and rill wash on slopes: too fine for the grid to see, so it is added as a slope-driven term
    // (only in a thin sheet. Under deeper water the steepness of the ground says nothing about the current: without this limit still water ate the
    // sides of every small ridge and dropped the soil on its crest, and flooded land broke up into a checkerboard)
    float capSheet = min(KSH*slope*d*eroder, 0.04*d)*(1.-smoothstep(0.08, 0.24, d));
    float cap = min(KC*excess*excess*(0.4+4.*min(sinA,0.15)), 0.25) * d + capSheet;
    if (Sd < cap && !dam){
      float want = min(min(KS,trade)*u_dt,1.)*(cap-Sd);
      float dm = min(want*soft, g.g/u_fac);                                       // fresh mud goes first...
      float ds = min(max(want - dm/max(soft,1e-3), 0.)*eroder, max(t.r-t.g-g.r-g.g,0.)/u_fac);   // ...then the soil, which leaves its stones behind
      float stones = GSHARE(soil)*ds;
      float net = (dm + ds - stones)*u_fac, took = whole(net, odds), k = took/max(net,1e-12);
      t.r -= took; Sd += took/u_fac; g.g -= dm*u_fac*k; g.r += stones*u_fac*k;
    } else if (Sd > cap){
      float dS = min(min(KD,trade)*u_dt,1.)*(Sd-cap), put = min(whole(dS*u_fac, odds), whole(Sd*u_fac, 0.)); t.r += put; g.g += put; Sd -= put/u_fac;
    }
  }
  hurtPlants(t, t.r-h0);
  oT = t; oW = vec4(w.r, Sd, w.ba); oG = max(g, 0.);
}`;

  // Everything that moves ground from one cell to the next. Each of the four edges of a cell is worked out from the same numbers
  // on both sides, so what one cell loses its neighbour gains.
  FS.bed = HEAD + `
uniform sampler2D u_T, u_W, u_M, u_B, u_G, u_H, u_S;
uniform float u_rate, u_gravel, u_bend, u_bankK, u_bankBend, u_feed, u_feedUp; uniform vec4 u_feedRect;
layout(location=0) out vec4 oT; layout(location=1) out vec4 oW; layout(location=2) out vec4 oG;
float tanPhi(vec4 t, vec4 m, vec4 g, float hmin){
  float wet = pow(m.r, 0.7);
  float base = mix(mix(TAN_DRY(0),TAN_DRY(1),m.g), mix(TAN_WET(0),TAN_WET(1),m.g), wet) + SOM_STABLE*m.b;
  int ci = int(t.b+.5); float hb = max(t.r-hmin, 0.12), a = t.a;
  base += ROOTB(ci)*a*clamp(ROOTD(ci)*a/hb, 0., 1.);
  return mix(base, 0.62, clamp((g.r+g.g)*2.-0.3, 0., 1.));                        // loose gravel and mud rest at about 32 degrees
}
// slump: ground falling from cell a to its lower neighbour b, as (all, mud in it, gravel in it)
vec3 slump(vec4 a, vec4 b, vec4 ma, vec4 ga, float hmina){
  float drop = a.r-b.r; if (drop <= 0.) return vec3(0.);
  float ex = drop - tanPhi(a,ma,ga,hmina)*u_dx; if (ex <= 0.) return vec3(0.);
  float v = min(0.25*max(a.r-a.g,0.), 0.25*ex*u_rate), mud = min(v, 0.25*ga.g);
  return vec3(v, mud, min(v-mud, 0.25*ga.r));
}
// gravel rolling across the edge from a to b (e = direction of the edge): metres of bed; negative = from b to a
float rolls(vec4 ta, vec4 tb, vec4 ga, vec4 gb, vec4 ha, vec4 hb, vec2 e){
  if (min(ha.a,hb.a) < 0.05) return 0.;
  vec2 u = 0.5*(ha.rg+hb.rg); float d = 0.5*(ha.a+hb.a), sp = length(u); if (sp < 0.1) return 0.;
  float th = NGRAIN2*sp*sp/(1.65*GRAIN*pow(d,0.3333)), ex = min(th-SHIELDS, 0.5); if (ex <= 0.) return 0.;
  float qb = 8.*ex*sqrt(ex)*sqrt(1.65*G*GRAIN*GRAIN*GRAIN);
  vec2 s = u/sp; float turn = clamp(u_bend*d*0.5*(ha.b+hb.b), -0.8, 0.8);         // spiral flow sweeps the bed toward the inside of the bend
  float f = qb*(dot(s + turn*vec2(-s.y,s.x), e) - ROLL*clamp((tb.r-ta.r)/u_dx, -1., 1.));
  f *= u_gravel*u_fac*u_dt/u_dx;
  float have = f > 0. ? ga.r : gb.r;
  return clamp(f*smoothstep(0., 0.08, have), -0.2*have, 0.2*have);
}
// the current eating at the foot of bank b from the water in cell a (e = from the water to the bank): (all, mud, gravel)
vec3 eats(vec4 ta, vec4 tb, vec4 mb, vec4 gb, vec4 ha, vec2 e){
  float face = tb.r-ta.r; if (face < 0.12 || ha.a < 0.10) return vec3(0.);
  float sp = length(ha.rg); if (sp < 0.2) return vec3(0.);
  float tau = 9810.*NGRAIN2*sp*sp/pow(ha.a,0.3333), side = dot(vec2(-ha.g,ha.r)/sp, e);
  tau *= clamp(1. - u_bankBend*ha.b*side, 0.2, 3.);                               // hardest on the outside of the bend
  int c = int(tb.b+.5), so = int(mb.g+.5);
  float hold = clamp(ROOTB(c)/0.9,0.,1.)*tb.a*clamp(ROOTD(c)*tb.a/face,0.,1.);
  float tc = BANKTAU(so)*(1.+4.*hold), ex = min(max(tau-tc,0.)/tc, 12.);
  float soil = clamp(1.-gb.r/face, 0., 1.);                                       // a face of loose gravel is moved by "rolls" instead
  soil *= smoothstep(0.25, 0.7, face/ha.a);                                       // a bump on the bed is not a bank: it must stand tall against the water
  float v = u_bankK*ERODE(so)*ex*(1.-0.9*hold)*soil*u_fac*u_dt*min(face,ha.a)/u_dx;
  v = min(v, 0.2*min(face, max(tb.r-tb.g,0.)));
  float mud = min(v, 0.25*gb.g); return vec3(v, mud, min(v-mud, 0.25*gb.r));
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(u_T,p,0), w = texelFetch(u_W,p,0), g = texelFetch(u_G,p,0);
  oT = t; oW = w; oG = g;
  if (FIXED(int(t.b+.5)) > .5) return;
  vec4 m = texelFetch(u_M,p,0), h = texelFetch(u_H,p,0); float hm = texelFetch(u_B,p,0).r;
  float dz = 0., mud = 0., gra = 0., sus = 0.;
  for (int k=0;k<4;k++){
    ivec2 q = p+side4(k); vec2 e = vec2(side4(k));
    if (q.y >= u_n.y){ float f = max(rolls(t,t,g,g,h,h,e),0.); dz -= f; gra -= f; continue; }    // gravel leaves with the creek
    if (q.x<0||q.y<0||q.x>=u_n.x) continue;
    vec4 tn = texelFetch(u_T,q,0); if (FIXED(int(tn.b+.5)) > .5) continue;
    vec4 mn = texelFetch(u_M,q,0), gn = texelFetch(u_G,q,0), hn = texelFetch(u_H,q,0); float bn = texelFetch(u_B,q,0).r;
    vec3 a = slump(t,tn,m,g,hm), b = slump(tn,t,mn,gn,bn);
    dz += b.x-a.x; mud += b.y-a.y; gra += b.z-a.z;
    float f = rolls(t,tn,g,gn,h,hn,e); dz -= f; gra -= f;
    vec3 l = eats(tn,t,m,g,hn,-e); dz -= l.x; mud -= l.y; gra -= l.z;              // this cell is the bank...
    l = eats(t,tn,mn,gn,h,e);                                                     // ...or the water at its foot: stones stay, mud washes away
    float st = l.z + GSHARE(int(mn.g+.5))*(l.x-l.y-l.z); dz += st; gra += st; sus += l.x-st;
  }
  t.r += dz; g.r = max(g.r+gra,0.); g.g = max(g.g+mud,0.);
  vec2 c = vec2(p)+.5;
  if (u_feed > 0. && c.x>=u_feedRect.x && c.x<u_feedRect.z && c.y>=u_feedRect.y && c.y<u_feedRect.w){   // stones arriving from upstream
    float was = texelFetch(u_S,p,0).r;                                            // up to where the bed lay when this storm began: what the player dug stays dug
    float add = was-hm < u_feedUp ? max(was - t.r, 0.)*u_feed : 0.; t.r += add; g.r += add;
  }
  float room = max(t.r-t.g, 0.), both = g.r+g.g; if (both > room) g.rg *= room/max(both,1e-6);
  hurtPlants(t, dz);
  oT = t; oW = vec4(w.r, w.g + sus/u_fac, w.ba); oG = g;
}`;

  FS.bank = HEAD + `
uniform sampler2D u_T; uniform ivec2 u_dir; uniform int u_R; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); float mn = 1e9;
  int step_ = max(1, u_R/8);
  for (int i=-64;i<=64;i+=1){ int ii = i*step_; if (ii<-u_R||ii>u_R) continue;
    ivec2 q = clamp(p+u_dir*ii, ivec2(0), u_n-ivec2(1)); mn = min(mn, texelFetch(u_T,q,0).r); }
  o = vec4(mn,0.,0.,1.);
}`;

  FS.tool = HEAD + `
uniform sampler2D u_T; uniform int u_tool; uniform vec2 u_center; uniform float u_radius, u_amount, u_href, u_depth; out vec4 o;
float H(ivec2 q){ return texelFetch(u_T, clamp(q, ivec2(0), u_n-ivec2(1)), 0).r; }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 t = texelFetch(u_T,p,0);
  vec2 pos = (vec2(p)+0.5)*u_dx; float r = length(pos-u_center);
  int ci = int(t.b+.5); bool soil = t.r-t.g > 0.03, log = ci==8 && (u_tool==6 || (u_tool==0 && u_href > .5));      // log steps can be built up, or dug out (bench)
  float reach = (u_tool==7) ? u_radius*2.2 : u_radius;
  if (r > reach || (FIXED(ci) > .5 && !log)){ o = t; return; }
  float fall = 1.-smoothstep(0., u_radius, r);
  if (u_tool==0){ float nh = max(t.r - u_amount*fall, t.g); if (nh < t.r-1e-5){ t.r = nh; t.b = 0.; t.a = 0.; } }
  else if (u_tool==1){ t.r += u_amount*fall; if (u_amount*fall>1e-5){ t.b = 0.; t.a = 0.; } }
  else if (u_tool==2){ if (ci!=2 && soil){ t.b = 2.; t.a = 0.10; } }
  else if (u_tool==3){ if (ci!=3 && soil){ t.b = 3.; t.a = 0.10; } }
  else if (u_tool==4){ if (ci!=6 && soil){ t.b = 6.; t.a = 0.10; } }
  else if (u_tool==5){            // pond: a bowl whose rim is level with the ground where you tapped
    float fl = u_href - u_depth*(1.-pow(r/u_radius,2.));
    t.r = max(fl, t.g); t.b = 10.; t.a = 0.;
  }
  else if (u_tool==6){ if (ci==8 ? t.r+u_amount < u_href+0.1 : u_depth < 0.9){ t.r += u_amount; t.b = 8.; t.a = 1.; } }     // check dam; u_href = how high one that stands already may be built, u_depth 1 = build up only, set nothing new
  else if (u_tool==7){            // swale: a level ditch with its spoil piled on the downhill side
    vec2 g = vec2(H(p+ivec2(1,0))-H(p-ivec2(1,0)), H(p+ivec2(0,1))-H(p-ivec2(0,1)));
    float lg = length(g); vec2 down = lg>1e-5 ? -g/lg : vec2(0.);
    if (r < u_radius){ float fl = u_href - u_depth*(1.-pow(r/u_radius,2.)); t.r = max(fl, t.g); t.b = 0.; t.a = 0.; }
    else if (dot(pos-u_center, down) > 0.){
      float b = 1.-abs(r-1.6*u_radius)/(0.6*u_radius);
      if (b > 0.){ t.r = max(t.r, u_href + 0.45*u_depth*b); }
    }
  }
  o = t;
}`;

  FS.landuse = HEAD + `
uniform sampler2D u_T, u_M, u_B; uniform int u_field; uniform float u_cover, u_growth; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 t = texelFetch(u_T,p,0), m = texelFetch(u_M,p,0);
  int ci = int(t.b+.5);
  if (int(m.a+.5)==u_field && FIXED(ci)<.5 && (t.r - texelFetch(u_B,p,0).r) < 1.0){
    if (ci != int(u_cover+.5)) t.a = u_growth;
    t.b = u_cover;
  }
  o = t;
}`;

  FS.season = HEAD + `
uniform sampler2D u_T, u_M, u_G; uniform float u_grow, u_cropTill, u_cropCover; uniform float u_tgt1[32], u_tgt2[32];
layout(location=0) out vec4 oT; layout(location=1) out vec4 oM; layout(location=2) out vec4 oG;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 t = texelFetch(u_T,p,0), m = texelFetch(u_M,p,0);
  int ci = int(t.b+.5), fid = int(m.a+.5); float a = t.a, som = m.b, dS = 0.;
  float warm = 0.4 + 0.6*u_grow;
  if (ci==9) a = u_cropTill;
  else if (ci==7) a = u_cropCover;
  else if (ci==1){ a += (u_tgt1[fid]-a)*0.45*max(u_grow,0.25); }
  else if (ci==2){ a += (u_tgt2[fid]-a)*0.45*max(u_grow,0.25); }
  else if (ci==3) a = min(1., a + 0.06*u_grow);
  else if (ci==6) a = min(1., a + 0.35*u_grow);
  if (ci==9) dS = -0.03*(1.-0.3*u_grow);
  else if (ci==7) dS = 0.07*warm*(1.-som);
  else if (ci==1||ci==2) dS = 0.06*(a-0.4)*warm;
  else if (ci==3||ci==6) dS = 0.03*warm*a;
  else if (ci==0) dS = -0.02;
  t.a = clamp(a, 0., 1.); m.b = clamp(som+dS, 0.03, 0.9);
  // last season's mud turns into soil: at once under the plough, slowly elsewhere. Not where stones lie under it: the engine keeps stones on top, and they would come up
  vec4 g = texelFetch(u_G,p,0); if (g.r < 0.02) g.g *= ci==9 ? 0. : 0.3;
  oT = t; oM = m; oG = g;
}`;

  FS.dry = HEAD + `
uniform sampler2D u_T, u_W, u_G; layout(location=0) out vec4 oT; layout(location=1) out vec4 oW; layout(location=2) out vec4 oG;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 t = texelFetch(u_T,p,0), w = texelFetch(u_W,p,0), g = texelFetch(u_G,p,0);
  if (FIXED(int(t.b+.5)) < .5){ t.r += w.g*u_fac; g.g += w.g*u_fac; }       // mud settles where the water was
  oT = t; oW = vec4(0.); oG = g;
}`;

  // Tools and undo change the land without the water: keep the loose layer honest. Ground dug away takes mud, then gravel;
  // ground piled on top buries what was there. u_add = gravel laid by a tool (m).
  FS.loose = HEAD + `
uniform sampler2D u_A, u_T, u_G; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); float dz = texelFetch(u_T,p,0).r - texelFetch(u_A,p,0).r; vec4 g = texelFetch(u_G,p,0);
  if (dz < -1e-6){ float mud = min(-dz, g.g); g.g -= mud; g.r = max(g.r + dz + mud, 0.); }
  else if (dz > 1e-6) g.rg = vec2(0.);
  o = g;
}`;

  // Seeds land on bare, damp, quiet ground: willow low by the water, grass higher up. u_seed changes every time.
  FS.sprout = HEAD + `
uniform sampler2D u_T, u_W, u_B, u_G; uniform int u_seed; uniform float u_chance, u_grow, u_low; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 t = texelFetch(u_T,p,0), w = texelFetch(u_W,p,0); int c = int(t.b+.5);
  if (isVeg(c)){ t.a = min(1., t.a + u_grow*(c==3 ? 0.35 : c==6 ? 1.0 : 1.3)*(w.r > 0.25 ? 0. : 1.)); }
  else if (c==0 && w.r < 0.04 && t.r-t.g > 0.05 && dice(p, u_seed) < u_chance){
    float up = t.r - texelFetch(u_B,p,0).r; t.b = up < u_low ? 6. : 2.; t.a = 0.12;
  }
  o = t;
}`;

  FS.moist = HEAD + `
uniform sampler2D u_M; uniform float u_base, u_keep; out vec4 o;
void main(){ vec4 m = texelFetch(u_M, ivec2(gl_FragCoord.xy), 0); m.r = u_base + (m.r-u_base)*u_keep; o = m; }`;

  // A straight line across the map, read into a tiny n x 1 target: one texel per sample point.
  // Output 0 = terrain: height | limestone | cover | growth.  Output 1 = water and ground: depth | organic matter | soil | inside-the-map (1/0).
  // Heights, depth and organic matter are blended between the four nearest cells (so a profile is smooth); cover and soil are read from the cell itself.
  FS.line = HEAD + `
uniform sampler2D u_T, u_W, u_M, u_G; uniform vec2 u_a, u_b; uniform int u_cnt;
layout(location=0) out vec4 oT; layout(location=1) out vec4 oWM; layout(location=2) out vec4 oL;
ivec2 cl(ivec2 c){ return clamp(c, ivec2(0), u_n-ivec2(1)); }
vec4 bil(sampler2D s, vec2 w){
  vec2 g = w/u_dx-0.5; ivec2 i = ivec2(floor(g)); vec2 f = fract(g);
  return mix(mix(texelFetch(s,cl(i),0), texelFetch(s,cl(i+ivec2(1,0)),0), f.x),
             mix(texelFetch(s,cl(i+ivec2(0,1)),0), texelFetch(s,cl(i+ivec2(1,1)),0), f.x), f.y);
}
void main(){
  int i = int(gl_FragCoord.x);
  float t = u_cnt > 1 ? float(i)/float(u_cnt-1) : 0.;
  vec2 w = mix(u_a, u_b, t), size = vec2(u_n)*u_dx;
  float inside = (w.x>=0. && w.y>=0. && w.x<size.x && w.y<size.y) ? 1. : 0.;
  vec2 q = clamp(w, vec2(0.), size-vec2(1e-3));                  // outside the map: the nearest edge cell (see "inside")
  ivec2 c = cl(ivec2(floor(q/u_dx)));
  vec4 tc = texelFetch(u_T,c,0), mc = texelFetch(u_M,c,0), tb = bil(u_T,q), wb = bil(u_W,q), mb = bil(u_M,q);
  oT = vec4(tb.r, tb.g, tc.b, tc.a);
  oWM = vec4(wb.r, mb.b, mc.g, inside);
  oL = vec4(bil(u_G,q).rg, length(wb.ba), 0.);
}`;

  FS.stones = HEAD + `
uniform sampler2D u_T, u_G; uniform vec2 u_center; uniform float u_radius, u_amount;
layout(location=0) out vec4 oT; layout(location=1) out vec4 oG;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 t = texelFetch(u_T,p,0), g = texelFetch(u_G,p,0);
  float add = u_amount*(1.-smoothstep(0., u_radius, length((vec2(p)+0.5)*u_dx-u_center)));
  if (add > 1e-5 && FIXED(int(t.b+.5)) < .5){ t.r += add; g.r += add; hurtPlants(t, add); }
  oT = t; oG = g;
}`;

  FS.copy = HEAD + `
uniform sampler2D u_src; out vec4 o;
void main(){ o = texelFetch(u_src, ivec2(gl_FragCoord.xy), 0); }`;

  // S follows a change of the land that the water did not make (a tool, an undo): S + (new height - old height)
  FS.shift = HEAD + `
uniform sampler2D u_S, u_A, u_B; out vec4 o;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = vec4(texelFetch(u_S,p,0).r + texelFetch(u_B,p,0).r - texelFetch(u_A,p,0).r, 0., 0., 1.); }`;

  // ---------------------------------------------------------------------------------------------
  function Sim(gl, world) {
    this.gl = gl;
    this.nx = world.nx; this.ny = world.ny; this.dx = world.dx; this.meta = world.meta;
    this.dt = S.dtPerCell * this.dx;
    this.stepCount = 0;
    this.progs = Sim._progs.get(gl) || {}; Sim._progs.set(gl, this.progs);      // compiled programs are shared by every Sim on the same canvas
    this._fbos = {};
    const mk = (data, single) => this._tex(data, single);
    const z = () => null;
    this.tex = {
      T: [mk(world.T), mk(null)], W: [mk(z()), mk(z())], F: [mk(z()), mk(z())],
      M: [mk(world.M), mk(null)], C: [mk(z()), mk(z())], A: mk(null, true), B: mk(null, true), U: mk(null), I: mk(world.T), S: mk(null, true),
      G: [mk(this._gravelData(world)), mk(null)], H: [this._half(), this._half()]
    };
    this.i = { T: 0, W: 0, F: 0, M: 0, C: 0, G: 0, H: 0 };
    this.initialGravel = world.gravel || null; this.initialWater = world.water || null;      // water: depth standing on the land at the start, one number per cell (m), or nothing
    /** How this land behaves. fac: how many times faster than real the ground changes. soft: how easily
        the soil itself (not the loose mud and stones on it) washes out. gravel, bend, bankK, bankBend: see CONFIG.bed.
        feed: 1 = the creek brings as many stones in at the top as it can carry, 0 = none (a dam upstream); feedTo = how far
        down from the top edge the bed is kept supplied (m); feedUp = only ground less than this above the lowest spot nearby (m): the bed, not the banks. srcMud: mud in the water
        that comes in (m3 per m3). outSlope: the fall of the creek below the map. */
    this.phys = { fac: 1, soft: 1, gravel: B.gravel, bend: B.bend, bankK: B.bankK, bankBend: B.bankBend, feed: 1, feedUp: 0.8, srcMud: 0, outSlope: B.outSlope };
    if (world.phys) Object.assign(this.phys, world.phys);
    this.initialT = world.T; this.initialM = world.M;
    this.rain = 0; this.sources = [];
    this._undoInit();
    this.bankRadius = Math.max(1, Math.round(S.bankRadius / this.dx));
    for (const k of ['W', 'F', 'C', 'H']) this.tex[k].forEach(t => this._clear(t));
    this._pour(); this.refreshBank(); this.markStorm();
  }
  const P = Sim.prototype;

  /** The starting gravel (world.gravel: one number per cell, in metres, or nothing) as a texture's worth of numbers. */
  P._gravelData = function (world) {
    const n = this.nx * this.ny, a = new Float32Array(n * 4);
    if (world.gravel) for (let i = 0; i < n; i++) a[i * 4] = world.gravel[i];
    return a;
  };
  /** The water the land starts with, if any. */
  P._pour = function () {
    const d = this.initialWater, gl = this.gl; if (!d) return;
    const a = new Float32Array(this.nx * this.ny * 4); for (let i = 0; i < d.length; i++) a[i * 4] = d[i];
    gl.bindTexture(gl.TEXTURE_2D, this.tex.W[0]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.nx, this.ny, gl.RGBA, gl.FLOAT, a);
  };
  P._half = function () {
    const gl = this.gl, t = this._tex(null);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.nx, this.ny, 0, gl.RGBA, gl.HALF_FLOAT, null);
    return t;
  };

  P._tex = function (data, single) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (single) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, this.nx, this.ny, 0, gl.RED, gl.FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, this.nx, this.ny, 0, gl.RGBA, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  P._clear = function (t) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this._fbo([t]));
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
  };
  P._fbo = function (texs) {
    const gl = this.gl;
    const key = texs.map(t => this._id(t)).join('-');
    if (this._fbos[key]) return this._fbos[key];
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    texs.forEach((t, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(texs.map((_, k) => gl.COLOR_ATTACHMENT0 + k));
    return (this._fbos[key] = fb);
  };
  P._id = function (t) { if (!t.__id) t.__id = ++Sim._ids; return t.__id; };
  Sim._ids = 0;
  Sim._progs = new WeakMap();
  P._prog = function (name) {
    if (this.progs[name]) return this.progs[name];
    const gl = this.gl;
    const mk = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ' shader: ' + gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS[name]));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' link: ' + gl.getProgramInfoLog(p));
    return (this.progs[name] = { p, u: {} });
  };
  // draw a full-grid pass: reads = {uniformName: texture}, writes = [textures], set = fn(setters)
  P._pass = function (name, reads, writes, set) {
    const gl = this.gl, pr = this._prog(name);
    gl.useProgram(pr.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._fbo(writes));
    gl.viewport(0, 0, this.nx, this.ny);
    const loc = (n) => (n in pr.u ? pr.u[n] : (pr.u[n] = gl.getUniformLocation(pr.p, n)));
    gl.uniform2i(loc('u_n'), this.nx, this.ny); gl.uniform1f(loc('u_dx'), this.dx); gl.uniform1f(loc('u_dt'), this.dt); gl.uniform1f(loc('u_fac'), this.phys.fac);
    let unit = 0;
    for (const k in reads) {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, reads[k]); gl.uniform1i(loc(k), unit++);
    }
    if (set) set({
      f: (n, v) => gl.uniform1f(loc(n), v), i: (n, v) => gl.uniform1i(loc(n), v),
      v2: (n, a, b) => gl.uniform2f(loc(n), a, b), v2i: (n, a, b) => gl.uniform2i(loc(n), a, b),
      v4: (n, a, b, c, d) => gl.uniform4f(loc(n), a, b, c, d),
      f1v: (n, arr) => gl.uniform1fv(loc(n), arr), f4v: (n, arr) => gl.uniform4fv(loc(n), arr)
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  P.dispose = function () {
    const gl = this.gl;
    for (const k in this.tex) [].concat(this.tex[k]).forEach(t => gl.deleteTexture(t));
    for (const k in this._fbos) gl.deleteFramebuffer(this._fbos[k]);
    this._fbos = {};
    if (this._line) { this._line.forEach(t => gl.deleteTexture(t)); this._line = null; }
    [].concat(this.undoList, this.undoPool, this.undoHeld || []).forEach(t => { if (t.__loose) gl.deleteTexture(t.__loose); if (t.__start) [t.__start, t.__water, t.__flux].forEach(x => gl.deleteTexture(x)); gl.deleteTexture(t); });
    this.undoList = []; this.undoPool = []; this.undoHeld = null;
  };

  P._cur = function (k) { return this.tex[k][this.i[k]]; };
  P._nxt = function (k) { return this.tex[k][1 - this.i[k]]; };
  P._flip = function (k) { this.i[k] = 1 - this.i[k]; };

  /** Where the upstream water arrives. rects in metres, rates in m/s of depth over that rectangle. Only cells whose middle lies inside get water, so the rate
      is raised or lowered until the whole amount arrives, whatever the size of the cells. */
  P.setSources = function (list) {
    const inside = (a, b, n) => Math.max(0, Math.min(n, Math.ceil(b / this.dx - 0.5)) - Math.max(0, Math.ceil(a / this.dx - 0.5)));
    this.sources = list.slice(0, 8).map((s) => {
      const cells = inside(s.x0, s.x1, this.nx) * inside(s.y0, s.y1, this.ny);
      return Object.assign({}, s, { rate: cells ? s.rate * (s.x1 - s.x0) * (s.y1 - s.y0) / (cells * this.dx * this.dx) : 0 });
    });
  };
  P.setRain = function (mps) { this.rain = mps; };
  /** Pick the time step from how violent the water is (flow in m³/s). Faster water needs smaller steps. */
  P.setDtFromFlow = function (Q) {
    const dEst = Math.min(4, 0.4 + 0.2 * Math.sqrt(Math.max(Q, 0))), c = Math.sqrt(S.gravity * dEst) + 0.6 * Math.sqrt(S.gravity * dEst);
    this.dt = Math.min(S.dtMax * this.dx, Math.max(S.dtMin * this.dx, 0.5 * this.dx / c));
  };

  P.refreshBank = function () {
    const R = this.bankRadius;
    this._pass('bank', { u_T: this._cur('T') }, [this.tex.A], (s) => { s.v2i('u_dir', 1, 0); s.i('u_R', R); });
    this._pass('bank', { u_T: this.tex.A }, [this.tex.B], (s) => { s.v2i('u_dir', 0, 1); s.i('u_R', R); });
  };

  /** Advance the water n steps. */
  P.step = function (n) {
    const dx = this.dx, src = new Float32Array(32), rate = new Float32Array(8);
    this.sources.forEach((s, k) => {
      src[k * 4] = s.x0 / dx; src[k * 4 + 1] = s.y0 / dx; src[k * 4 + 2] = s.x1 / dx; src[k * 4 + 3] = s.y1 / dx; rate[k] = s.rate;
    });
    const ph = this.phys, E = B.every, dt = this.dt, fr = this.sources[0];
    for (let q = 0; q < n; q++) {
      this._pass('flux', { u_T: this._cur('T'), u_W: this._cur('W'), u_F: this._cur('F') }, [this._nxt('F')], (s) => s.f('u_outSlope', ph.outSlope));
      this._flip('F');
      this._pass('water', { u_T: this._cur('T'), u_W: this._cur('W'), u_F: this._cur('F'), u_M: this._cur('M'), u_C: this._cur('C') },
        [this._nxt('W'), this._nxt('M'), this._nxt('C')], (s) => { s.f('u_rain', this.rain); s.f('u_srcMud', ph.srcMud); s.f4v('u_src', src); s.f1v('u_srcRate', rate); });
      this._flip('W'); this._flip('M'); this._flip('C');
      this.stepCount++;
      if (this.stepCount % E === 0 && ph.fac > 0) {                       // the ground changes slowly: work on it every E water steps, with E times the time step
        this.dt = dt * E;
        this._pass('shear', { u_W: this._cur('W'), u_H: this._cur('H') }, [this._nxt('H')]); this._flip('H');
        this._pass('erode', { u_T: this._cur('T'), u_W: this._cur('W'), u_M: this._cur('M'), u_B: this.tex.B, u_G: this._cur('G'), u_H: this._cur('H') },
          [this._nxt('T'), this._nxt('W'), this._nxt('G')], (s) => { s.f('u_soft', ph.soft); s.i('u_seed', this.stepCount % 1000003); });
        this._flip('T'); this._flip('W'); this._flip('G');
        this._pass('bed', { u_T: this._cur('T'), u_W: this._cur('W'), u_M: this._cur('M'), u_B: this.tex.B, u_G: this._cur('G'), u_H: this._cur('H'), u_S: this.tex.S },
          [this._nxt('T'), this._nxt('W'), this._nxt('G')], (s) => {
            s.f('u_rate', Math.min(1, S.slumpRate * S.morph * this.dt)); s.f('u_gravel', ph.gravel); s.f('u_bend', ph.bend);
            s.f('u_bankK', ph.bankK); s.f('u_bankBend', ph.bankBend); s.f('u_feed', fr ? ph.feed : 0); s.f('u_feedUp', ph.feedUp);
            const z = ph.feedTo ? ph.feedTo / dx : src[3]; s.v4('u_feedRect', src[0], src[1], src[2], z);
          });
        this._flip('T'); this._flip('W'); this._flip('G');
        this.dt = dt;
      }
      if (this.stepCount % S.bankEvery === 0) this.refreshBank();
    }
  };

  /** Earthworks and planting. tool: 0 dig 1 pile 2 grass 3 tree 4 willow 5 pond 6 check dam 7 swale */
  P.applyTool = function (tool, x, y, radius, amount, href, depth) {
    this._pass('tool', { u_T: this._cur('T') }, [this._nxt('T')], (s) => {
      s.i('u_tool', tool); s.v2('u_center', x, y); s.f('u_radius', radius); s.f('u_amount', amount);
      s.f('u_href', href || 0); s.f('u_depth', depth || 0.3);
    });
    this._flip('T'); this._shiftLoose(); this._shiftS(); this.refreshBank();
  };
  /** Land laid down by hand as loose gravel (a riffle, a bar): `amount` metres at the centre of the brush. */
  P.layGravel = function (x, y, radius, amount) {
    this._pass('stones', { u_T: this._cur('T'), u_G: this._cur('G') }, [this._nxt('T'), this._nxt('G')], (s) => {
      s.v2('u_center', x, y); s.f('u_radius', radius); s.f('u_amount', amount);
    });
    this._flip('T'); this._flip('G'); this._shiftS(); this.refreshBank();
  };
  /** The land just changed from _nxt('T') to _cur('T') without the water's help: put the loose layer right. */
  P._shiftLoose = function () {
    this._pass('loose', { u_A: this._nxt('T'), u_T: this._cur('T'), u_G: this._cur('G') }, [this._nxt('G')]); this._flip('G');
  };
  /** Time passes for the plants (the bench does this once a year): what stands grows by `grow`, and seeds take on bare damp ground
      with this `chance` per cell. low = how high above the creek bed willows come up (m). */
  P.sprout = function (chance, grow, low) {
    this._pass('sprout', { u_T: this._cur('T'), u_W: this._cur('W'), u_B: this.tex.B, u_G: this._cur('G') }, [this._nxt('T')], (s) => {
      s.i('u_seed', (this._seed = ((this._seed || 0) + 1) % 1000003)); s.f('u_chance', chance); s.f('u_grow', grow); s.f('u_low', low == null ? 1.0 : low);
    });
    this._flip('T');
  };

  /** Switch every ordinary cell of a field to a new cover. */
  P.setLandUse = function (fieldId, cover, growth) {
    this._pass('landuse', { u_T: this._cur('T'), u_M: this._cur('M'), u_B: this.tex.B }, [this._nxt('T')], (s) => {
      s.i('u_field', fieldId); s.f('u_cover', cover); s.f('u_growth', growth);
    });
    this._flip('T');
  };

  /** A season passes: plants grow, crops change, organic matter builds or burns. */
  P.advanceSeason = function (o) {
    this._pass('season', { u_T: this._cur('T'), u_M: this._cur('M'), u_G: this._cur('G') }, [this._nxt('T'), this._nxt('M'), this._nxt('G')], (s) => {
      s.f('u_grow', o.grow); s.f('u_cropTill', o.cropTill); s.f('u_cropCover', o.cropCover);
      s.f1v('u_tgt1', Float32Array.from(o.tgt1)); s.f1v('u_tgt2', Float32Array.from(o.tgt2));
    });
    this._flip('T'); this._flip('M'); this._flip('G'); this.refreshBank();
  };

  /** Between storms: mud settles, water drains away, ground partly dries toward `base` moisture. */
  P.dryOut = function (base, keep) {
    this._pass('dry', { u_T: this._cur('T'), u_W: this._cur('W'), u_G: this._cur('G') }, [this._nxt('T'), this._nxt('W'), this._nxt('G')]);
    this._flip('T'); this._flip('W'); this._flip('G');
    this.tex.F.forEach(t => this._clear(t));
    if (base !== undefined) {
      this._pass('moist', { u_M: this._cur('M') }, [this._nxt('M')], (s) => { s.f('u_base', base); s.f('u_keep', keep); });
      this._flip('M');
    }
    this.refreshBank();
  };
  /** Forget what the last storm recorded (water soaked in, deepest water). */
  P.clearRecord = function () { this.tex.C.forEach(t => this._clear(t)); };

  P._copy = function (src, dst) { this._pass('copy', { u_src: src }, [dst]); };
  /** Remember the ground as it is now as "the land when this storm began" (texture S). The game calls it as a storm starts. */
  P.markStorm = function () { this._copy(this._cur('T'), this.tex.S); };
  /** The land just changed from _nxt('T') to _cur('T') by a tool or an undo: move S by the same amount (A is free scratch here). */
  P._shiftS = function () {
    this._pass('shift', { u_S: this.tex.S, u_A: this._nxt('T'), u_B: this._cur('T') }, [this.tex.A]);
    this._copy(this.tex.A, this.tex.S);
  };

  // ---- undo: a stack of land snapshots, newest last. As many as fit in about 130 MB of graphics memory (2 at the 1 m level, 10 or more otherwise).
  // Older code reads sim.tex.U (the newest snapshot) and sim.undoOK; setting undoOK = false puts the stack aside (sim.restore does that),
  // setting it back to true right away brings the same stack back (the river module does that after restoring the land itself).
  P._undoInit = function () {
    this.undoMax = Math.max(1, Math.min(12, Math.floor(130e6 / (this.nx * this.ny * 24))));
    this.undoList = []; this.undoPool = [this.tex.U]; this.undoHeld = null;
  };
  P._dropHeld = function () { if (this.undoHeld) { this.undoHeld.forEach(t => this.undoPool.push(t)); this.undoHeld = null; } };
  P.saveUndo = function () {
    this._dropHeld();
    const t = this.undoList.length >= this.undoMax ? this.undoList.shift() : (this.undoPool.pop() || this._tex(null));
    if (!t.__loose) t.__loose = this._half();                    // the gravel and mud go with the snapshot (half floats are plenty here)
    this._copy(this._cur('T'), t); this._copy(this._cur('G'), t.__loose); this.undoList.push(t); this.tex.U = t;
    t.__back = !!this.keepStart; if (!t.__back) return;          // going back in time takes more: the water too, and the land by hand alone
    if (!t.__start) { t.__start = this._tex(null, true); t.__water = this._tex(null); t.__flux = this._tex(null); }
    this._copy(this.tex.S, t.__start); this._copy(this._cur('W'), t.__water); this._copy(this._cur('F'), t.__flux);
  };
  P.undo = function () {
    this._dropHeld();
    const t = this.undoList.pop(); if (!t) return false;
    this._copy(t, this._nxt('T')); this._flip('T'); if (t.__loose) this._copy(t.__loose, this._cur('G'));
    if (t.__back) { this._copy(t.__start, this.tex.S); this._copy(t.__water, this._cur('W')); this._copy(t.__flux, this._cur('F')); } else this._shiftS();
    this.refreshBank();
    this.undoPool.push(t); if (this.undoList.length) this.tex.U = this.undoList[this.undoList.length - 1];
    return true;
  };
  /** Forget every snapshot. */
  P.clearUndo = function () { this._dropHeld(); while (this.undoList.length) this.undoPool.push(this.undoList.pop()); };
  /** How many steps can be undone. */
  P.undoDepth = function () { return this.undoList.length; };
  Object.defineProperty(P, 'undoOK', {
    get: function () { return this.undoList.length > 0; },
    set: function (v) {
      if (v) { if (!this.undoList.length && this.undoHeld) { this.undoList = this.undoHeld; this.undoHeld = null; this.tex.U = this.undoList[this.undoList.length - 1]; } }
      else if (this.undoList.length) { this._dropHeld(); this.undoHeld = this.undoList; this.undoList = []; }
    }
  });

  P.reset = function () {
    const gl = this.gl;
    const up = (t, d) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.nx, this.ny, gl.RGBA, gl.FLOAT, d); };
    up(this.tex.T[0], this.initialT); this.i.T = 0; up(this.tex.M[0], this.initialM); this.i.M = 0;
    up(this.tex.G[0], this._gravelData({ gravel: this.initialGravel })); this.i.G = 0;
    for (const k of ['W', 'F', 'C', 'H']) this.tex[k].forEach(t => this._clear(t));
    this.i.W = 0; this.i.F = 0; this.i.C = 0; this.i.H = 0; this._pour(); this.clearUndo(); this.refreshBank(); this.markStorm();
  };

  /** Put saved land back: T and M are Float32Arrays (or null to leave that one alone) of length nx*ny*4, laid out like
      sim.readTerrain() / sim.readMoisture(). L (optional) is the loose layer, laid out like sim.readLoose(). Water on the ground is left as it is. Then the bank map is refreshed.
      If `onRestore` is set (the game does this) it is called afterwards, so listeners hear that the land changed. */
  P.restore = function (T, M, L) {
    const gl = this.gl, n = this.nx * this.ny * 4;
    const up = (t, d, what) => {
      if (!d) return;
      if (!(d instanceof Float32Array)) d = Float32Array.from(d);
      if (d.length !== n) throw new Error('sim.restore: ' + what + ' has ' + d.length + ' numbers, expected ' + n);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.nx, this.ny, gl.RGBA, gl.FLOAT, d);
    };
    if (T && !L) { this._copy(this._cur('T'), this._nxt('T')); up(this._cur('T'), T, 'T'); this._shiftLoose(); }    // no word about gravel: keep what still fits
    else up(this._cur('T'), T, 'T');
    up(this._cur('M'), M, 'M'); up(this._cur('G'), L, 'L');
    if (T) this.markStorm();                              // saved or carried-over land has no "this storm" to show
    this.undoOK = false; this.refreshBank();
    if (this.onRestore) this.onRestore();
  };

  // ---- reading data back (for numbers, hints and the reports) -----------------------------------
  P._read = function (tex, x, y, w, h) {
    const gl = this.gl, out = new Float32Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._fbo([tex]));
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, out);
    return out;
  };
  P.readTerrain = function () { return this._read(this._cur('T'), 0, 0, this.nx, this.ny); };
  P.readWater = function () { return this._read(this._cur('W'), 0, 0, this.nx, this.ny); };
  P.readMoisture = function () { return this._read(this._cur('M'), 0, 0, this.nx, this.ny); };
  /** The loose layer: gravel (m) | fresh mud (m) | - | - for every cell. */
  P.readLoose = function () { return this._read(this._cur('G'), 0, 0, this.nx, this.ny); };
  /** The current as the bed feels it: velocity x | y | bend (1/m) | depth. */
  P.readCurrent = function () { return this._read(this._cur('H'), 0, 0, this.nx, this.ny); };
  /** The land when this storm began, moved along with every tool (texture S). On the stream table no storm is ever marked, so it is the starting land plus the work of the player's
      hands, without the creek's. Height in the first of four numbers per cell. */
  P.readStart = function () { return this._read(this.tex.S, 0, 0, this.nx, this.ny); };
  P.readRecord = function () { return this._read(this._cur('C'), 0, 0, this.nx, this.ny); };
  P.probe = function (mx, my) {
    const x = Math.min(this.nx - 1, Math.max(0, Math.floor(mx / this.dx))), y = Math.min(this.ny - 1, Math.max(0, Math.floor(my / this.dx)));
    const t = this._read(this._cur('T'), x, y, 1, 1), w = this._read(this._cur('W'), x, y, 1, 1), m = this._read(this._cur('M'), x, y, 1, 1), l = this._read(this._cur('G'), x, y, 1, 1);
    return { gravel: l[0], freshMud: l[1], h: t[0], bed: t[1], cover: Math.round(t[2]), growth: t[3], depth: w[0], mud: w[1], speed: Math.hypot(w[2], w[3]), moist: m[0], soil: Math.round(m[1]), som: m[2], field: Math.round(m[3]) };
  };
  /** Read n points (1..512) evenly along the straight line from (x0,y0) to (x1,y1), in metres. One tiny GPU pass.
      Returns Float32Arrays of length n: dist (metres along the line), h (ground height), bed (limestone height),
      cover (cover id), growth (0..1), depth (water depth, m), som (organic matter 0..1), soil (0 clay / 1 loam),
      gravel and mud (m of loose stuff on top), speed (m/s),
      and inside (1 if the point is on the map, 0 if not: points off the map are read from the nearest edge cell). */
  P.sampleLine = function (x0, y0, x1, y1, n) {
    const gl = this.gl; n = Math.max(1, Math.min(512, Math.round(n) || 2));
    if (!this._line) {
      const mk = () => {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 512, 1, 0, gl.RGBA, gl.FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      this._line = [mk(), mk(), mk()];
    }
    this._pass('line', { u_T: this._cur('T'), u_W: this._cur('W'), u_M: this._cur('M'), u_G: this._cur('G') }, this._line, (s) => {
      gl.viewport(0, 0, n, 1); s.v2('u_a', x0, y0); s.v2('u_b', x1, y1); s.i('u_cnt', n);
    });
    const a = this._read(this._line[0], 0, 0, n, 1), b = this._read(this._line[1], 0, 0, n, 1), l = this._read(this._line[2], 0, 0, n, 1), len = Math.hypot(x1 - x0, y1 - y0);
    const o = { dist: new Float32Array(n), h: new Float32Array(n), bed: new Float32Array(n), cover: new Float32Array(n), growth: new Float32Array(n),
      depth: new Float32Array(n), som: new Float32Array(n), soil: new Float32Array(n), inside: new Float32Array(n),
      gravel: new Float32Array(n), mud: new Float32Array(n), speed: new Float32Array(n) };
    for (let i = 0; i < n; i++) {
      o.dist[i] = n > 1 ? len * i / (n - 1) : 0;
      o.h[i] = a[i * 4]; o.bed[i] = a[i * 4 + 1]; o.cover[i] = Math.round(a[i * 4 + 2]); o.growth[i] = a[i * 4 + 3];
      o.depth[i] = Math.max(0, b[i * 4]); o.som[i] = b[i * 4 + 1]; o.soil[i] = Math.round(b[i * 4 + 2]); o.inside[i] = b[i * 4 + 3] > 0.5 ? 1 : 0;
      o.gravel[i] = l[i * 4]; o.mud[i] = l[i * 4 + 1]; o.speed[i] = l[i * 4 + 2];
    }
    return o;
  };
  /** Flow (m³/s) and mud crossing the line between rows y and y+1, for columns x0..x1 (metres). */
  P.flowAcross = function (yMeters, x0, x1) {
    const j = Math.min(this.ny - 1, Math.floor(yMeters / this.dx)), i0 = Math.floor(x0 / this.dx), i1 = Math.min(this.nx, Math.ceil(x1 / this.dx));
    const F = this._read(this._cur('F'), i0, j, i1 - i0, 1), W = this._read(this._cur('W'), i0, j, i1 - i0, 1);
    let q = 0, mud = 0;
    for (let k = 0; k < i1 - i0; k++) {
      const fd = F[k * 4 + 3]; q += fd;
      const d = W[k * 4]; mud += fd * (d > 1e-4 ? Math.min(W[k * 4 + 1] / d, 0.3) : 0);
    }
    return { q, mudQ: mud };   // mudQ = m³/s of soil being carried
  };
  P.views = function () { return { T: this._cur('T'), W: this._cur('W'), M: this._cur('M'), C: this._cur('C'), I: this.tex.I, S: this.tex.S, G: this._cur('G'), H: this._cur('H'), nx: this.nx, ny: this.ny, dx: this.dx }; };

  Creek.Sim = Sim;
})();
