#include "fk.h"
// Prionocyclus-type ammonite: flat keeled coil, S-curved ribs (long and short by turns), saw-edged keel. Coil lies in XY.
#define GRO .1326f
#define THE 24.35f      // where the last chamber broke off
#define R0 .285f       // outer radius = R0*exp(B*theta)
typedef struct{float d,th,rho,peel,rib,z,Ro;} S_;
static float peelAt(v3 p){return fbm(mul(p,.42f),4,21)+.12f*gn(mul(p,2.3f),25)+.05f*gn(mul(p,7),26);} // >0 : outer shell gone, inner stone shows
static S_ whorl(float th,float r,v3 p){S_ o;float t=mn(th,THE);float Ro=R0*expf(GRO*t),Ri=.405f*Ro;float rc=(Ro+Ri)*.5f,h=(Ro-Ri)*.5f;float rho=(r-rc)/h; // -1 inner .. 1 outer
  float az=fabsf(p.z);float T=.255f*Ro; // half thickness
  // cross-section: flat flanks, rounded inner shoulder, narrow roof
  float x=rho*h;float d;{float bx=h*.97f,by=T;float tp=1-.24f*sat(rho*.5f+.5f)*sat(rho*.5f+.5f); by*=tp;
    d=sdBox2(x,p.z,bx,by,mn(by*.93f,h*.55f));}
  // ribs
  float N=35;float s=.55f*rho-.42f*rho*rho*rho+.62f*ss(.35f,1.1f,rho);float ph=t*N/(2*PI)-s*1.35f+.10f*gn(V(t*1.6f,rho,p.z>0),31);float k=floorf(ph+.5f);float fr=ph-k;
  int odd=((int)k)&1;float jit=h01((int)k,p.z>0,1,9);float w=.30f+.05f*jit;float rr=ss(w+.14f,.02f,fabsf(fr));
  float from=odd?-.05f+.45f*jit:-.80f;float on=ss(from-.18f,from+.28f,rho)*(1-ss(.93f,1.08f,rho));
  float rh=rr*on*(.62f+.5f*ss(-.4f,.8f,rho));
  float bul=odd?0:gauss(rho+.70f,.20f)*ss(.42f,.0f,fabsf(fr))*1.0f;        // bumps at the inner edge
  float tub=gauss(rho-.80f,.13f)*ss(.36f,.0f,fabsf(fr))*1.15f;               // knobs at the shoulder
  float g=1-.4f*ss(17,THE,t)*0;float relief=(rh*.050f+bul*.050f+tub*.052f)*Ro*g;
  // growth lines riding with the ribs
  float gl=gn(V(t*46-s*9,rho*1.2f,3),33)*.5f+gn(V(t*95-s*18,rho*1.5f,5),34)*.4f;
  d-=relief+.0035f*Ro*gl*.35f;
  // keel with one saw tooth per rib
  float kp=t*N/(2*PI)*1.0f;float kf=kp-floorf(kp);float saw=.030f*Ro*(ss(0,.62f,kf)*(1-ss(.72f,1,kf)));
  float kd=sdBox2(r-(Ro*.995f),p.z,.085f*Ro+saw,.030f*Ro,.026f*Ro);d=smin(d,kd,.075f*Ro);
  o.d=d;o.th=t;o.rho=rho;o.rib=rh+bul+tub;o.z=p.z;o.Ro=Ro;return o;}
static float body(v3 p,S_*best){
  p.x+=.03f*gn(mul(p,.7f),1);p.y+=.03f*gn(mul(p,.7f),2);p.z+=.05f*gn(V(p.x*.35f,p.y*.35f,0),3);
  float r=len2(p.x,p.y);float ph=atan2f(p.y,p.x);if(ph<0)ph+=2*PI;S_ b;b.d=1e3f;
  for(int k=0;k<5;k++){float th=ph+2*PI*k;float te=th-THE;if(te>PI*.5f)continue;float Ro=R0*expf(GRO*mn(th,THE));
    if(r>Ro*1.9f+.8f||r<Ro*.25f-.8f)continue;S_ q=whorl(th,r,p);
    if(te>-.9f){float br=r*sinf(te)+.16f*gn(mul(p,1.1f),51)+.06f*gn(mul(p,3.5f),52)-.18f*(p.z)*.8f+.25f*(q.rho)*.6f;q.d=smax(q.d,br,.09f);
      float hol=smax(q.d+.16f+.05f*gn(mul(p,2.5f),53),-(br+.55f),.10f); (void)hol; }
    if(best){if(q.d<b.d)b=q;}else b.d=(b.d>9)?q.d:smin(b.d,q.d,.05f);}
  if(b.d>900){b.d=r-.3f;b.th=0;b.rho=0;b.rib=0;b.z=p.z;b.Ro=.3f;}
  float core=sdEll(p,V(.21f,.21f,.14f));if(core<b.d)b.d=core;if(best)*best=b;return b.d;}
static float mudf(v3 p,float r){ // chalky mud still packed in the middle on one side and in the seams
  float lp=p.z>0?-.25f:.30f;float lim=lp+.10f*r*(p.z>0?.2f:.05f)+.34f*fbm(mul(p,.75f),4,60);float rr=r-(p.z>0?1.35f:2.15f)-.9f*gn(mul(p,.7f),61);return smax(fabsf(p.z)-lim,rr,.5f)+.035f*gn(mul(p,3.5f),62)+.014f*gn(mul(p,12),63);}
float map(v3 p){float r=len2(p.x,p.y);
  float bd=mx(r-6.95f,fabsf(p.z)-1.95f);if(bd>.3f)return bd*.9f;
  float d=body(p,0);if(d>.25f)return d*.75f;
  float pe=peelAt(p);float step=ss(-.012f,.012f,pe);d+=.045f*step*ss(3.0f,4.2f,r);          // shell layer missing
  d+=.012f*gn(mul(p,3.1f),41)+.005f*gn(mul(p,11),42)+.004f*step*gn(mul(p,24),43);
  float pit=vor(mul(p,3.4f),1,44,0,0,0);d+=.03f*(1-ss(.05f,.22f,pit))*ss(.1f,.4f,gn(mul(p,.9f),45));
  float ck=fabsf(p.x*.62f-p.y*.78f+1.9f+.35f*gn(mul(p,.8f),46)+.08f*gn(mul(p,3),47));d+=.022f*(1-ss(0,.022f,ck));
  float ck2=fabsf(p.x*.85f+p.y*.52f-3.1f+.3f*gn(mul(p,.9f),48)+.08f*gn(mul(p,3.4f),49));d+=.018f*(1-ss(0,.018f,ck2))*ss(.3f,.0f,p.y);
  return smin(d,mudf(p,r),.10f)*.75f;}
static float suture(float th,float rho){ // the famous fern-edged walls between chambers
  float a=.34f*sinf(rho*5.2f+1.2f)+.17f*sinf(rho*13.0f+.6f)*(1+.3f*sinf(rho*5))+.10f*sinf(rho*31+1.7f)+.055f*sinf(rho*67);
  float ph=th*2.35f+a*.55f;float f=fabsf(ph-floorf(ph)-.5f);return f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){S_ s;float r=len2(p.x,p.y);float bd=body(p,&s);float mud=mudf(p,r);float pe=peelAt(p);float c1=curv(p,.05f),c2=curv(p,.22f);
  float m=fbm(mul(p,.55f),4,71),m2=fbm(mul(p,2.2f),4,72),m3=fbm(mul(p,7),3,73);v3 k;float ro;
  if(mud<bd+.02f){k=mixv(hex(0xc4b89c),hex(0xa89873),sat(.5f+m2));k=mixv(k,hex(0x8a6e48),.4f*sat(-c1*2));ro=.92f;}
  else{
    v3 sh=mixv(hex(0x8f7558),hex(0x6b5a4a),ss(-.4f,.4f,m2));sh=mixv(sh,hex(0xa98a62),.6f*sat(m3+.15f));
    float gl=gn(V(s.th*46,s.rho*1.2f,3),33);sh=mul(sh,1+.10f*gl);sh=mixv(sh,hex(0x4d4038),.35f*sat(-gl*1.2f)*sat(.5f+m2));
    float rust=ss(.02f,.38f,fbm(V(p.x*.6f+3,p.y*.6f,p.z*.5f),4,75)+.18f*m3);sh=mixv(sh,mixv(hex(0x8a4a20),hex(0xb0702f),sat(.5f+m3)),.72f*rust);
    ro=.46f+.14f*m3+.18f*rust;
    // mother-of-pearl where the brown skin has flaked
    float pl=ss(-.085f,-.04f,pe)*(1-ss(-.012f,.0f,pe))+.85f*ss(.33f,.42f,fbm(V(p.x*.7f,p.y*.7f+5,p.z*.7f),3,77)+.08f*m3);pl=sat(pl)*ss(1.6f,2.6f,r);
    float hue=2*PI*(1.4f*gn(mul(p,.9f),78)+.9f*n.x+.7f*n.y+.35f*gn(mul(p,4),79));v3 pc=V(.50f+.13f*cosf(hue),.45f+.12f*cosf(hue-2.1f),.40f+.15f*cosf(hue+2.1f));pc=mixv(pc,hex(0xb99a72),.38f);
    k=mixv(sh,pc,.80f*pl);ro=mix(ro,.20f+.06f*sat(m3+.5f),pl);
    float st=ss(-.012f,.012f,pe)*ss(3.0f,4.2f,r);
    if(st>0){v3 in=mixv(hex(0x9a8d78),hex(0x776a58),sat(.5f+m2*1.3f));in=mixv(in,hex(0x9a6234),.5f*ss(.05f,.5f,m+.3f*m3));
      float su=suture(s.th,s.rho);float on=ss(THE-2.6f,THE-3.1f,s.th)*(1-ss(.85f,1,fabsf(s.rho)));in=mixv(in,hex(0x3b2a1c),.80f*on*(1-ss(.030f,.052f,su)));
      k=mixv(k,in,st);ro=mix(ro,.68f+.08f*m3,st);k=mul(k,1-.35f*gauss(pe-.012f,.012f));}
    k=mixv(k,hex(0xd8c39c),.26f*sat(c2*1.4f)*sat(.7f+m2));           // rubbed rib tops
    k=mixv(k,hex(0x4a3420),.55f*sat(-c2*1.5f)*sat(.75f-m2));          // stain in the valleys
    k=mixv(k,hex(0xb8ab90),.55f*sat(-c1*1.6f)*ss(.0f,.4f,m+.1f));     // chalk dust in some
    if(s.th>THE-.02f){v3 q=mixv(hex(0xa39478),hex(0x7d6a50),sat(.5f+m2));k=q;ro=.9f;}
  }
  *rgb=mul(k,.60f+.40f*sat(ao*1.4f));*rough=cl(ro,.14f,.97f);}
#include "fk_run.h"
