#include "fk.h"
// Old horseshoe, ground side up: worn toe, a nail groove in each branch, six nail holes, one bent nail still in. Toe at top. cm.
static float path(float x,float y,float*u,float*sg){ // centre line: arc on top, legs closing a little at the heels; u = distance along from the toe
  float s=x<0?-1:1;x=fabsf(x);*sg=s;float R=4.72f,cy=.95f;float d;if(y>cy){float a=atan2f(x,y-cy);d=len2(x,y-cy)-R;*u=a*R;}else{float t=(y+5.45f)/(cy+5.45f);float tt=cl(t,-.1f,1);float X=3.0f+1.72f*(1-powf(1-tt,2.1f));float sl=1.72f*2.1f*powf(1-tt,1.1f)/6.4f;d=(x-X)/sqrtf(1+sl*sl);*u=PI*.5f*R+(cy-y)*(1+.045f*(1-t));}return d;}
static const float HO[3]={4.1f,6.1f,8.1f};
static float shp(v3 p,float*gr){float u,s;float d=path(p.x,p.y,&u,&s);float w=mix(1.30f,.92f,ss(2,14,u));float toe=ss(3.8f,.5f,u);float t=.46f-.13f*toe*(p.z>0)*(1+.3f*d);
  float b=sdBox2(d+.10f*toe,p.z+.0f,w,t,.13f);float e=u-13.85f;b=smax(b,e,.25f);
  float g=mx(fabsf(d-.22f)-.17f,mx(3.0f-u,u-9.4f));g=smax(g,-(p.z-.18f),.05f);b=smax(b,-g*.9f,.10f);*gr=g;
  for(int i=0;i<3;i++){float hx=fabsf(u-HO[i])-.19f+.03f*p.z,hy=fabsf(d-.22f-.10f*p.z)-.13f+.02f*p.z;float h=mx(hx,hy);b=smax(b,-h,.06f);}
  // the last nail
  {float un=u-HO[1];if(s>0){v3 q=V(un,d-.24f,p.z);float t2;float n=sdBox(sub(q,V(0,0,.30f)),V(.25f,.18f,.20f),.05f);n=mn(n,sdCap(q,V(0,-.02f,.2f),V(.03f,.02f,-.9f),.14f,.10f,&t2));n=smin(n,sdCap(q,V(.03f,.02f,-.9f),V(.55f,.45f,-1.10f),.10f,.05f,&t2),.08f);b=smin(b,n,.05f);}}
  return b;}
static float scal(v3 p){return fbm(V(p.x*.5f,p.y*.5f,p.z*1.0f),4,3)+.05f*gn(mul(p,2.4f),4);}
float map(v3 p){float bd=sdBox(p,V(6.3f,6.6f,1.3f),.3f);if(bd>.3f)return bd*.9f;float g;float d=shp(p,&g);if(d>.25f)return d*.75f;float s=scal(p);d+=.05f*ss(.10f,.13f,s)+.04f*ss(-.14f,-.17f,s)-.045f*ss(.30f,.34f,s);
  d+=.050f*gn(mul(p,.9f),5)+.024f*gn(mul(p,2.6f),6)+.015f*gn(mul(p,5.5f),7)+.008f*gn(mul(p,14),8)+.006f*gn(mul(p,30),9);uint32_t id;float v=vor(mul(p,1.9f),1,10,0,&id,0);float R=.12f+.28f*idf(id,1)*idf(id,2);d+=.10f*(1-ss(R*.3f,R,v))*ss(-.2f,.2f,gn(mul(p,.5f),11));v=vor(mul(p,5.5f),1,12,0,0,0);d+=.02f*(1-ss(.1f,.42f,v));return d*.68f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){float s=scal(p),c1=curv(p,.04f),c2=curv(p,.18f);float m=fbm(mul(p,.45f),4,30),m2=fbm(mul(p,1.9f),4,31),m3=fbm(mul(p,8),3,32);v3 k=mixv(hex(0x5f4333),hex(0x3a2c26),ss(-.35f,.4f,m2));k=mixv(k,hex(0x855633),.62f*ss(.0f,.42f,m+.5f*m3));k=mixv(k,hex(0x2b2422),.6f*ss(.10f,.13f,s)*sat(.6f+m2));k=mixv(k,hex(0x9b7047),.5f*ss(.15f,.45f,m3+.5f*c1));k=mixv(k,hex(0x5a4a46),.42f*ss(.05f,.4f,-m));
  k=mixv(k,hex(0x1c120d),.65f*sat(-c1*1.8f));k=mixv(k,hex(0x84664f),.40f*sat(c2*1.4f));k=mixv(k,hex(0x9d8460),.50f*sat(-c2*1.8f)*ss(0,.3f,m2+.12f));*rgb=mul(k,.52f+.48f*sat(ao*1.4f));*rough=cl(.80f+.1f*m3-.24f*sat(c2*1.2f)-.12f*ss(.10f,.13f,s),.42f,.96f);}
#include "fk_run.h"
