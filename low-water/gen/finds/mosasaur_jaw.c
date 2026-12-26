#include "fk.h"
// A broken length of mosasaur lower jaw: three curved cone teeth on swollen bases, one empty socket, chalk stuck in places. Outer face +Z, teeth +Y. cm.
static const float TX[4]={-4.75f,-1.55f,1.65f,4.75f};static const float TL[4]={3.35f,3.75f,0,3.2f};
static float topy(float x){return .85f+.10f*sinf(x*.5f+1)+.12f*gn(V(x*.7f,1,1),3);}
static float bonef(v3 p){ // deep plank of bone, thicker low down, rounded; broken at both ends
  float yt=topy(p.x),yb=-2.75f+.055f*(p.x+2)*0+.13f*p.x+.12f*gn(V(p.x*.4f,2,1),4);yb=mix(yb,-2.6f,.35f);float yc=(yt+yb)*.5f,hy=(yt-yb)*.5f;float v=cl((p.y-yc)/hy,-1.1f,1.1f);float hz=(1.32f-.22f*v-.18f*sq(v))*(1+.04f*p.x*.2f);
  float a=fabsf(p.y-yc)/hy,b=fabsf(p.z+.0f)/hz;float n=2.7f;float k=powf(powf(a,n)+powf(b,n)+1e-9f,1/n);float g=len2(powf(a,n-1)/hy,powf(b,n-1)/hz)*powf(k,1-n);float d=k<.1f?-1:(k-1)/mx(g,.05f);
  d+=.13f*gauss(p.y+.05f,.35f)*ss(.2f,1,p.z);                                       // shallow groove under the tooth row
  float e1=p.x-6.55f+.45f*(p.y*.35f)+.55f*gn(V(p.y*.7f,p.z*.7f,3),5)+.18f*gn(V(p.y*2.4f,p.z*2.4f,3),6)+.05f*gn(V(p.y*8,p.z*8,3),7);
  float e2=-p.x-6.45f+.55f*(p.y*.30f)+.60f*gn(V(p.y*.6f,p.z*.6f,9),8)+.18f*gn(V(p.y*2.2f,p.z*2.2f,9),9)+.05f*gn(V(p.y*8,p.z*8,9),10);
  return smax(smax(d,e1,.08f),e2,.08f);}
static float toothd(v3 p,int i,float*al){float L=TL[i];v3 q=sub(p,V(TX[i],topy(TX[i])+.55f,.05f));float t=q.y/L;float tt=sat(t);
  float cx=.62f*L*.42f*sq(tt),cz=-.16f*L*sq(tt)+.10f*tt;float r=.86f*powf(mx(1-tt,.0f),.78f)*(1-.07f*tt)+.012f;float dx=(q.x-cx)/1.05f,dz=(q.z-cz)/.90f;float rr=len2(dx,dz);
  float a=atan2f(dz,dx);float fac=.012f*cosf(a*13)*ss(.02f,.2f,tt)*ss(.95f,.6f,tt); // soft facets
  float keel=.045f*(gauss(a-.25f,.16f)+gauss(fabsf(a)-PI+.05f,.16f))*(1-.5f*tt); // two cutting edges
  float d=(rr-r-fac-keel*ss(.0f,.15f,tt))*.86f;d=smax(d,-(q.y+.25f),.1f);if(q.y>L)d=len(V(q.x-cx,q.y-L,q.z-cz))-.02f;*al=t;return d;}
static float basef(v3 p,int i){v3 q=sub(p,V(TX[i],topy(TX[i])+.02f,.02f));if(TL[i]<=0)return 9;return sdEll(q,V(1.22f,.92f,1.08f))+.05f*gn(mul(p,2.1f),20)-.035f*sinf(atan2f(q.z,q.x)*9+i)*ss(-.6f,.4f,q.y);}
static float bones(v3 p){float d=bonef(p);for(int i=0;i<4;i++)d=smin(d,basef(p,i),.32f);
  float so=sdEll(sub(p,V(TX[2],topy(TX[2])+.15f,.05f)),V(.98f,1.15f,.82f));float lip=sdEll(sub(p,V(TX[2],topy(TX[2])-.05f,.05f)),V(1.28f,.55f,1.08f));d=smin(d,lip,.3f);d=smax(d,-so,.16f);
  for(int i=0;i<4;i++)if(TL[i]>0&&i!=1){float pit=sdEll(sub(p,V(TX[i]+.15f,topy(TX[i])+.1f,-1.05f)),V(.36f,.42f,.40f));d=smax(d,-pit,.12f);} // pits for the next teeth, on the inner side
  return d;}
static float ckd(v3 p){float a=fabsf(p.x*.93f+p.y*.36f-3.1f+.35f*gn(mul(p,.8f),21)+.09f*gn(mul(p,3.2f),22));float b=fabsf(p.y*.97f+p.x*.12f+1.35f+.25f*gn(V(p.x*.35f,p.y,p.z),23)+.08f*gn(mul(p,2.6f),24));float c=fabsf(p.x*.88f-p.y*.45f+2.9f+.30f*gn(mul(p,.9f),25)+.08f*gn(mul(p,3.4f),26));
  return mn(a,mn(b+.10f*ss(0,.4f,gn(mul(p,.5f),27)),c+.1f*ss(-.6f,.6f,-p.y)));}
static float chalkm(v3 p){return fbm(mul(p,.42f),4,30)+.05f*gn(mul(p,2.5f),31)+.10f*ss(0,-2.2f,p.y);}
static float flk(v3 p){return fbm(V(p.x*.35f,p.y*.7f,p.z*.7f),4,32)+.05f*gn(mul(p,3),33);}
float map(v3 p){float bd=sdBox(sub(p,V(0,1.0f,0)),V(7.6f,4.4f,2.0f),.4f);if(bd>.3f)return bd*.9f;
  float d=bones(p),t=1e3f,al=0;for(int i=0;i<4;i++)if(TL[i]>0){float a;float q=toothd(p,i,&a);if(q<t){t=q;al=a;}}
  if(mn(d,t)>.25f)return mn(d,t)*.7f;
  v3 g=V(p.x*.8f,p.y*3.0f,p.z*3.0f);d+=.05f*gn(mul(p,.9f),40)+.030f*gn(g,41)+.016f*gn(mul(g,2.4f),42)+.007f*gn(mul(p,14),43);
  {uint32_t id;float v=vor(V(p.x*1.15f,p.y*1.4f,p.z*1.0f),1,44,0,&id,0);float R=.09f+.10f*idf(id,1);if(idf(id,2)>.45f)d+=.12f*(1-ss(R*.4f,R,v));}
  float en=ss(5.95f,6.35f,fabsf(p.x+.1f*p.y));{float v=vor(V(p.x*3.4f,p.y*4.2f,p.z*4.2f),1,45,0,0,0);d+=.10f*en*(1-ss(.12f,.48f,v));}   // spongy inside at the broken ends
  d+=.05f*ss(.20f,.215f,flk(p));d+=.055f*(1-ss(0,.045f,ckd(p)));
  t+=.006f*gn(V(p.x*7,p.y*.8f,p.z*7),46)+.004f*gn(mul(p,5),47);float tc=fabsf(gn(V(p.x*1.6f,p.y*.5f,p.z*1.6f),48));t+=.016f*(1-ss(0,.03f,tc));
  float ch=chalkm(p);float c=mn(d,t+.1f)-.16f*ss(.17f,.36f,ch)+.05f*gn(mul(p,3),49)*0;c+=.03f*gn(mul(p,4),50)+.012f*gn(mul(p,11),51);
  float r=smin(d,t,.05f);if(ch>.15f)r=mn(r,c+.03f);return r*.66f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){float d=bones(p),t=1e3f,al=0;for(int i=0;i<4;i++)if(TL[i]>0){float a;float q=toothd(p,i,&a);if(q<t){t=q;al=a;}}
  float c1=curv(p,.045f),c2=curv(p,.18f);float m=fbm(mul(p,.45f),4,60),m2=fbm(mul(p,1.7f),4,61),m3=fbm(mul(p,6),3,62);v3 k;float ro;
  if(t<d+.0f){float a=al+.10f*m2;k=mixv(hex(0xa98458),hex(0x5a3b22),ss(.0f,.65f,a));k=mixv(k,hex(0x2e1d13),.75f*ss(.45f,1.0f,a));k=mul(k,1+.20f*gn(V(p.x*7,p.y*.8f,p.z*7),46)+.1f*m3);k=mixv(k,hex(0xc79c66),.35f*sat(c1*1.6f));float tc=fabsf(gn(V(p.x*1.6f,p.y*.5f,p.z*1.6f),48));k=mixv(k,hex(0x1c120c),.7f*(1-ss(.0f,.03f,tc)));ro=.20f+.08f*sat(m3+.3f)+.25f*ss(.1f,.0f,al);}
  else{float tt=sat(.45f+.6f*m+.45f*m2);k=mixv(hex(0x4a3524),hex(0x7d5c3a),ss(0,.6f,tt));k=mixv(k,hex(0xab8658),ss(.6f,1.1f,tt));float g=gn(V(p.x*1.2f,p.y*6,p.z*6),63);k=mul(k,1+.22f*g);
    k=mixv(k,hex(0xc6a472),.50f*sat(c1*1.7f)*sat(.7f+m2));k=mixv(k,hex(0x241810),.60f*sat(-c1*1.9f));k=mixv(k,hex(0x8a4f24),.30f*ss(.1f,.45f,fbm(mul(p,.7f),3,64)));
    float fl=ss(.20f,.215f,flk(p));k=mixv(k,hex(0xa88c64),.55f*fl);float en=ss(5.95f,6.35f,fabsf(p.x+.1f*p.y));k=mixv(k,mixv(hex(0x8a6a44),hex(0x4d3622),sat(.5f-c2*2)),.6f*en);k=mixv(k,hex(0x20150e),.65f*(1-ss(.008f,.045f,ckd(p))));ro=.52f+.12f*m3+.12f*fl+.15f*en;}
  float ch=ss(.165f,.21f,chalkm(p)+.03f*m3);if(t<d&&al>.12f)ch*=.35f;k=mixv(k,mixv(hex(0xcabfa3),hex(0xa99976),sat(.45f+m2)),.92f*ch);ro=mix(ro,.93f,ch);
  k=mixv(k,hex(0xb8ab8c),.45f*sat(-c2*2.0f)*ss(-.15f,.2f,m));*rgb=mul(k,.55f+.45f*sat(ao*1.4f));*rough=cl(ro,.17f,.96f);}
#include "fk_run.h"
