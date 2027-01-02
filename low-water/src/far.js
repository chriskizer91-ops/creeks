// The country around the map: Bardwell Lake's far shores, the blackland fields, hedgerows and creek-bottom woods out to
// the horizon. Painted once at start-up into two textures: colour (square root of albedo, a = woods) and height
// (r = ground, g = tree canopy). Ground and lake shaders read them outside the terrain grid. Only seen from high places.
import * as ye from "three";

const W = 1518, H = 1700, CX = 800, CZ = -400, SIZE = 14000;
export const farUniforms = { farC: { value: null }, farH: { value: null } };
export const FAR = `
uniform sampler2D farC,farH;
float outside(vec2 p){return length(max(max(-p,p-vec2(${W}.,${H}.)),0.));}
vec2 farUV(vec2 p){return (p-vec2(${CX}.,${CZ}.))/${SIZE}.+.5;}
`;

const PAINT = `
precision highp float;
varying vec2 u;uniform float mode;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*8.9+1.)*.08;}
// metres from the shore of the reservoir, negative on the water
float shore(vec2 p){
 float v=-p.y,o=length(max(max(-p,p-vec2(${W}.,${H}.)),0.)),k=smoothstep(0.,600.,o);
 float cx=600.-.28*v+140.*sin(v*.0019+1.),hw=mix(640.,1300.,smoothstep(-620.,500.,v))*(1.-smoothstep(1700.,4700.,v));
 float d=abs(p.x-cx)-hw;
 d=max(d,p.y-mix(530.,300.,smoothstep(0.,1500.,p.x)));
 return d+k*(520.*(fbm(p/620.)-.5)+110.*(vn(p/130.)-.5));
}
void main(){
 vec2 p=(u-.5)*${SIZE}.+vec2(${CX}.,${CZ}.);
 float d=shore(p);
 // the creek bottom runs on to the south-east
 float vx=abs(p.x-(1150.+.22*(p.y-1000.)+120.*sin(p.y*.002))),val=(1.-smoothstep(450.,950.,vx))*smoothstep(330.,620.,p.y);
 float up=smoothstep(0.,700.,d),h=mix(16.15+5.*up+5.*(fbm(p/1100.)-.45)*up,3.2+2.*fbm(p/400.),val);
 if(d<0.)h=max(13.1,15.9+d*.03);
 // woods: blocks left between the fields, belts along the branches of the creek, the lake shore
 float wet=abs(vn(p/640.+3.)+.35*vn(p/210.)-.66)*950.,n=fbm(p/300.)*.7+vn(p/80.)*.3;
 float wood=smoothstep(.0,.045,n-.585+.17*val+.09*(1.-smoothstep(40.,160.,d)));
 wood=max(wood,1.-smoothstep(22.,46.,wet+40.*(vn(p/55.)-.5)+60.*step(h1(floor(p/900.)),.25)));
 wood*=smoothstep(6.,26.,d+24.*(vn(p/38.)-.5));
 if(mode>.5){gl_FragColor=vec4(h,wood*(7.+5.*vn(p/45.)),0.,1.);return;}
 // fields on the old survey grid, turned against north
 vec2 q=mat2(.866,.5,-.5,.866)*p+30.*sin(p.yx*.0021),S=vec2(560.,410.),c=floor(q/S),f=fract(q/S);float r=h1(c+3.7);
 if(r>.72){f.x*=2.;c.x+=.5*step(1.,f.x);f.x=fract(f.x);S.x*=.5;}else if(r>.4){f.y*=2.;c.y+=.5*step(1.,f.y);f.y=fract(f.y);S.y*=.5;}
 vec2 e=min(f,1.-f)*S;float edge=min(e.x,e.y),k=h1(c*1.7+9.1),k2=h1(c*1.3+21.3);
 vec3 al=k<.26?mix(vec3(.105,.090,.073),vec3(.165,.146,.122),k2)      // ploughed blackland
  :k<.5?mix(vec3(.235,.195,.132),vec3(.190,.160,.115),k2)               // stubble
  :k<.9?mix(vec3(.172,.143,.090),vec3(.135,.120,.072),k2)               // winter pasture
  :vec3(.082,.108,.040);                                                 // wheat
 al*=.82+.36*fbm(p/90.);al*=.93+.14*vn(p/17.);
 al*=1.+.08*sin((k2>.5?f.x*S.x:f.y*S.y)*.42);                            // tramlines
 al=mix(al,vec3(.150,.128,.084)*(.7+.6*vn(p/60.)),smoothstep(.45,.62,n+.1*val)*.7); // rough ground beside the woods
 float road=(1.-smoothstep(3.,8.,edge))*step(.84,h1(floor(q/vec2(560.,410.)).yy+5.));
 al=mix(al,vec3(.30,.275,.235),road);
 float hedge=(1.-smoothstep(6.,12.,edge+10.*(vn(p/21.)-.5)))*step(.3,vn(p/120.))*(1.-road);
 float trees=max(wood,hedge*.9*step(8.,d));
 // lone trees in the pastures
 trees=max(trees,smoothstep(.80,.88,vn(p/13.+4.))*step(k,.9)*step(.5,k)*.8*step(8.,d));
 vec3 crown=mix(vec3(.082,.071,.060),vec3(.116,.100,.084),vn(p/23.))*(.62+.76*vn(p/8.5));
 crown=mix(crown,vec3(.043,.050,.030),smoothstep(.62,.75,vn(p/47.+11.))*.7); // cedar and live oak
 al=mix(al,crown,trees);
 al=mix(al,vec3(.27,.235,.18),smoothstep(0.,4.,d)*(1.-smoothstep(5.,16.,d))*.7); // bare clay at the waterline
 if(d<0.)al=vec3(.10,.09,.06);
 gl_FragColor=vec4(sqrt(al),trees);
}`;

let heights;
export function bakeFar(renderer, mobile) {
  const old = renderer.getRenderTarget(), sc = new ye.Scene(), cam = new ye.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const m = new ye.ShaderMaterial({ uniforms: { mode: { value: 0 } }, depthTest: !1, depthWrite: !1, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: PAINT });
  const q = new ye.Mesh(new ye.PlaneGeometry(2, 2), m);
  q.frustumCulled = !1; sc.add(q);
  const n = mobile ? 1024 : 2048, c = new ye.WebGLRenderTarget(n, n, { depthBuffer: !1, generateMipmaps: !0, minFilter: ye.LinearMipmapLinearFilter, anisotropy: 8 });
  renderer.setRenderTarget(c); renderer.render(sc, cam);
  const K = 512, h = new ye.WebGLRenderTarget(K, K, { depthBuffer: !1, type: ye.HalfFloatType });
  m.uniforms.mode.value = 1; renderer.setRenderTarget(h); renderer.render(sc, cam);
  const px = new Uint16Array(K * K * 4);
  renderer.readRenderTargetPixels(h, 0, 0, K, K, px);
  renderer.setRenderTarget(old); m.dispose(); q.geometry.dispose();
  farUniforms.farC.value = c.texture; farUniforms.farH.value = h.texture;
  const at = (x, z, k) => ye.DataUtils.fromHalfFloat(px[(Math.min(K - 1, Math.max(0, Math.floor(((z - CZ) / SIZE + 0.5) * K))) * K + Math.min(K - 1, Math.max(0, Math.floor(((x - CX) / SIZE + 0.5) * K)))) * 4 + k]);
  heights = { ground: (x, z) => at(x, z, 0), canopy: (x, z) => at(x, z, 1) };
  return heights;
}

// real trees on the woods nearest to the map; further out the canopy is part of the ground mesh
export function farTrees(T, ground, rnd) {
  const pick = (a) => a[Math.floor(rnd() * a.length)], out = (x, z) => Math.hypot(Math.max(-x, x - W, 0), Math.max(-z, z - H, 0));
  const flip = (x, n) => (x < 0 ? -x : x > n ? 2 * n - x : x);
  for (let x = -330; x < W + 330; x += 10.5) for (let z = -60; z < H + 330; z += 10.5) {
    const o = out(x, z);
    if (o < 42 || o > 330) continue;
    const px = x + rnd() * 9 - 4.5, pz = z + rnd() * 9 - 4.5, c = heights.canopy(px, pz);
    if (rnd() > (c > 4 ? 0.4 : 0.004)) continue;
    const g = heights.ground(px, pz);
    if (g < 16.1 && g > 12.5) continue;
    const k = Math.min(1, Math.max(0, (o - 30) / 230)), s = k * k * (3 - 2 * k);
    T.add(pick(["elm", "elm", "redoak", "pecan", "clump", "cedar"]), px, ground(flip(px, W), flip(pz, H)) * (1 - s) + g * s - 0.4, pz, 7 + 7 * rnd(), rnd() * 6.28);
  }
}
