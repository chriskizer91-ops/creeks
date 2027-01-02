// Bardwell Lake on a windy morning: short steep chop in rows across the wind, whitecaps that break, run and fade,
// foam drawn into streaks down the wind, slop against the riprap. And what the wind carries over the dam crest:
// spray from the rocks, dry leaves, straw and seed down.
import * as ye from "three";
import { SHADOW, LIGHT, GUST } from "./light.js";
import { GROUND_Y } from "./ground.js";
import { FAR } from "./far.js";

export const RES_LEVEL = 15.92;
export const CHOP = 26; // metres covered by the tile of chop (`chop` texture: slope xz, its square, crest height)
const TOWER = [197.5 * 1.52, 385.6 * 1.52];

const NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}`;

// Output is premultiplied like the other sheets (see water.js)
export const RES_FRAG = SHADOW + LIGHT + NOISE + GUST + FAR + `
uniform sampler2D chop,bed,low_w_film;uniform vec4 bedBox;
vec2 gx,gy;
// one layer of chop running along (s,c): slope, leftover variance, crest height. The footprint is cut short along the view,
// so that far rows of waves stay rows instead of melting into grey.
vec4 sea(vec2 p,float size,float a,float drift){
 float c=sin(a),s=cos(a);p.xy-=vec2(c,s)*time*drift;
 mat2 m=mat2(c,-s,s,c);vec2 q=m*p/size,x=m*gx/size,y=m*gy/size;float top=.022;
 x*=min(1.,top/max(length(x),1e-6));y*=min(1.,top/max(length(y),1e-6));
 vec4 t=textureGrad(chop,q,x,y);
 return vec4(c*t.x-s*t.y,s*t.x+c*t.y,max(t.z-dot(t.xy,t.xy),0.),t.w);
}
float caps(vec2 p,float h,float g){return smoothstep(1.66,2.5,h+1.4*(g-.5));}
void main(){
 vec3 toEye=cameraPosition-wp;float d=length(toEye);vec3 V=toEye/d;
 vec2 p=wp.xz;gx=dFdx(p);gy=dFdy(p);float px=d*.0011,pv=px/max(V.y,.02);
 float off=outside(p),ground=texture2D(bed,(p-bedBox.xy)*bedBox.zw).r;
 if(off>0.)ground=mix(ground,textureLod(farH,farUV(p),0.).r,smoothstep(0.,260.,off));
 float depth=wp.y-ground;
 // wind: dark cat's paws run over the water, longer streaks lie along it
 vec2 W=vec2(.22,.975),X=vec2(.975,-.22);float a=dot(p,W),b=dot(p,X);
 float squall=vn(vec2(b*.008,a*.0052-time*.045)+3.)*.62+vn(vec2(b*.027+9.,a*.017-time*.15))*.38;
 float g=smoothstep(.22,.78,squall),near=smoothstep(260.,60.,d);
 g=mix(g,.55*g+.45*gustAt(p,time),near);
 float lane=vn(vec2(b*.075+.9*vn(vec2(b*.02,a*.011)),a*.0045-time*.012)),streak=pow(1.-abs(2.*lane-1.),7.);
 streak*=smoothstep(.3,.7,vn(vec2(b*.03+5.,a*.02-time*.05)));
 float shoal=smoothstep(.1,2.2,depth),amp=(.62+.72*g)*mix(.55,1.,shoal)*(1.-.35*streak);
 vec4 s0=sea(p,38.,.226,.6),s1=sea(p+7.,15.7,.47,-.9),s2=sea(p+3.,6.1,.03,-1.5),s3=sea(p*1.01,2.3,.55,-1.6);
 float big=s0.w*.75+s1.w*.5;
 vec2 S=(s0.xy*.100+s1.xy*.105+s2.xy*.105)*amp+s3.xy*.085*(.35+.9*g)*amp;
 if(px<.05){vec4 s4=sea(p+1.7,.85,.35,-1.1);S+=s4.xy*.11*amp*(.4+.8*g)*smoothstep(.05,.015,px);}
 float var=(s0.z*.0100+s1.z*.0110+s2.z*.0110+s3.z*.0072*(.35+.9*g))*amp*amp+.0005+.0016*g*smoothstep(2.,20.,pv);
 // breaking
 float gate=smoothstep(.40,.72,vn(p*.061-W*time*.22)*.55+.45*g),foamy=0.,fresh=0.;
 #ifndef CALMFAR
 if(pv<60.){
  float h0=s0.w*.8+s1.w*.62;
  fresh=caps(p,h0,gate)*gate;
  // foam stays behind on the back of the wave and thins out
  float q=0.;
  for(int i=1;i<4;i++){vec2 r=p+W*(float(i)*1.15);float h=sea(r,38.,.226,.6).w*.8+sea(r+7.,15.7,.47,-.9).w*.62;q=max(q,caps(r,h,gate)*(1.-.27*float(i)));}
  float drag=vn(vec2(b*2.1,a*.8-time*.25))*.55+vn(vec2(b*6.3+2.,a*3.1))*.45;
  foamy=q*gate*smoothstep(.34,.78,drag+.35*q)*.8;
  float lace=vn(p*5.5-W*time*1.2)*.6+vn(p*15.)*.4;
  fresh*=mix(.9,smoothstep(.16,.5,lace+.45*fresh),smoothstep(.35,.06,px));
 }
 #endif
 float mean=.010*smoothstep(.45,1.,g);
 float foam=mix(clamp(fresh+foamy,0.,1.),mean,smoothstep(9.,34.,pv));
 // windrows: thin broken lines of old foam
 float film=texture2D(low_w_film,vec2(b*.23,a*.055-time*.01)).r;
 foam=max(foam,streak*(.10+.5*smoothstep(.02,.35,film))*smoothstep(.2,.8,g)*mix(.75,.35,smoothstep(3.,40.,pv)));
 // slop along the shore: each wave runs up the rocks and drains back white
 float surge=.10+.15*clamp(big,-1.,1.6)+.05*sin(time*2.1+b*.7),wash=depth-.14+surge;
 if(depth<2.4){
  float k=vn(p*1.3+vec2(0.,-time*.9))*.5+vn(p*4.1-time*.6)*.3+vn(p*13.)*.2;
  float brk=smoothstep(1.7,.25,depth)*smoothstep(.1,1.3,big+.5*g)*smoothstep(.35,.62,k);
  float edge=smoothstep(.42,.02,wash)*smoothstep(.28,.60,k+.12);
  foam=max(foam,max(brk*.8,edge*.9));
 }
 foam*=mix(1.,.6,smoothstep(.12,.5,px)*smoothstep(1.5,3.,depth));
 float fade=smoothstep(-.03,.03,wash);if(fade<.004)discard;
 float s=sunshade(wp);
 vec3 N=normalize(vec3(-S.x,1.,-S.y));
 float sg=sqrt(var+.5*dot(S,S)*0.);
 float nv=max(dot(V,N),.02);
 float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
 // reflection of the sky: of rough water one sees the faces turned this way, so it mirrors the sky well above the far shore
 vec2 fwd=normalize(-V.xz+1e-5),rt=vec2(-fwd.y,fwd.x);
 float sF=dot(S,fwd)+min((var+.0045*amp)/(V.y+sg+.05),.16),sR=dot(S,rt);
 vec3 R=reflect(-V,normalize(vec3(-fwd.x*sF-rt.x*sR,1.,-fwd.y*sF-rt.y*sR)));R.y=max(R.y,.03);
 vec3 refl=skyLod(R,clamp(2.+sg*22.,2.,5.5));
 refl=mix(vec3(lum(refl)),refl,.72)*mix(.86,1.,clamp(s,0.,1.));
 // the intake tower, broken up by the waves
 {vec2 c=vec2(${TOWER.map((x) => x.toFixed(1))})-p;float l=length(R.xz),t=dot(c,R.xz)/(l*l);
  if(t>0.&&t<220.){float e=abs(c.x*R.z-c.y*R.x)/l,y=R.y*t,w=.25+t*(.02+sg*.25);
   refl=mix(refl,vec3(.17,.16,.14),(1.-smoothstep(2.3-w*.5,2.3+w,e))*(1.-smoothstep(9.5-w,10.5+w,y))*.85);}}
 // silty winter water, grey-green going brown where the bottom is stirred up
 vec3 up=skyLight(vec3(0.,1.,0.))+sunColor*.035,E=sunColor*sun.y*s+up,Ew=sunColor*sun.y*(.12+.88*s)+up;
 vec3 body=mix(vec3(.046,.052,.038),vec3(.066,.061,.041),smoothstep(.35,.75,vn(p*.0045+5.)*.7+vn(p*.021)*.3));
 body=mix(vec3(.098,.081,.053),body,smoothstep(.1,2.4,depth+.6*vn(p*.12)));
 // light comes through the thin tops of the waves; troughs are darker
 float lift=(s0.w*.5+s1.w*.4+s2.w*.25)*amp;
 body*=clamp(.95+.24*lift+1.3*dot(N.xz,V.xz)+.9*s*dot(N.xz,sun.xz),.35,1.9);
 body+=vec3(.012,.020,.009)*smoothstep(.6,1.9,lift);
 float cw=sqrt(1.-(1.-V.y*V.y)/1.777),T=exp(-max(depth,0.)*3.*(1./cw+1.1));
 vec3 H=normalize(sun+V);vec2 z=-H.xz/H.y-S;
 float v2=var*.55+6e-4,D=exp(-min(dot(z,z)/(2.*v2),40.))/(6.2832*v2),Fs=.02+.98*pow(1.-max(dot(V,H),0.),5.);
 vec3 spec=min(sunColor*PI*Fs*D/(4.*pow(H.y,4.)*max(V.y,.10))*s,vec3(26.));
 vec3 c=refl*F+spec+body*Ew*(1.-T)*(1.-F);
 float al=1.-T*(1.-F);
 foam=clamp(foam,0.,1.);
 float bub=mix(.8,.45+.5*vn(p*7.-W*time*.8)+.4*vn(p*23.),smoothstep(.12,.02,px));
 c=mix(c,mix(vec3(.34,.33,.28),vec3(.56,.57,.55),smoothstep(.25,.9,foam))*E*bub*(.9+.12*lift),foam*.93);al=mix(al,1.,foam);
 gl_FragColor=vec4(haze(c/max(al,.004))*al*fade,al*fade);
}`;

const quads = (n) => {
  const g = new ye.InstancedBufferGeometry(), q = new ye.PlaneGeometry(2, 2);
  g.setAttribute("position", q.attributes.position); g.setIndex(q.index); g.instanceCount = n;
  return g;
};
const over = { transparent: !0, depthWrite: !1, side: ye.DoubleSide, blending: ye.CustomBlending, blendSrc: ye.OneFactor, blendDst: ye.OneMinusSrcAlphaFactor };

// things in the air over the dam. Nothing is uploaded per frame: places follow from the instance number and the time.
export function makeGale({ St, scene, ground, mobile }) {
  const AE = 1.52, shore = [];
  for (let x = 196; x < 950; x += 2.1) {
    const e = 427.716 - 0.15536 * x, w = 624.5 - 0.976 * x; // crest line, see DAM in ground.js
    let z = (Math.max(e, w) - 2) * AE;
    const end = z - 90;
    while (z > end && ground(x * AE, z) > RES_LEVEL + 0.1) z -= 0.4;
    if (z > end) shore.push(x * AE, ground(x * AE, z + 0.8), z);
  }
  const sg = quads(shore.length / 3);
  sg.setAttribute("spot", new ye.InstancedBufferAttribute(new Float32Array(shore), 3));
  const spray = new ye.Mesh(sg, new ye.ShaderMaterial({
    uniforms: St, ...over,
    vertexShader: GUST + `
attribute vec3 spot;uniform float time,mirroring;varying vec3 wp;varying vec4 k;
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){
 float n=float(gl_InstanceID),T=2.6+2.8*h1(n+.3),f=time/T+h1(n),e=floor(f),t=(f-e)*T,r=h1(n*1.7+e*3.1),r2=h1(n*2.3+e*5.7);
 float d=distance(cameraPosition,spot),g=gustAt(spot.xz-vec2(2.,9.),time-t);
 float on=step(.52,r*.7+g*.6)*step(d,150.)*step(mirroring,.5)*(1.-smoothstep(110.,150.,d));
 if(on<.01||t>1.5){gl_Position=vec4(2.,2.,2.,1.);return;}
 float H=(.35+1.0*r2*r2)*(.6+.8*g),y=H*(3.1*t-2.35*t*t),s=(.35+1.15*t)*(.7+.7*r2);
 vec3 c=spot+vec3((r-.5)*3.+.22*t*3.,max(y,-.1)+.05,-.5+t*(1.2+2.6*g));
 vec2 v=normalize(cameraPosition.xz-c.xz);
 wp=c+vec3(v.y,0.,-v.x)*position.x*s*1.25+vec3(0.,position.y*s*.62,0.);
 k=vec4(position.xy,t,n*3.7+e*17.);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,
    fragmentShader: SHADOW + LIGHT + NOISE + `varying vec4 k;
void main(){
 float r=dot(k.xy,k.xy);if(r>1.)discard;
 vec2 q=k.xy*vec2(3.4,2.4)+k.w;q.y-=k.z*1.1;q.x-=q.y*.3;
 float big=vn(q*1.3),drop=smoothstep(.60,.80,vn(q*6.5)*.55+vn(q*15.)*.45+.12*big),mist=smoothstep(.25,.85,big)*.30;
 float a=(drop*.75+mist)*(1.-r)*(1.-r)*1.5*smoothstep(0.,.10,k.z)*smoothstep(1.5,.45,k.z);
 a=min(a,.9);if(a<.01)discard;
 float s=sunshade(wp),b=pow(max(dot(normalize(wp-cameraPosition),sun),0.),6.);
 gl_FragColor=vec4(haze(vec3(.60,.62,.62)*(sunColor*s*(.42+1.1*b)+skyLight(vec3(0.,1.,0.))*.8))*a,a);
}`,
  }));
  spray.frustumCulled = !1; spray.renderOrder = 2.6; spray.material.userData.skip = !0; scene.add(spray);

  // leaves, straw and seed down streaming low over the crest, drawn out a little by their speed
  const bits = new ye.Mesh(quads(mobile ? 360 : 860), new ye.ShaderMaterial({
    uniforms: St, ...over,
    vertexShader: GUST + GROUND_Y + `
uniform float time,mirroring;varying vec3 wp;varying vec4 k;varying vec3 tone;flat varying int sort;
vec4 h4(float n){return fract(sin(vec4(n,n+1.3,n+2.7,n+4.1)*vec4(12.99,78.23,37.72,93.99))*43758.5453);}
void main(){
 float n=float(gl_InstanceID);vec4 h=h4(n),g=h4(n*1.37+50.);
 sort=h.w<.44?0:h.w<.80?1:2; // leaf, straw, down
 float sp=(sort==0?5.2:sort==1?6.6:7.6)*(.75+.5*g.x),ph=time+.55*sin(time*.9+h.x*2.)+.3*sin(time*2.1+g.y*6.);
 vec2 W=vec2(.22,.975),X=vec2(.975,-.22);const float B=13.;
 vec2 at=W*(h.x*2.*B+sp*ph)+X*(h.y*2.*B+.7*sin(time*(.7+g.z)+h.z*6.)+.25*sin(time*3.1+h.x*40.));
 at=mod(at-cameraPosition.xz,2.*B)-B;float r=length(at);vec2 w=at+cameraPosition.xz;
 float gs=gustAt(w,time),gy=groundY(w),hop=abs(sin(time*(2.3+2.*g.y)+h.z*20.));
 float y=sort==2?.15+2.1*g.w*g.w+.25*sin(time*1.9+h.x*9.):(sort==0?.03+hop*hop*(.16+1.1*g.w*g.w):.03+hop*(.10+.8*g.w*g.w))*(.4+gs);
 float on=smoothstep(.04+.30*h.z,.16+.30*h.z,gs)*smoothstep(B,B-3.,r)*smoothstep(.5,1.2,r)*step(mirroring,.5)*smoothstep(15.,17.,gy);
 if(on<.02){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 c=vec3(w.x,gy+y,w.y),V=cameraPosition-c;float d=length(V);V/=d;
 // length along the flight (size plus one exposure of travel), width never under a pixel
 vec3 T=normalize(vec3(W.x,.28*cos(time*(2.3+2.*g.y)+h.z*20.)*(sort==2?.2:1.),W.y));
 float spin=time*(7.+6.*g.z)+h.x*30.,len=(sort==0?.046*(.55+.45*abs(cos(spin))):sort==1?.05+.05*g.z:.012)+sp*.0045,wid=sort==0?.032*(.25+.75*abs(sin(spin*.7))):sort==1?.0032:.012;
 float mn=d*.00085,W2=max(wid,mn);
 vec3 S=normalize(cross(T,V)+1e-4);if(sort==1){T=normalize(T+S*sin(spin*.3)*.5);S=normalize(cross(T,V)+1e-4);}
 wp=c+T*position.x*len+S*position.y*W2;
 k=vec4(position.xy,on*wid/W2*(sort==2?.55:1.)*(sort==0?.92:1.),spin);
 tone=sort==0?mix(vec3(.085,.050,.028),vec3(.30,.175,.085),g.x):sort==1?mix(vec3(.62,.50,.28),vec3(.78,.68,.46),g.x):vec3(.85,.83,.78);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,
    fragmentShader: SHADOW + LIGHT + `varying vec4 k;varying vec3 tone;flat varying int sort;
void main(){
 float a=sort==0?smoothstep(1.,.72,abs(k.y)/max(.05,1.-k.x*k.x*.8)):sort==1?smoothstep(1.,.6,abs(k.x)):pow(max(1.-dot(k.xy,k.xy),0.),1.5);
 a*=k.z;if(a<.02)discard;
 vec3 V=normalize(cameraPosition-wp);
 vec3 c=leafSurf(tone*(1.-.25*step(0.,k.y)*float(sort==0)),normalize(vec3(.3*sin(k.w),1.,.3*cos(k.w))),V,1.,sunshade(wp),.6);
 gl_FragColor=vec4(haze(c)*a,a);
}`,
  }));
  bits.frustumCulled = !1; bits.renderOrder = 4; bits.material.userData.skip = !0; scene.add(bits);

  return {
    update(x, y, z) {
      const g = ground(x, z), up = y - g;
      bits.visible = g > 15.5 && up < 5;
      spray.visible = y > RES_LEVEL && y < 60 && z < 640 * AE;
    },
  };
}
