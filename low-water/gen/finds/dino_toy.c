#include "fk.h"
// Little green plastic long-neck, sun-faded on top, one scuffed side. Side view: head to the left (-X), up +Y. cm.
static float limb(v3 p,float x,float z,float dx,float r0,float r1){float t;float d=sdCap(p,V(x,.15f,z*.80f),V(x+dx*.5f,-.75f,z),r0,r0*.80f,&t);d=smin(d,sdCap(p,V(x+dx*.5f,-.75f,z),V(x+dx,-1.62f,z*1.05f),r1*1.05f,r1,&t),.14f);
  float f=sdEll(sub(p,V(x+dx-.07f,-1.72f,z*1.05f)),V(r1*1.32f,.17f,r1*1.18f));for(int i=-1;i<2;i++)f=smin(f,sdEll(sub(p,V(x+dx-.07f-r1*1.10f*cosf(i*.75f),-1.76f,z*1.05f+r1*1.0f*sinf(i*.75f))),V(.13f,.10f,.10f)),.05f);return smin(d,f,.10f);}
static float skin(v3 p,float*eye){float t;float d=sdEll(rz(sub(p,V(.25f,.35f,0)),.10f),V(1.42f,.92f,.82f));d=smin(d,sdEll(sub(p,V(-.75f,.35f,0)),V(.72f,.72f,.64f)),.35f);d=smin(d,sdEll(sub(p,V(1.15f,.30f,0)),V(.80f,.70f,.62f)),.35f);
  static const v3 N[5]={{-1.05f,.55f,0},{-1.85f,1.15f,0},{-2.30f,1.95f,0},{-2.42f,2.62f,0},{-2.62f,2.98f,0}};static const float NR[5]={.60f,.40f,.30f,.245f,.23f};float n=9;for(int i=0;i<4;i++)n=smin(n,sdCap(p,N[i],N[i+1],NR[i],NR[i+1],&t),.12f);d=smin(d,n,.30f);
  static const v3 T[5]={{1.35f,.35f,0},{2.15f,.05f,.03f},{2.85f,-.10f,.10f},{3.35f,.02f,.18f},{3.68f,.30f,.24f}};static const float TR[5]={.56f,.35f,.215f,.13f,.075f};float ta=9;for(int i=0;i<4;i++)ta=smin(ta,sdCap(p,T[i],T[i+1],TR[i],TR[i+1],&t),.10f);d=smin(d,ta,.28f);
  float h=sdEll(rz(sub(p,V(-2.86f,3.02f,0)),.30f),V(.44f,.265f,.245f));h=smin(h,sdEll(rz(sub(p,V(-3.18f,2.88f,0)),.35f),V(.26f,.165f,.185f)),.14f);d=smin(d,h,.12f);
  d=smin(d,limb(p,-.80f,.46f,-.28f,.40f,.27f),.16f);d=smin(d,limb(p,-.72f,-.46f,.20f,.40f,.27f),.16f);d=smin(d,limb(p,1.05f,.46f,.28f,.46f,.29f),.18f);d=smin(d,limb(p,1.12f,-.46f,-.26f,.46f,.29f),.18f);
  float mo=len2(p.y-(2.855f+.33f*(p.x+3.1f)*.95f)-.02f,0);d+=.030f*gauss(mo,.020f)*(p.x<-2.88f)*(p.x>-3.6f); // mouth
  v3 q=V(p.x,p.y,fabsf(p.z));float ey=len(sub(q,V(-2.94f,3.13f,.215f)));d-=.035f*gauss(ey,.055f);d+=.028f*gauss(ey-.085f,.020f);*eye=ey;d+=.03f*gauss(len(sub(q,V(-3.34f,2.96f,.10f))),.035f);return d;}
float map(v3 p){float bd=sdBox(p,V(3.95f,3.4f,1.05f),.3f);if(bd>.3f)return bd*.85f;float e;float d=skin(p,&e);if(d>.12f)return d*.8f;
  float f=ss(.0f,-.3f,d-.3f);(void)f;
  // moulded skin folds, softened by age
  d+=.016f*sinf(p.x*7+2.6f*gn(mul(p,1.3f),3))*gauss(p.y-.4f,.7f)*ss(-1.9f,-1.0f,p.x)*ss(2.2f,1.2f,p.x)*.6f;float nk=p.x*.55f+p.y*.85f;d+=.013f*sinf(nk*16+1.5f*gn(mul(p,2),4))*ss(-1.2f,-1.8f,p.x)*(p.y<2.75f);d+=.012f*sinf(p.x*14)*ss(1.7f,2.1f,p.x);
  float c=vor(mul(p,6.8f),.9f,5,0,0,0);d+=.0085f*(ss(.25f,.6f,c)-.5f)*(e>.15f);
  d-=.014f*gauss(p.z-.0f+.01f*sinf(p.x*3),.016f);   // mould seam down the middle
  // the scuffed side: gouges and flat rub on the flank facing us
  float sf=gauss(len2((p.x-.55f)/1.1f,(p.y-.45f)/.62f),1.0f)*ss(.3f,.7f,p.z);float g=gn(V(p.x*2.2f+p.y*1.6f,(p.y*.9f-p.x*.35f)*17,2),6);d+=.045f*sf*ss(.05f,.55f,g)+.012f*sf*gn(V(p.x*5,(p.y*.9f-p.x*.35f)*38,2),7);
  d+=.010f*gn(mul(p,2),8)+.0025f*gn(mul(p,22),9);float ck=len(sub(p,V(3.75f,.38f,.25f)));d=smax(d,-(ck-.10f+.03f*gn(mul(p,9),10)),.02f);
  float st=len2(p.x*.95f+.25f-(p.y+.55f)*.4f,0);d+=.018f*gauss(st,.012f)*ss(-.1f,-.35f,p.y)*(p.y>-.62f)*(p.z>0);return d*.78f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){float e;skin(p,&e);float c1=curv(p,.03f),c2=curv(p,.12f);float m=fbm(mul(p,.9f),4,30),m2=fbm(mul(p,3.5f),4,31),m3=fbm(mul(p,13),3,32);
  v3 k=mixv(hex(0x41733a),hex(0x4f8042),sat(.5f+m));float up=sat(n.y*.55f+.35f+.18f*m2+.10f*p.y*.5f);k=mixv(k,hex(0x9fa972),.78f*ss(.35f,1,up));k=mixv(k,hex(0x2c5a2b),.55f*sat(-c2*1.7f));k=mixv(k,hex(0xb0bf82),.35f*sat(c1*1.6f));
  float ro=.46f+.10f*ss(.3f,1,up)+.06f*m3;float sf=gauss(len2((p.x-.55f)/1.1f,(p.y-.45f)/.62f),1.0f)*ss(.3f,.7f,p.z);float g=gn(V(p.x*2.2f+p.y*1.6f,(p.y*.9f-p.x*.35f)*17,2),6);float g2=gn(V(p.x*5,(p.y*.9f-p.x*.35f)*38,2),7);
  k=mixv(k,hex(0xc3cf9f),sf*(.30f+.55f*ss(-.1f,.4f,g+.4f*g2)));ro=mix(ro,.78f,sf);
  k=mixv(k,hex(0x6a5a40),.65f*sat(-c1*2.3f)+.30f*ss(-1.25f,-1.75f,p.y+.2f*m2));k=mixv(k,hex(0x8a7a5a),.35f*ss(.12f,.4f,fbm(mul(p,1.4f),4,33))*sat(.6f-n.y));k=mixv(k,hex(0x1c2418),.85f*ss(.075f,.055f,e));ro=mix(ro,.3f,ss(.075f,.055f,e));
  *rgb=mul(k,.62f+.38f*sat(ao*1.4f));*rough=cl(ro,.25f,.9f);}
#include "fk_run.h"
