// How much sky each point of land and stone can see (64 rays), with the tree crowns counted as thin cloud. ao land | ao rocks
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define NX 901
#define NZ 3751
static float T[NX*NZ],CE[NX*NZ],HH[NX*NZ];typedef struct{float x,y,z,rx,ry,k;}Cr;static Cr cr[2000];static int nc=0;static int*cell[60][240];static int cn[60][240];
static float hsky(float x,float y,float z,const float*n,int R,const Cr*cr,int nc){float s=0,w=0;float up[3]={fabsf(n[1])<.9f?0:1,fabsf(n[1])<.9f?1:0,0};float a[3]={n[1]*up[2]-n[2]*up[1],n[2]*up[0]-n[0]*up[2],n[0]*up[1]-n[1]*up[0]};float l=sqrtf(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);a[0]/=l;a[1]/=l;a[2]/=l;float b[3]={n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]};
  for(int i=0;i<R;i++){float u=(i+.5f)/R,ph=i*2.399963f+x*31+z*17,r=sqrtf(u),c=sqrtf(1-u);float d[3];for(int k=0;k<3;k++)d[k]=a[k]*r*cosf(ph)+b[k]*r*sinf(ph)+n[k]*c;w+=1;if(d[1]<-.02f){s+=.12f;continue;}
    float t=.12f,px=x+n[0]*.06f,py=y+n[1]*.06f,pz=z+n[2]*.06f;int hit=0;while(t<26){float qx=px+d[0]*t,qy=py+d[1]*t,qz=pz+d[2]*t;if(qy>19)break;int i2=(qx+46)*10,j2=(qz+348)*10;if(i2<0||j2<0||i2>=NX||j2>=NZ)break;int id=j2*NX+i2;if(qy<T[id]-.02f||(qy>CE[id]&&qy<HH[id])){hit=1;break;}t+=.05f+t*.11f;}
    if(hit){s+=.10f;continue;}
    float tr=1;if(nc){float gx=px,gz=pz;(void)gx;(void)gz;for(int q=0;q<nc;q++){const Cr*e=cr+q;float ox=px-e->x,oz=pz-e->z;float sx=ox/e->rx,sy=(py-e->y)/e->ry,sz=oz/e->rx,dx=d[0]/e->rx,dy=d[1]/e->ry,dz=d[2]/e->rx;float A=dx*dx+dy*dy+dz*dz,B=sx*dx+sy*dy+sz*dz,Cc=sx*sx+sy*sy+sz*sz-1,D=B*B-A*Cc;if(D<=0)continue;D=sqrtf(D);float t0=(-B-D)/A,t1=(-B+D)/A;if(t1<0)continue;if(t0<0)t0=0;tr*=expf(-(t1-t0)*e->k);if(tr<.05f)break;}}
    s+=.06f+.94f*tr;}
  return s/w;}
int main(int c,char**v){FILE*f=fopen("/tmp/w/top.f32","rb");if(fread(T,4,NX*NZ,f)!=NX*NZ)return 3;fclose(f);f=fopen("/tmp/w/ceil.f32","rb");if(fread(CE,4,NX*NZ,f)!=NX*NZ)return 3;fclose(f);f=fopen("/tmp/w/H.f32","rb");if(fread(HH,4,NX*NZ,f)!=NX*NZ)return 3;fclose(f);f=fopen("/tmp/w/crowns.f32","rb");if(f){nc=fread(cr,sizeof(Cr),2000,f);fclose(f);}
  if(!strcmp(v[1],"land")){f=fopen("/tmp/w/mesh.pos","rb");fseek(f,0,SEEK_END);long n=ftell(f)/12;rewind(f);float*P=malloc(n*12),*N=malloc(n*12);if(fread(P,12,n,f)!=(size_t)n)return 4;fclose(f);f=fopen("/tmp/w/mesh.nrm","rb");if(fread(N,12,n,f)!=(size_t)n)return 4;fclose(f);unsigned char*o=malloc(n);
    #pragma omp parallel for schedule(dynamic,8)
    for(long b=0;b<n;b+=2048){long e=b+2048<n?b+2048:n;float x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(long i=b;i<e;i++){float x=P[i*3],z=P[i*3+2];if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z;}Cr*L=malloc(sizeof(Cr)*(nc+1));int m=0;for(int k=0;k<nc;k++){float dx=fmaxf(0,fmaxf(x0-cr[k].x,cr[k].x-x1)),dz=fmaxf(0,fmaxf(z0-cr[k].z,cr[k].z-z1));if(dx*dx+dz*dz<18*18)L[m++]=cr[k];}
      for(long i=b;i<e;i++){float a=hsky(P[i*3],P[i*3+1],P[i*3+2],N+i*3,40,L,m);o[i]=a>1?255:a*255;}free(L);}
    f=fopen("/tmp/w/mesh.ao","wb");fwrite(o,1,n,f);fclose(f);printf("land %ld crowns %d\n",n,nc);}
  return 0;}
