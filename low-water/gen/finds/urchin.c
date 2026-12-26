#include "fk.h"
// Heart urchin (Hemiaster family). Top toward +Z, front (with the notch) toward +Y. cm.
static const float PA[5]={1.5708f,.60f,2.54f,-.92f,-2.22f};static const float PLn[5]={1.45f,1.18f,1.18f,.80f,.80f};
static float outl(float a){float f=cosf(a-1.5708f);return 1.86f+.10f*f+.045f*cosf(2*(a-1.5708f))-.20f*gauss(1.f-f,.030f)-.10f*gauss(1+f,.10f);}
static float petal(v3 p,float*u_,float*w_,int*k_){float best=0;float x=p.x,y=p.y+.12f;for(int i=0;i<5;i++){float c=cosf(PA[i]),s=sinf(PA[i]);float u=x*c+y*s,v=-x*s+y*c;if(u<0)continue;v-=(i==1||i==3?1:-1)*(i?.10f:0)*sq(u);float L=PLn[i];float t=u/L;float w=(i==0?.20f:.235f)*powf(sinf(PI*sat(mix(.06f,.98f,mn(t,1.f)))),.55f);if(i==0&&t>.7f)w=mx(w,.17f);
    float m=ss(w*1.12f,w*.55f,fabsf(v))*(i==0?ss(2.4f,1.5f,u):ss(1.02f,.90f,t));if(m>best){best=m;*u_=u;*w_=v/w;*k_=i;}}return best;}
static float shape(v3 p){float a=atan2f(p.y,p.x);float O=outl(a);float r=len2(p.x,p.y)/O;float zt=1.30f*powf(mx(1-powf(mn(r,1.f),2.6f),0),.55f)-.08f*p.y+.10f*gauss(p.y+.7f,.8f);float zb=-.98f*powf(mx(1-powf(mn(r,1.f),3.4f),0),.5f);float zz=p.z-(-.06f*p.y);float h=zz>0?zt:-zb;h=mx(h,.02f);
  float q=powf(powf(r,2.6f)+powf(fabsf(zz)/(zz>0?1.36f:1.0f),2.4f),1/2.45f);return (q-1)*1.30f;}
float map(v3 p){float bd=len(p)-2.25f;if(bd>.25f)return bd*.9f;float d=shape(p);if(d>.2f)return d*.75f;float a=atan2f(p.y,p.x);float r=len2(p.x,p.y);
  if(p.z>0){float u=0,w=0;int k=0;float m=petal(p,&u,&w,&k);d+=(k==0?.135f:.10f)*m;if(m>.2f){float sl=cosf(2*PI*u/.082f)*.5f+.5f;float row=gauss(fabsf(w)-.62f,.24f);d+=.030f*row*sl*m;d+=.012f*gauss(w,.10f)*m;}
    float ap=len2(p.x,p.y+.12f);d-=.03f*gauss(ap,.10f);for(int i=0;i<4;i++){float an=.785f+i*1.571f;d+=.03f*gauss(len2(p.x-.085f*cosf(an),p.y+.12f-.085f*sinf(an)),.022f);}}
  // mouth under the front, vent at the back
  if(p.z<0){float mo=sdEll(sub(p,V(0,.95f,-.93f)),V(.36f,.17f,.22f));d=smax(d,-mo,.08f);d-=.05f*gauss(len2(p.x/.40f,(p.y-.80f)/.22f)-1,.2f)*(p.y<.95f);}
  float ve=sdEll(sub(p,V(0,-1.93f,.42f)),V(.16f,.22f,.24f));d=smax(d,-ve,.07f);
  // plates and tubercles
  float u=0,w=0;int k=0;float pm=p.z>0?petal(p,&u,&w,&k):0;float tb;{uint32_t id;float s=10.5f;tb=vor(mul(p,s),.75f,5,0,&id,0);float R=.16f+.17f*idf(id,1);float b=1-ss(R*.3f,R,tb);b*=ss(-.42f,.0f,gn(mul(p,1.5f),15)+.25f*idf(id,2));d-=.017f*b*(1-pm);d+=.005f*gauss(tb-R*1.25f,.08f)*(1-pm);}
  float cn=20;float sec=a*cn/(2*PI)*.5f;float zig=.16f*(fabsf(2*(p.z*2.4f-floorf(p.z*2.4f))-1)-.5f);float e1=fabsf(sec+zig-floorf(sec+zig)-.5f);float e2=fabsf(p.z*2.4f-floorf(p.z*2.4f)-.5f)*.5f;float e=mn((.5f-e1)*1.2f,(.25f-e2)*1.0f);d+=.008f*(1-ss(.0f,.035f,e))*(1-pm)*ss(.5f,1.1f,r);
  d+=.022f*gn(mul(p,1.6f),8)+.010f*gn(mul(p,5),9)+.004f*gn(mul(p,16),10);
  float dn=sdEll(sub(p,V(1.25f,-1.05f,.95f)),V(.42f,.36f,.22f))+.05f*gn(mul(p,3),11);d=smax(d,-dn,.10f);           // a dent
  float ck=fabsf(p.x*.8f+p.y*.55f-.55f+.20f*gn(mul(p,1.1f),12)+.05f*gn(mul(p,4),13));d+=.016f*(1-ss(0,.018f,ck))*(p.z>-.4f);
  float ch=fbm(mul(p,1.1f),3,14);d-=.05f*ss(.2f,.5f,ch)*(p.z<.3f);return d*.75f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){float c1=curv(p,.03f),c2=curv(p,.12f);float m=fbm(mul(p,.8f),4,20),m2=fbm(mul(p,3),4,21),m3=fbm(mul(p,10),3,22);float u=0,w=0;int k0=0;float pm=p.z>0?petal(p,&u,&w,&k0):0;
  v3 k=mixv(hex(0xd6c7a4),hex(0xbca67c),ss(-.35f,.4f,m2));k=mixv(k,hex(0xa98757),.50f*ss(.0f,.5f,m));k=mixv(k,hex(0xe2d8be),.4f*sat(c1*1.5f));k=mixv(k,hex(0x7a6242),.70f*sat(-c1*1.9f));k=mixv(k,hex(0x9b7d52),.38f*pm);
  float sl=cosf(2*PI*u/.082f)*.5f+.5f;k=mixv(k,hex(0x4f3b26),.60f*pm*gauss(fabsf(w)-.62f,.22f)*sl);k=mixv(k,hex(0x8b867c),.35f*ss(.1f,.45f,fbm(mul(p,1.4f),3,23)));
  float ck=fabsf(p.x*.8f+p.y*.55f-.55f+.20f*gn(mul(p,1.1f),12)+.05f*gn(mul(p,4),13));k=mixv(k,hex(0x55432e),.6f*(1-ss(.003f,.018f,ck))*(p.z>-.4f));
  float ch=ss(.2f,.32f,fbm(mul(p,1.1f),3,14))*(p.z<.3f);k=mixv(k,hex(0xcfc6af),.8f*ch);*rgb=mul(k,.58f+.42f*sat(ao*1.4f));*rough=cl(.78f+.08f*m3+.1f*ch-.12f*sat(c2),.5f,.96f);}
#include "fk_run.h"
