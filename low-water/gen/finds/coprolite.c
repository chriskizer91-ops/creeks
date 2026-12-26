#include "fk.h"
// Spiral shark coprolite: long pinecone-like twist, tight coils at one end. Long axis X. cm.
#define HL 2.5f
static float coil(float x){float u=x/HL;return 3.1f*u+2.6f*ss(.2f,1.05f,u)*u;} // turns, closer together toward +x
static float R(float x){float u=cl(x/HL,-1,1);return 1.02f*powf(mx(1-powf(fabsf(u+.0f),2.8f),0),.62f)*(1+.16f*u)*(1-.12f*gauss(u+.55f,.3f));}
static float fold(v3 p,float*f_){float a=atan2f(p.z,p.y)/(2*PI);float k=coil(p.x)+a+.09f*gn(mul(p,1.2f),3)+.035f*gn(mul(p,3.6f),4);float f=k-floorf(k);*f_=f;return f<.86f?ss(-.35f,.86f,f):1-ss(.86f,1,f);}
float map(v3 p){v3 q=p;q.y+=.16f*sinf(p.x*.75f+.4f);q.z+=.10f*sinf(p.x*1.1f);q.z*=1.10f;float bd=sdEll(q,V(HL+.1f,1.35f,1.35f));if(bd>.3f)return bd*.75f;
  float r=len2(q.y,q.z);float f;float s=fold(q,&f);float Rx=R(q.x);float d=(r-Rx)*.72f;if(fabsf(q.x)>HL*.93f)d=mx(d,sdEll(q,V(HL,1.15f,1.15f)));
  d-=.17f*s*ss(0,.5f,Rx)-.06f;float lam=gn(V(coil(q.x)*7+atan2f(q.z,q.y)*1.1f,q.x*.5f,3),5);d-=.016f*lam;
  d+=.05f*gn(mul(p,1.4f),6)+.026f*gn(mul(p,4),7)+.011f*gn(mul(p,10),8)+.005f*gn(mul(p,24),9);
  uint32_t id;float v=vor(mul(p,2.5f),1,10,0,&id,0);if(idf(id,1)>.6f)d+=.06f*(1-ss(.10f,.26f,v));else if(idf(id,1)<.16f)d-=.035f*(1-ss(.20f,.27f,v)); // gas pits; fish scales and bone bits
  float c=fabsf(p.x*.93f+p.y*.3f-.62f+.16f*gn(mul(p,1.5f),11)+.05f*gn(mul(p,5),12));d+=.026f*(1-ss(0,.024f,c))*ss(-.6f,.2f,p.z);
  float chip=sdEll(sub(p,V(-2.35f,.25f,.35f)),V(.35f,.5f,.5f))+.08f*gn(mul(p,3),13);d=smax(d,-chip,.05f);return d*.70f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){v3 q=p;q.y+=.16f*sinf(p.x*.75f+.4f);q.z+=.10f*sinf(p.x*1.1f);q.z*=1.1f;float f;float s=fold(q,&f);float c1=curv(p,.03f),c2=curv(p,.13f);float m=fbm(mul(p,.9f),4,20),m2=fbm(mul(p,3.4f),4,21),m3=fbm(mul(p,11),3,22);
  v3 k=mixv(hex(0x8d7b63),hex(0x6b5b49),ss(-.35f,.4f,m2));k=mixv(k,hex(0xb39b76),.55f*ss(.0f,.5f,m));k=mixv(k,hex(0xc8b38c),.45f*sat(c2*1.5f+.2f*s));k=mixv(k,hex(0x3b2d20),.72f*sat(-c2*1.8f));k=mixv(k,hex(0x9a6335),.35f*ss(.12f,.45f,fbm(mul(p,1.3f),3,23)));k=mixv(k,hex(0x2c2119),.45f*sat(-c1*1.8f));
  float lam=gn(V(coil(q.x)*7+atan2f(q.z,q.y)*1.1f,q.x*.5f,3),5);k=mul(k,1+.12f*lam);uint32_t id;float v=vor(mul(p,2.5f),1,10,0,&id,0);float ro=.66f+.1f*m3;if(idf(id,1)<.16f){float b=1-ss(.20f,.26f,v);k=mixv(k,mixv(hex(0x3a2616),hex(0x7a5630),idf(id,2)),b);ro=mix(ro,.25f,b);}
  *rgb=mul(k,.55f+.45f*sat(ao*1.4f));*rough=cl(ro,.2f,.94f);}
#include "fk_run.h"
