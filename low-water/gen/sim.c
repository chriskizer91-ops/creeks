// The creek itself: fills the pools to their lips, then runs water down the whole creek until it settles (shallow water, inertial form, Manning drag)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define NX 901
#define NZ 3751
#define W 451
#define D 1876
#define DX 0.2f
static float zb[W*D],h[W*D],qx[W*D],qz[W*D];static unsigned char act[W*D];static float A[NX*NZ],S[NX*NZ],N[NX*NZ];
static void rd(const char*n,float*a){char p[99];sprintf(p,"/tmp/w/%s.f32",n);FILE*f=fopen(p,"rb");if(!f||fread(a,4,NX*NZ,f)!=NX*NZ)exit(8);fclose(f);}
static void wr(const char*n,void*a){char p[99];sprintf(p,"/tmp/w/%s.f32",n);FILE*f=fopen(p,"wb");fwrite(a,4,W*D,f);fclose(f);}
typedef struct{float e;int i;}HN;static HN hp[W*D*2];static int hn=0;
static void push(float e,int i){int c=hn++;while(c&&hp[(c-1)/2].e>e){hp[c]=hp[(c-1)/2];c=(c-1)/2;}hp[c].e=e;hp[c].i=i;}
static HN pop(){HN r=hp[0],l=hp[--hn];int c=0;for(;;){int k=2*c+1;if(k>=hn)break;if(k+1<hn&&hp[k+1].e<hp[k].e)k++;if(hp[k].e>=l.e)break;hp[c]=hp[k];c=k;}hp[c]=l;return r;}
int main(int ac,char**av){float Q=ac>1?atof(av[1]):.16f;int T=ac>2?atoi(av[2]):900;rd("top",A);rd("s",S);rd("n",N);
  float si[W*D];
  static float sS[W*D];
  for(int j=0;j<D;j++)for(int i=0;i<W;i++){int a=j*2,b=i*2;float m=0;int c=0;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){int p=a+y,q=b+x;if(p<0||p>=NZ||q<0||q>=NX)continue;m+=A[p*NX+q];c++;}int k=j*W+i;zb[k]=m/c;sS[k]=S[a*NX+b];act[k]=fabsf(N[a*NX+b])<9.5f&&i>1&&j>1&&i<W-2&&j<D-2;}
  (void)si;
  // fill to spill level from the downstream end
  static float fil[W*D];static unsigned char dn[W*D];for(int k=0;k<W*D;k++)if(act[k]&&sS[k]<3.f){push(zb[k],k);dn[k]=1;}
  while(hn){HN t=pop();int k=t.i;fil[k]=t.e;static const int o[4]={1,-1,W,-W};for(int d=0;d<4;d++){int q=k+o[d];if(!act[q]||dn[q])continue;dn[q]=1;push(zb[q]>t.e?zb[q]:t.e,q);}}
  for(int k=0;k<W*D;k++)h[k]=act[k]&&dn[k]?fmaxf(0,fil[k]-zb[k])+.004f:0;
  if(ac>3){FILE*f=fopen("/tmp/w/w_h.f32","rb");if(fread(h,4,W*D,f)!=W*D)return 7;fclose(f);}
  int*L=malloc(4*W*D);int n=0;for(int k=0;k<W*D;k++)if(act[k])L[n++]=k;int ns=0;for(int m=0;m<n;m++)if(sS[L[m]]>428&&sS[L[m]]<431)ns++;
  float dt=.028f,g=9.81f,man=.045f;int steps=T/dt;printf("active %d inflow cells %d steps %d\n",n,ns,steps);
  for(int t=0;t<steps;t++){float add=Q*dt/(ns*DX*DX);
    for(int m=0;m<n;m++){int k=L[m];for(int d=0;d<2;d++){int q=k+(d?W:1);float*F=d?qz:qx;if(!act[q]){F[k]=0;continue;}float e0=zb[k]+h[k],e1=zb[q]+h[q],hf=fmaxf(e0,e1)-fmaxf(zb[k],zb[q]);if(hf<.0015f){F[k]=0;continue;}
        float o=F[k],nb=.90f*o+.05f*(F[k-(d?W:1)]+F[q]);float u=(nb-g*hf*dt*(e1-e0)/DX)/(1+g*dt*man*man*fabsf(o)/(hf*hf*cbrtf(hf)));float lim=hf*2.6f;F[k]=u>lim?lim:u<-lim?-lim:u;}}
    for(int m=0;m<n;m++){int k=L[m];float out=fmaxf(0,qx[k])+fmaxf(0,-qx[k-1])+fmaxf(0,qz[k])+fmaxf(0,-qz[k-W]);float mx=h[k]*DX/dt;if(out>mx&&out>0){float r=mx/out*.98f;if(qx[k]>0)qx[k]*=r;if(qx[k-1]<0)qx[k-1]*=r;if(qz[k]>0)qz[k]*=r;if(qz[k-W]<0)qz[k-W]*=r;}}
    double vol=0,o2=0;for(int m=0;m<n;m++){int k=L[m];h[k]+=dt/DX*(qx[k-1]-qx[k]+qz[k-W]-qz[k]);if(h[k]<0)h[k]=0;float s=sS[k];if(s>428&&s<431)h[k]+=add;if(s<2.2f){o2+=h[k]*.02*DX*DX;h[k]*=.98f;}vol+=h[k]*DX*DX;}
    if(t%(steps/8)==0)printf("t %.0f vol %.1f out %.3f m3/s\n",t*dt,vol,o2/dt);}
  static float eta[W*D],u[W*D],v[W*D];for(int k=W+1;k<W*D-W-1;k++){eta[k]=zb[k]+h[k];float hh=fmaxf(h[k],.02f);u[k]=.5f*(qx[k]+qx[k-1])/hh;v[k]=.5f*(qz[k]+qz[k-W])/hh;}
  wr("w_h",h);wr("w_eta",eta);wr("w_u",u);wr("w_v",v);wr("w_zb",zb);return 0;}
