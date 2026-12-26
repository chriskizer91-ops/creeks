#include "fk.h"
// Petrified wood: a split billet, grain along X, growth rings on the broken end, agate in the cracks. cm.
static v3 warp(v3 p){p.y+=.35f*sinf(p.x*.33f+.5f)+.16f*gn(V(p.x*.35f,p.y*.4f,p.z*.4f),3);p.z+=.22f*sinf(p.x*.27f+2)+.14f*gn(V(p.x*.35f,p.y*.4f,p.z*.4f),4);return p;}
static float ringR(v3 q){return len2(q.y+3.9f,q.z+4.4f)+.10f*gn(V(q.x*.3f,q.y*.8f,q.z*.8f),5)+.035f*gn(V(q.x*.6f,q.y*2.4f,q.z*2.4f),6);} // tree's heart is outside this piece
static float ringF(float r,float*id){float x=r*2.55f+.8f*sinf(r*1.9f);float k=floorf(x);*id=k;return x-k;}
float map(v3 p){float bd=sdBox(p,V(6.4f,3.2f,2.5f),.3f);if(bd>.4f)return bd*.9f;v3 q=warp(p);
  float d=smax(smax(q.y*.80f+q.z*.60f-2.0f,-q.y*.94f+q.z*.20f-2.05f,.35f),smax(-q.z*.97f+q.y*.10f-1.62f,q.z*.98f-q.y*.12f-1.45f,.30f),.35f);d=smax(d,q.y*.98f-q.z*.12f-2.15f,.3f);
  float j1=.62f*gn(V(q.y*.9f,q.z*.9f,1),7)+.17f*gn(V(q.y*3.0f,q.z*3.0f,2),8)+.035f*gn(V(q.y*10,q.z*10,3),9);float e1=q.x-5.75f-.35f*q.y+j1,e2=-q.x-5.7f+.42f*q.y-.2f*q.z+.9f*(.6f*gn(V(q.y*.9f,q.z*1.0f,5),10)+.20f*gn(V(q.y*2.8f,q.z*2.8f,6),11)+.04f*gn(V(q.y*10,q.z*10,7),12));
  d=smax(smax(d,e1*.75f,.12f),e2*.75f,.12f);if(d>.35f)return d*.7f;
  float r=ringR(q);float id;float f=ringF(r,&id);float side=ss(-.35f,-.9f,mx(e1,e2));
  float rl=(f<.75f?f/.75f:(1-f)/.25f);d-=.085f*(rl-.5f)*(.5f+.5f*h01((int)id,2,3,4))*side;     // hard late wood stands proud
  d+=side*(.075f*gn(V(q.x*.45f,q.y*3.2f,q.z*3.2f),13)+.045f*gn(V(q.x*.9f,q.y*7.5f,q.z*7.5f),14)+.018f*gn(V(q.x*2.2f,q.y*17,q.z*17),15))+(1-side)*(.05f*(rl-.5f)+.03f*gn(mul(p,3),16)+.012f*gn(V(q.x*2,q.y*9,q.z*9),17));
  float kn=len2((q.x-1.7f)/1.0f,(q.y-.35f)/.75f);if(q.z>0){d-=.16f*gauss(kn-.75f,.28f);d+=.14f*gauss(kn,.42f);} // a knot
  float c=fabsf(q.x+.25f*q.y+2.15f+.22f*gn(mul(p,1.0f),18)+.07f*gn(mul(p,4),19));d+=.09f*(1-ss(.0f,.07f,c));float c2=fabsf(q.x-.2f*q.y-3.9f+.25f*gn(mul(p,1.1f),20)+.07f*gn(mul(p,4),21));d+=.05f*(1-ss(.0f,.05f,c2))*ss(.2f,-.2f,q.y);
  float ch=fabsf(gn(V(q.x*.18f+3,q.y*1.05f,q.z*1.05f),22));d+=.13f*(1-ss(0,.045f,ch))*side;return d*.62f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){v3 q=warp(p);float r=ringR(q);float endm=ss(5.0f,5.3f,fabsf(q.x+.3f));float kn=len2((q.x-1.7f)/1.0f,(q.y-.35f)/.75f);if(q.z>0)r+=.55f*gauss(kn,.75f);float id;float f=ringF(r,&id);float c1=curv(p,.05f),c2=curv(p,.2f);float m=fbm(V(p.x*.25f,p.y*.55f,p.z*.55f),4,30),m2=fbm(V(q.x*.6f,q.y*2.6f,q.z*2.6f),4,31),m3=fbm(V(q.x*2,q.y*9,q.z*9),3,32);
  v3 lite=hex(0xc2a070),mid=hex(0x92683c),dk=hex(0x4a2f1e),red=hex(0x8c4526),gry=hex(0x9a9184);float h=h01((int)id,1,1,7);
  v3 k=mixv(lite,mid,ss(.05f,.75f,f+.25f*m2));k=mixv(k,dk,.85f*ss(.68f,.86f,f)*ss(1.02f,.93f,f));k=mixv(k,red,.50f*h*ss(-.1f,.35f,m));k=mixv(k,gry,.55f*ss(.08f,.45f,-m+.2f*h));k=mul(k,.92f+.30f*m3+.12f*gn(V(q.x*.4f,q.y*11,q.z*11),33));
  k=mixv(k,mixv(mixv(lite,mid,f),dk,.8f*ss(.66f,.84f,f)*ss(1.02f,.93f,f)),.6f*endm);
  k=mixv(k,hex(0xdcc7a0),.40f*sat(c2*1.4f)*sat(.7f+m2));k=mixv(k,hex(0x2c1c12),.60f*sat(-c1*1.7f));
  float ro=.56f+.14f*m3;float c=fabsf(q.x+.25f*q.y+2.15f+.22f*gn(mul(p,1.0f),18)+.07f*gn(mul(p,4),19));float ag=1-ss(.03f,.09f,c);float c2_=fabsf(q.x-.2f*q.y-3.9f+.25f*gn(mul(p,1.1f),20)+.07f*gn(mul(p,4),21));ag=mx(ag,(1-ss(.02f,.06f,c2_))*ss(.2f,-.2f,q.y));
  float bl=ss(.22f,.40f,fbm(mul(p,.55f),4,34));v3 a=mixv(hex(0xcfc4b4),hex(0x8a7f78),sat(.5f+gn(mul(p,2.4f),35)));k=mixv(k,a,mx(.85f*ag,.55f*bl));ro=mix(ro,.26f,mx(ag,.8f*bl)); // chalcedony
  *rgb=mul(k,.55f+.45f*sat(ao*1.4f));*rough=cl(ro,.2f,.92f);}
#include "fk_run.h"
