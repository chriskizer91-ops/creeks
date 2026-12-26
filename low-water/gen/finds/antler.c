#include "fk.h"
// White-tail shed, one side, four points: brow tine, two uprights, and the beam tip. Lies in XY, base at left. cm.
static const v3 BM[8]={{-14.6f,-6.2f,.4f},{-13.0f,-5.2f,.9f},{-9.6f,-4.4f,1.5f},{-4.8f,-4.2f,1.3f},{.6f,-3.5f,.6f},{6.0f,-1.6f,-.1f},{10.8f,1.6f,-.6f},{14.6f,5.9f,-.8f}};
static const float BR[8]={1.55f,1.28f,1.16f,1.12f,1.02f,.82f,.55f,.13f};
typedef struct{int n;v3 p[5];float r[5];}Tn;
static const Tn TI[3]={{4,{{-12.0f,-5.0f,1.1f},{-11.2f,-2.4f,1.0f},{-11.3f,.2f,.7f},{-11.9f,2.1f,.3f}},{.82f,.62f,.42f,.10f}},{5,{{-5.6f,-4.2f,1.3f},{-4.5f,-1.0f,1.3f},{-4.3f,3.0f,1.0f},{-4.9f,6.6f,.5f},{-5.9f,9.2f,.0f}},{1.05f,.80f,.64f,.44f,.10f}},{5,{{3.4f,-2.8f,.3f},{4.8f,.2f,.5f},{5.4f,3.4f,.5f},{5.2f,6.2f,.3f},{4.6f,8.2f,.0f}},{.90f,.68f,.52f,.35f,.09f}}};
static float chain(v3 p,const v3*P,const float*R_,int n,float*u,v3*ax){float d=1e3f;for(int i=0;i<n-1;i++){for(int h=0;h<3;h++){ // smooth the polyline with a spline, 3 pieces each
    float K0[4],K1[4];static __thread float tab[40];(void)tab;float a=h/3.f,b=(h+1)/3.f;float k[8*4];for(int j=0;j<n;j++){k[j*4]=P[j].x;k[j*4+1]=P[j].y;k[j*4+2]=P[j].z;k[j*4+3]=R_[j];}
    crom(k,n,4,i+a,K0);crom(k,n,4,i+b,K1);v3 A=V(K0[0],K0[1],K0[2]),B=V(K1[0],K1[1],K1[2]);float t;float c=sdCap(p,A,B,mx(K0[3],.05f),mx(K1[3],.05f),&t);if(c<d){d=c;*u=i+a+t/3;*ax=norm(sub(B,A));}}}return d;}
static float shp(v3 p,int*w,float*u,v3*ax,float*tipd){float d=9,uu;v3 a=V(1,0,0);*w=0;*u=0;
  // quick bounds per branch
  float b0=1e3f;d=chain(p,BM,BR,8,u,ax);*tipd=(7-*u)*4.6f;for(int i=0;i<3;i++){float by=len(sub(p,V(TI[i].p[1].x*.5f+TI[i].p[TI[i].n-1].x*.5f,TI[i].p[1].y*.5f+TI[i].p[TI[i].n-1].y*.5f,.6f)))-(i?7.0f:4.4f);if(by>d+1.f)continue;float q=chain(p,TI[i].p,TI[i].r,TI[i].n,&uu,&a);if(q<d){*w=i+1;*u=uu;*ax=a;*tipd=(TI[i].n-1-uu)*3.3f;}d=smin(d,q,.85f);}(void)b0;return d;}
static void frame(v3 p,int w,float u,v3*ax,float*s1,float*s2,float*al){int n=w?TI[w-1].n:8;const v3*P=w?TI[w-1].p:BM;float k[24],a[3],b[3],c[3];for(int j=0;j<n;j++){k[j*3]=P[j].x;k[j*3+1]=P[j].y;k[j*3+2]=P[j].z;}
  crom(k,n,3,u,c);crom(k,n,3,u-.35f,a);crom(k,n,3,u+.35f,b);*ax=norm(V(b[0]-a[0],b[1]-a[1],b[2]-a[2]));v3 q=sub(p,V(c[0],c[1],c[2]));v3 e1=norm(cross(*ax,V(.1f,.2f,1))),e2=cross(*ax,e1);*s1=dot(q,e1)+w*7.3f;*s2=dot(q,e2)+w*3.1f;*al=u*(w?3.3f:4.6f)+w*11.f;}
float map(v3 p){float bd=sdBox(p,V(16.6f,9.6f,2.9f),.5f);if(bd>.6f)return bd*.9f;int w;float u,td;v3 ax;float d=shp(p,&w,&u,&ax,&td);
  v3 c0=BM[0];v3 dir=norm(sub(BM[1],BM[0]));v3 q=sub(p,mad(c0,dir,.35f));float h=dot(q,dir);v3 rad=sub(q,mul(dir,h));float rr=len(rad);
  float bur=len2(mx(rr-1.75f,0),h)-.34f;bur=mn(bur,mx(rr-1.8f,fabsf(h)-.30f));{float kn=vor(mul(p,1.45f),.9f,2,0,0,0);bur-=.34f*ss(.55f,.15f,kn)*ss(1.1f,1.6f,rr);}d=smin(d,bur,.30f);
  float sea=-(h+.62f+.10f*sq(rr)*.6f*0-.30f*ss(1.5f,.2f,rr)*-1*.6f);d=smax(d,sea,.16f);   // the gently domed place where it let go of the skull
  if(d>.4f)return d*.7f;float bs=ss(9,1.5f,len(sub(p,BM[0]))*.75f);float sm=ss(.8f,5.5f,td); // smooth polished tips
  float al,s1,s2;frame(p,w,u,&ax,&s1,&s2,&al);
  d+=sm*(.075f*gn(V(s1*1.9f,s2*1.9f,al*.22f),3)+.050f*gn(V(s1*4.2f,s2*4.2f,al*.40f),4)+.022f*gn(V(s1*9,s2*9,al*.9f),5));
  float pv=vor(V(p.x*2.7f,p.y*2.7f,p.z*2.7f),1,6,0,0,0);d-=bs*.16f*ss(.48f,.10f,pv)*(.4f+.6f*ss(-.2f,.3f,gn(mul(p,.7f),7)));   // pearling near the base
  if(h<-.35f&&rr<1.5f){float v=vor(mul(p,4.5f),1,8,0,0,0);d+=.05f*(1-ss(.1f,.45f,v));}
  float cr=fabsf(gn(V(s1*.9f,s2*.9f,al*.07f+2),9));d+=.055f*(1-ss(0,.028f,cr))*ss(-.1f,.3f,gn(mul(p,.25f),10))*sm;
  // mouse tooth marks on the second tine
  float gz=len(sub(p,V(-4.0f,1.6f,1.75f)));float gg=(p.y*.95f+.2f*p.x)*7.f+.8f*gn(mul(p,1.3f),13);d+=ss(1.3f,.5f,gz)*(.06f+.030f*sinf(gg*2*PI*.5f+1.5f*gn(mul(p,2),11)));
  d+=.012f*gn(mul(p,6),12);return d*.66f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){int w;float u,td;v3 ax;shp(p,&w,&u,&ax,&td);float c1=curv(p,.05f),c2=curv(p,.2f);float m=fbm(mul(p,.25f),4,30),m2=fbm(mul(p,1.1f),4,31),m3=fbm(mul(p,5),3,32);float sm=ss(.6f,6.5f,td+1.5f*m2);float bs=ss(12,2,len(sub(p,BM[0])));
  float al,s1,s2;frame(p,w,u,&ax,&s1,&s2,&al);float g=gn(V(s1*4.2f,s2*4.2f,al*.40f),4);
  v3 k=mixv(hex(0xa88d64),hex(0x7f6442),ss(-.35f,.45f,m2+.3f*m));k=mixv(k,hex(0x59402a),.60f*bs*sat(.75f+m2));k=mixv(hex(0xd9cbaa),k,sm);k=mul(k,1+.16f*g*sm);k=mixv(k,hex(0xd6c4a0),.50f*sat(c2*1.6f+.4f*c1)*sat(.6f+m2));k=mixv(k,hex(0x3f2d1c),.70f*sat(-c1*1.9f)*sm);k=mixv(k,hex(0xb8b3a2),.38f*ss(.05f,.4f,-m+.3f*n.z*.5f));k=mixv(k,hex(0x73794c),.32f*ss(.14f,.4f,fbm(mul(p,.6f),4,33))*ss(.3f,-.5f,n.y)); // bleach above, algae below
  float ro=mix(.30f,.66f,sm)+.08f*m3;float gz=len(sub(p,V(-4.0f,1.6f,1.75f)));float q=ss(1.3f,.6f,gz)*(p.z>.8f);k=mixv(k,hex(0xd3c39c),.5f*q);
  v3 dir=norm(sub(BM[1],BM[0]));v3 qq=sub(p,mad(BM[0],dir,.35f));float h=dot(qq,dir);if(h<-.30f){k=mixv(k,hex(0xcbb890),.7f);ro=.8f;}
  *rgb=mul(k,.55f+.45f*sat(ao*1.35f));*rough=cl(ro,.24f,.92f);}
#include "fk_run.h"
