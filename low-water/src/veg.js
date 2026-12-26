// Trees, plants and leaves: packed shapes, planted by the lists in scatter.bin, moving in the wind and glowing when the sun is behind them.
import { gl, buf, vao, program, use, set, tex2D, texArray, MAXA } from './gl.js'; import * as D from './data.js'; import { COMMON } from './light.js'; import { Many, instAttr, place, T, R0 } from './world.js'; import { R } from './render.js';
const VS = /*glsl*/`
in vec4 aPos;in vec2 aNrm;in vec2 aUV;in vec4 aA;in vec4 iX,iY,iZ,iE;uniform mat4 uVP;uniform float uSc,uSway;uniform vec2 uUS;uniform float uTime;
out vec3 P,vN;out vec2 vU;out vec4 vA;out vec4 E;
vec3 oD(vec2 o){vec3 n=vec3(o,1.-abs(o.x)-abs(o.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}
void main(){vec4 q=vec4(aPos.xyz*uSc,1.);P=vec3(dot(iX,q),dot(iY,q),dot(iZ,q));vec3 n=oD(aNrm);vN=normalize(vec3(dot(iX.xyz,n),dot(iY.xyz,n),dot(iZ.xyz,n)));vU=aUV*uUS;vA=aA;E=iE;
 float w=aA.x*aA.x*uSway;vec2 r=vec2(iX.w,iZ.w);float g=.45+.55*sin(uTime*.37+r.x*.05)*sin(uTime*.23-r.y*.06)+.25*sin(uTime*.9+r.x*.3+r.y*.21);float ph=aA.y*6.2832+iE.y*40.;
 vec3 m=vec3(sin(uTime*1.35+ph+r.x*.4),sin(uTime*2.1+ph*1.7)*.45,cos(uTime*1.1+ph*1.3+r.y*.4));P+=(m*.55+vec3(.7,-.12,.35)*g)*w;
 gl_Position=uVP*vec4(P,1.);}`;
const LEAF = COMMON + /*glsl*/`
in vec3 P,vN;in vec2 vU;in vec4 vA;in vec4 E;out vec4 o;uniform sampler2D uL,uLN;uniform float uThin,uSoft,uTone;
void main(){vec4 c=texture(uL,vU);vec2 tx=vU*vec2(textureSize(uL,0));float lod=max(0.,.5*log2(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx)))));float a=c.a*(1.+lod*.22);
 #ifdef A2C
 a=(a-.42)/max(fwidth(a),.0001)+.5;if(a<.02)discard;
 #else
 if(a<.42)discard;
 #endif
 vec3 m=texture(uLN,vU).xyz;vec3 N=normalize(vN);vec3 V=normalize(uCam-P);
 #ifdef A2C
 vec3 fn=normalize(cross(dFdx(P),dFdy(P)));a*=smoothstep(.03,.26,abs(dot(fn,V)));if(a<.02)discard;
 #endif
 #ifndef CHEAP
 vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 d1=dFdx(vU),d2=dFdy(vU);vec3 x1=cross(dp2,N),x2=cross(N,dp1);vec3 Tn=x1*d1.x+x2*d2.x,Bn=x1*d1.y+x2*d2.y;float iv=inversesqrt(max(dot(Tn,Tn),dot(Bn,Bn))+1e-20);N=normalize(N+(Tn*(m.x*2.-1.)-Bn*(m.y*2.-1.))*iv*.75);
 #endif
 float h=vA.w-.5019;vec3 alb=c.rgb*uTone;float pk=uTone<.65?smoothstep(.22,.42,min(alb.r,min(alb.g,alb.b))):0.;alb*=mix(vec3(1.),vec3(.62,.50,.34),pk);float yel=(E.y-.5)*uThin;alb*=mix(vec3(1.),vec3(.96,.90,.80),uThin*.8);alb*=1.+h*.5;alb=mix(alb,alb*vec3(1.22,1.02,.70),sat(h*1.2+yel*.9));alb=mix(alb,alb*vec3(.80,1.04,.86),sat(-h*1.2-yel*.9));
 float op=vA.z*mix(.75,1.,E.z);float sh=shadowAt(P+uSun*uSoft,2.2,.0006);float nl=dot(N,uSun);float w=sat(nl*.72+.28);float thin=m.z*uThin;float bk=pow(sat(dot(-V,uSun)),3.);
 vec3 thr=alb*vec3(1.35,1.25,.55)+alb.g*vec3(.10,.10,.0);vec3 c1=alb*w*(1.-.35*thin)+thr*thin*(.30+1.15*bk)*sat(.75-nl*.5);
 vec3 col=uSunC*sh*c1*mix(.55,1.,op)+alb*(amb(N,op)*.95+uSunC*.05*op)+thr*thin*uSkyC*.16*op;
 col+=uSunC*sh*ggx(N,V,uSun,.42)*.05*sat(nl*3.);
 float hw=P.y-E.x;col*=mix(.62,1.,smoothstep(-.02,.06,hw));o=vec4(haze(col,P),
 #ifdef A2C
 clamp(a,0.,1.)
 #else
 1.
 #endif
 );}`;
const WOOD = COMMON + /*glsl*/`
in vec3 P,vN;in vec2 vU;in vec4 vA;in vec4 E;out vec4 o;uniform sampler2DArray uB,uBN;
void main(){float l=floor(vA.w*255.+.5);vec4 c=texture(uB,vec3(vU,l));vec3 m=texture(uBN,vec3(vU,l)).xyz;vec3 N0=normalize(vN),N=N0;vec3 V=normalize(uCam-P);
 #ifndef CHEAP
 vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 d1=dFdx(vU),d2=dFdy(vU);vec3 x1=cross(dp2,N),x2=cross(N,dp1);vec3 Tn=x1*d1.x+x2*d2.x,Bn=x1*d1.y+x2*d2.y;float iv=inversesqrt(max(dot(Tn,Tn),dot(Bn,Bn))+1e-20);N=normalize(N+(Tn*(m.x*2.-1.)-Bn*(m.y*2.-1.))*iv*1.1);
 #endif
 float hgt=P.y-E.x;vec3 alb=c.rgb;float mo=smoothstep(.1,.8,dot(N0,normalize(vec3(.5,.35,.6))))*smoothstep(3.2,.2,hgt)*smoothstep(.35,.7,m.z+E.y*.2)*step(l,2.5);alb=mix(alb,vec3(.07,.10,.03),mo*.55);alb*=mix(.5,1.,smoothstep(-.03,.10,hgt));
 float op=vA.z*mix(.7,1.,E.z)*mix(.65,1.,m.z);float sh=shadowAt(P+N0*.06,1.8,.0005);float nl=sat(dot(N,uSun))*sat(dot(N0,uSun)*4.+.5);
 vec3 col=alb*(uSunC*sh*nl+amb(N,op)+uSunC*.03*op);col+=uSunC*sh*nl*ggx(N,V,uSun,.6)*.04*3.1;o=vec4(haze(col,P),1.);}`;
const LD = 'in vec2 vU;uniform sampler2D uL;void main(){if(texture(uL,vU).a<.4)discard;}';
const P = {}, K = {}; let TX = {};
export async function loadVeg(q, step) {
  const sh = `#define SHN ${q.taps}\n`; P.leaf = program('leaf', VS, LEAF, sh + (q.msaa > 1 ? '#define A2C\n' : '')); P.wood = program('wood', VS, WOOD, sh); P.leafD = program('leafD', VS, LD); P.woodD = program('woodD', VS, 'void main(){}'); P.leafE = program('leafE', VS, LEAF, sh + '#define CHEAP\n'); P.woodE = program('woodE', VS, WOOD, sh + '#define CHEAP\n');
  const half = q.half, pic = async (n, srgb, h) => { let im = await D.image(n); if (h) { const s = await createImageBitmap(im, { resizeWidth: im.width / 2, resizeHeight: im.height / 2, resizeQuality: 'high', premultiplyAlpha: 'none' }); im.close(); im = s; } return tex2D(0, 0, { img: im, fmt: [srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], mip: 1, aniso: 4 }); };
  TX.leaves = await pic('leaves.webp', 1, 0); TX.leavesN = await pic('leaves_n.webp', 0, half); await step(); if (D.has('plants.webp')) { TX.plants = await pic('plants.webp', 1, 0); TX.plantsN = await pic('plants_n.webp', 0, half); }
  const B = [], BN = []; for (const n of ['sycamore', 'pecan', 'elm', 'cedar', 'dead']) { const c = await D.pixels(`bark_${n}.webp`); B.push(new Uint8Array(c.d.buffer.slice(0))); const m = await D.pixels(`bark_${n}_n.webp`); BN.push(new Uint8Array(m.d.buffer.slice(0))); } TX.bark = texArray(1024, 1024, B, true, 6); TX.barkN = texArray(1024, 1024, BN, false, 4); await step();
  const S = await D.json('scatter.json'), sb = await D.bytes('scatter.bin'), dv = new DataView(sb.buffer, sb.byteOffset);
  const inst = k => { const [o, n] = S[k], I = new Float32Array(n * 16); for (let i = 0; i < n; i++) { const p = (o + i) * 14; const s = dv.getUint8(p + 7) / 100; place(I, i, dv.getUint16(p, true) / 65535 * 160 - 80, dv.getUint16(p + 2, true) / 65535 * 46 - 3, dv.getUint16(p + 4, true) / 65535 * 505 - 405, s, s, s, dv.getUint8(p + 6) / 255 * 6.2832, dv.getInt8(p + 8) / 200, dv.getInt8(p + 9) / 200, [dv.getUint16(p + 12, true) / 65535 * 46 - 3, dv.getUint8(p + 10) / 255, dv.getUint8(p + 11) / 255, 0]); } return I; };
  for (const setn of ['trees', 'plants']) { if (!D.has(setn + '.json')) continue; const J = await D.json(setn + '.json'), b = await D.bytes(setn + '.bin'); await step();
    for (const [name, m] of Object.entries(J)) { const base = name.replace(/_(leaf|wood)$/, ''); if (!S[base]) continue; const isW = /_wood$/.test(name); const lods = [], vbs = [], ibs = [];
      for (const [n, vo, vl, c, io, il] of m.l) { vbs.push(buf(D.vbuf(b, vo, vl, n, 16))); const ix = D.ibuf(b, io, il, c), big = n > 65535; ibs.push(buf(big ? ix : new Uint16Array(ix), 1)); lods.push({ count: c, offset: 0, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }); }
      const mk = (iv, l) => vao([[0, 3, gl.SHORT, true, 16, 0, vbs[l]], [1, 2, gl.BYTE, true, 16, 6, vbs[l]], [4, 2, gl.UNSIGNED_SHORT, true, 16, 8, vbs[l]], [2, 4, gl.UNSIGNED_BYTE, true, 16, 12, vbs[l]], ...instAttr(iv)], ibs[l]);
      const tree = setn === 'trees', big = m.sc > 5, mid = m.sc > 2; const wall = /creeper|grapevine|rootwad|log_a/.test(base), low = /litter|moss|seedling|shortgrass|sticks/.test(base);
      const dist = (tree ? big ? q.treeD : mid ? [7, 20, 90] : [6, 18, 80] : wall ? [6, 20, 90] : low ? [2.6, 7, base === 'moss_a' || /litter/.test(base) ? 30 : 20] : [3.2, 10, 52]).slice(0, lods.length); if (dist.length < 3) dist[dist.length - 1] = tree ? 90 : low ? 20 : 50;
      const I = inst(base); if (isW && big && !/log/.test(base)) for (let i = 0; i < I.length; i += 16) trunkList.push([I[i + 3], I[i + 11], .20 + .32 * (m.sc / 20) * Math.hypot(I[i], I[i + 4], I[i + 8]) + .12]); K[name] = { many: new Many(name, mk, lods, I, dist, { h: m.sc * 1.2, w: big ? 8 : m.sc, cell: big ? 14 : 7, big: big && lods.length > 1, shadowLod: big ? q.treeShadow : 1 }), wood: isW, tree, sc: m.sc, uv: m.uv, pale: /seaoats|bunch/.test(base), catt: /catt/.test(base), thin: /moss|sticks/.test(base) ? .1 : /cedar/.test(base) ? .25 : 1, sway: big ? .34 : tree ? .16 : /creeper|grapevine/.test(base) ? .07 : low ? .012 : .075, soft: big ? .35 : tree ? .15 : .05, big, shadow: big || mid || (!low && /seaoats|bunch|catt|creeper|forb/.test(base)) }; } }
  const draw = (prs, k, vp, cm, m, only) => { use(prs, { ...cm, uVP: vp, uSc: k.sc, uUS: k.uv, uSway: k.sway, uThin: k.thin, uTone: k.tree ? 1 : k.catt ? .62 : k.pale ? .70 : .90, uSoft: k.soft, uTime: R.time, uL: k.tree ? TX.leaves : TX.plants, uLN: k.tree ? TX.leavesN : TX.plantsN, uB: TX.bark, uBN: TX.barkN }); return m(); };
  R.layers.push({
    shadow(pl, vp, at, far) { for (const k of Object.values(K)) { if (!k.shadow || (!k.big && far > 40 && !k.tree)) { if (!k.shadow) continue; } k.many.cullShadow(pl, at, k.big ? far : Math.min(far, 26)); R.tris += draw(k.wood ? P.woodD : P.leafD, k, vp, {}, () => k.many.drawShadow()); } },
    env(pl, vp, cm, at) { for (const k of Object.values(K)) { if (!k.big) continue; const s0 = R0.shNear; R0.shNear = 0; k.many.cullShadow(pl, at, 60); R0.shNear = s0; const sl = 0; if (!k.many.sc && !k.many.sc2) continue; draw(k.wood ? P.woodE : P.leafE, k, vp, cm, () => { k.many.drawShadow(); return 0; }); void sl; } },
    draw(pl, vp, cm, cam) { const kd = R.q.dist; gl.enable(gl.CULL_FACE); for (const k of Object.values(K)) k.many.cull(pl, cam, k.big ? Math.sqrt(kd) : kd); for (const k of Object.values(K)) if (k.wood) R.tris += draw(P.wood, k, vp, cm, () => k.many.draw()); gl.disable(gl.CULL_FACE); if (R.q.msaa > 1) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const k of Object.values(K)) if (!k.wood) R.tris += draw(P.leaf, k, vp, cm, () => k.many.draw()); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); },
  });
  T.leaves = TX.leaves; T.leavesN = TX.leavesN;
}
export const trunkList = []; export const vegCount = () => Object.fromEntries(Object.entries(K).map(([n, k]) => [n, k.many.lv.map(l => l.count)]));
