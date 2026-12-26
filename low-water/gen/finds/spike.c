#include "fk.h"
// Railroad spike: square shank, chisel point, offset oval head. Long along Y, head up. cm.
static float shp(v3 p){p.x+=.10f*sinf(p.y*.22f+.4f);float t=ss(-4.4f,-7.35f,p.y);float hx=.80f,hz=mix(.80f,.09f,t);float d=smax(sdBox2(p.x,p.z,hx,hz+.0f,.10f),fabsf(p.y+.35f)-6.95f,.10f)*mix(1.f,.92f,t);
  v3 h=sub(p,V(.34f,6.55f,0));float he=sdEll(h,V(1.62f,.80f,1.28f));he=smax(he,-(h.y+.36f-.10f*h.x),.12f);float tp=h.y-.55f;he=smax(he,tp,.25f);d=smin(d,he,.22f);return d;}
static float scal(v3 p){return fbm(V(p.x*.9f,p.y*.30f,p.z*.9f),4,3)+.06f*gn(mul(p,3),4);}
float map(v3 p){float bd=sdBox(p,V(2.4f,7.8f,1.6f),.3f);if(bd>.3f)return bd*.9f;float d=shp(p);if(d>.25f)return d*.75f;float s=scal(p);
  d+=.075f*ss(.10f,.14f,s)+.055f*ss(-.14f,-.17f,s)-.06f*ss(.30f,.34f,s);d+=.075f*gn(V(p.x*1.3f,p.y*.45f,p.z*1.3f),5)+.028f*gn(V(p.x*3.4f,p.y*1.2f,p.z*3.4f),6)+.015f*gn(mul(p,5.5f),7)+.008f*gn(mul(p,14),8)+.006f*gn(mul(p,30),9);
  uint32_t id;float v=vor(mul(p,2.1f),1,10,0,&id,0);float R=.12f+.28f*idf(id,1)*idf(id,2);d+=.11f*(1-ss(R*.3f,R,v))*ss(-.2f,.2f,gn(mul(p,.7f),11));v=vor(mul(p,6),1,12,0,0,0);d+=.022f*(1-ss(.1f,.42f,v));
  float de=fabsf(gn(V(p.x*1.4f+4,p.y*.16f,p.z*1.4f),13));d+=.06f*(1-ss(0,.025f,de))*ss(5.5f,4,p.y);return d*.68f;}
void rustc(v3 p,float s,float c1,float c2,float ao,v3*rgb,float*rough){float m=fbm(mul(p,.6f),4,30),m2=fbm(mul(p,2.4f),4,31),m3=fbm(mul(p,9),3,32);v3 k=mixv(hex(0x5e4030),hex(0x3b2b24),ss(-.35f,.4f,m2));k=mixv(k,hex(0x85532f),.50f*ss(.0f,.42f,m+.5f*m3));k=mixv(k,hex(0x2c2220),.65f*ss(.10f,.14f,s)*sat(.6f+m2));k=mixv(k,hex(0x9c6c40),.40f*ss(.15f,.45f,m3+.5f*c1));k=mixv(k,hex(0x54403c),.40f*ss(.05f,.4f,-m));
  k=mixv(k,hex(0x1c110c),.65f*sat(-c1*1.8f));k=mixv(k,hex(0x7c5c48),.35f*sat(c2*1.3f));k=mixv(k,hex(0x9a7d58),.45f*sat(-c2*1.8f)*ss(0,.3f,m2+.1f));*rgb=mul(k,.52f+.48f*sat(ao*1.4f));*rough=cl(.80f+.1f*m3-.24f*sat(c2*1.2f)-.12f*ss(.10f,.14f,s),.42f,.96f);}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){rustc(p,scal(p),curv(p,.04f),curv(p,.18f),ao,rgb,rough);}
#include "fk_run.h"
