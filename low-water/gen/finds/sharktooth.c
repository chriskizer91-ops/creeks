#include "fk.h"
// PRM[0]: 0 = Cretoxyrhina (smooth blade), 1 = Squalicorax (saw edge). Inner (tongue) face toward +Z, tip up (+Y). cm.
#define L(t,x) lut(t,sizeof(t)/8,x)
#ifdef SQUAL
#define SQ_ 1
static const float XL[]={-.62f,-1.02f, -.45f,-1.03f, -.15f,-.93f, .10f,-.74f, .35f,-.46f, .60f,-.14f, .80f,.15f, .95f,.42f, 1.04f,.66f};
static const float XR[]={-.62f,1.04f, -.45f,1.06f, -.25f,.98f, -.12f,.80f, -.02f,.60f, .06f,.50f, .20f,.52f, .45f,.60f, .75f,.67f, 1.04f,.70f};
#define YT 1.045f
#define TH .30f
#define KN 21
#else
#define SQ_ 0
static const float XL[]={-1.35f,-1.42f, -1.0f,-1.36f, -.7f,-1.14f, -.35f,-.92f, .2f,-.72f, .9f,-.52f, 1.6f,-.27f, 2.1f,-.03f, 2.42f,.15f, 2.58f,.27f};
static const float XR[]={-1.35f,1.42f, -1.0f,1.36f, -.7f,1.12f, -.35f,.90f, .2f,.72f, .9f,.60f, 1.6f,.49f, 2.1f,.42f, 2.42f,.36f, 2.58f,.30f};
#define YT 2.60f
#define TH .52f
#define KN 51
#endif
static float neckY(float x,float z){ // where enamel ends: an arch over the middle of the root
#ifdef SQUAL
  float w=.95f;float a=z>0?-.20f:-.38f;return a-.30f*sq(x/w)*0+(-.10f)*fabsf(x)/w+.09f*(1-sq(sat(fabsf(x)/w)))+.012f*gn(V(x*6,z,1),KN);
#else
  float w=1.35f;float a=z>0?-.42f:-.72f;return a-.42f*powf(sat(fabsf(x)/w),1.5f)+.02f*gn(V(x*4,z,1),KN);
#endif
}
static float edgeSaw(v3 p,float sgn,float w){
#ifdef SQUAL
  float s=(p.y*1.0f-sgn*p.x*(sgn<0?.80f:.05f))/(sgn<0?.078f:.060f)+.35f*gn(V(p.x*2,p.y*2,3),KN+9);float f=s-floorf(s);float wear=.75f+.35f*gn(V(p.x*3,p.y*3,8),KN+8);return .030f*powf(sinf(PI*f),.7f)*wear*ss(-.45f,-.2f,p.y);
#else
  return .010f*gn(V(p.x*6,p.y*6,2),KN+9)-.035f*ss(.32f,.5f,gn(V(p.x*2.7f,p.y*2.7f,sgn),KN+10));
#endif
}
static float crown(v3 p,float*ss_){float y=cl(p.y,-3,YT);float a=L(XL,y),b=L(XR,y);float m=(a+b)*.5f,h=mx((b-a)*.5f,.02f);float sg=p.x>m?1:-1;float s0=fabsf(p.x-m)/h;h+=edgeSaw(p,sg,h)*ss(.80f,.98f,s0+.02f/h);h=mx(h,.014f);
  float s=fabsf(p.x-m)/h;float ty=sat((YT-p.y)/(YT+.6f));float T=TH*(.28f+.72f*powf(ty,.8f));float zz=p.z;float Tz=zz>0?T:T*.42f; // tongue side bulges, lip side nearly flat
  float bend=.10f*sq(sat(p.y/YT));zz-=bend;
  float pw=1.75f;float g=len2(1/Tz,pw*powf(mn(s,1.2f),pw-1)/h);float d=(fabsf(zz)/Tz+powf(s,pw)-1)/g;
  float tip=p.y-YT;d=smax(d,tip,.03f);if(ss_)*ss_=s;return d;}
static float root(v3 p){
#ifdef SQUAL
  float y=p.y;float x=p.x-.02f;float arch=-.80f-.05f*x+.30f*gauss(x,.52f)-.03f*cosf(x*5);float top=-.10f;
  float yc=(arch+top)*.5f,hy=(top-arch)*.5f;float hx=1.02f-.35f*sq(sat(-(y+.38f)*1.6f));
  float d=sdBox2(x,y-yc,hx,hy,.17f);float zc=.03f;float hz=.235f*(1-.35f*sq(x/1.05f))*(1+.22f*gauss(y+.34f,.20f)*(p.z>0));float g=smax(d,fabsf(p.z-zc)-hz,.24f);
  g=smax(g,-(len2(x*1.0f+.03f*gn(V(1,y*4,0),KN+3),(p.z-.33f)*1.4f)-.07f),.06f);
#else
  float s=p.x>0?1:-1;float t;v3 q=V(fabsf(p.x),p.y,p.z);
  float d=sdCap(V(q.x,q.y,(q.z-.10f)*1.25f),V(.35f,-.80f,.02f),V(1.28f+.04f*s,-1.46f+.05f*s,-.02f),.52f,.41f,&t);
  d=smin(d,sdEll(sub(p,V(0,-.72f,.24f)),V(.78f,.44f,.40f)),.30f);                 // the bulge on the tongue side
  d=smax(d,p.y+.36f+.42f*powf(sat(fabsf(p.x)/1.35f),1.5f),.22f);d=smax(d,-(p.z+.40f),.2f);
  d=smax(d,-(len2(p.x+.03f*gn(V(1,p.y*3,0),KN+3),(p.z-.70f)*.8f)-.085f),.07f);     // blood-supply groove
  float g=d;
#endif
  return g;}
static float ckd(v3 p){float a=fabsf(p.x*.96f+p.y*.10f+.10f*gn(mul(p,1.5f),KN+30)+.04f*gn(mul(p,6),KN+31)-.12f);float b=fabsf(p.x*.80f-p.y*.45f+.42f+.12f*gn(mul(p,1.7f),KN+32)+.03f*gn(mul(p,7),KN+33));float c=fabsf(p.y*.97f+p.x*.35f-.55f*YT+.15f*gn(mul(p,2.f),KN+34)+.03f*gn(mul(p,9),KN+35));
  return mn(a+.06f*ss(.55f*YT,.8f*YT,p.y),mn(b+.05f*ss(.1f,.5f,p.y),c+.03f*ss(-.1f,.25f,p.x*1.5f)));}
float map(v3 p){
#ifdef SQUAL
  float bd=sdBox(sub(p,V(0,0,0)),V(1.12f,1.12f,.42f),.1f);
#else
  float bd=sdBox(sub(p,V(0,.35f,0)),V(1.75f,2.35f,.75f),.1f);
#endif
  if(bd>.2f)return bd*.9f;
  float s;float c=crown(p,&s),r=root(p);float ny=neckY(p.x,p.z);
  c=smax(c,ny-.10f-p.y,.05f);
  float k=mn(c,r);if(k>.12f)return k*.7f;
  // enamel: very smooth, long faint wrinkles near the neck
  float w=ss(.55f*YT,-.3f,p.y);c+=.0045f*w*gn(V(p.x*13+.8f*gn(mul(p,2),KN+4),p.y*1.4f,p.z*3),KN+5)+.006f*gn(mul(p,2.2f),KN+6);
  float cd=ckd(p);c+=.007f*(1-ss(0,.011f,cd));
  float lip=smax(c-.010f,-(p.y-ny)*.8f,.02f); // enamel ends in a tiny step over the root
  float lo=c+.035f;lo=smax(lo,p.y-ny-.12f,.05f);
  r+=.030f*gn(mul(p,2.6f),KN+11)+.016f*gn(mul(p,6.5f),KN+12)+.006f*gn(mul(p,17),KN+13);
  {uint32_t id;float v=vor(V(p.x*5.5f,p.y*4.0f,p.z*5.5f),1,KN+14,0,&id,0);float R=.05f+.16f*idf(id,1)*idf(id,2);if(idf(id,3)>.55f)r+=.05f*(1-ss(R*.4f,R,v));v=vor(V(p.x*19+2*gn(mul(p,5),KN+37),p.y*9,p.z*19),1,KN+16,0,0,0);r+=.013f*(1-ss(.1f,.5f,v))*ss(-.3f,.3f,gn(mul(p,2.3f),KN+15))+.012f*gn(V(p.x*14,p.y*3.5f,p.z*14),KN+36);}
  // worn corner
  r=smax(r,-(sdEll(sub(p,V(SQ_?-1.02f:1.68f,SQ_?-.75f:-1.75f,.05f)),V(SQ_?.20f:.30f,SQ_?.16f:.22f,.5f))+.05f*gn(mul(p,5),KN+17)),.04f);
  float d=smin(smin(r,lo,.05f),lip,.012f);return d*.72f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){float ny=neckY(p.x,p.z);float s;crown(p,&s);float c1=curv(p,.025f),c2=curv(p,.09f);float m=fbm(mul(p,1.1f),4,KN+20),m2=fbm(mul(p,4.5f),4,KN+21);
  float en=ss(-.012f,.012f,p.y-ny+.01f);float h=sat((p.y+.4f)/(YT+.4f));
#ifdef SQUAL
  v3 a=hex(0xa8763a),b=hex(0x7f7768),t=hex(0x5b5f62),e=hex(0xc79a5a),rc=hex(0xa8916c),rd=hex(0x6d553a);
#else
  v3 a=hex(0xa58a66),b=hex(0x7c7468),t=hex(0x9a8466),e=hex(0xcdb58c),rc=hex(0xb8a684),rd=hex(0x7b6245);
#endif
  v3 k=mixv(a,b,ss(.15f,.62f,h+.25f*m));k=mixv(k,t,ss(.55f,.95f,h+.15f*m2));
  float lon=gn(V(p.x*7+.8f*gn(mul(p,1.5f),KN+22),p.y*.7f,p.z*4),KN+23);k=mul(k,1+.16f*lon+.10f*m2);
  k=mixv(k,e,.55f*ss(.72f,1.0f,s)*ss(-.3f,.3f,p.y));                       // thin edge glows lighter
  k=mixv(k,hex(0x4a3524),.40f*ss(.12f,.5f,fbm(mul(p,2.1f),3,KN+24)));
  float cd=ckd(p);k=mixv(k,hex(0x2e2118),.72f*(1-ss(.002f,.014f,cd)));
  float ro=.17f+.06f*sat(m2+.3f)+.10f*ss(.1f,.5f,fbm(mul(p,3),2,KN+25));
  float band=ss(.17f,.02f,p.y-ny);k=mixv(k,mixv(hex(0x4d3a2a),a,.35f),.70f*band);ro+=.16f*band;            // dull neck band
  v3 r=mixv(rc,rd,ss(-.3f,.45f,m+.5f*m2));r=mixv(r,hex(0xd3c4a2),.45f*sat(c2*1.6f));r=mixv(r,hex(0x4b3826),.75f*sat(-c1*2)+.25f*sat(-c2*2));r=mixv(r,hex(0x97602f),.30f*ss(.1f,.45f,fbm(mul(p,1.9f),3,KN+26)));
  k=mixv(r,k,en);ro=mix(.86f,ro,en);*rgb=mul(k,.62f+.38f*sat(ao*1.35f));*rough=cl(ro,.13f,.95f);}
#include "fk_run.h"
