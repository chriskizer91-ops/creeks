#include "fk.h"
// Handmade swirl marble: twisted ribbons pole to pole, a rough cut mark at one pole, moon-shaped bruises. cm.
#define MR .80f
SI v3 loc(v3 p){return rx(rz(p,.55f),-.35f);}
float map(v3 p){float d=len(p)-MR;if(d>.08f)return d;v3 q=loc(p);d+=.006f*gn(mul(p,1.6f),1)+.0011f*gn(mul(p,7),2);
  float po=len2(q.x,q.z);if(q.y>0)d+=.035f*ss(.17f,.10f,po)+.010f*ss(.18f,.12f,po)*gn(mul(p,14),3);
  static const float M[6][4]={{.45f,.25f,.60f,.075f},{-.35f,-.42f,.55f,.07f},{.10f,-.65f,.45f,.09f},{-.62f,.30f,.35f,.045f},{.1f,.5f,-.6f,.10f},{-.4f,-.1f,-.7f,.08f}};
  for(int i=0;i<6;i++){v3 c=mul(norm(V(M[i][0],M[i][1],M[i][2])),MR);float r=len(sub(p,c));float ra=M[i][3];d+=.006f*ss(ra,ra*.7f,r)*(1+.15f*sinf(r*90));float cr=fabsf(r-ra*1.25f);d+=.007f*(1-ss(0,.010f,cr))*ss(-.2f,.5f,dot(norm(sub(p,c)),V(.7f,.6f,.3f)));}
  uint32_t id;float v=vor(mul(p,9),1,5,0,&id,0);if(idf(id,1)>.6f)d+=.005f*(1-ss(.05f,.22f,v));return d*.9f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){v3 q=loc(p);float a=atan2f(q.z,q.x);float y=q.y/MR;float lat=asinf(cl(y,-1,1));float tw=a/(2*PI)+lat*.34f+.05f*gn(V(q.x*2,q.y*2,q.z*2),7)+.018f*gn(mul(q,7),8);tw-=floorf(tw);float m=fbm(mul(p,3),4,9),m2=fbm(mul(p,10),3,10);
  v3 k=mixv(hex(0xd9cfb6),hex(0xb9c3bd),sat(.5f+m));k=mixv(k,hex(0x8fb0b0),.25f*sat(.5f+gn(mul(p,2.2f),11)));
  static const float S[8][3]={{.06f,.050f,0},{.135f,.018f,1},{.27f,.060f,2},{.36f,.016f,0},{.52f,.055f,0},{.60f,.020f,3},{.77f,.062f,2},{.87f,.018f,1}};v3 C[4]={hex(0xa3281f),hex(0xe9e2cf),hex(0x1f4f9c),hex(0xd49a2a)};
  for(int i=0;i<8;i++){float d=fabsf(tw-S[i][0]);d=mn(d,1-d);float w=S[i][1]*(1+.35f*gn(V(lat*3,i*3.3f,0),12))*(.75f+.25f*cosf(lat));float e=ss(w+.010f,w-.004f,d);float st=.85f+.3f*gn(V(tw*90,lat*2,i),13);k=mixv(k,mul(C[(int)S[i][2]],st),e*.95f);}
  float po=len2(q.x,q.z);float pt=(q.y>0)*ss(.17f,.12f,po);k=mixv(k,hex(0xb5aa92),.55f*pt);
  float c1=curv(p,.012f);float ro=.10f+.05f*sat(m2+.3f)+.35f*pt;float wear=ss(.05f,.4f,fbm(mul(p,2.0f),4,14));ro+=.20f*wear;k=mixv(k,hex(0xcfc6b2),.12f*wear);
  k=mixv(k,hex(0x6d5a42),.65f*sat(-c1*3));ro=mix(ro,.6f,sat(-c1*3));*rgb=mul(k,.85f+.15f*ao);*rough=cl(ro,.08f,.85f);}
#include "fk_run.h"
