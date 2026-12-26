#include "fk.h"
// Small cobalt medicine bottle. Upright along Y. One chip in the lip, creek silt inside. cm.
static float prof(float y){static const float P[]={-5.5f,1.70f, -5.42f,1.86f, -5.2f,1.95f, -4.95f,1.93f, 1.7f,1.95f, 2.1f,1.93f, 2.55f,1.72f, 2.95f,1.30f, 3.25f,.98f, 3.55f,.88f, 4.35f,.86f, 4.5f,.90f, 4.6f,1.16f, 4.75f,1.24f, 5.2f,1.24f, 5.38f,1.18f, 5.5f,1.02f};float o=0;for(int i=-2;i<3;i++)o+=lut(P,17,y+i*.07f)*(3-abs(i))/9.f;return o;}
static float silt(v3 p){return -2.35f+.34f*p.x+.16f*p.z+.14f*gn(V(p.x*1.1f,1,p.z*1.1f),3);}
static float shp(v3 p){float r=len2(p.x,p.z);float R=prof(p.y);float d=(r-R)*.80f;d=smax(d,p.y-5.5f,.12f);d=smax(d,-5.5f-p.y,.12f);
  d=smax(d,-(len2(r,mx(p.y+7.2f,-0.f)*.0f+0)+9),.01f);float ku=len(V(p.x,p.y+7.05f,p.z))-1.82f;d=smax(d,-ku,.10f); // pushed-up base
  float bore=smax(r-mix(.56f,.62f,ss(4.8f,5.5f,p.y)),2.7f-p.y,.3f);d=smax(d,-bore,.10f);
  float a=atan2f(p.z,p.x);float seam=mn(fabsf(p.z+.02f),9);d-=.022f*gauss(seam,.022f)*(p.y<4.5f)*(p.y>-5.3f);                     // mould seams
  float ring=len2(p.y+0.0f,0);(void)ring;(void)a;
  v3 c=sub(p,V(.62f,5.45f,.98f));float ch=sdEll(rz(c,.5f),V(.52f,.36f,.38f));float cr=len(sub(p,V(.95f,5.6f,1.35f)));ch-=.016f*sinf(cr*30)*ss(.9f,.2f,cr);d=smax(d,-ch,.012f);        // shell-shaped chip
  return d;}
float map(v3 p){float bd=mx(len2(p.x,p.z)-2.05f,fabsf(p.y)-5.6f);if(bd>.25f)return bd*.9f;float d=shp(p);if(d>.15f)return d*.85f;
  d+=.020f*gn(V(p.x*.7f,p.y*.35f,p.z*.7f),5)+.0045f*gn(V(p.x*2.2f,p.y*1.2f,p.z*2.2f),6); // hand-made waviness
  uint32_t id;float v=vor(mul(p,2.3f),1,7,0,&id,0);if(idf(id,1)>.62f)d-=.010f*(1-ss(.03f,.11f+.06f*idf(id,2),v)); // seed bubbles near the skin
  v=vor(mul(p,3.4f),1,8,0,&id,0);if(idf(id,1)>.75f)d+=.014f*(1-ss(.03f,.10f,v));
  float sc=fabsf(p.x*.6f+p.y*.75f-1.2f+.1f*gn(mul(p,2),9));d+=.006f*(1-ss(0,.012f,sc))*ss(.2f,.5f,gn(mul(p,1.1f),10));return d*.85f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){float m=fbm(mul(p,.6f),4,30),m2=fbm(mul(p,2.2f),4,31),m3=fbm(mul(p,8),3,32);float c1=curv(p,.04f);float r=len2(p.x,p.z);
  v3 k=mixv(hex(0x0e2768),hex(0x17409a),ss(-3.5f,5.0f,p.y+1.2f*m));                 // cobalt, deeper low down
  float thick=ss(4.45f,4.7f,p.y)+ss(-4.9f,-5.4f,p.y);k=mixv(k,hex(0x0a1b50),.55f*sat(thick));
  k=mixv(k,hex(0x2b62c4),.40f*ss(2.0f,3.3f,p.y)*ss(4.5f,4.2f,p.y));                     // thin glass at the shoulder glows
  float sl=silt(p);float in=ss(.10f,-.12f,p.y-sl-.10f*m3);v3 mud=mixv(hex(0x3b3a44),hex(0x2c3552),sat(.5f+m2));k=mixv(k,mud,.72f*in*ss(-5.45f,-5.0f,p.y)); // silt seen through the wall
  k=mixv(k,hex(0x5f6780),.30f*gauss(p.y-sl-.05f,.10f));
  float film=ss(.05f,.4f,fbm(V(p.x*.8f,p.y*.5f,p.z*.8f),4,33)+.12f*m3);float hue=2*PI*(1.5f*gn(mul(p,1.1f),34)+.5f*n.y);v3 ir=V(.40f+.12f*cosf(hue),.45f+.10f*cosf(hue-2.1f),.62f+.10f*cosf(hue+2.1f));k=mixv(k,ir,.10f*film); // weathered bloom
  float ro=.09f+.16f*film+.04f*sat(m3);float bore=ss(.72f,.60f,r)*ss(5.0f,5.3f,p.y);k=mixv(k,hex(0x070f33),.8f*bore);
  v3 c=sub(p,V(.62f,5.45f,.98f));float ch=sdEll(rz(c,.5f),V(.52f,.36f,.38f));if(ch<.03f){k=hex(0x3a6cc8);ro=.12f;}
  float dirt=sat(-c1*2.5f)*.6f+.35f*ss(.10f,.6f,fbm(mul(p,1.0f),5,35))*ss(1.f,-4,p.y);k=mixv(k,hex(0x9a8a6c),.55f*sat(dirt));ro=mix(ro,.8f,.6f*sat(dirt));*rgb=mul(k,.8f+.2f*ao);*rough=cl(ro,.07f,.9f);}
#include "fk_run.h"
