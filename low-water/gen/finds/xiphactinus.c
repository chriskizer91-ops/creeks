#include "fk.h"
// Fish backbone bone (Xiphactinus): an hourglass spool, deep ringed cones at both ends, struts along the sides. Turned 35 deg so a face and the side both show.
#define HL 1.28f
SI v3 loc(v3 p){p=ry(p,-.62f);p=rx(p,.20f);return p;}
static float ang(v3 q){return atan2f(q.y*1.07f,q.x);}
static float base(v3 q,float*cone){float r=len2(q.x,q.y*1.07f);float u=fabsf(q.z)/HL;float a=ang(q);
  float Rw=1.52f+.50f*powf(mn(u,1.f),2.3f)+.045f*gn(V(cosf(a)*1.2f,sinf(a)*1.2f,q.z*.4f),3);
  float side=r-Rw;
  // long hollows between struts: two on the back for the arch, two under, one each side
  static const float A[6]={1.10f,2.04f,-1.12f,-2.02f,.02f,3.12f};static const float W[6]={.27f,.27f,.26f,.26f,.34f,.34f};float g=0;
  for(int i=0;i<6;i++){float da=a-A[i];da-=2*PI*floorf(da/(2*PI)+.5f);float w=W[i]*(1-.25f*u*u);float k=ss(w,w*.45f,fabsf(da))*ss(.86f,.62f,u);g=mx(g,k*(i<4?.33f:.26f));}
  side+=g;
  // fine lengthwise ribs of bone
  float rb=gn(V(a*7.5f+.4f*gn(mul(q,2),5),q.z*.9f,1),4);side-=.040f*rb*ss(.98f,.75f,u)+.018f*gn(V(a*19,q.z*1.6f,2),6);
  // the cone
  float t=sat(r/2.02f);float zc=HL*(.97f*powf(t,.80f))+.11f;float rings=.014f*(1+.5f*gn(V(t*7,1,2),19))*sinf(t*2*PI*9.5f+1.2f*gn(V(q.x*.7f,q.y*.7f,1),7)+.8f*t*6)*ss(.08f,.2f,t)+.010f*sinf(t*2*PI*27+2*gn(V(q.x,q.y,2),8));
  rings+=.013f*gn(V(a*9,r*1.2f,3),9); float cn=(fabsf(q.z)-zc)*.80f+rings;if(cone)*cone=cn;
  return smax(side*.93f,cn,.11f);}
static float ck(v3 p){float a=fabsf(p.x*.5f+p.y*.8f+p.z*.33f-.35f+.18f*gn(mul(p,1.5f),20)+.05f*gn(mul(p,5),21));float b=fabsf(p.x*.9f-p.y*.3f+.1f*p.z+.55f+.15f*gn(mul(p,1.7f),22)+.05f*gn(mul(p,5.5f),23));return mn(a,b+.05f*ss(-.2f,.4f,p.y));}
float map(v3 p){v3 q=loc(p);float bd=mx(len2(q.x,q.y*1.07f)-2.12f,fabsf(q.z)-1.45f);if(bd>.22f)return bd*.85f;
  float cn;float d=base(q,&cn);if(d>.16f)return d*.65f;
  d+=.020f*gn(mul(p,2.3f),10)+.010f*gn(mul(p,6),11)+.004f*gn(mul(p,17),12);
  float cone=ss(-.12f,-.02f,cn);float v=vor(V(q.x*8,q.y*8,q.z*5),1,13,0,0,0);d+=.020f*(1-cone)*(1-ss(.08f,.35f,v));
  float a=ang(q),u=fabsf(q.z)/HL;float chip=sdEll(sub(q,V(1.35f,1.35f,1.15f)),V(.55f,.40f,.34f))+.08f*gn(mul(p,3),14)+.02f*gn(mul(p,11),15);d=smax(d,-chip,.04f);
  float chip2=sdEll(sub(q,V(-1.9f,-.55f,1.25f)),V(.30f,.42f,.22f))+.06f*gn(mul(p,4),16);d=smax(d,-chip2,.04f);
  d+=.022f*(1-ss(0,.022f,ck(p)));
  float mud=fbm(mul(p,1.3f),3,18);d-=.05f*ss(.12f,.4f,mud)*ss(.0f,-.35f,cn>-.1f?-.3f:cn); // chalk mud sticking in the hollows
  return d*.66f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){v3 q=loc(p);float cn;base(q,&cn);float c1=curv(p,.03f),c2=curv(p,.12f);float m=fbm(mul(p,.9f),4,30),m2=fbm(mul(p,4),4,31);float r=len2(q.x,q.y*1.07f);float t=r/2.02f;float cone=ss(-.12f,-.02f,cn)*(r<1.98f);
  v3 k=mixv(hex(0x4d3525),hex(0x7d5a3a),ss(-.4f,.45f,m));k=mixv(k,hex(0xa47d50),.50f*sat(m2+.2f*c2));
  float ring=.5f+.5f*sinf(t*2*PI*9.5f+1.2f*gn(V(q.x*.7f,q.y*.7f,1),7)+.8f*t*6);v3 kc=mixv(hex(0x46301f),hex(0x8d6844),ring*.55f+.25f*sat(m+.4f));k=mixv(k,kc,.75f*cone);
  k=mixv(k,hex(0xb98c55),.60f*sat(c1*1.7f)*sat(.7f+m2));k=mixv(k,hex(0x2a1c13),.50f*sat(-c1*1.9f));k=mixv(k,hex(0x7d4a26),.28f*ss(.1f,.42f,fbm(mul(p,1.5f),3,32)));
  float mud=ss(.12f,.3f,fbm(mul(p,1.3f),3,18)+.10f*m2)*(1-cone)*sat(-c2*2+.35f);k=mixv(k,hex(0xb9ab8e),.85f*mud);k=mixv(k,hex(0x1a110b),.7f*(1-ss(.004f,.022f,ck(p))));
  float ro=.54f+.12f*m2-.08f*cone+.35f*mud;*rgb=mul(k,.55f+.45f*sat(ao*1.4f));*rough=cl(ro,.2f,.95f);}
#include "fk_run.h"
