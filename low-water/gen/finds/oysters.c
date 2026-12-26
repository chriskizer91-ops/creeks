#include "fk.h"
// A little colony of crinkled oysters on a piece of chalk. Each: centre x,y, size, turn, kind (0 open cup, 1 closed lid), tilt x,y
static const float OY[][7]={{-1.25f,.95f,1.42f,.5f,0,.10f,-.12f},{1.05f,1.02f,1.30f,2.3f,1,-.12f,.16f},{.05f,-.85f,1.50f,-1.1f,0,.12f,.05f},{2.25f,-.55f,1.12f,-.3f,0,.05f,.28f},{-2.45f,-.45f,1.10f,3.0f,1,.04f,-.30f},{-1.55f,-1.65f,.95f,-2.1f,0,.28f,-.12f},{1.55f,-1.85f,.80f,-1.3f,1,.30f,.14f},{-.15f,1.95f,.78f,1.7f,1,-.30f,0},{-2.75f,1.25f,.72f,2.6f,0,-.16f,-.34f},{2.72f,.85f,.70f,.4f,1,-.10f,.36f},{.30f,.45f,.62f,.9f,1,.0f,.0f}};
#define NO 11
static float chalkTop(float x,float y){return .30f-.055f*(x*x*.55f+y*y*1.0f)+.16f*gn(V(x*.6f,y*.6f,1),3);}
static float oyster(v3 p,int i,float*rel,float*in){const float*o=OY[i];float s=o[2];v3 q=V((p.x-o[0]),(p.y-o[1]),p.z-chalkTop(o[0],o[1])-.05f);q=ry(rx(q,-o[5]),-o[6]);q=rz(q,-o[3]);q=mul(q,1/s);
  float a=atan2f(q.y,q.x+.18f);float r=len2(q.x+.18f,q.y);float O=.90f+.20f*cosf(a)+.07f*cosf(2*a+i)+.075f*gn(V(cosf(a)*1.7f,sinf(a)*1.7f,i*3.7f),5)+.04f*gn(V(cosf(a)*5,sinf(a)*5,i*2.1f),6);O*=.86f;
  float t=r/O;float cr=(.055f*sinf(a*11+i+2*gn(V(a,i,0),9))+.045f*gn(V(cosf(a)*7,sinf(a)*7,i),7))*ss(.35f,1,t);
  float d;if(o[4]<.5f){ // cup: floor low, frilled rim standing up
      float rim=.10f+.50f*ss(.52f,1.02f,t)+cr*1.1f;float th=.085f+.05f*(1-t);float wall=(t-1.0f)*O*.92f; float outer=mx(wall,q.z-rim);
      float lam=.018f*ss(.25f,.8f,t)*(.6f+.8f*gn(V(a*1.3f,t*3,i),14))*(1-fabsf(2*(t*8.5f+.4f*gn(V(a*2,t,i),8)-floorf(t*8.5f+.4f*gn(V(a*2,t,i),8)))-1));float inn=q.z-(rim-.04f);
      float bowl=smax(wall,(q.z-rim)*.70f-lam*.6f,.05f);bowl=smax(bowl,-(q.z+.55f),.1f);d=bowl;*in=ss(.93f,.80f,t);(void)inn;(void)outer;(void)th;
      float under=(t-1.0f+.55f*(rim-q.z))*O*.62f;d=smax(d,under,.06f);d-=.016f*sinf((q.z*9+a*.5f)*2*PI*.5f)*ss(.82f,1,t);
  }else{float h=.46f*powf(mx(1-powf(mn(t,1.f),2.4f),0),.7f)+.05f+cr*.6f;float k=t*7.5f+.5f*gn(V(cosf(a)*2,sinf(a)*2,i),8);float f=k-floorf(k);float step=.045f*(1-f)*ss(.12f,.4f,t);d=smax((q.z-h-step)*.72f,(t-1-.03f*(1-f))*O*.8f,.05f);d=smax(d,-(q.z+.5f),.1f);*in=0;}
  *rel=t;return d*s;}
static float chalk(v3 p){float r=len2(p.x/3.55f,p.y/2.75f);float a=atan2f(p.y,p.x);float rim=1+.10f*gn(V(cosf(a)*1.6f,sinf(a)*1.6f,2),11)+.04f*gn(V(cosf(a)*5,sinf(a)*5,2),12);float side=(r-rim-.10f*(p.z<-.6f)*(p.z+.6f))*2.5f;float top=p.z-chalkTop(p.x,p.y);float bot=-(p.z+1.35f+.28f*gn(V(p.x*.5f,p.y*.5f,4),13)-.05f*sq(len2(p.x,p.y)*.8f));
  return smax(smax(top*.95f,side,.45f),bot,.55f);}
static float all(v3 p,int*wi,float*t,float*in){float d=1e3f;*wi=-1;for(int i=0;i<NO;i++){float q=len(sub(p,V(OY[i][0],OY[i][1],chalkTop(OY[i][0],OY[i][1])+.1f)))-OY[i][2]*1.25f;if(q>d||q>.8f){if(q<d&&q>.8f){d=q;*wi=-1;}continue;}float a,b;float k=oyster(p,i,&a,&b);if(k<d){d=k;*wi=i;*t=a;*in=b;}}return d;}
float map(v3 p){float bd=sdBox(p,V(3.9f,3.2f,1.9f),.4f);if(bd>.3f)return bd*.9f;int w;float t,in;float o=all(p,&w,&t,&in);float c=chalk(p);if(mn(o,c)>.2f)return mn(o,c)*.65f;
  o+=.022f*gn(mul(p,3.5f),20)+.012f*gn(mul(p,9),21)+.005f*gn(mul(p,22),22);c+=.13f*gn(mul(p,.95f),29)+.07f*gn(mul(p,1.9f),23)+.030f*gn(mul(p,5),24)+.012f*gn(mul(p,13),25);
  float v=vor(mul(p,2.6f),1,26,0,0,0);c+=.06f*(1-ss(.08f,.3f,v))*ss(0,.35f,gn(mul(p,.9f),27));
  // bits of shell in the chalk
  uint32_t id;v3 q=mul(p,1.9f);float v2=vor(V(q.x,q.y,q.z*2.2f),1,28,0,&id,0);if(idf(id,1)>.72f)c-=.045f*(1-ss(.18f,.24f,v2));
  return smin(o,c,.07f)*.62f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){int w;float t=0,in=0;float o=all(p,&w,&t,&in),c=chalk(p);float c1=curv(p,.03f),c2=curv(p,.12f);float m=fbm(mul(p,.9f),4,30),m2=fbm(mul(p,3.5f),4,31),m3=fbm(mul(p,10),3,32);v3 k;float ro;
  if(o<c+.03f&&w>=0){float h=h01(w,3,1,5);v3 b=mixv(hex(0x8c7f70),hex(0xb29a78),h);b=mixv(b,hex(0x6a5e55),.55f*ss(-.1f,.4f,m2));b=mul(b,1+.20f*gn(V(t*17,w,m*2),33));b=mixv(b,hex(0x9a6a3c),.35f*ss(.05f,.4f,m));b=mixv(b,hex(0xd9c9a6),.55f*sat(c1*1.8f));
    v3 i1=mixv(hex(0xb5a58c),hex(0x8f8372),sat(.4f+m2));k=mixv(b,i1,.75f*in);ro=mix(.66f,.42f,in)+.1f*m3;
    k=mixv(k,hex(0xc8bb9c),.80f*in*ss(-.02f,.25f,m+.15f*m2)*ss(.75f,.45f,t));ro=mix(ro,.9f,in*ss(-.02f,.25f,m+.15f*m2)*ss(.75f,.45f,t)); // chalk still in the cup
    k=mixv(k,hex(0x3f3226),.60f*sat(-c1*2)*sat(.8f-m));}
  else{k=mixv(hex(0xd2c7ab),hex(0xb8a986),sat(.45f+m2));k=mixv(k,hex(0xa98c5c),.40f*ss(.0f,.45f,m));k=mixv(k,hex(0x84714f),.55f*sat(-c1*1.8f));uint32_t id;v3 q=mul(p,1.9f);float v2=vor(V(q.x,q.y,q.z*2.2f),1,28,0,&id,0);if(idf(id,1)>.72f)k=mixv(k,hex(0x8e8070),.7f*(1-ss(.18f,.24f,v2)));ro=.93f;}
  *rgb=mul(k,.55f+.45f*sat(ao*1.45f));*rough=cl(ro,.25f,.96f);}
#include "fk_run.h"
