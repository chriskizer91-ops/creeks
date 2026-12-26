// packer.c - packs flat pieces tightly into a square: bitmaps, many turns, biggest first, lowest free place
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
#define G 512
#define WD 8
typedef struct{int w,h;uint64_t*b;int area;float ox,oy;}M;
static void setbit(uint64_t*r,int x){r[x>>6]|=1ull<<(x&63);}
static M raster(const float*uv,int nt,float s,float c,float sn,int mar){M m;float x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(int i=0;i<nt*3;i++){float x=(uv[2*i]*c-uv[2*i+1]*sn)*s,y=(uv[2*i]*sn+uv[2*i+1]*c)*s;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  int w=(int)ceilf(x1-x0)+2*mar+1,h=(int)ceilf(y1-y0)+2*mar+1;m.w=w;m.h=h;m.ox=x0-mar;m.oy=y0-mar;m.b=0;m.area=0;if(w>G||h>G)return m;uint8_t*t=calloc(w*h,1);
  for(int f=0;f<nt;f++){float p[6];for(int k=0;k<3;k++){float u=uv[6*f+2*k],v=uv[6*f+2*k+1];p[2*k]=(u*c-v*sn)*s-m.ox;p[2*k+1]=(u*sn+v*c)*s-m.oy;}
    float a0=fminf(p[0],fminf(p[2],p[4])),a1=fmaxf(p[0],fmaxf(p[2],p[4])),b0=fminf(p[1],fminf(p[3],p[5])),b1=fmaxf(p[1],fmaxf(p[3],p[5]));
    float A=(p[2]-p[0])*(p[5]-p[1])-(p[4]-p[0])*(p[3]-p[1]);float sg=A<0?-1:1;
    for(int y=(int)b0;y<=(int)b1&&y<h;y++)for(int x=(int)a0;x<=(int)a1&&x<w;x++){ // conservative: cell square touches the triangle
      int ok=1;for(int k=0;k<3&&ok;k++){int q=(k+1)%3;float ex=p[2*q]-p[2*k],ey=p[2*q+1]-p[2*k+1];float e=sg*(ex*(y+.5f-p[2*k+1])-ey*(x+.5f-p[2*k]));if(e<-.5f*(fabsf(ex)+fabsf(ey))-1e-4f)ok=0;}
      if(ok)t[y*w+x]=1;}}
  for(int it=0;it<mar;it++){uint8_t*q=malloc(w*h);memcpy(q,t,w*h);for(int y=0;y<h;y++)for(int x=0;x<w;x++)if(!t[y*w+x]){int v=0;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){int X=x+i,Y=y+j;if(X>=0&&Y>=0&&X<w&&Y<h)v|=t[Y*w+X];}q[y*w+x]=v;}free(t);t=q;}
  m.b=calloc((size_t)h*WD,8);for(int y=0;y<h;y++)for(int x=0;x<w;x++)if(t[y*w+x]){setbit(m.b+y*WD,x);m.area++;}free(t);return m;}
static inline void shr(const uint64_t*a,int k,uint64_t*o){int q=k>>6,r=k&63;for(int i=0;i<WD;i++){uint64_t v=i+q<WD?a[i+q]>>r:0;if(r&&i+q+1<WD)v|=a[i+q+1]<<(64-r);o[i]=v;}}
// conflict bits for row occ against one mask row: C[x]=any_k mask[k]&occ[x+k]; uses runs
static int place(const uint64_t*occ,const M*m,int ylim,int*px,int*py){int nr=0;static int R[G*64][3];for(int y=0;y<m->h;y++){int x=0;while(x<m->w){while(x<m->w&&!((m->b[y*WD+(x>>6)]>>(x&63))&1))x++;if(x>=m->w)break;int a=x;while(x<m->w&&((m->b[y*WD+(x>>6)]>>(x&63))&1))x++;if(nr<G*64){R[nr][0]=y;R[nr][1]=a;R[nr][2]=x-a;nr++;}}}
  uint64_t lim[WD];memset(lim,0,sizeof lim);for(int x=0;x<=G-m->w;x++)setbit(lim,x);
  for(int Y=0;Y<=G-m->h&&Y<ylim;Y++){uint64_t C[WD];memset(C,0,sizeof C);int full=0;
    for(int i=0;i<nr&&!full;i++){const uint64_t*o=occ+(size_t)(Y+R[i][0])*WD;uint64_t any=0;for(int k=0;k<WD;k++)any|=o[k];if(!any)continue;uint64_t A[WD],T[WD];memcpy(A,o,sizeof A);int n=R[i][2],have=1;while(have<n){int st=have<n-have?have:n-have;shr(A,st,T);for(int k=0;k<WD;k++)A[k]|=T[k];have+=st;}
      shr(A,R[i][1],T);uint64_t fr=0;for(int k=0;k<WD;k++){C[k]|=T[k];fr|=lim[k]&~C[k];}if(!fr)full=1;}
    if(!full)for(int k=0;k<WD;k++){uint64_t f=lim[k]&~C[k];if(f){*px=k*64+__builtin_ctzll(f);*py=Y;return 1;}}}
  return 0;}
// uv: triangles soup per island (start[i]..start[i+1] triangles). result per island: angle, tx, ty ; returns 1 when all fit at scale s (cells per unit)
int pack(const float*uv,const int*start,int n,float s,int mar,int nrot,float*res,int mode){uint64_t*occ=calloc((size_t)G*WD,8);int*ord=malloc(n*4);float*ar=malloc(n*4);
  for(int i=0;i<n;i++){ord[i]=i;float a=0,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(int f=start[i];f<start[i+1];f++){const float*p=uv+6*f;a+=fabsf((p[2]-p[0])*(p[5]-p[1])-(p[4]-p[0])*(p[3]-p[1]));for(int k=0;k<3;k++){x0=fminf(x0,p[2*k]);x1=fmaxf(x1,p[2*k]);y0=fminf(y0,p[2*k+1]);y1=fmaxf(y1,p[2*k+1]);}}ar[i]=a+.35f*(fmaxf(x1-x0,y1-y0)*fmaxf(x1-x0,y1-y0));}
  for(int i=1;i<n;i++){int v=ord[i],j=i;while(j>0&&ar[ord[j-1]]<ar[v]){ord[j]=ord[j-1];j--;}ord[j]=v;}
  int ok=1;for(int q=0;q<n&&ok;q++){int i=ord[q];M best;best.b=0;int bx=0,by=1<<30,bs=1<<30;float ba=0;int nr=nrot;for(int r=0;r<nr;r++){float an=2*3.14159265f*r/nr;M m=raster(uv+6*start[i],start[i+1]-start[i],s,cosf(an),sinf(an),mar);if(!m.b)continue;int x,y;if(place(occ,&m,by+1<G?G:G,&x,&y)){int sc=mode==0?y+m.h:mode==1?(x+m.w>y+m.h?x+m.w:y+m.h):(y+m.h)*2+x+m.w;if(sc<bs){free(best.b);best=m;bs=sc;by=y;bx=x;ba=an;m.b=0;}}free(m.b);}
    if(!best.b){ok=0;break;}for(int y=0;y<best.h;y++)for(int x=0;x<best.w;x++)if((best.b[y*WD+(x>>6)]>>(x&63))&1)setbit(occ+(size_t)(by+y)*WD,bx+x);res[3*i]=ba;res[3*i+1]=(bx-best.ox)/G;res[3*i+2]=(by-best.oy)/G;free(best.b);}
  free(occ);free(ord);free(ar);return ok;}
