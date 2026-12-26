#include "fk.h"
// Inoceramus: one big clam valve seen from outside, still packed with chalk. Beak at the top left. cm.
#define BX -1.7f
#define BY 5.35f
static const float OUTL[]={-5.2f,.75f, -3.9f,.75f, -3.45f,1.15f, -3.1f,2.3f, -2.75f,4.1f, -2.35f,6.9f, -2.0f,9.6f, -1.6f,11.4f, -1.2f,12.0f, -.8f,11.2f, -.45f,9.3f, -.18f,7.2f, .03f,5.0f, .2f,2.9f, .45f,1.35f, .8f,.8f, 1.3f,.75f}; // angle from beak -> edge distance
static float tco(float x,float y,float*phi,float*R){float dx=x-BX,dy=y-BY;float a=atan2f(dy,dx);if(a>1.2f)a-=2*PI;float O=0;for(int i=-3;i<4;i++)O+=lut(OUTL,17,a+i*.075f)*(4-abs(i))/16.f;if(phi)*phi=a;if(R)*R=O;return len2(dx,dy)/O;}
static float dome(float x,float y,float t,float a){float h=3.3f*powf(mx(1-powf(mn(t,1.2f),2.1f),0),.62f)*ss(-.10f,.42f,t);float X=x-.2f,Y=y+.2f;h=mn(h,3.35f*sqrtf(mx(1-sq(X/8.0f)-sq(Y/6.6f),0.0f))+.12f);
  float um=1.9f*gauss(len2((x-BX-.35f)/1.7f,(y-BY+1.15f)/1.45f),.95f);return h*.92f+um*.55f;}
static float ripple(float t,float a,float R,v3 p){float k=9.5f*powf(t,.80f)+.10f*gn(V(a*1.5f,t*3,2),3)+.045f*gn(V(p.x*.8f,p.y*.8f,1),4);float f=k-floorf(k);float s=f<.62f?ss(0,.62f,f):1-ss(.62f,1,f);float A=.05f+.30f*ss(.10f,.75f,t);A*=(1-.45f*ss(.94f,1.02f,t))*ss(1.8f,6.5f,R);return A*s;}
static float cut(v3 p){ // the big break along the lower right and small bites
  float a=(p.x*.80f-p.y*.60f)-6.35f+.75f*gn(mul(p,.42f),5)+.25f*gn(mul(p,1.4f),6)+.07f*gn(mul(p,4.5f),7);
  float b=6.4f-len2(p.x+9.3f,p.y+7.3f)+.4f*gn(mul(p,.8f),8)+.12f*gn(mul(p,3),9)-1.0f;return mx(a,b-1.4f);}
static float ckd(v3 p){float a=fabsf(p.x*.35f+p.y*.94f+1.5f+.55f*gn(mul(p,.42f),20)+.13f*gn(mul(p,1.9f),21)+.03f*gn(mul(p,7),22));float b=fabsf(p.x*.90f-p.y*.42f-.6f+.6f*gn(mul(p,.38f),23)+.12f*gn(mul(p,2.1f),24));float c=fabsf(p.x*.72f+p.y*.69f-4.3f+.5f*gn(mul(p,.5f),25)+.10f*gn(mul(p,2.3f),26));
  return mn(a,mn(b+.1f*ss(-1.2f,.3f,-(p.x*.35f+p.y*.94f+1.5f)),c+.12f*ss(.0f,.4f,gn(mul(p,.3f),27))));}
#define TH .42f
static float peel(v3 p){return fbm(mul(p,.24f),4,31)+.10f*gn(mul(p,1.3f),32)+.04f*gn(mul(p,4),33);} // >.2: brown prism layer gone, pearl shows
static void parts(v3 p,float*shell,float*chalk,float*t_,float*a_,float*top_){float a,R;float t=tco(p.x,p.y,&a,&R);float h=dome(p.x,p.y,t,a)+ripple(t,a,R,p);float pl=peel(p);
  float out=(t-1.0f)*R*.62f+.05f*gn(mul(p,1.6f),10);float cu=cut(p);
  float s=.72f;float up=(p.z-h+.13f*ss(.19f,.215f,pl))*s;float e=smax(out,cu,.05f);
  float sh=smax(up,e,.09f);sh=smax(sh,-(p.z-h+TH+.1f)*s,.05f);
  float ch=smax((p.z-h+TH*.8f)*s,mx(out,cu-.25f*gn(mul(p,.9f),12))+.10f+.12f*gn(mul(p,1.1f),11),.25f);float bot=-(p.z+.85f+.95f*fbm(V(p.x*.28f,p.y*.28f,1),4,13)-.035f*sq(len2(p.x,p.y)*.55f));ch=smax(ch,bot,.4f);
  *shell=sh;*chalk=ch;*t_=t;*a_=a;*top_=up;}
float map(v3 p){float bd=sdBox(p,V(8.6f,7.2f,4.6f),.5f);if(bd>.5f)return bd*.9f;float sh,ch,t,a,up;parts(p,&sh,&ch,&t,&a,&up);float d=mn(sh,ch);if(d>.35f)return d*.7f;
  if(sh<ch+.1f){float gl=gn(V(t*62,a*2.2f,1),14);sh+=.012f*gl+.010f*gn(mul(p,3.3f),15)+.004f*gn(mul(p,10),16);
    float ed=ss(-.16f,-.02f,mx(cut(p),(t-1)*4))*ss(-.02f,-.12f,up);sh+=.022f*ed*gn(V(p.x*9,p.y*9,p.z*1.1f),17); // prisms on the broken edge
    sh+=.045f*(1-ss(0,.045f,ckd(p)));
    float v=vor(mul(p,1.5f),1,18,0,0,0);sh+=.05f*(1-ss(.05f,.25f,v))*ss(.1f,.4f,gn(mul(p,.4f),19));}
  if(ch<sh+.1f)ch+=.09f*gn(mul(p,1.2f),40)+.05f*gn(mul(p,3.1f),41)+.022f*gn(mul(p,8),42);
  return smin(sh,ch,.03f)*.70f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){float sh,ch,t,a,up;parts(p,&sh,&ch,&t,&a,&up);float c1=curv(p,.05f),c2=curv(p,.22f);float m=fbm(mul(p,.35f),4,50),m2=fbm(mul(p,1.5f),4,51),m3=fbm(mul(p,5),3,52);v3 k;float ro;
  if(ch<sh-.0f){k=mixv(hex(0xd0c4a8),hex(0xbdae8c),ss(-.4f,.5f,m2+.4f*c2));k=mixv(k,hex(0xa98a58),.35f*ss(.05f,.5f,m));k=mixv(k,hex(0x8a7858),.45f*sat(-c1*2));ro=.93f;}
  else{v3 b=mixv(hex(0xa48a67),hex(0x83705a),ss(-.35f,.4f,m2));b=mixv(b,hex(0xc4ad84),.5f*sat(m3+.25f));float gl=gn(V(t*62,a*2.2f,1),14),g2=gn(V(t*19,a*1.2f,3),54);b=mul(b,1+.13f*gl+.12f*g2);b=mixv(b,hex(0x8a5d33),.50f*ss(.08f,.45f,fbm(mul(p,.55f),3,53)));
    float pl=peel(p);float pr=ss(.19f,.215f,pl)*ss(-.35f,-.05f,up)+0;float hue=2*PI*(1.0f*gn(mul(p,.45f),55)+.75f*n.x+.6f*n.y+.25f*gn(mul(p,2),56)+t*2.2f);
    v3 pc=V(.46f+.12f*cosf(hue),.41f+.10f*cosf(hue-2.1f),.36f+.13f*cosf(hue+2.1f));pc=mixv(pc,hex(0xb9a179),.36f);k=mixv(b,pc,.88f*pr);ro=mix(.60f+.1f*m3,.22f+.08f*sat(m3+.5f),pr);
    k=mul(k,1-.30f*gauss(pl-.20f,.014f));
    float ed=ss(-.18f,-.05f,mx(cut(p),(t-1)*4))*ss(-.03f,-.12f,up);v3 pe=mixv(hex(0x7d6038),hex(0xc2a873),sat(.5f+gn(V(p.x*9,p.y*9,p.z*1.1f),17)));k=mixv(k,pe,.85f*ed);ro=mix(ro,.5f,ed);
    k=mixv(k,hex(0xd8c7a2),.28f*sat(c2*1.5f)*sat(.7f+m2)*(1-pr));k=mixv(k,hex(0x5a4631),.50f*sat(-c2*1.8f)*sat(.8f-m2));k=mixv(k,hex(0xc9bea2),.55f*sat(-c1*1.8f)*ss(.0f,.35f,m+.12f));
    float cd=ckd(p);k=mixv(k,hex(0x3a2c1e),.65f*(1-ss(.01f,.045f,cd)));}
  *rgb=mul(k,.60f+.40f*sat(ao*1.35f));*rough=cl(ro,.16f,.96f);}
#include "fk_run.h"
