#include "fk.h"
// Columbian mammoth molar: about 14 flat plates stacked front to back. Chewing face toward +Z, length along X. cm.
#define SP 1.34f
static float ybow(float x){return .010f*x*x-.35f;}
static float width(float x){return 4.15f*powf(mx(1-powf(fabsf((x-.2f)/10.4f),3.4f),.0f),.5f)*(1-.018f*x);}
static float ztop(float x,float y){return 4.6f-.010f*sq(x-1)+.055f*x-.035f*y*y*.6f-.75f*ss(6.2f,9.8f,x)*1.6f;}
static float phase(v3 p){float k=.055f*(4.5f-p.z);return (p.x+k*(p.x*.30f+1.6f)+.10f*gn(V(p.x*.25f,p.y*.5f,p.z*.2f),3)-.05f*(p.y*p.y)*.25f)/SP;}
static float loopd(v3 p,float*id,float*w_){float ph=phase(p);float k=floorf(ph+.5f);float f=(ph-k)*SP;*id=k;float yy=p.y-ybow(p.x);float w=width(p.x)-.38f;*w_=w;
  f+=.085f*sinf(yy*2.6f+k*1.9f)*.8f+.075f*gn(V(yy*1.5f,k*3.7f,p.z*.15f),4)+.055f*gn(V(yy*3.9f,k*3.7f,p.z*.15f),5)+.022f*gn(V(yy*9.5f,k*3.7f,p.z*.15f),45);float th=.30f+.05f*gn(V(yy*1.1f,k*5.1f,1),6);
  if(k>=5){float q=yy/(w/2.5f);float c=floorf(q+.5f);float lim=k>=6?1.6f:9;float u=(q-c)*(w/2.5f);float d=len2(u*.72f,f)-.30f;if(k<6)d=smin(d,sdBox2(f,yy,.20f,w*.93f,.18f),.12f);if(fabsf(c)>lim)d=.35f;return d;} // back plates: still separate fingers
  return sdBox2(f,yy,th,mx(w,.3f),th*.96f);}
static float base(v3 p,float*occ,float*side){float x=p.x,yy=p.y-ybow(x);float w=width(x);float h=(p.z+5.6f)/10;float tp=1-.10f*sq(1-sat(h))-.05f*ss(.3f,1,h);
  float ph=phase(p);float rib=cosf(2*PI*ph);float hw=w*tp+.12f*rib-.05f*(1-rib)*.5f;hw=mx(hw,.05f);
  float d=(fabsf(yy)-hw)*.86f;float ex=fabsf(x-.2f)-10.1f+.5f*sq(yy/4)*1.6f;d=smax(d,ex*.9f,1.0f);
  float t=(p.z-ztop(x,yy))*.97f;float b=-(p.z+5.0f+.9f*cosf(ph*2*PI*.25f+.8f)*(1-.06f*yy*yy)+.5f*gn(V(x*.35f,p.y*.6f,1),7)-.10f*fabsf(yy)-.02f*x*x*.6f);*occ=t;*side=d;return smax(smax(d,t,.16f),b,.7f);}
static float ckd(v3 p){float a=fabsf(p.x-.10f*p.y+.16f*p.z-3.35f+.30f*gn(mul(p,.6f),20)+.09f*gn(mul(p,2.6f),21));float b=fabsf(p.y*.9f+.3f*p.x*.4f+1.5f+.4f*gn(mul(p,.5f),22)+.1f*gn(mul(p,2.6f),23));return mn(a,b+.2f*ss(-3,1,p.x));}
float map(v3 p){float bd=sdBox(p,V(10.4f,5.0f,6.6f),.5f);if(bd>.6f)return bd*.9f;float oc,si;float d=base(p,&oc,&si);if(d>.4f)return d*.7f;
  float top=ss(-.55f,-.12f,oc);float id,w;float l=loopd(p,&id,&w);
  float ring=1-ss(.045f,.10f,fabsf(l));float in=ss(.02f,-.12f,l);d+=top*(-.115f*ring+.040f*in*(1-ring)+.03f*(1-in)*(1-ring)+.02f*gn(V(p.x*3,p.y*3,1),8)*(1-ring));
  d+=top*.012f*gn(V(p.x*2.4f+p.y*.6f,p.y*13,1),9)*(1-ring);
  float sd=1-top;d+=sd*(.045f*gn(V(p.x*1.6f,p.y*1.6f,p.z*.35f),10)+.030f*gn(V(p.x*5,p.y*4,p.z*.8f),11)+.016f*gn(V(p.x*2,p.y*2,p.z*4.2f),12));
  float ce=fbm(mul(p,.35f),3,13);d+=sd*.10f*ss(.10f,.20f,ce)*ss(-4.2f,-2.5f,p.z);                                    // cement flaked away, enamel plates bare
  float ro=ss(-2.8f,-4.4f,p.z);{uint32_t i2;v3 vq=V(p.x*.7f+.5f*gn(mul(p,.7f),46),p.y*.6f+.5f*gn(mul(p,.7f),47),p.z*.22f);float v=vor(vq,1,14,0,&i2,0);d+=ro*.75f*(1-ss(.05f,.42f,v));}
  d+=.035f*gn(mul(p,1.1f),15)+.012f*gn(mul(p,7),16);d+=.075f*(1-ss(0,.06f,ckd(p)));
  float chip=sdEll(sub(p,V(-9.6f,-1.8f,3.6f)),V(1.5f,1.7f,1.5f))+.3f*gn(mul(p,.9f),17)+.08f*gn(mul(p,3.2f),18);d=smax(d,-chip,.08f);return d*.66f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){float oc,si;base(p,&oc,&si);float top=ss(-.55f,-.15f,oc);float id,w;float l=loopd(p,&id,&w);float c1=curv(p,.05f),c2=curv(p,.22f);float m=fbm(mul(p,.35f),4,30),m2=fbm(mul(p,1.5f),4,31),m3=fbm(mul(p,6),3,32);
  float ring=1-ss(.060f,.112f,fabsf(l)),in=ss(.02f,-.10f,l);
  v3 en=mixv(hex(0xc6b798),hex(0x958b7a),ss(-.2f,.5f,m2+.3f*m));en=mixv(en,hex(0x7a6248),.45f*ss(.05f,.45f,fbm(mul(p,.9f),3,33)));v3 den=mixv(hex(0x86603c),hex(0x5b3e29),sat(.45f+m2));den=mul(den,1+.2f*gn(V(p.x*8,p.y*1.4f,1),34));v3 cem=mixv(hex(0xa68658),hex(0x76583a),sat(.5f+m2+.4f*m));cem=mul(cem,1+.12f*m3);
  v3 kt=mixv(mixv(cem,den,in),en,ring);float rt=mix(mix(.62f,.52f,in),.20f+.07f*sat(m3+.4f),ring);
  float ce=ss(.10f,.20f,fbm(mul(p,.35f),3,13))*ss(-4.2f,-2.5f,p.z);float rib=cosf(2*PI*phase(p));
  v3 ks=mixv(hex(0x9c7a4e),hex(0x674a30),ss(-.4f,.45f,m2+.4f*m));ks=mixv(ks,hex(0xc2a474),.40f*sat(rib*.6f+c2));ks=mul(ks,1+.18f*gn(V(p.x*5,p.y*5,p.z*.7f),35));v3 be=mixv(hex(0xb9ab8f),hex(0x7f7567),sat(.45f+m2+.35f*gn(V(p.x*6,p.y*6,p.z*.6f),36)));ks=mixv(ks,be,.85f*ce);ks=mixv(ks,hex(0x3c2a1c),.55f*ss(.1f,.45f,fbm(V(p.x*.4f,p.y*.4f,p.z*.2f),3,37)));float rs=mix(.72f,.34f,ce)+.08f*m3;
  float ro=ss(-2.8f,-4.4f,p.z);ks=mixv(ks,hex(0x8c7350),.6f*ro);rs=mix(rs,.85f,ro);
  v3 k=mixv(ks,kt,top);float r=mix(rs,rt,top);k=mixv(k,hex(0x2a1c12),.60f*sat(-c1*1.8f));k=mixv(k,hex(0xd2b888),.35f*sat(c1*1.5f)*(1-top));k=mixv(k,hex(0x20150d),.7f*(1-ss(.01f,.06f,ckd(p))));k=mixv(k,hex(0x8f8468),.45f*sat(-c2*2)*ss(0,.3f,m+.1f));
  *rgb=mul(k,.52f+.48f*sat(ao*1.45f));*rough=cl(r,.16f,.95f);}
#include "fk_run.h"
