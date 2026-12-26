#include <stdlib.h>
#include <string.h>
#include <math.h>
// picks points in the given order, each at least rad from every one already kept (2D or 3D); returns how many
int pick(const float*p,int n,int dim,float rad,int maxn,int*out,const float*pre,int npre){int HN=1<<18;int*head=malloc(4*HN),*nx=malloc(4*(maxn+npre+1));float*q=malloc(12*(maxn+npre+1));memset(head,-1,4*HN);int c=0,m=0;
 #define HH(a,b,d) (((unsigned)((a)*73856093)^(unsigned)((b)*19349663)^(unsigned)((d)*83492791))&(HN-1))
 for(int i=0;i<npre;i++){float x=pre[i*3],y=pre[i*3+1],z=pre[i*3+2];int h=HH((int)floorf(x/rad),(int)floorf(y/rad),(int)floorf(z/rad));q[m*3]=x;q[m*3+1]=y;q[m*3+2]=z;nx[m]=head[h];head[h]=m++;}
 for(int i=0;i<n&&c<maxn;i++){float x=p[i*3],y=p[i*3+1],z=p[i*3+2];int a=floorf(x/rad),b=floorf(y/rad),d=floorf(z/rad),ok=1;for(int u=-1;u<=1&&ok;u++)for(int v=(dim>2?-1:0);v<=(dim>2?1:0)&&ok;v++)for(int w=-1;w<=1&&ok;w++)for(int k=head[HH(a+u,b+v,d+w)];k>=0;k=nx[k]){float X=q[k*3]-x,Y=q[k*3+1]-y,Z=q[k*3+2]-z;if(X*X+Y*Y+Z*Z<rad*rad){ok=0;break;}}
  if(!ok)continue;q[m*3]=x;q[m*3+1]=y;q[m*3+2]=z;int h=HH(a,b,d);nx[m]=head[h];head[h]=m++;out[c++]=i;}
 free(head);free(nx);free(q);return c;}
