// Sculpting + baking core: sweep-based implicit surface, narrow band grid, uv raster, feather/scale/hair stamps, AO, packer, noise
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#define NF 17   // pos3 side3 up3 tan3 rx ryt ryb rcap egg
typedef struct{int s,n,op;float k,p;float cx,cy,cz,R;}Stroke; // passed as arrays
static inline float dot3(const float*a,const float*b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
static inline float mixf(float a,float b,float t){return a+(b-a)*t;}
static float node_d(const float*c,const float*sd,const float*up,const float*tn,float rx,float ryt,float ryb,float rc,float egg,float pe,const float*P,float*ang){
  float d[3]={P[0]-c[0],P[1]-c[1],P[2]-c[2]};
  float ds=dot3(d,sd),du=dot3(d,up),dt=dot3(d,tn);
  float ry=du>0?ryt:ryb; float e=du/ry; if(e>1.4f)e=1.4f; if(e<-1.4f)e=-1.4f;
  float r=rx*(1+egg*e); if(r<rx*0.15f)r=rx*0.15f;
  float qs=ds/r,qu=du/ry,qt=dt/rc;
  if(ang)*ang=atan2f(qs,qu);
  if(pe==2.f){
    float k0=sqrtf(qs*qs+qu*qu+qt*qt); float a=qs/r,b=qu/ry,g=qt/rc; float k1=sqrtf(a*a+b*b+g*g);
    if(k0<1e-4f||k1<1e-9f){float m=r<ry?r:ry;return -m;}
    return k0*(k0-1)/k1;
  }else{
    float k=powf(powf(fabsf(qs),pe)+powf(fabsf(qu),pe),1.f/pe); float k0=sqrtf(k*k+qt*qt);
    float l=sqrtf(dot3(d,d)); if(k0<1e-3f)return -(r<ry?r:ry); return (k0-1)*l/k0;
  }
}
static float stroke_d(const float*N,int n,float pe,const float*P,float*tt,float*ang){
  if(n==1){ if(tt)*tt=0; return node_d(N,N+3,N+6,N+9,N[12],N[13],N[14],N[15],N[16],pe,P,ang);}
  float best=1e9f,bt=0,ba=0;
  for(int i=0;i<n-1;i++){const float*a=N+i*NF,*b=a+NF;
    float ab[3]={b[0]-a[0],b[1]-a[1],b[2]-a[2]},ap[3]={P[0]-a[0],P[1]-a[1],P[2]-a[2]};
    float l2=dot3(ab,ab);float t=l2>0?dot3(ap,ab)/l2:0;t=t<0?0:t>1?1:t;
    float dx=ap[0]-ab[0]*t,dy=ap[1]-ab[1]*t,dz=ap[2]-ab[2]*t;float m=fmaxf(a[12]*(1+fabsf(a[16])*1.4f),b[12]*(1+fabsf(b[16])*1.4f));m=fmaxf(m,fmaxf(fmaxf(a[13],b[13]),fmaxf(a[14],b[14])));m=fmaxf(m,fmaxf(a[15],b[15]));
    float lim=best+m;if(lim>0&&dx*dx+dy*dy+dz*dz>lim*lim)continue;
    float v[NF];for(int j=0;j<NF;j++)v[j]=mixf(a[j],b[j],t);
    float g,d=node_d(v,v+3,v+6,v+9,v[12],v[13],v[14],v[15],v[16],pe,P,ang?&g:0);
    if(d<best){best=d;bt=(i+t)/(n-1);if(ang)ba=g;}
  }
  if(tt)*tt=bt;if(ang)*ang=ba;return best;
}
static float eval1(const float*N,const int*S,const float*K,int ns,const float*P){
  // S: start,count,op  K: k,p,cx,cy,cz,R
  float d=1e6f;
  for(int i=0;i<ns;i++){const int*s=S+i*3;const float*k=K+i*6;
    float dx=P[0]-k[2],dy=P[1]-k[3],dz=P[2]-k[4];float lb=sqrtf(dx*dx+dy*dy+dz*dz)-k[5];
    if(s[2]==0){ if(lb>d+k[0])continue;}
    else if(-lb<d-k[0])continue;
    float e=stroke_d(N+s[0]*NF,s[1],k[1],P,0,0);
    float kk=k[0];
    if(s[2]==0){float h=kk>0?fmaxf(kk-fabsf(d-e),0)/kk:0;d=fminf(d,e)-h*h*kk*0.25f;}
    else{e=-e;float h=kk>0?fmaxf(kk-fabsf(d-e),0)/kk:0;d=fmaxf(d,e)+h*h*kk*0.25f;}
  }
  return d;
}
void sdf_eval(const float*N,const int*S,const float*K,int ns,const float*P,int n,float*out){
#pragma omp parallel for schedule(dynamic,2048) num_threads(2)
  for(int i=0;i<n;i++)out[i]=eval1(N,S,K,ns,P+i*3);
}
void sdf_project(const float*N,const int*S,const float*K,int ns,float*P,const float*dir,int n,float maxd,float*G){
  // move points onto surface along dir (or gradient if dir==0), return gradient normals
#pragma omp parallel for schedule(dynamic,1024) num_threads(2)
  for(int i=0;i<n;i++){float*p=P+i*3;float o[3]={p[0],p[1],p[2]};float g[3];const float e=2e-4f;
#define GRAD(){static const float K4[4][3]={{1,-1,-1},{-1,-1,1},{-1,1,-1},{1,1,1}};g[0]=g[1]=g[2]=0;for(int a=0;a<4;a++){float q[3]={p[0]+e*K4[a][0],p[1]+e*K4[a][1],p[2]+e*K4[a][2]};float u=eval1(N,S,K,ns,q);for(int b=0;b<3;b++)g[b]+=u*K4[a][b];}for(int b=0;b<3;b++)g[b]/=4*e;}
    float dv[3];
    if(dir){dv[0]=dir[i*3];dv[1]=dir[i*3+1];dv[2]=dir[i*3+2];}
    else{GRAD();float gl=sqrtf(dot3(g,g))+1e-9f;for(int a=0;a<3;a++)dv[a]=g[a]/gl;}
    float s=0,d=eval1(N,S,K,ns,p),ps=0,pd=d;s=-d;
    for(int it=0;it<5&&fabsf(d)>2e-6f;it++){if(s>maxd)s=maxd;if(s<-maxd)s=-maxd;for(int a=0;a<3;a++)p[a]=o[a]+dv[a]*s;
      d=eval1(N,S,K,ns,p);float sl=(s!=ps)?(d-pd)/(s-ps):1;if(sl<.25f)sl=.25f;if(sl>2)sl=2;ps=s;pd=d;s-=d/sl;}
    GRAD();float gl=sqrtf(dot3(g,g))+1e-9f;for(int a=0;a<3;a++)G[i*3+a]=g[a]/gl;
  }
}
void stroke_query(const float*N,const int*S,const float*K,int s,const float*P,int n,float*d,float*t,float*a){
#pragma omp parallel for schedule(static) num_threads(2)
  for(int i=0;i<n;i++)d[i]=stroke_d(N+S[s*3]*NF,S[s*3+1],K[s*6+1],P+i*3,t+i,a+i);
}
void grid_eval(const float*N,const int*S,const float*K,int ns,const float*o,float h,int nx,int ny,int nz,float*G){
  const int B=8;int bx=(nx+B-1)/B,by=(ny+B-1)/B,bz=(nz+B-1)/B;float br=h*B*0.87f*1.8f;
#pragma omp parallel for schedule(dynamic,8) num_threads(2)
  for(int b=0;b<bx*by*bz;b++){int X=b/(by*bz),Y=(b/bz)%by,Z=b%bz;
    float c[3]={o[0]+h*(X*B+3.5f),o[1]+h*(Y*B+3.5f),o[2]+h*(Z*B+3.5f)};
    float dc=eval1(N,S,K,ns,c);int skip=fabsf(dc)>br;
    for(int x=X*B;x<nx&&x<(X+1)*B;x++)for(int y=Y*B;y<ny&&y<(Y+1)*B;y++)for(int z=Z*B;z<nz&&z<(Z+1)*B;z++){
      float p[3]={o[0]+h*x,o[1]+h*y,o[2]+h*z};G[((size_t)x*ny+y)*nz+z]=skip?dc:eval1(N,S,K,ns,p);}
  }
}
void raster_uv(const float*uv,const int*F,int nf,int W,int H,int*tri,float*bary){
  for(int i=0;i<W*H;i++)tri[i]=-1;
  for(int pass=0;pass<2;pass++) // second pass: conservative skirt
  for(int f=0;f<nf;f++){const float*a=uv+2*F[f*3],*b=uv+2*F[f*3+1],*c=uv+2*F[f*3+2];
    float ax=a[0]*W-.5f,ay=a[1]*H-.5f,bx=b[0]*W-.5f,by=b[1]*H-.5f,cx=c[0]*W-.5f,cy=c[1]*H-.5f;
    float den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(fabsf(den)<1e-12f)continue;
    float pad=pass?1.5f:0;
    int x0=floorf(fminf(ax,fminf(bx,cx))-pad),x1=ceilf(fmaxf(ax,fmaxf(bx,cx))+pad),y0=floorf(fminf(ay,fminf(by,cy))-pad),y1=ceilf(fmaxf(ay,fmaxf(by,cy))+pad);
    if(x0<0)x0=0;if(y0<0)y0=0;if(x1>=W)x1=W-1;if(y1>=H)y1=H-1;
    float la=sqrtf((bx-cx)*(bx-cx)+(by-cy)*(by-cy))/fabsf(den),lb=sqrtf((ax-cx)*(ax-cx)+(ay-cy)*(ay-cy))/fabsf(den),lc=sqrtf((bx-ax)*(bx-ax)+(by-ay)*(by-ay))/fabsf(den);
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){int i=y*W+x;if(tri[i]>=0)continue;
      float u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/den,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/den,w=1-u-v;
      float e=pass?-1.2f:-1e-4f;
      if(u<(pass?e*la:e)||v<(pass?e*lb:e)||w<(pass?e*lc:e))continue;
      tri[i]=f;bary[i*3]=u;bary[i*3+1]=v;bary[i*3+2]=w;}
  }
}
// ---- stamps: overlapped feathers / scales / hair locks. seeds: pos3 dir3 nrm3 len wid prio shape(0 round..1 lanceolate) = 13
#define SF 13
static inline float prof(float s,float sh){ // half width profile along the feather 0 root..1 tip
  float root=s<0.15f?0.55f+3.f*s:1.f;
  float tip0=s>0.62f?sqrtf(fmaxf(0,1-(s-0.62f)*(s-0.62f)/(0.38f*0.38f))):1.f;   // rounded
  float tip1=powf(fmaxf(0,1-powf(s,1.6f)),0.8f);                               // pointed
  return root*mixf(tip0,tip1,sh);
}
void stamp(const float*sd,int ns,float cell,const float*P,const float*Nr,int n,int*id,float*al,float*ac,int*id2,float*al2,float*ac2){
  int HN=1;while(HN<ns*2)HN<<=1;int*head=malloc(sizeof(int)*HN),*next=malloc(sizeof(int)*ns);
  for(int i=0;i<HN;i++)head[i]=-1;
#define HSH(x,y,z) ((((unsigned)(x)*73856093u)^((unsigned)(y)*19349663u)^((unsigned)(z)*83492791u))&(HN-1))
  for(int i=0;i<ns;i++){const float*s=sd+i*SF;float c[3];for(int a=0;a<3;a++)c[a]=s[a]+s[3+a]*s[9]*.5f; // bin by centre
    int h=HSH((int)floorf(c[0]/cell),(int)floorf(c[1]/cell),(int)floorf(c[2]/cell));next[i]=head[h];head[h]=i;}
#pragma omp parallel for schedule(dynamic,1024) num_threads(2)
  for(int i=0;i<n;i++){const float*p=P+i*3,*nr=Nr+i*3;int cx=floorf(p[0]/cell),cy=floorf(p[1]/cell),cz=floorf(p[2]/cell);
    float b0=-1e9f,b1=-1e9f;int i0=-1,i1=-1;float a0=0,c0=0,a1=0,c1=0;
    for(int x=cx-1;x<=cx+1;x++)for(int y=cy-1;y<=cy+1;y++)for(int z=cz-1;z<=cz+1;z++){
      for(int j=head[HSH(x,y,z)];j>=0;j=next[j]){const float*s=sd+j*SF;
        float d[3]={p[0]-s[0],p[1]-s[1],p[2]-s[2]};
        {float qx=s[0]+s[3]*s[9]*.5f,qy=s[1]+s[4]*s[9]*.5f,qz=s[2]+s[5]*s[9]*.5f; if((int)floorf(qx/cell)!=x||(int)floorf(qy/cell)!=y||(int)floorf(qz/cell)!=z)continue;}
        float pr=s[11];if(pr<=b1)continue;
        if(nr[0]*s[6]+nr[1]*s[7]+nr[2]*s[8]<0.2f)continue;
        float t=dot3(d,s+3)/s[9];if(t<0||t>1)continue;
        float hgt=dot3(d,s+6);if(fabsf(hgt)>s[9]*.6f)continue;
        float sx=s[4]*s[8]-s[5]*s[7],sy=s[5]*s[6]-s[3]*s[8],sz=s[3]*s[7]-s[4]*s[6]; // dir x nrm
        float w=(d[0]*sx+d[1]*sy+d[2]*sz)/(s[10]*prof(t,s[12])+1e-9f);if(fabsf(w)>1)continue;
        if(pr>b0){b1=b0;i1=i0;a1=a0;c1=c0;b0=pr;i0=j;a0=t;c0=w;}else{b1=pr;i1=j;a1=t;c1=w;}
      }}
    id[i]=i0;al[i]=a0;ac[i]=c0;id2[i]=i1;al2[i]=a1;ac2[i]=c1;}
  free(head);free(next);
}
// ---- AO by marching a dense sdf grid
static inline float gs(const float*G,const float*o,float h,int nx,int ny,int nz,float x,float y,float z){
  x=(x-o[0])/h;y=(y-o[1])/h;z=(z-o[2])/h;
  if(x<0||y<0||z<0||x>=nx-1.001f||y>=ny-1.001f||z>=nz-1.001f)return 1.f;
  int i=x,j=y,k=z;x-=i;y-=j;z-=k;
#define A(a,b,c) G[((size_t)(i+a)*ny+(j+b))*nz+(k+c)]
  return mixf(mixf(mixf(A(0,0,0),A(0,0,1),z),mixf(A(0,1,0),A(0,1,1),z),y),mixf(mixf(A(1,0,0),A(1,0,1),z),mixf(A(1,1,0),A(1,1,1),z),y),x);
}
void ao(const float*G,const float*o,float h,int nx,int ny,int nz,const float*P,const float*Nr,int n,int rays,float maxd,int mirror,float*out){
#pragma omp parallel for schedule(dynamic,512) num_threads(2)
  for(int i=0;i<n;i++){const float*p=P+i*3,*N=Nr+i*3;float t[3],b[3];
    if(fabsf(N[0])<.8f){t[0]=0;t[1]=N[2];t[2]=-N[1];}else{t[0]=-N[2];t[1]=0;t[2]=N[0];}
    float l=sqrtf(dot3(t,t));for(int a=0;a<3;a++)t[a]/=l;b[0]=N[1]*t[2]-N[2]*t[1];b[1]=N[2]*t[0]-N[0]*t[2];b[2]=N[0]*t[1]-N[1]*t[0];
    float acc=0;float r0=(float)((i*2654435761u)>>8)/16777216.f;
    for(int r=0;r<rays;r++){float u=(r+.5f)/rays,ph=2.399963f*r+6.2831853f*r0;float ct=sqrtf(1-u),st=sqrtf(u);
      float D[3];for(int a=0;a<3;a++)D[a]=N[a]*ct+(t[a]*cosf(ph)+b[a]*sinf(ph))*st;
      float s=h*1.6f,vis=1;
      for(int k=0;k<18&&s<maxd;k++){float x=p[0]+D[0]*s,y=p[1]+D[1]*s,z=p[2]+D[2]*s;if(mirror&&x<0)x=-x;
        float d=gs(G,o,h,nx,ny,nz,x,y,z);if(d<h*.15f){vis=s/maxd;vis*=vis;break;}s+=fmaxf(d,h*.6f);}
      acc+=vis;}
    out[i]=acc/rays;}
}
// ---- bitmap packer: islands as masks (concatenated), returns x,y (and rot flag); 1 if all fit
int pack(const uint8_t*masks,const int*off,const int*w,const int*h,const int*order,int n,int W,int H,int*ox,int*oy,int*rot){
  uint8_t*occ=calloc(W*H,1);int ok=1;
  // column skyline hint: first possibly free row for each y start
  for(int q=0;q<n&&ok;q++){int i=order[q];const uint8_t*m=masks+off[i];int found=0;int bestc=1<<30,bx=0,by=0,br=0;
    for(int r=0;r<2;r++){int mw=r?h[i]:w[i],mh=r?w[i]:h[i];if(mw>W||mh>H)continue;
      // build border sample list
      int cnt=0;int*pts=malloc(sizeof(int)*2*mw*mh);
      for(int y=0;y<mh;y++)for(int x=0;x<mw;x++){int v=r?m[(size_t)(x)*w[i]+(w[i]-1-y)]:m[(size_t)y*w[i]+x];if(!v)continue;
        int e=(x==0||y==0||x==mw-1||y==mh-1); if(!e){int L=r?m[(size_t)(x-1)*w[i]+(w[i]-1-y)]:m[(size_t)y*w[i]+x-1],Rr=r?m[(size_t)(x+1)*w[i]+(w[i]-1-y)]:m[(size_t)y*w[i]+x+1],U=r?m[(size_t)x*w[i]+(w[i]-y)]:m[(size_t)(y-1)*w[i]+x],D=r?m[(size_t)x*w[i]+(w[i]-2-y)]:m[(size_t)(y+1)*w[i]+x];e=!(L&&Rr&&U&&D);}
        if(e||((x&3)==0&&(y&3)==0)){pts[cnt*2]=x;pts[cnt*2+1]=y;cnt++;}}
      int done=0;
      for(int y=0;y<=H-mh&&!done;y++)for(int x=0;x<=W-mw;x++){int hit=0;
          for(int k=0;k<cnt;k++){int xx=x+pts[k*2],yy=y+pts[k*2+1];if(occ[yy*W+xx]){hit=1;break;}}
          if(!hit){int c=(y+mh)*W+x;if(c<bestc){bestc=c;bx=x;by=y;br=r;found=1;}done=1;break;}}
      free(pts);}
    if(!found){ok=0;break;}
    ox[i]=bx;oy[i]=by;rot[i]=br;int r=br;int mw=r?h[i]:w[i],mh=r?w[i]:h[i];
    for(int y=0;y<mh;y++)for(int x=0;x<mw;x++){int v=r?m[(size_t)(x)*w[i]+(w[i]-1-y)]:m[(size_t)y*w[i]+x];if(v)occ[(by+y)*W+bx+x]=1;}
  }
  free(occ);return ok;
}
// ---- noise
static inline float hashf(int x,int y,int z){uint32_t h=(uint32_t)x*374761393u+(uint32_t)y*668265263u+(uint32_t)z*2147483647u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffffff)/16777215.f;}
static float vn(float x,float y,float z){int i=floorf(x),j=floorf(y),k=floorf(z);x-=i;y-=j;z-=k;x=x*x*x*(x*(x*6-15)+10);y=y*y*y*(y*(y*6-15)+10);z=z*z*z*(z*(z*6-15)+10);
  return mixf(mixf(mixf(hashf(i,j,k),hashf(i,j,k+1),z),mixf(hashf(i,j+1,k),hashf(i,j+1,k+1),z),y),mixf(mixf(hashf(i+1,j,k),hashf(i+1,j,k+1),z),mixf(hashf(i+1,j+1,k),hashf(i+1,j+1,k+1),z),y),x);}
void fbm(const float*P,int n,float f,int oct,float*out){
#pragma omp parallel for schedule(static) num_threads(2)
  for(int i=0;i<n;i++){float a=.5f,s=0,q=f,w=0;for(int o=0;o<oct;o++){s+=a*vn(P[i*3]*q+17.3f*o,P[i*3+1]*q+5.1f*o,P[i*3+2]*q+9.7f*o);w+=a;a*=.5f;q*=2.03f;}out[i]=s/w*2-1;}
}
void worley(const float*P,int n,float f,float jit,float*f1,float*f2,float*cid){
#pragma omp parallel for schedule(static) num_threads(2)
  for(int i=0;i<n;i++){float x=P[i*3]*f,y=P[i*3+1]*f,z=P[i*3+2]*f;int a=floorf(x),b=floorf(y),c=floorf(z);float d1=1e9,d2=1e9,id=0;
    for(int u=a-1;u<=a+1;u++)for(int v=b-1;v<=b+1;v++)for(int w=c-1;w<=c+1;w++){
      float px=u+.5f+(hashf(u,v,w)-.5f)*jit-x,py=v+.5f+(hashf(u+71,v,w)-.5f)*jit-y,pz=w+.5f+(hashf(u,v+37,w)-.5f)*jit-z;float d=px*px+py*py+pz*pz;
      if(d<d1){d2=d1;d1=d;id=hashf(u,v,w+91);}else if(d<d2)d2=d;}
    f1[i]=sqrtf(d1);f2[i]=sqrtf(d2);cid[i]=id;}
}
