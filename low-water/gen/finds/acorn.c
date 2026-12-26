#include "fk.h"
// Bur oak acorn, shaggy cap up (+Y), nut tip down. cm.
static float capf(v3 p,float*fr){ // the deep bowl, covered in lumpy scales, rim with curly fringe
  float r=len2(p.x,p.z),a=atan2f(p.z,p.x);float yy=p.y-.25f;float d=sdEll(V(p.x,yy,p.z),V(1.86f,1.62f,1.86f));d=smax(d,-(p.y+.35f+.06f*gn(V(cosf(a)*3,sinf(a)*3,1),3)),.10f);
  float lat=acosf(cl(yy/(len(V(p.x,yy,p.z))+1e-4f),-1,1));float v=lat*4.9f;float best=0;  // overlapping scales in staggered rows
  for(int o=0;o<2;o++){float row=floorf(v)-o;float cnt=floorf(6+27*sinf(cl((row+.6f)/4.9f,.05f,1.57f)));float u=a/(2*PI)*cnt+.5f*((int)row&1)+.13f*(h01((int)row,1,2,3)-.5f);float cu=floorf(u);float fu=u-cu-.5f;float j=h01((int)cu,(int)row,4,5);float t=(v-row)*.62f; // 0 root .. 1 tip
    float w=.46f*(1-.75f*sq(t));float s=ss(w+.05f,w-.22f,fabsf(fu))*ss(-.05f,.35f,t)*ss(1.02f,.80f,t+.10f*j);best=mx(best,s*(.45f+.75f*t)*(.7f+.6f*j));}
  d-=.135f*best;*fr=best;return d*.85f;}
static float fringe(v3 p){float r=len2(p.x,p.z);if(p.y>.75f||p.y<-1.35f||r<1.2f)return mx(mx(p.y-.75f,-1.35f-p.y),1.2f-r)+.12f;float a=atan2f(p.z,p.x)/(2*PI);float d=9;
  static const float NS[3]={44,38,33};for(int l=0;l<3;l++){float u=a*NS[l]+l*.37f;for(int o=-1;o<2;o++){float c=floorf(u)+o;int ci=((int)c%(int)NS[l]+(int)NS[l])%(int)NS[l];float j=h01(ci,l,1,1),j2=h01(ci,l,2,1),j3=h01(ci,l,3,1);float an=(c+.5f+.5f*(j-.5f)-l*.37f)/NS[l]*2*PI;v3 q=ry(p,an);float x=q.x,z=q.z;
      float y0=-.18f+.21f*l;float L=.62f+.42f*j2-.10f*l;float curl=(j3-.5f)*.8f;v3 A=V(1.66f+.05f*l,y0,0),B=V(1.92f+.10f*l,y0-.30f*L,curl*.12f),C_=V(1.98f+.22f*(j-.3f)+.12f*l,y0-.72f*L,curl*.35f),D=V(1.86f+.40f*(j2-.4f)+.14f*l,y0-1.05f*L,curl*.62f);v3 s=V(x,q.y,z);float t;float k=sdCap(s,A,B,.085f,.060f,&t);k=mn(k,sdCap(s,B,C_,.060f,.042f,&t));k=mn(k,sdCap(s,C_,D,.042f,.018f,&t));d=mn(d,k);}}return d;}
static float nut(v3 p){float t=sat((p.y+2.15f)/2.6f);v3 q=V(p.x,p.y+.55f,p.z);float d=sdEll(q,V(1.46f,1.60f,1.46f));float tip=sdCap(p,V(0,-2.05f,0),V(0,-2.34f,0),.15f,.035f,0);return smin(d,tip,.14f);}
float map(v3 p){float bd=len(V(p.x,p.y*.95f,p.z))-2.55f;if(bd>.3f)return bd*.85f;float f;float c=capf(p,&f),n=nut(p),fr=fringe(p);if(mn(c,mn(n,fr))>.2f)return mn(c,mn(n,fr))*.75f;float a=atan2f(p.z,p.x);
  n+=.006f*gn(V(cosf(a)*9,p.y*.5f,sinf(a)*9),5)+.003f*gn(V(cosf(a)*26,p.y*.9f,sinf(a)*26),6)+.012f*gn(mul(p,1.1f),7);float ck=fabsf(a-1.15f+.07f*gn(V(1,p.y*2,1),8));n+=.05f*(1-ss(0,.018f,ck))*ss(-.6f,-1.0f,p.y)*ss(-2.1f,-1.7f,p.y);
  c+=.030f*gn(mul(p,4.5f),9)+.018f*gn(mul(p,11),10)+.008f*gn(mul(p,26),11);fr+=.010f*gn(mul(p,10),12);
  float st=smin(9,sdEll(sub(p,V(.05f,1.92f,.02f)),V(.24f,.20f,.24f)),.1f);c=smin(c,st+.03f*gn(mul(p,6),13),.10f);c=smin(c,fr,.06f);return mn(n,c)*.72f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){float f;float c=capf(p,&f),nu=nut(p),fr=fringe(p);float c1=curv(p,.025f),c2=curv(p,.10f);float a=atan2f(p.z,p.x);float m=fbm(mul(p,1.0f),4,30),m2=fbm(mul(p,4),4,31),m3=fbm(mul(p,13),3,32);
  if(nu<mn(c,fr)+.015f){v3 k=mixv(hex(0x7d5228),hex(0xa67a3f),sat(.5f+.6f*m-.25f*p.y*.3f));k=mul(k,1+.20f*gn(V(cosf(a)*13,p.y*.5f,sinf(a)*13),33)+.10f*gn(V(cosf(a)*34,p.y*.8f,sinf(a)*34),34));k=mixv(k,hex(0x5d6a2c),.30f*ss(-1.0f,-.4f,p.y));k=mixv(k,hex(0x3b2412),.75f*ss(-1.95f,-2.2f,p.y));k=mixv(k,hex(0xcdb88e),.30f*ss(.1f,.4f,m2)*ss(-1.7f,-2.0f,p.y));float ck=fabsf(a-1.15f+.07f*gn(V(1,p.y*2,1),8));k=mixv(k,hex(0x24150b),.8f*(1-ss(.004f,.02f,ck))*ss(-.6f,-1.0f,p.y)*ss(-2.1f,-1.7f,p.y));*rgb=mul(k,.6f+.4f*sat(ao*1.3f));*rough=cl(.33f+.12f*m2+.05f*m3,.22f,.8f);return;}
  v3 k=mixv(hex(0x8f7c62),hex(0x6d5840),ss(-.3f,.4f,m2));k=mixv(k,hex(0xb8a684),.55f*sat(c1*1.5f+.25f*f));k=mixv(k,hex(0x3c2c1c),.70f*sat(-c2*1.6f));if(fr<c){k=mixv(k,mixv(hex(0xa58c66),hex(0x7c5f3e),sat(.5f+m2)),.75f);k=mixv(k,hex(0x5a4028),.5f*ss(-.5f,-1.1f,p.y));}
  *rgb=mul(k,.50f+.50f*sat(ao*1.4f));*rough=.88f+.06f*m3;}
#include "fk_run.h"
