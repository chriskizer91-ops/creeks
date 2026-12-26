#include "fk.h"
// Red-eared slider top shell, head end +Y, dome toward +Z, open underneath. Some horny plates gone, some lifting. cm.
#define AX 7.0f
#define AY 9.0f
#define AZ 5.2f
#define NSD 38
static float SX[NSD],SY[NSD],SW[NSD];static int IN=0;
static void ini(){if(IN)return;int n=0;float vy[5]={6.55f,3.55f,.25f,-3.05f,-6.25f};for(int i=0;i<5;i++){SX[n]=0;SY[n]=vy[i];SW[n]=i==0?.0f:.2f;n++;}
  float cy[4]={4.85f,1.75f,-1.55f,-4.75f},cx[4]={3.45f,4.05f,4.05f,3.05f};for(int s=-1;s<2;s+=2)for(int i=0;i<4;i++){SX[n]=s*cx[i];SY[n]=cy[i];SW[n]=.3f;n++;}
  for(int i=0;i<25;i++){float a=PI*.5f+2*PI*i/25.f;SX[n]=cosf(a)*(AX-.42f)*1.0f;SY[n]=sinf(a)*(AY-.42f);SW[n]=-.55f;n++;}__sync_synchronize();IN=1;}
static float cells(float x,float y,int*id,float*cx,float*cy){float a=1e3f,b=1e3f;int k=0;for(int i=0;i<NSD;i++){float dx=x-SX[i],dy=y-SY[i];float d=len2(dx*(i<5?1.02f:1),dy*(i<5?1.12f:1))-SW[i];if(d<a){b=a;a=d;k=i;}else if(d<b)b=d;}*id=k;*cx=SX[k];*cy=SY[k];return (b-a)*.5f;}
static int gone(int i){return i==9||i==3||i==10||i==33||i==34||i==35||i==22;}   // plates that have already dropped off
static int lifting(int i){return i==6||i==12||i==4;}
static float outl(float a){return 1+.018f*cosf(2*a)+.022f*gauss(sinf(a)+1,.35f)+.016f*(cosf(a*25-PI*.5f*25)*.5f+.5f)*ss(.2f,-.8f,sinf(a))-.03f*gauss(cosf(a),.12f)*(sinf(a)>0);}
static float topd(v3 p,float*r_){float a=atan2f(p.y/AY,p.x/AX);float r=len2(p.x/AX,p.y/AY)/outl(a);*r_=r;float z=p.z+.30f;float q=powf(powf(r,2.25f)+powf(mx(z,0)/(AZ),2.05f),1/2.15f);float g=6.2f;float d=(q-1)*g;d-=.22f*ss(.80f,1.0f,r)*ss(1.5f,0,z)*.8f;return z<0?mx(d,(r-1)*7):d;}
static void uvw(v3 p,float*x,float*y){float k=1+.16f*sq(sat(p.z/6));*x=p.x*k;*y=p.y*k;}
static float bones(v3 p,float x,float y){ // seams of the bone shell: small middle bones, long side strips, rim bones; all zigzag
  float ax=fabsf(x);float z1=.10f*(fabsf(2*(y*3.6f-floorf(y*3.6f))-1)-.5f)+.05f*gn(V(x*5,y*5,1),3),z2=.10f*(fabsf(2*(ax*3.6f-floorf(ax*3.6f))-1)-.5f)+.05f*gn(V(x*5,y*5,2),4);float r=len2(x/AX,y/AY)/1.05f;
  float d=fabsf(ax-.62f-.16f*cosf(y*2*PI/1.95f)+z1);float ph=(y+z2*1.2f+.035f*y*ax*1.0f)/1.95f;float e=fabsf(ph-floorf(ph)-.5f);float rm=(.86f-r)*8+z1;
  if(r<.86f)d=mn(d,(e)*1.95f*.95f);else{float a=atan2f(y/AY,x/AX)*22/(2*PI)+z1*.5f;float f=fabsf(a-floorf(a)-.5f);d=mn(9.f,f*2.1f);}d=mn(d,fabsf(rm));return d;}
static float base(v3 p,int*id_,float*e_,float*sc_,float*r_,float*lft){float r;float d=topd(p,&r);*r_=r;*sc_=0;*e_=1;*id_=0;*lft=0;if(d>.9f)return d*.8f;
  float x,y;uvw(p,&x,&y);x+=.05f*gn(V(p.x*1.2f,p.y*1.2f,1),5);y+=.05f*gn(V(p.x*1.2f,p.y*1.2f,2),6);int id;float cx,cy;float e=cells(x,y,&id,&cx,&cy);*id_=id;*e_=e;float side=ss(-.55f,-.25f,p.z);
  int g=gone(id);float sc=g?0:ss(.035f,.075f,e+.05f*gn(V(p.x*3,p.y*3,1),7));
  float br=0;if(id==11||id==2){br=(x-cx)*.75f*(cx<0?1:-1)*(id==2?-1:1)+(y-cy)*.66f-.85f+.45f*gn(V(x*1.1f,y*1.1f,3),8)+.14f*gn(V(x*4,y*4,3),9);sc*=1-ss(-.02f,.02f,br);} // broken plates
  float lf=0;if(lifting(id)){float t=((x-cx)*(cx<0?-.6f:.6f)+(y-cy)*-.8f)/2.0f;lf=.30f*sq(ss(-.1f,1.25f,t));}
  *sc_=sc;*lft=lf;float th=.13f;float dd=d+th*(1-sc)-lf*sc;return dd*.8f;}
static float under(v3 p){ // hollow inside, backbone and ribs showing
  float a=atan2f(p.y/AY,p.x/AX);float r=len2(p.x/(AX-.62f),p.y/(AY-.62f))/outl(a);float z=p.z+.45f;float q=powf(powf(r,2.25f)+powf(mx(z,0)/(AZ-.72f),2.05f),1/2.15f);float d=(q-1)*5.4f;if(z<0)d=(r-1)*6;
  float t;float sp=len2(p.x,(p.z-(AZ-1.2f)*sqrtf(mx(1-sq(p.y/(AY-.3f)),.02f))+.35f)*1.0f)-.30f-.07f*cosf(p.y*2*PI/1.95f);float rb=9;float k=floorf(p.y/1.95f+.5f);float yy=(p.y-k*1.95f);if(fabsf(p.y)<6.8f){float zz=(AZ-1.0f)*sqrtf(mx(1-sq(p.x/(AX-.4f))-sq(p.y/(AY-.3f)),.0f));rb=len2(yy*.8f,(p.z-zz+.18f)*.55f)-.22f*(1-.5f*sat(fabsf(p.x)/5));rb=mx(rb,fabsf(p.x)-5.2f);}
  d=smax(d,-(sp),.25f);d=smax(d,-rb,.3f);return d;}
float map(v3 p){ini();float bd=sdBox(sub(p,V(0,0,2.8f)),V(7.4f,9.5f,3.6f),.5f);if(bd>.5f)return bd*.9f;int id;float e,sc,r,lf;float o=base(p,&id,&e,&sc,&r,&lf);float in=under(p);float d=smax(o,-in*.85f,.12f);d=smax(d,-(p.z+.42f),.12f);if(d>.3f)return d*.75f;
  float outer=ss(.5f,.1f,fabsf(o));float x,y;uvw(p,&x,&y);
  if(outer>0&&in>.2f){ // growth lines on the plates
    float cx=SX[id],cy=SY[id];if(id<5)cy-=.55f;else if(id<13){cx*=.93f;cy-=.45f;}float dx=x-cx,dy=y-cy;float an=gn(V((1-e*.55f)*13,id*3.1f,atan2f(dy,dx)*.35f),10);d+=sc*(.022f*an*ss(1.4f,.2f,e)+.018f*gn(V(p.x*1.5f,p.y*1.5f,p.z),11)+.010f*gn(V(dx*5,dy*5,id),12));
    float bo=1-sc;float su=bones(p,x,y);d+=bo*(.035f*(1-ss(.0f,.05f,su))+.016f*gn(mul(p,2.6f),13)+.010f*gn(mul(p,7),14));float v=vor(mul(p,3.8f),1,15,0,0,0);d+=bo*.022f*(1-ss(.08f,.35f,v));}
  d+=.05f*gn(mul(p,.6f),16)+.004f*gn(mul(p,14),17);if(in<.4f)d+=.02f*gn(mul(p,2.2f),18);
  float ch=len2(p.x-6.9f,p.y+3.6f)-.95f+.35f*gn(mul(p,1.0f),19)+.1f*gn(mul(p,3.6f),20);d=smax(d,-ch,.05f);   // a chewed bite out of the rim
  return d*.68f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){ini();int id;float e,sc,r,lf;float o=base(p,&id,&e,&sc,&r,&lf);float in=under(p);float x,y;uvw(p,&x,&y);float c1=curv(p,.05f),c2=curv(p,.22f);float m=fbm(mul(p,.4f),4,30),m2=fbm(mul(p,1.6f),4,31),m3=fbm(mul(p,6),3,32);
  v3 bo=mixv(hex(0xcdbf9f),hex(0xa8926a),ss(-.35f,.45f,m2+.3f*m));bo=mixv(bo,hex(0x8f9468),.25f*ss(.1f,.4f,fbm(mul(p,.8f),3,33)));bo=mixv(bo,hex(0x5b4730),.60f*sat(-c1*1.9f));float su=bones(p,x,y);bo=mixv(bo,hex(0x4f3b26),.78f*(1-ss(.015f,.05f,su)));float rob=.74f+.08f*m3;
  v3 k=bo;float ro=rob;
  if(in>.25f&&fabsf(o)<.4f){float cx=SX[id],cy=SY[id];float dx=x-cx,dy=y-cy;v3 s=mixv(hex(0x47492c),hex(0x2c3020),ss(-.3f,.4f,m2+.4f*m));
    // yellow bars: one strong upright stripe on each side plate, rings on rim plates, wavy lines on the middle ones
    float w1=.20f*gn(V(x*1.1f,y*1.1f,id),34);float bar=9;if(id>=5&&id<13){bar=fabsf(dy*.96f+dx*.10f*(cx>0?1:-1)+w1)-.20f;bar=mn(bar,fabsf(dy-1.05f+w1*1.6f+.12f*dx)-.045f);bar=mn(bar,fabsf(dy+1.0f-w1*1.6f)-.045f);}else if(id>=13){bar=fabsf(len2(dx,dy)-.52f+w1*.5f)-.075f;}else{bar=fabsf(fabsf(dx+w1)-.62f-.12f*sinf(dy*3))-.06f;bar=mn(bar,fabsf(fabsf(dx)-1.35f+w1)-.04f);}
    v3 ye=mixv(hex(0xb39a4c),hex(0x8d7f42),sat(.5f+m2));s=mixv(s,ye,.78f*(1-ss(-.03f,.07f,bar)));s=mul(s,1+.22f*gn(V((1-e*.55f)*13,id*3.1f,atan2f(dy,dx)*.35f),10)+.1f*m3);s=mixv(s,hex(0x141510),.6f*ss(.20f,.05f,e));s=mixv(s,hex(0x7a7b56),.30f*ss(.05f,.4f,m)*(1-ss(.2f,.05f,e)));   // sun bleach
    s=mixv(s,hex(0x9a8b60),.40f*sat(lf*5));float al=ss(.1f,.4f,fbm(mul(p,.7f),4,35));s=mixv(s,hex(0x59683a),.35f*al);float rs=.40f+.10f*m3+.25f*al+.15f*sat(-c2);k=mixv(bo,s,sc);ro=mix(rob,rs,sc);k=mul(k,1-.35f*gauss(sc-.5f,.3f));}
  else if(in<=.25f){k=mixv(hex(0xbfae8b),hex(0x8a7551),sat(.45f+m2+.3f*m));k=mixv(k,hex(0x59452f),.55f*sat(-c2*1.6f)+.3f*sat(-c1*1.5f));ro=.85f;}
  k=mixv(k,hex(0x8a7a5c),.45f*sat(-c2*1.8f)*ss(0,.3f,m2+.1f));*rgb=mul(k,.55f+.45f*sat(ao*1.35f));*rough=cl(ro,.28f,.94f);}
#include "fk_run.h"
