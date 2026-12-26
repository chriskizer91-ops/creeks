// Clouds lit by the low sun (marched through, 2048x512, looking all the way round), light patterns for creek beds, ripples, foam
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
typedef float F;static inline F cl(F v,F a,F b){return v<a?a:v>b?b:v;}static inline F ss(F a,F b,F v){v=cl((v-a)/(b-a),0,1);return v*v*(3-2*v);}static inline F mx(F a,F b,F t){return a+(b-a)*t;}
static inline unsigned hs(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*1274126177u+z*2147483647u*7u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static inline F h1(int x,int y,int z){return (hs(x,y,z)&0xffffff)/16777215.f;}
static F n3(F x,F y,F z){int i=floorf(x),j=floorf(y),k=floorf(z);x-=i;y-=j;z-=k;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);
 F a=mx(mx(h1(i,j,k),h1(i+1,j,k),x),mx(h1(i,j+1,k),h1(i+1,j+1,k),x),y),b=mx(mx(h1(i,j,k+1),h1(i+1,j,k+1),x),mx(h1(i,j+1,k+1),h1(i+1,j+1,k+1),x),y);return mx(a,b,z);}
static F fb(F x,F y,F z,int o){F a=.5,s=0,t=0;for(int i=0;i<o;i++){F n=n3(x,y,z);s+=a*n;t+=a;a*=.52f;x=x*2.07f+9;y=y*2.07f+3;z=z*2.07f+5;}return s/t;}
static F bil(F x,F y,F z,int o){F a=.5,s=0,t=0;for(int i=0;i<o;i++){s+=a*(1-fabsf(n3(x,y,z)*2-1));t+=a;a*=.5f;x=x*2.1f+9;y=y*2.1f+3;z=z*2.1f+5;}return s/t;}
#define B0 1.0f
#define B1 2.5f
static F dens(F x,F y,F z,int o){if(y<B0||y>B1)return 0;F cov=fb(x*.23f+4,1.7f,z*.23f+2,4);F h=(y-B0)/(B1-B0);F top=ss(.545f,.72f,cov);if(top<=.001f)return 0;F prof=ss(0,.07f,h)*(1-ss(top*.55f,top*1.05f+.03f,h));if(prof<=0)return 0;F d=bil(x*1.3f,y*1.5f,z*1.3f,o)*.62f+fb(x*2.2f,y*2.2f,z*2.2f,o>3?3:2)*.38f;F e=d-(1-prof)*.9f-.36f+.25f*(top-.5f);return e>0?cl(e*7,0,1.6f):0;}
static unsigned char O[1024*2048*3];
static void raw(const char*n,void*p,size_t s){char q[99];sprintf(q,"/tmp/w/%s.raw",n);FILE*f=fopen(q,"wb");fwrite(p,1,s,f);fclose(f);printf("%s\n",n);}
int main(int c,char**v){
 if(c<2||!strcmp(v[1],"sky")){int W=2048,H=512;F S[3]={-.66f,.66f,-.42f};F l=sqrtf(S[0]*S[0]+S[1]*S[1]+S[2]*S[2]);for(int i=0;i<3;i++)S[i]/=l;
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<H;j++)for(int i=0;i<W;i++){F az=(i+.5f)/W*6.2831853f,e=(1-(j+.5f)/H);e=e*e*1.45f+.012f;F d[3]={sinf(az)*cosf(e),sinf(e),-cosf(az)*cosf(e)};F t0=B0/d[1],t1=B1/d[1];if(t0>26){O[(j*W+i)*3]=O[(j*W+i)*3+1]=O[(j*W+i)*3+2]=0;continue;}if(t1-t0>9)t1=t0+9;
    int N=56;F dt=(t1-t0)/N,T=1,L=0,A=0,jt=h1(i,j,5);F ca=d[0]*S[0]+d[1]*S[1]+d[2]*S[2];F ph=.75f*(1-.72f*.72f)/powf(1+.72f*.72f-1.44f*ca,1.5f)*.34f+.62f;
    for(int k=0;k<N&&T>.01f;k++){F t=t0+(k+jt)*dt,x=d[0]*t,y=d[1]*t,z=d[2]*t+3;F q=dens(x,y,z,4);if(q<=0)continue;F tau=0;static const F st[5]={.05f,.12f,.25f,.5f,.9f};F pv=0;for(int m=0;m<5;m++){tau+=dens(x+S[0]*st[m],y+S[1]*st[m],z+S[2]*st[m],m<2?3:2)*(st[m]-pv);pv=st[m];}
      F sh=expf(-tau*7.5f)*.78f+expf(-tau*1.6f)*.22f;F pw=1-expf(-q*4.5f)*.55f;F a=1-expf(-q*dt*13);L+=T*a*sh*pw*ph*1.15f;A+=T*a*(.42f+.58f*ss(B0,B0+.9f,y));T*=1-a;}
    F f=ss(26,13,t0);F al=(1-T)*f;unsigned char*o=O+(j*W+i)*3;F iv=al>1e-3f?1/(1-T+1e-4f):0;o[0]=cl(L*iv*.62f,0,1)*255;o[1]=cl(A*iv,0,1)*255;o[2]=cl(al,0,1)*255;}
  raw("sky",O,2048*512*3);}
 if(c<2||!strcmp(v[1],"water")){enum{Z=512};static F h[Z][Z],nx[Z][Z],ny[Z][Z];srand(3);
  // ripples
  memset(h,0,sizeof h);for(int w=0;w<240;w++){F k=2.5f*powf(24.f,rand()/(F)RAND_MAX),a=rand()/(F)RAND_MAX*6.2832f;int kx=roundf(k*cosf(a)),ky=roundf(k*sinf(a));if(!kx&&!ky)continue;F kk=sqrtf(kx*kx+ky*ky),am=powf(kk,-1.55f),p=rand()/(F)RAND_MAX*6.2832f;for(int y=0;y<Z;y++)for(int x=0;x<Z;x++)h[y][x]+=am*sinf((kx*x+ky*y)*6.2831853f/Z+p);}
  F sd=0;for(int y=0;y<Z;y++)for(int x=0;x<Z;x++){nx[y][x]=(h[y][(x+1)&511]-h[y][(x-1)&511]);ny[y][x]=(h[(y+1)&511][x]-h[(y-1)&511][x]);sd+=nx[y][x]*nx[y][x];}sd=sqrtf(sd/(Z*Z));static unsigned char R[Z*Z*3];for(int y=0;y<Z;y++)for(int x=0;x<Z;x++){R[(y*Z+x)*3]=cl(nx[y][x]/sd*.16f+.5f,0,1)*255;R[(y*Z+x)*3+1]=cl(ny[y][x]/sd*.16f+.5f,0,1)*255;}
  // light through ripples: rays bent and gathered
  static F g[Z][Z],pic[Z][Z];memset(h,0,sizeof h);for(int w=0;w<70;w++){F k=2.f*powf(5.5f,rand()/(F)RAND_MAX),a=rand()/(F)RAND_MAX*6.2832f;int kx=roundf(k*cosf(a)),ky=roundf(k*sinf(a));if(!kx&&!ky)continue;F kk=sqrtf(kx*kx+ky*ky),am=powf(kk,-1.7f),p=rand()/(F)RAND_MAX*6.2832f;for(int y=0;y<Z;y++)for(int x=0;x<Z;x++)h[y][x]+=am*sinf((kx*x+ky*y)*6.2831853f/Z+p);}
  sd=0;for(int y=0;y<Z;y++)for(int x=0;x<Z;x++){F q=h[y][(x+1)&511]-h[y][(x-1)&511];sd+=q*q;}sd=sqrtf(sd/(Z*Z));memset(pic,0,sizeof pic);for(int y=0;y<Z*6;y++)for(int x=0;x<Z*6;x++){F X=x/6.f,Y=y/6.f;int i=X,j=Y;F fx=X-i,fy=Y-j;
    #define GX(a,b) (h[(b)&511][((a)+1)&511]-h[(b)&511][((a)-1)&511])
    #define GY(a,b) (h[((b)+1)&511][(a)&511]-h[((b)-1)&511][(a)&511])
    F gx=mx(mx(GX(i,j),GX(i+1,j),fx),mx(GX(i,j+1),GX(i+1,j+1),fx),fy)/sd,gy=mx(mx(GY(i,j),GY(i+1,j),fx),mx(GY(i,j+1),GY(i+1,j+1),fx),fy)/sd;F px=X-gx*17+Z*4,py=Y-gy*17+Z*4;int a=px,b=py;F u=px-a,w=py-b;a&=511;b&=511;pic[b][a]+=(1-u)*(1-w);pic[b][(a+1)&511]+=u*(1-w);pic[(b+1)&511][a]+=(1-u)*w;pic[(b+1)&511][(a+1)&511]+=u*w;}
  for(int y=0;y<Z;y++)for(int x=0;x<Z;x++){F q=pic[y][x]/36;q=q/(1+q*.16f);R[(y*Z+x)*3+2]=cl(q*.26f,0,1)*255;}
  raw("water",R,sizeof R);
  // foam: bubbles of many sizes
  static unsigned char Q[Z*Z];for(int y=0;y<Z;y++)for(int x=0;x<Z;x++){F s=0;for(int o=0;o<4;o++){int P=10<<o;F X=x/(F)Z*P,Y=y/(F)Z*P;int i=X,j=Y;F d1=9,d2=9;for(int q=-1;q<=1;q++)for(int p=-1;p<=1;p++){int a=(i+p+P)%P,b=(j+q+P)%P;F dx=i+p+h1(a,b,o*7)-X,dy=j+q+h1(a,b,o*7+1)-Y,d=sqrtf(dx*dx+dy*dy);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}F r=1-ss(0,.30f,d2-d1);s=fmaxf(s,r*(1-.12f*o));}F f=0,am=1,t=0;int P=5;for(int o=0;o<4;o++){F X=x/(F)Z*P,Y=y/(F)Z*P;int i=X,j=Y;F u=X-i,w=Y-j;u=u*u*(3-2*u);w=w*w*(3-2*w);f+=am*mx(mx(h1(i%P,j%P,90+o),h1((i+1)%P,j%P,90+o),u),mx(h1(i%P,(j+1)%P,90+o),h1((i+1)%P,(j+1)%P,90+o),u),w);t+=am;am*=.55f;P*=2;}Q[y*Z+x]=cl(.55f*f/t+.45f*s*(.4f+f/t),0,1)*255;}raw("foam",Q,sizeof Q);}
 return 0;}
