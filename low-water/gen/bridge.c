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

// The old limestone bridge the walk starts under: one barrel arch, hand-laid blocks.
#define HX 8.4f
#define ARX 3.95f   /* half span */
#define ARY 3.15f   /* rise above the springing */
#define SPR .25f
#define TOPY 4.55f
#define HD 2.35f
static float blk(float u,float v,float cu,float cv,int seed,float*off){int r=floorf(v/cv);float U=u/cu+(r&1)*.5f+.17f*h1(r,seed,3);int c=floorf(U);float fu=(U-c)*cu,fv=v-r*cv;float e=fminf(fminf(fu,cu-fu),fminf(fv,cv-fv));*off=h1(c,r,seed+9);return e;}
static float sd(float x,float y,float z){float ax=fabsf(x);
 float face=fabsf(z)-HD,top=y-TOPY-.10f*n3(x*.4f,1,z*.4f),side=ax-HX;float box=fmaxf(fmaxf(face,top),side);
 float yy=(y-SPR);float ex=x/ARX,ey=yy/ARY;float q=sqrtf(ex*ex+(yy>0?ey*ey:0));float hole=(q-1)*(yy>0?fminf(ARX,ARY)*.93f:ARX); // distance from the arch line, plus is into the stone
 float d=fmaxf(box,-hole);float ang=atan2f(ey,ex)*3.4f;float of,e;
 if(-hole>box-.02f&&fabsf(z)<HD-.05f){e=blk(z+9,ang+20,.62f,.36f,4,&of);} else if(hole<.52f&&yy>-.1f){float k=ang/.36f;int c=floorf(k);float fk=(k-c)*.36f;e=fminf(fminf(fk,.36f-fk),fminf(hole+.02f,.52f-hole));of=h1(c,3,77);d-=.035f;} else if(y>TOPY-.42f){e=blk(x+50,y-TOPY+9.42f,.95f,.42f,8,&of);d-=.07f;} else e=blk(x+50,y+9,.66f,.31f,z>0?5:6,&of);
 d+=.040f*(1-ss(.0f,.045f,e))+.035f*(of-.5f)+.022f*fb(x*1.9f,y*1.9f,z*1.9f,3)+.012f*fb(x*6,y*6,z*6,2);return d;}
int main(){float h=.058f;int nx=(2*HX+.6f)/h,ny=6.4f/h,nz=(2*HD+.5f)/h;float ox=-HX-.3f,oy=-1.6f,oz=-HD-.25f;size_t pl=(size_t)(nx+1)*(ny+1);float*f=malloc(4*pl*(nz+1));
 for(int k=0;k<=nz;k++)for(int j=0;j<=ny;j++)for(int i=0;i<=nx;i++){float y=oy+j*h;f[k*pl+j*(nx+1)+i]=j==0?1:sd(ox+i*h,y,oz+k*h);}
 #define F(i,j,k) f[(k)*pl+(size_t)(j)*(nx+1)+(i)]
 int*vi=malloc(4*(size_t)nx*ny*nz);memset(vi,-1,4*(size_t)nx*ny*nz);
 #define V(i,j,k) vi[((size_t)(k)*ny+(j))*nx+(i)]
 float*P=malloc(12*3000000);unsigned*I=malloc(4*18000000);unsigned nv=0,ni=0;static const int E[12][2]={{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}};
 for(int k=0;k<nz;k++)for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){float v[8];int m=0;for(int c=0;c<8;c++){v[c]=F(i+(c&1),j+((c>>1)&1),k+(c>>2));m|=(v[c]<0)<<c;}if(!m||m==255)continue;float p[3]={0,0,0};int cn=0;for(int e=0;e<12;e++){int a=E[e][0],b=E[e][1];if(((m>>a)&1)==((m>>b)&1))continue;float t=v[a]/(v[a]-v[b]);p[0]+=(a&1)+((b&1)-(a&1))*t;p[1]+=((a>>1)&1)+(((b>>1)&1)-((a>>1)&1))*t;p[2]+=(a>>2)+((b>>2)-(a>>2))*t;cn++;}P[nv*3]=ox+(i+p[0]/cn)*h;P[nv*3+1]=oy+(j+p[1]/cn)*h;P[nv*3+2]=oz+(k+p[2]/cn)*h;V(i,j,k)=nv++;}
 for(int k=1;k<nz;k++)for(int j=1;j<ny;j++)for(int i=1;i<nx;i++){int s=F(i,j,k)<0;for(int ax=0;ax<3;ax++){int s1=F(i+(ax==0),j+(ax==1),k+(ax==2))<0;if(s==s1)continue;int q[4];if(ax==0){q[0]=V(i,j-1,k-1);q[1]=V(i,j,k-1);q[2]=V(i,j,k);q[3]=V(i,j-1,k);}else if(ax==1){q[0]=V(i-1,j,k-1);q[1]=V(i-1,j,k);q[2]=V(i,j,k);q[3]=V(i,j,k-1);}else{q[0]=V(i-1,j-1,k);q[1]=V(i,j-1,k);q[2]=V(i,j,k);q[3]=V(i-1,j,k);}if(!s){int t=q[1];q[1]=q[3];q[3]=t;}I[ni++]=q[0];I[ni++]=q[1];I[ni++]=q[2];I[ni++]=q[0];I[ni++]=q[2];I[ni++]=q[3];}}
 // write scaled into the +-1.15 box the stone packer expects
 float sc=8.6f/1.15f;for(unsigned i=0;i<nv*3;i++)P[i]/=sc;FILE*o=fopen("/tmp/w/rock12.pos","wb");fwrite(P,12,nv,o);fclose(o);o=fopen("/tmp/w/rock12.idx","wb");fwrite(I,4,ni,o);fclose(o);printf("bridge v %u t %u scale %f\n",nv,ni/3,sc);return 0;}
