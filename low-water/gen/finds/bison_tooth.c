#include "fk.h"
// Bison upper cheek tooth. Cheek side toward +Z (three upright ridges), chewing end +Y. cm.
SI float el(float x,float z,float cx,float cz,float rx_,float rz_){return sdEll(V(x-cx,z-cz,0),V(rx_,rz_,9));}
static float sect(float x,float z,float y){ // cross-section of the column
  float d=smin(el(x,z,-.72f,.12f,.80f,.86f),el(x,z,.74f,.10f,.80f,.88f),.10f);d=smin(d,el(x,z,-.66f,-.66f,.62f,.62f),.10f);d=smin(d,el(x,z,.70f,-.68f,.64f,.62f),.10f);
  float t;d=smin(d,sdSeg2(x,z,-1.42f,.35f,-1.50f,1.02f,&t)-.13f,.16f);d=smin(d,sdSeg2(x,z,.01f,.5f,.03f,1.20f,&t)-.15f,.16f);d=smin(d,sdSeg2(x,z,1.44f,.35f,1.54f,.98f,&t)-.13f,.16f);
  d=smax(d,-(el(x,z,-.74f,1.32f,.44f,.46f)),.14f);d=smax(d,-(el(x,z,.78f,1.30f,.44f,.46f)),.14f);return d;}
static v3 un(v3 p){float t=(p.y+3)/6;p.x+=.10f*sq(t)*2-.1f;p.z+=.34f*sq(t-.35f)*2.2f-.1f;float s=1-.09f*(t-.5f)+.10f*ss(.35f,.0f,t);return V(p.x/s,p.y,p.z/s);}
static float occ(v3 q){float w=.50f*(1-fabsf(2*(q.x/1.5f*.5f-floorf(q.x/1.5f*.5f))-1))*1.0f;w=.42f*cosf(2*PI*q.x/1.48f+PI)*.5f;return 2.55f+w*ss(-.9f,.7f,q.z)+.22f*q.z-.10f*q.x;}
static float foss(v3 q){ // the two crescent-shaped enamel lakes
  float d=9;for(int s=-1;s<2;s+=2){float cx=s*.70f+.02f;float x=q.x-cx,z=q.z-.52f;float r=len2(x,z);float a=atan2f(x,-z);float arc=len2(r-.56f,.56f*mx(fabsf(a)-1.22f,0));float w=.165f*(1-.55f*sq(a/1.3f))+.02f;d=mn(d,arc-w);}return d;}
float map(v3 p){float bd=sdBox(p,V(2.0f,3.3f,1.8f),.3f);if(bd>.25f)return bd*.9f;v3 q=un(p);float s=sect(q.x,q.z,q.y);float o=q.y-occ(q);float d=smax(s,o*.85f,.05f);
  float rb=ss(-1.35f,-1.95f,q.y); // roots: three short prongs
  {float t;float r=sdCap(q,V(-.75f,-1.2f,.25f),V(-.95f,-3.0f,.45f),.62f,.30f,&t);r=smin(r,sdCap(q,V(.80f,-1.2f,.25f),V(1.05f,-2.85f,.42f),.62f,.30f,&t),.12f);r=smin(r,sdCap(q,V(.02f,-1.2f,-.60f),V(.05f,-3.05f,-.95f),.72f,.36f,&t),.14f);d=smax(d,-(q.y+1.75f+.10f*gn(mul(q,1.4f),3)),.25f);r=smax(r,-(q.y+2.85f+.35f*gn(mul(q,1.6f),4)+.1f*gn(mul(q,6),5)),.06f);r+=.05f*gn(mul(q,2.2f),6);d=smin(d,r,.12f);}
  if(d>.2f)return d*.7f;float top=ss(-.30f,-.05f,o);float f=foss(q);float ex=-s; // enamel band just inside the edge
  float ring=mx((1-ss(.045f,.085f,fabsf(ex-.07f))),1-ss(.04f,.075f,fabsf(f)));float lake=ss(.02f,-.05f,f);
  d+=top*(-.075f*ring+.06f*(1-ring)*(1-lake)+.20f*lake*(1-ring))+top*.012f*gn(V(q.x*9,q.y,q.z*3),7);
  float en=(1-top)*(1-rb);d+=en*(.020f*gn(V(q.x*4.5f,q.y*.8f,q.z*4.5f),8)+.010f*gn(V(q.x*11,q.y*1.3f,q.z*11),9)+.007f*gn(V(q.x*2,q.y*9,q.z*2),10));
  float ce=fbm(V(q.x*.9f,q.y*.5f,q.z*.9f),4,11)+.25f*ss(-.2f,-.75f,q.z)+.10f*ss(.2f,-1.4f,q.y);d-=en*(.045f*ss(.16f,.22f,ce));d+=rb*(.03f*gn(mul(p,5),12)+.015f*gn(mul(p,13),13));
  float ck=fabsf(q.x+.05f*q.y-.42f+.10f*gn(mul(p,1.3f),14)+.03f*gn(mul(p,6),15));d+=.030f*(1-ss(0,.022f,ck));float ck2=fabsf(q.x-.04f*q.y+.95f+.10f*gn(mul(p,1.5f),16)+.03f*gn(mul(p,6),17));d+=.022f*(1-ss(0,.018f,ck2))*ss(-.4f,.4f,q.y);
  float chip=sdEll(sub(p,V(-1.78f,2.62f,1.18f)),V(.55f,.75f,.55f))+.08f*gn(mul(p,2.5f),18);d=smax(d,-chip,.03f);return d*.68f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){v3 q=un(p);float s=sect(q.x,q.z,q.y);float o=q.y-occ(q);float top=ss(-.30f,-.05f,o);float rb=ss(-1.45f,-1.8f,q.y+.12f*gn(mul(p,3),20));float c1=curv(p,.03f),c2=curv(p,.12f);float m=fbm(mul(p,.7f),4,30),m2=fbm(mul(p,2.8f),4,31),m3=fbm(mul(p,10),3,32);float f=foss(q);float ex=-s;
  float ring=mx((1-ss(.05f,.09f,fabsf(ex-.07f))),1-ss(.045f,.08f,fabsf(f)));float lake=ss(.02f,-.05f,f);
  v3 en=mixv(hex(0x5d5348),hex(0x99886c),sat(.35f+m2+.7f*m));en=mul(en,1+.18f*gn(V(q.x*7,q.y*.7f,q.z*7),33));en=mixv(en,hex(0x3a2f27),.45f*ss(.05f,.4f,fbm(V(q.x*1.2f,q.y*.5f,q.z),3,34)));en=mixv(en,hex(0xc4b08a),.35f*sat(c2*1.6f));
  float ce=ss(.16f,.22f,fbm(V(q.x*.9f,q.y*.5f,q.z*.9f),4,11)+.25f*ss(-.2f,-.75f,q.z)+.10f*ss(.2f,-1.4f,q.y));v3 cm=mixv(hex(0xa3865c),hex(0x775b3b),sat(.5f+m2));
  v3 k=mixv(en,cm,ce);float r=mix(.26f+.08f*m3,.80f,ce);v3 den=mixv(hex(0x6d4a2e),hex(0x3b2718),sat(.5f+m2));v3 kt=mixv(mixv(den,hex(0x3a2a1d),lake),mixv(hex(0xc9b792),hex(0x9a8a70),sat(.5f+m2)),ring);k=mixv(k,kt,top);r=mix(r,mix(.55f,.22f,ring),top);
  v3 rt=mixv(hex(0x9a7a50),hex(0x5d432b),sat(.5f+m2+.4f*m));k=mixv(k,rt,rb);r=mix(r,.84f,rb);k=mixv(k,hex(0x21170f),.62f*sat(-c1*1.8f));k=mixv(k,hex(0x9d8f72),.40f*sat(-c2*1.8f)*ss(0,.3f,m+.1f));
  *rgb=mul(k,.55f+.45f*sat(ao*1.4f));*rough=cl(r,.17f,.95f);}
#include "fk_run.h"
