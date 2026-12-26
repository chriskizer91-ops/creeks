// Loose stone: chalk blocks and slabs, worn boulders, cobbles. Unit-ish shapes; the game scales them. Writes /tmp/w/rockK.{pos,idx}
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
static inline float cl(float v,float a,float b){return v<a?a:v>b?b:v;}
static inline float ss(float a,float b,float v){v=cl((v-a)/(b-a),0,1);return v*v*(3-2*v);}
static inline unsigned hs(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*1274126177u+z*2147483647u*7u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static inline float h1(int x,int y,int z){return (hs(x,y,z)&0xffffff)/16777215.f;}
#define L(a,b,t) ((a)+((b)-(a))*(t))
static float n3(float x,float y,float z){int i=floorf(x),j=floorf(y),k=floorf(z);x-=i;y-=j;z-=k;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);
 float a=L(L(h1(i,j,k),h1(i+1,j,k),x),L(h1(i,j+1,k),h1(i+1,j+1,k),x),y),b=L(L(h1(i,j,k+1),h1(i+1,j,k+1),x),L(h1(i,j+1,k+1),h1(i+1,j+1,k+1),x),y);return L(a,b,z)*2-1;}
static float fb(float x,float y,float z,int o){float a=1,s=0,t=0;for(int i=0;i<o;i++){s+=a*n3(x,y,z);t+=a;a*=.5f;x=x*2.03f+9;y=y*2.03f+3;z=z*2.03f+5;}return s/t;}
static int K;static float bx,by,bz,rd,pl[14][4];static int np;
static float sd(float x,float y,float z){float sx=x,sy=y,sz=z;float k=K*17.3f;
  if(K<5){ // broken blocks and slabs: a box cut by random joints, layered, corners worn
    float w=.07f*fb(x*1.6f+k,y*1.6f,z*1.6f,3);x+=w;z-=w;y+=.03f*n3(x*2+k,y,z*2);
    float lay=.05f*(ss(.42f,.5f,fabsf(fmodf((y+3)/.27f+K*.3f,1.f)-.5f)))+.03f*n3(k,floorf((y+3)/.27f)*3.1f,z*.7f);
    float qx=fabsf(x)-bx+lay+rd,qy=fabsf(y)-by+rd,qz=fabsf(z)-bz+lay+rd;float d=sqrtf(fmaxf(qx,0)*fmaxf(qx,0)+fmaxf(qy,0)*fmaxf(qy,0)+fmaxf(qz,0)*fmaxf(qz,0))+fminf(fmaxf(qx,fmaxf(qy,qz)),0)-rd;
    for(int i=0;i<np;i++){float p=x*pl[i][0]+y*pl[i][1]+z*pl[i][2]-pl[i][3];float h=cl(.5f+.5f*(p-d)/.05f,0,1);d=L(d,p,h)+.05f*h*(1-h);}
    d+=.035f*fb(sx*3.1f+k,sy*4.2f,sz*3.1f,4);float pit=n3(sx*9+k,sy*9,sz*9);d+=.03f*ss(.35f,.8f,pit);return d;}
  float r=sqrtf(x*x/(bx*bx)+y*y/(by*by)+z*z/(bz*bz));float m=fminf(bx,fminf(by,bz));float d=(r-1)*m*(r<1e-3f?1:r/ sqrtf(x*x/(bx*bx*bx*bx)+y*y/(by*by*by*by)+z*z/(bz*bz*bz*bz)+1e-9f)/m*1.f);
  d=(r-1)*r/sqrtf(x*x/(bx*bx*bx*bx)+y*y/(by*by*by*by)+z*z/(bz*bz*bz*bz)+1e-9f);
  float am=K<8?1:.45f;d+=am*.16f*fb(sx*1.3f+k,sy*1.3f,sz*1.3f,3);
  for(int i=0;i<np;i++){float p=x*pl[i][0]+y*pl[i][1]+z*pl[i][2]-pl[i][3];float s=K<8?.12f:.16f;float h=cl(.5f+.5f*(p-d)/s,0,1);d=L(d,p,h)+s*h*(1-h);}
  d+=am*(.03f*fb(sx*4+k,sy*4,sz*4,4)+.028f*ss(.4f,.85f,n3(sx*8+k,sy*8,sz*8)));return d;}
#define N 150
int main(){for(K=0;K<12;K++){srand(100+K*7);
   #define RR (rand()/(float)RAND_MAX)
   if(K<5){bx=.62f+.3f*RR;bz=.5f+.25f*RR;by=(K<3?.17f:.36f)+.1f*RR;rd=.05f;np=4;}else if(K<8){bx=.7f+.2f*RR;by=.5f+.12f*RR;bz=.6f+.2f*RR;np=5;}else if(K<10){bx=.8f;by=.42f+.1f*RR;bz=.62f;np=3;}else{bx=.85f;bz=.7f;by=.15f;np=2;}
   for(int i=0;i<np;i++){float a=RR*6.283f,e=K<5?(RR-.35f)*.5f:(RR-.3f)*1.4f;pl[i][0]=cosf(a)*cosf(e);pl[i][1]=sinf(e);pl[i][2]=sinf(a)*cosf(e);float sup=fabsf(pl[i][0])*bx+fabsf(pl[i][1])*by+fabsf(pl[i][2])*bz;pl[i][3]=sup*(K<5?.62f+.2f*RR:.62f+.2f*RR);}
   float ext=1.15f,h=2*ext/N;float*f=malloc(4*(N+1)*(N+1)*(N+1));for(int k=0;k<=N;k++)for(int j=0;j<=N;j++)for(int i=0;i<=N;i++)f[(k*(N+1)+j)*(N+1)+i]=sd(-ext+i*h,-ext+j*h,-ext+k*h);
   int*vi=malloc(4*N*N*N);memset(vi,-1,4*N*N*N);float*P=malloc(12*2000000);unsigned*I=malloc(4*12000000);unsigned nv=0,ni=0;
   #define F(i,j,k) f[((k)*(N+1)+(j))*(N+1)+(i)]
   #define V(i,j,k) vi[((k)*N+(j))*N+(i)]
   for(int k=0;k<N;k++)for(int j=0;j<N;j++)for(int i=0;i<N;i++){float v[8];int m=0;for(int c=0;c<8;c++){v[c]=F(i+(c&1),j+((c>>1)&1),k+(c>>2));m|=(v[c]<0)<<c;}if(!m||m==255)continue;static const int E[12][2]={{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}};float p[3]={0,0,0};int cn=0;
     for(int e=0;e<12;e++){int a=E[e][0],b=E[e][1];if(((m>>a)&1)==((m>>b)&1))continue;float t=v[a]/(v[a]-v[b]);p[0]+=(a&1)+((b&1)-(a&1))*t;p[1]+=((a>>1)&1)+(((b>>1)&1)-((a>>1)&1))*t;p[2]+=(a>>2)+((b>>2)-(a>>2))*t;cn++;}
     P[nv*3]=-ext+(i+p[0]/cn)*h;P[nv*3+1]=-ext+(j+p[1]/cn)*h;P[nv*3+2]=-ext+(k+p[2]/cn)*h;V(i,j,k)=nv++;}
   for(int k=1;k<N;k++)for(int j=1;j<N;j++)for(int i=1;i<N;i++){int s=F(i,j,k)<0;
     for(int ax=0;ax<3;ax++){int s1=F(i+(ax==0),j+(ax==1),k+(ax==2))<0;if(s==s1)continue;int q[4];if(ax==0){q[0]=V(i,j-1,k-1);q[1]=V(i,j,k-1);q[2]=V(i,j,k);q[3]=V(i,j-1,k);}else if(ax==1){q[0]=V(i-1,j,k-1);q[1]=V(i-1,j,k);q[2]=V(i,j,k);q[3]=V(i,j,k-1);}else{q[0]=V(i-1,j-1,k);q[1]=V(i,j-1,k);q[2]=V(i,j,k);q[3]=V(i-1,j,k);}
       if(!s){int t=q[1];q[1]=q[3];q[3]=t;}I[ni++]=q[0];I[ni++]=q[1];I[ni++]=q[2];I[ni++]=q[0];I[ni++]=q[2];I[ni++]=q[3];}}
   char n[64];sprintf(n,"/tmp/w/rock%d.pos",K);FILE*o=fopen(n,"wb");fwrite(P,12,nv,o);fclose(o);sprintf(n,"/tmp/w/rock%d.idx",K);o=fopen(n,"wb");fwrite(I,4,ni,o);fclose(o);printf("rock %d v %u t %u\n",K,nv,ni/3);free(f);free(vi);free(P);free(I);}
 return 0;}
