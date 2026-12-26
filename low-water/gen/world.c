// Turns the 10 cm maps into a real 3D surface with overhanging ledges, recessed shale and undercut banks (surface nets).
// usage: world mesh   -> /tmp/w/mesh.{pos,nrm,idx,aux}    world floor -> /tmp/w/floor.f32 (where feet stand)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define NX 901
#define NZ 3751
#define C 0.1f
#define X0 (-46.f)
#define Z0 (-348.f)
#define YB (-2.2f)
#define NY 215
static float *H,*UX,*UZ,*RT,*CT,*BD,*SS,*NN,*UN,*CV;
static float*rd(const char*n){char p[99];sprintf(p,"/tmp/w/%s.f32",n);FILE*f=fopen(p,"rb");float*a=malloc(sizeof(float)*NX*NZ);if(fread(a,4,(size_t)NX*NZ,f)!=(size_t)NX*NZ)exit(9);fclose(f);return a;}
static inline float cl(float v,float a,float b){return v<a?a:v>b?b:v;}
static inline float ss(float a,float b,float v){v=cl((v-a)/(b-a),0,1);return v*v*(3-2*v);}
static inline float bil(const float*A,float x,float z){float fx=cl((x-X0)/C,0,NX-1.001f),fz=cl((z-Z0)/C,0,NZ-1.001f);int i=fx,j=fz;fx-=i;fz-=j;const float*p=A+(size_t)j*NX+i;return (p[0]*(1-fx)+p[1]*fx)*(1-fz)+(p[NX]*(1-fx)+p[NX+1]*fx)*fz;}
static inline unsigned hs(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u*7u+z*1274126177u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static inline float h1(int x,int y,int z){return (hs(x,y,z)&0xffffff)/16777215.f;}
static float n3(float x,float y,float z){int i=floorf(x),j=floorf(y),k=floorf(z);x-=i;y-=j;z-=k;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);
#define L(a,b,t) ((a)+((b)-(a))*(t))
 float a=L(L(h1(i,j,k),h1(i+1,j,k),x),L(h1(i,j+1,k),h1(i+1,j+1,k),x),y),b=L(L(h1(i,j,k+1),h1(i+1,j,k+1),x),L(h1(i,j+1,k+1),h1(i+1,j+1,k+1),x),y);return L(a,b,z)*2-1;}
static float fb(float x,float y,float z,int o){float a=1,s=0,t=0;for(int i=0;i<o;i++){s+=a*n3(x,y,z);t+=a;a*=.5f;x=x*2.03f+9;y=y*2.03f+3;z=z*2.03f+5;}return s/t;}
// chalk beds: heights of the marl seams
static float bedB[90];static int nb;
static void beds(){float y=-6;nb=0;srand(4);while(y<22){bedB[nb++]=y;float q=rand()/(float)RAND_MAX,t=rand()/(float)RAND_MAX;y+=q<.42f?.46f+.42f*t:q<.76f?.22f+.18f*t:.11f+.05f*t;}}
// how far the surface is set back into the bank here
static float recess(float x,float y,float z,float rt,float ct,float und,float cave,float bed){
  if(y>rt){ // soil: rough, slumped, undercut by the water near its foot
    float r=.10f*(fb(x*1.7f,y*2.2f,z*1.7f,3)+.35f);
    if(und>.01f){float h=y-(bed+.02f);r+=und*(.78f*ss(-.35f,.12f,h)*(1-ss(.42f,1.0f,h))+.06f*fb(x*4,y*4,z*4,2));}
    return r>0?r:0;}
  float yw=y+.10f*n3(x*.13f,3.3f,z*.13f)+.035f*n3(x*.6f,1.7f,z*.6f);
  if(y>ct){int k=0;while(k<nb-1&&bedB[k+1]<yw)k++;float th=bedB[k+1]-bedB[k],f=(yw-bedB[k]);
    float ca=cosf(k*1.3f),sa=sinf(k*1.3f),bs=1.f+.9f*h1(k,1,2),u=(x*ca+z*sa)/bs,v=(-x*sa+z*ca)/(bs*.8f);
    u+=.18f*n3(x*1.1f,k,z*1.1f);v+=.18f*n3(x*1.1f,k+40,z*1.1f);
    int iu=floorf(u),iv=floorf(v);float fu=u-iu,fv=v-iv,ed=fminf(fminf(fu,1-fu),fminf(fv,1-fv))*bs;
    float hb=h1(iu,iv,k+100);float r=(th<.2f?.16f+.20f*h1(k,7,1):.12f*h1(k,7,1))+.26f*hb*hb;             // each bed, each block sits its own way back
    if(h1(iu,iv,k+300)<.10f)r+=.30f;                                        // a block fallen out here and there
    r+=.11f*(1-ss(.0f,.05f,ed));                                            // open joints
    float sd=.03f+.03f*h1(k,3,9);r+=(.05f+.10f*h1(k,5,5))*(1-ss(sd*.8f,sd*1.6f,f)); // soft marl seam under every bed
    float e=fminf(f-sd,th-f);r+=.035f*(1-ss(0,.06f,e));
    r+=.07f*fb(x*.9f,y*1.2f,z*.9f,3)+.045f*fabsf(fb(x*3.1f,y*3.6f,z*3.1f,3));
    return r>0?r:0;}
  float dy=ct-y,r=.42f*ss(0,.25f,dy)+.10f*ss(.2f,2.5f,dy);                  // shale under the chalk: set back, flaky
  r+=.05f*(sinf(yw*31+3*n3(x*.7f,y,z*.7f))*.5f+.5f)*(.5f+.5f*n3(x*.8f,y*3,z*.8f))+.10f*fb(x*1.1f,y*2.5f,z*1.1f,3);
  r+=cave*(1.55f*ss(0,.5f,dy)*(1-.45f*ss(1.6f,3.2f,dy)));                    // the hollow behind the fall
  return r>0?r:0;}
// a stretch of the shale bluff kept nearly flat, where the long neck lies
#define WALLX 25.36f
#define WALLZ -184.95f
static float sdf0(float x,float y,float z);
static float sdf(float x,float y,float z){float d=sdf0(x,y,z);float dz=fabsf(z-WALLZ);if(dz<6.f&&y>4.6f&&y<8.4f&&fabsf(x-WALLX)<2.6f){float w=(1-ss(4.2f,5.8f,dz))*ss(4.7f,5.15f,y)*(1-ss(7.75f,8.25f,y));if(w>0){float p=WALLX-x+.0274f*(z-WALLZ);p+=.030f*fb(x*2,y*5,z*1.3f,3)+.012f*sinf(y*38+2*n3(x,y,z));d=d*.10f*(1-w)+p*-1.f*w*-1.f;}}return d;}
static float sdf0(float x,float y,float z){size_t q=(size_t)(int)((z-Z0)/C+.5f)*NX+(int)((x-X0)/C+.5f);
  float ux=UX[q],uz=UZ[q];if(ux*ux+uz*uz<.0025f)return y-bil(H,x,z);
  float r=recess(x,y,z,bil(RT,x,z),bil(CT,x,z),UN[q],CV[q],BD[q]);return y-bil(H,x-ux*r,z-uz*r);}
static float *Hmin,*Hmax;
static void minmax(int R){float*a=malloc(4ull*NX*NZ),*b=malloc(4ull*NX*NZ);Hmin=malloc(4ull*NX*NZ);Hmax=malloc(4ull*NX*NZ);
  for(int j=0;j<NZ;j++)for(int i=0;i<NX;i++){float m=1e9,M=-1e9;for(int k=-R;k<=R;k+=1){int q=i+k;if(q<0||q>=NX)continue;float h=H[(size_t)j*NX+q];if(h<m)m=h;if(h>M)M=h;}a[(size_t)j*NX+i]=m;b[(size_t)j*NX+i]=M;}
  for(int j=0;j<NZ;j++)for(int i=0;i<NX;i++){float m=1e9,M=-1e9;for(int k=-R;k<=R;k++){int q=j+k;if(q<0||q>=NZ)continue;float h=a[(size_t)q*NX+i];if(h<m)m=h;h=b[(size_t)q*NX+i];if(h>M)M=h;}Hmin[(size_t)j*NX+i]=m;Hmax[(size_t)j*NX+i]=M;}
  free(a);free(b);}
#define BAND 17.5f
static void slice(int j,float*d){float z=Z0+j*C;for(int i=0;i<NX;i++){float x=X0+i*C;size_t q=(size_t)j*NX+i;float lo=Hmin[q]-.25f,hi=Hmax[q]+.25f;int steep=(UX[q]*UX[q]+UZ[q]*UZ[q])>.0025f;float h=H[q];
   for(int k=0;k<NY;k++){float y=YB+k*C;d[i*NY+k]=steep?(y<lo?-1:y>hi?1:sdf(x,y,z)):y-h;}}}
static float *pos;static unsigned nv=0;static unsigned*idx;static unsigned long ni=0;static unsigned char*famv;static int FM=0;
static void mesh(){minmax(17);size_t sl=(size_t)NX*NY;float*a=malloc(4*sl),*b=malloc(4*sl);int*va=malloc(4*sl),*vb=malloc(4*sl);
  pos=malloc(12ull*9000000);idx=malloc(4ull*54000000);famv=malloc(9000000);memset(va,-1,4*sl);slice(0,a);
  for(int j=0;j<NZ-1;j++){slice(j+1,b);memset(vb,-1,4*sl);
    for(int i=0;i<NX-1;i++){size_t q=(size_t)j*NX+i;if(fabsf(NN[q])>BAND)continue;for(int k=0;k<NY-1;k++){float v[8]={a[i*NY+k],a[(i+1)*NY+k],a[i*NY+k+1],a[(i+1)*NY+k+1],b[i*NY+k],b[(i+1)*NY+k],b[i*NY+k+1],b[(i+1)*NY+k+1]};
      int m=0;for(int c=0;c<8;c++)m|=(v[c]<0)<<c;if(m==0||m==255)continue;float p[3]={0,0,0};int cn=0;
      static const int E[12][2]={{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}};
      for(int e=0;e<12;e++){int c0=E[e][0],c1=E[e][1];if(((m>>c0)&1)==((m>>c1)&1))continue;float t=v[c0]/(v[c0]-v[c1]);p[0]+=(c0&1)+((c1&1)-(c0&1))*t;p[1]+=((c0>>1)&1)+(((c1>>1)&1)-((c0>>1)&1))*t;p[2]+=(c0>>2)+((c1>>2)-(c0>>2))*t;cn++;}
      pos[nv*3]=X0+(i+p[0]/cn)*C;pos[nv*3+1]=YB+(k+p[1]/cn)*C;pos[nv*3+2]=Z0+(j+p[2]/cn)*C;vb[i*NY+k]=nv++;}}
    // faces: edges along x, y (inside this layer) and z (between layers)
    #define Q(A,B,D,E,fl) do{int q0=A,q1=B,q2=D,q3=E;if(q0<0||q1<0||q2<0||q3<0)break;if(fl){int t=q1;q1=q3;q3=t;}famv[ni/6]=FM;idx[ni++]=q0;idx[ni++]=q1;idx[ni++]=q2;idx[ni++]=q0;idx[ni++]=q2;idx[ni++]=q3;}while(0)
    for(int i=0;i<NX-1;i++)for(int k=0;k<NY-1;k++){
      if(i&&k){int s0=b[i*NY+k]<0,s1=0;(void)s1; // z edge from slice j to j+1 at (i,k)
        s0=a[i*NY+k]<0;s1=b[i*NY+k]<0;if(s0!=s1){FM=0;Q(vb[(i-1)*NY+k-1],vb[i*NY+k-1],vb[i*NY+k],vb[(i-1)*NY+k],s0?0:1);}}
      if(j){if(k){int s0=a[i*NY+k]<0,s1=a[(i+1)*NY+k]<0;if(s0!=s1){FM=1;Q(va[i*NY+k-1],va[i*NY+k],vb[i*NY+k],vb[i*NY+k-1],s0);}} // x edge
        if(i){int s0=a[i*NY+k]<0,s1=a[i*NY+k+1]<0;if(s0!=s1){FM=2;Q(va[(i-1)*NY+k],va[i*NY+k],vb[i*NY+k],vb[(i-1)*NY+k],s0);}}}} // y edge
    float*t=a;a=b;b=t;int*u=va;va=vb;vb=u;}
  // orient by the field itself
  float*nr=malloc(12ull*nv);for(unsigned i=0;i<nv;i++){float*p=pos+i*3,e=.05f;float x=cl(p[0],X0+.3f,X0+NX*C-.4f),z=cl(p[2],Z0+.3f,Z0+NZ*C-.4f);
    float gx=sdf(x+e,p[1],z)-sdf(x-e,p[1],z),gy=sdf(x,p[1]+e,z)-sdf(x,p[1]-e,z),gz=sdf(x,p[1],z+e)-sdf(x,p[1],z-e),l=sqrtf(gx*gx+gy*gy+gz*gz)+1e-9f;nr[i*3]=gx/l;nr[i*3+1]=gy/l;nr[i*3+2]=gz/l;}
  unsigned long fl=0;float*mn=calloc(nv,12);
  for(int fam=0;fam<3;fam++){long bad=0,all=0;for(unsigned long t=0;t<ni;t+=3){if(famv[t/6]!=fam)continue;float*A=pos+idx[t]*3,*B=pos+idx[t+1]*3,*D=pos+idx[t+2]*3;float ax=B[0]-A[0],ay=B[1]-A[1],az=B[2]-A[2],bx=D[0]-A[0],by=D[1]-A[1],bz=D[2]-A[2];float nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;float*n=nr+idx[t]*3;all++;if(nx*n[0]+ny*n[1]+nz*n[2]<0)bad++;}
    if(bad*2>all)for(unsigned long t=0;t<ni;t+=3)if(famv[t/6]==fam){unsigned q=idx[t+1];idx[t+1]=idx[t+2];idx[t+2]=q;fl++;}printf("family %d: %ld of %ld\n",fam,bad,all);}
  for(unsigned long t=0;t<ni;t+=3){float*A=pos+idx[t]*3,*B=pos+idx[t+1]*3,*D=pos+idx[t+2]*3;float ax=B[0]-A[0],ay=B[1]-A[1],az=B[2]-A[2],bx=D[0]-A[0],by=D[1]-A[1],bz=D[2]-A[2];float n[3]={ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx};for(int c=0;c<3;c++){float*q=mn+idx[t+c]*3;q[0]+=n[0];q[1]+=n[1];q[2]+=n[2];}}
  for(unsigned i=0;i<nv;i++){float*q=mn+i*3,l=sqrtf(q[0]*q[0]+q[1]*q[1]+q[2]*q[2])+1e-12f;for(int c=0;c<3;c++)nr[i*3+c]=q[c]/l;}
  FILE*f=fopen("/tmp/w/mesh.pos","wb");fwrite(pos,12,nv,f);fclose(f);f=fopen("/tmp/w/mesh.nrm","wb");fwrite(nr,12,nv,f);fclose(f);f=fopen("/tmp/w/mesh.idx","wb");fwrite(idx,4,ni,f);fclose(f);
  printf("verts %u tris %lu flipped %lu\n",nv,ni/3,fl);}
// where feet stand: the lowest open pocket at least 1.5 m high
static void floorm(){minmax(17);float*F=malloc(4ull*NX*NZ),*T=malloc(4ull*NX*NZ);for(int j=0;j<NZ;j++)for(int i=0;i<NX;i++){size_t q=(size_t)j*NX+i;float x=X0+i*C,z=Z0+j*C;T[q]=99;if(UX[q]*UX[q]+UZ[q]*UZ[q]<.0025f){F[q]=H[q];continue;}
   float lo=Hmin[q]-.2f,hi=Hmax[q]+.2f,fl=-9,open=0;float pd=-1;for(float y=lo;y<=hi+1.6f;y+=.05f){float d=y>hi?1:sdf(x,y,z);if(d>=0){if(pd<0)fl=y-.05f*(d/(d-pd+1e-6f));open+=.05f;}else{if(open>=1.5f){T[q]=y;break;}open=0;}pd=d;}F[q]=fl;}
  FILE*f=fopen("/tmp/w/floor.f32","wb");fwrite(F,4,(size_t)NX*NZ,f);fclose(f);f=fopen("/tmp/w/ceil.f32","wb");fwrite(T,4,(size_t)NX*NZ,f);fclose(f);}
int main(int c,char**v){H=rd("H");UX=rd("ux");UZ=rd("uz");RT=rd("rockTop");CT=rd("contact");BD=rd("bed");SS=rd("s");NN=rd("n");UN=rd("under");CV=rd("cave");beds();
  if(!strcmp(v[1],"mesh"))mesh();else floorm();return 0;}
