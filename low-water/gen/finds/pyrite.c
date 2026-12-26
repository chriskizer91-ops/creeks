#include "fk.h"
// Rusty pyrite lump: many grown-together cubes on a round heart; striped gold faces where the rust has rubbed off. cm.
#define NC 34
static v3 CC[NC];static float CR[NC][9],CS[NC];static int INI=0;
static void ini(){if(INI)return;for(int i=0;i<NC;i++){float z=1-2*(i+.5f)/NC,a=i*2.39996f;float r=sqrtf(1-z*z);v3 d=V(r*cosf(a),r*sinf(a),z);float s=.34f+.38f*powf(h01(i,1,2,3),1.6f);if(i%7==3)s=.70f;float R=1.42f-.42f*s+.12f*(h01(i,2,2,3)-.5f);CC[i]=V(d.x*R*1.18f,d.y*R*.98f,d.z*R*.92f);CS[i]=s;
   float x=6.28f*h01(i,3,1,1),y=6.28f*h01(i,4,1,1),w=6.28f*h01(i,5,1,1);v3 e[3]={V(1,0,0),V(0,1,0),V(0,0,1)};for(int k=0;k<3;k++){v3 q=rz(ry(rx(e[k],x),y),w);CR[i][k*3]=q.x;CR[i][k*3+1]=q.y;CR[i][k*3+2]=q.z;}}
  __sync_synchronize();INI=1;}
static float cubes(v3 p,int*wi,v3*loc,float*d2){float d=1e3f,s2=1e3f;for(int i=0;i<NC;i++){v3 q=sub(p,CC[i]);float b=len(q)-CS[i]*1.75f;if(b>s2)continue;const float*R=CR[i];v3 l=V(R[0]*q.x+R[1]*q.y+R[2]*q.z,R[3]*q.x+R[4]*q.y+R[5]*q.z,R[6]*q.x+R[7]*q.y+R[8]*q.z);float c=sdBox(l,V(CS[i],CS[i],CS[i]*(.85f+.3f*h01(i,9,1,1))),.022f);if(c<d){s2=d;d=c;*wi=i;*loc=l;}else if(c<s2)s2=c;}*d2=s2;return d;}
static float rustm(v3 p){return fbm(mul(p,.75f),4,30)+.10f*gn(mul(p,3),31)+.05f*gn(mul(p,9),32);}
float map(v3 p){ini();float bd=len(V(p.x/1.12f,p.y,p.z))-2.3f;if(bd>.3f)return bd*.85f;int w=0;v3 l=V(0,0,0);float d2;float c=cubes(p,&w,&l,&d2);float core=sdEll(p,V(1.62f,1.38f,1.30f))+.10f*gn(mul(p,1.3f),3)+.05f*gn(mul(p,4),4);float d=mn(c,core);if(d>.2f)return d*.8f;
  if(c<core){v3 a=V(fabsf(l.x),fabsf(l.y),fabsf(l.z));int ax=a.x>a.y?(a.x>a.z?0:2):(a.y>a.z?1:2);float u=ax==0?l.y:ax==1?l.z:l.x;float st=gn(V(u*17,w*3.3f+ax,1),5)+.5f*gn(V(u*41,w*3.3f+ax,2),6);c+=.0065f*st;c+=.02f*ss(.25f,.5f,gn(mul(p,2.3f),7))*gn(mul(p,9),8);}
  float ru=ss(-.14f,.20f,rustm(p));core+=.045f*gn(mul(p,6),9)+.02f*gn(mul(p,15),10);d=smin(c,core,.07f);
  d+=ru*(.030f*gn(mul(p,5),11)+.020f*gn(mul(p,12),12)+.010f*gn(mul(p,26),13))-.012f*ru;float v=vor(mul(p,5),1,14,0,0,0);d+=.04f*ru*(1-ss(.08f,.3f,v));return d*.75f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){ini();int w=0;v3 l=V(0,0,0);float d2;float c=cubes(p,&w,&l,&d2);float core=sdEll(p,V(1.62f,1.38f,1.30f))+.10f*gn(mul(p,1.3f),3)+.05f*gn(mul(p,4),4);float c1=curv(p,.03f),c2=curv(p,.12f);float m=fbm(mul(p,1.0f),4,20),m2=fbm(mul(p,3.6f),4,21),m3=fbm(mul(p,12),3,22);
  float ru=ss(-.19f,.05f,rustm(p)-.16f*c2-.06f*c1+.10f*ss(-.02f,.08f,c-core));
  v3 go=mixv(hex(0xb0924c),hex(0x927a45),sat(.5f+m2));go=mixv(go,hex(0xc9ad6a),.35f*sat(.5f+gn(V(l.x*17,l.y*17,l.z*3),23)));go=mixv(go,hex(0x8f7a4a),.4f*ss(0,.4f,m));go=mixv(go,hex(0x7a6a80),.18f*ss(.1f,.4f,fbm(mul(p,1.7f),2,24)));
  v3 rs=mixv(hex(0x6b3a1c),hex(0x94572a),sat(.5f+m2*1.3f));rs=mixv(rs,hex(0x3a2217),.6f*ss(-.02f,.4f,-m));rs=mixv(rs,hex(0xb9813f),.45f*ss(.1f,.45f,m3+.4f*m));rs=mixv(rs,hex(0xc2a24e),.35f*ss(.2f,.5f,fbm(mul(p,1.8f),3,25)));
  v3 k=mixv(go,rs,ru);k=mixv(k,hex(0x22150f),.65f*sat(-c1*2));k=mixv(k,hex(0xeacb80),.5f*sat(c1*1.5f)*(1-ru));*rgb=mul(k,.55f+.45f*sat(ao*1.4f));*rough=cl(mix(.24f+.06f*m3,.88f,ru),.15f,.95f);}
#include "fk_run.h"
