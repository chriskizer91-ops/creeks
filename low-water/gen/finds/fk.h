// fk.h - small sculpting kit: signed distance sculpts, meshing, baking, preview rendering.
// Each find is a .c file that includes this, then defines:  float map(v3 p)  and  void shade(v3 p,v3 n,float ao,v3*rgb,float*rough)
// then includes fk_run.h.   Units inside the sculpts are CENTIMETRES.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <stdio.h>
#define PI 3.14159265358979f
#define SI static inline __attribute__((always_inline))
typedef struct{float x,y,z;} v3;
SI v3 V(float x,float y,float z){v3 r={x,y,z};return r;}
SI v3 add(v3 a,v3 b){return V(a.x+b.x,a.y+b.y,a.z+b.z);}
SI v3 sub(v3 a,v3 b){return V(a.x-b.x,a.y-b.y,a.z-b.z);}
SI v3 mul(v3 a,float s){return V(a.x*s,a.y*s,a.z*s);}
SI v3 mulv(v3 a,v3 b){return V(a.x*b.x,a.y*b.y,a.z*b.z);}
SI v3 mad(v3 a,v3 b,float s){return V(a.x+b.x*s,a.y+b.y*s,a.z+b.z*s);}
SI float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
SI v3 cross(v3 a,v3 b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
SI float len(v3 a){return sqrtf(dot(a,a));}
SI v3 norm(v3 a){return mul(a,1.f/(len(a)+1e-20f));}
SI float len2(float x,float y){return sqrtf(x*x+y*y);}
SI float mn(float a,float b){return a<b?a:b;} SI float mx(float a,float b){return a>b?a:b;}
SI float cl(float x,float a,float b){return x<a?a:x>b?b:x;} SI float sat(float x){return cl(x,0,1);}
SI float mix(float a,float b,float t){return a+(b-a)*t;} SI v3 mixv(v3 a,v3 b,float t){return add(a,mul(sub(b,a),t));}
SI float ss(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3-2*t);}
SI float sq(float x){return x*x;}
SI float gauss(float x,float w){return expf(-x*x/(w*w));}
// smooth unions / cuts (k = blend width)
SI float smin(float a,float b,float k){float h=mx(k-fabsf(a-b),0)/k;return mn(a,b)-h*h*k*.25f;}
SI float smax(float a,float b,float k){return -smin(-a,-b,k);}
// rotations
SI v3 rx(v3 p,float a){float c=cosf(a),s=sinf(a);return V(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
SI v3 ry(v3 p,float a){float c=cosf(a),s=sinf(a);return V(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
SI v3 rz(v3 p,float a){float c=cosf(a),s=sinf(a);return V(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
// primitives
SI float sdEll(v3 p,v3 r){float k0=len(V(p.x/r.x,p.y/r.y,p.z/r.z)),k1=len(V(p.x/(r.x*r.x),p.y/(r.y*r.y),p.z/(r.z*r.z)));return k1<1e-9f?-mn(r.x,mn(r.y,r.z)):k0*(k0-1)/k1;}
SI float sdBox(v3 p,v3 b,float r){v3 q=V(fabsf(p.x)-b.x+r,fabsf(p.y)-b.y+r,fabsf(p.z)-b.z+r);return len(V(mx(q.x,0),mx(q.y,0),mx(q.z,0)))+mn(mx(q.x,mx(q.y,q.z)),0)-r;}
SI float sdBox2(float x,float y,float bx,float by,float r){float a=fabsf(x)-bx+r,b=fabsf(y)-by+r;return len2(mx(a,0),mx(b,0))+mn(mx(a,b),0)-r;}
SI float sdCap(v3 p,v3 a,v3 b,float ra,float rb,float*tt){v3 pa=sub(p,a),ba=sub(b,a);float t=sat(dot(pa,ba)/dot(ba,ba));if(tt)*tt=t;return len(sub(pa,mul(ba,t)))-mix(ra,rb,t);}
SI float sdSeg2(float px,float py,float ax,float ay,float bx,float by,float*tt){float ux=bx-ax,uy=by-ay,wx=px-ax,wy=py-ay;float t=sat((ux*wx+uy*wy)/(ux*ux+uy*uy));if(tt)*tt=t;return len2(wx-t*ux,wy-t*uy);}
// hash & noise
SI uint32_t hsh(int x,int y,int z,int s){uint32_t h=(uint32_t)x*374761393u+(uint32_t)y*668265263u+(uint32_t)z*2147483647u+(uint32_t)s*1274126177u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2246822519u;return h^(h>>13);}
SI float h01(int x,int y,int z,int s){return hsh(x,y,z,s)*(1.f/4294967296.f);}
SI float gdot(uint32_t h,float x,float y,float z){ // 12 gradient directions
  h&=15;float u=h<8?x:y,v=h<4?y:(h==12||h==14?x:z);return ((h&1)?-u:u)+((h&2)?-v:v);}
static float gn(v3 p,int s){ // gradient noise, about -1..1
  float fx=floorf(p.x),fy=floorf(p.y),fz=floorf(p.z);int X=(int)fx,Y=(int)fy,Z=(int)fz;float x=p.x-fx,y=p.y-fy,z=p.z-fz;
  float u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10),w=z*z*z*(z*(z*6-15)+10);
  float a=mix(gdot(hsh(X,Y,Z,s),x,y,z),gdot(hsh(X+1,Y,Z,s),x-1,y,z),u),b=mix(gdot(hsh(X,Y+1,Z,s),x,y-1,z),gdot(hsh(X+1,Y+1,Z,s),x-1,y-1,z),u);
  float c=mix(gdot(hsh(X,Y,Z+1,s),x,y,z-1),gdot(hsh(X+1,Y,Z+1,s),x-1,y,z-1),u),d=mix(gdot(hsh(X,Y+1,Z+1,s),x,y-1,z-1),gdot(hsh(X+1,Y+1,Z+1,s),x-1,y-1,z-1),u);
  return mix(mix(a,b,v),mix(c,d,v),w);}
static float fbm(v3 p,int oct,int s){float a=.5f,r=0;for(int i=0;i<oct;i++){r+=a*gn(p,s+i);p=V(p.y*2.03f+17.1f,p.z*2.01f-9.2f,p.x*2.02f+3.7f);a*=.5f;}return r*1.35f;}
static float ridged(v3 p,int oct,int s){float a=.5f,r=0;for(int i=0;i<oct;i++){r+=a*(1-2*fabsf(gn(p,s+i)));p=V(p.y*2.03f+17.1f,p.z*2.01f-9.2f,p.x*2.02f+3.7f);a*=.5f;}return r;}
// worley: returns F1, F2 distances and the id hash of nearest cell; jit 0..1
static float vor(v3 p,float jit,int s,float*f2,uint32_t*id,v3*cen){float fx=floorf(p.x),fy=floorf(p.y),fz=floorf(p.z);float a=9,b=9;uint32_t k=0;v3 cc=V(0,0,0);
  for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)for(int l=-1;l<2;l++){int X=(int)fx+i,Y=(int)fy+j,Z=(int)fz+l;uint32_t h=hsh(X,Y,Z,s);
   v3 c=V(X+.5f+jit*((h&1023)/1023.f-.5f),Y+.5f+jit*(((h>>10)&1023)/1023.f-.5f),Z+.5f+jit*(((h>>20)&1023)/1023.f-.5f));
   v3 d=sub(p,c);float q=dot(d,d);if(q<a){b=a;a=q;k=h;cc=c;}else if(q<b)b=q;}
  if(f2)*f2=sqrtf(b);if(id)*id=k;if(cen)*cen=cc;return sqrtf(a);}
SI float idf(uint32_t h,int k){return ((h*(2654435761u+2u*k))>>12)/1048576.f;}
// colour: sRGB hex to linear
SI float s2l(float c){return c<=.04045f?c/12.92f:powf((c+.055f)/1.055f,2.4f);}
SI v3 hex(int h){return V(s2l(((h>>16)&255)/255.f),s2l(((h>>8)&255)/255.f),s2l((h&255)/255.f));}
SI float lum(v3 c){return .2126f*c.x+.7152f*c.y+.0722f*c.z;}
SI v3 satur(v3 c,float s){float l=lum(c);return V(mx(l+(c.x-l)*s,0),mx(l+(c.y-l)*s,0),mx(l+(c.z-l)*s,0));}
// spline helper: Catmull-Rom over n rows of m values, t in 0..n-1
SI void crom(const float*k,int n,int m,float t,float*o){t=cl(t,0,n-1.0001f);int i=(int)t;float f=t-i;int a=i>0?i-1:0,b=i,c=i+1<n?i+1:n-1,d=i+2<n?i+2:n-1;
  for(int j=0;j<m;j++){float A=k[a*m+j],B=k[b*m+j],C=k[c*m+j],D=k[d*m+j];o[j]=B+.5f*f*(C-A+f*(2*A-5*B+4*C-D+f*(3*(B-C)+D-A)));}}
// piecewise-linear lookup in (x,y) table
SI float lut(const float*k,int n,float x){if(x<=k[0])return k[1];for(int i=1;i<n;i++)if(x<=k[2*i]){float t=(x-k[2*i-2])/(k[2*i]-k[2*i-2]);t=t*t*(3-2*t)*.5f+t*.5f;return mix(k[2*i-1],k[2*i+1],t);}return k[2*n-1];}
extern float PRM[64]; // free parameters set from python
float map(v3 p); void shade(v3 p,v3 n,float ao,v3*rgb,float*rough);
// mean curvature-ish: >0 on edges and bumps, <0 in crevices, at scale r
static float curv(v3 p,float r){float a=map(V(p.x+r,p.y,p.z))+map(V(p.x-r,p.y,p.z))+map(V(p.x,p.y+r,p.z))+map(V(p.x,p.y-r,p.z))+map(V(p.x,p.y,p.z+r))+map(V(p.x,p.y,p.z-r));return a/(6*r)-map(p)/r;}
