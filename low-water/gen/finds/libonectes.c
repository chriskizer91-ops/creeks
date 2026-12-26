#include "fk.h"
// Libonectes morgani lying on its side in the shale. World: cm, XY = wall, +Z = toward the viewer, wall surface near z=0.
// Every bone is one entry in a list made by libonectes.py. Local axes of a vertebra: +x toward the tail, +y up the back, +z toward the viewer.
typedef struct{int type,id;float s;v3 pos;float R[9];float br;float p[8];float seed;float tone;} Bone;
static Bone BN[512];static int NB=0;static int CUR=-1;static float ZG=0; static int GROUND=0;
enum{CERV=0,DORS=1,RIB=2,GAST=3,HUM=4,PEB=5,PHAL=6,SLAB=7,STONE=8,SKULL=9,PLATE=10,TOOTH=11};
void k_bones(const float*d,int n){NB=n;for(int i=0;i<n;i++){const float*q=d+32*i;Bone*b=BN+i;b->type=(int)q[0];b->id=i;b->s=q[1];b->pos=V(q[2],q[3],q[4]);for(int k=0;k<9;k++)b->R[k]=q[5+k];b->br=q[14];b->seed=q[15];b->tone=q[16];for(int k=0;k<8;k++)b->p[k]=q[17+k];}}
void k_cur(int i,int ground){CUR=i;GROUND=ground;}
SI v3 toL(const Bone*b,v3 p){v3 q=sub(p,b->pos);const float*R=b->R;return V(R[0]*q.x+R[3]*q.y+R[6]*q.z,R[1]*q.x+R[4]*q.y+R[7]*q.z,R[2]*q.x+R[5]*q.y+R[8]*q.z);}
#define L(t,x) lut(t,sizeof(t)/8,x)
SI float ell2(float y,float z,float hy,float hz,float n){ // superellipse section with a decent distance
  float a=fabsf(y)/hy,b=fabsf(z)/hz;float an=powf(a,n),bn=powf(b,n);float k=powf(an+bn+1e-12f,1/n);float g=len2(powf(a,n-1)/hy,powf(b,n-1)/hz)*powf(k,1-n);return k<.05f?-mn(hy,hz)*.95f:(k-1)/mx(g,.02f);}
SI float sdBez(v3 p,v3 a,v3 b,v3 c,float r0,float r1,float r2){float t;float d1=sdCap(p,a,b,r0,r1,&t),d2=sdCap(p,b,c,r1,r2,&t);return smin(d1,d2,mn(r1,1.f)*.6f);}
// ---------------------------------------------------------------- neck bones
static float vert(v3 p,const Bone*b,int dors){float Le=b->p[0],H=b->p[1],W=b->p[2],S=b->p[3],rs=b->p[4];float hl=Le*.5f;
  v3 o=p;p.x+=.05f*H*gn(mul(p,1.1f/H),3+(int)b->seed);p.y+=.04f*H*gn(mul(p,1.2f/H),5+(int)b->seed);
  float u=p.x/hl;float au=fabsf(u);
  // centrum: a spool, waisted, with raised lips; elasmosaurs have a ridge along the side
  float waist=1-(dors?.17f:.13f)*(1-sq(sat(au)))+.035f*gauss(au-.90f,.10f);
  float rr=ell2(p.y,p.z,H*.5f*waist,W*.5f*waist,2.15f);
  if(!dors)rr-=.055f*H*gauss(p.y-.10f*H,.07f*H)*ss(.98f,.45f,au)*(p.z>0);
  float cap=fabsf(p.x)-hl+.10f*H*sq(sat(1-len2(p.y,p.z)/(.42f*H)))*1.0f; // dished ends
  float d=smax(rr,cap,.09f*H);
  // neural arch
  float az=p.z;float ay=p.y-.62f*H;float ped=sdBox(V(p.x+.02f*Le,ay,az),V(.35f*Le*(1-.18f*(ay/(.2f*H))),.24f*H,.235f*W*(1-.22f*(ay/(.24f*H)))),.10f*H);
  d=smin(d,ped,.07f*H);
  float t;float pre=sdEll(rz(sub(p,V(-.52f*Le,.79f*H,.17f*W)),-.18f),V(.23f*Le,.085f*H,.13f*W));float post=sdEll(rz(sub(p,V(.50f*Le,.93f*H,.15f*W)),-.10f),V(.24f*Le,.085f*H,.12f*W));
  d=smin(d,pre,.10f*H);d=smin(d,post,.10f*H);
  // neural spine: a tall blade, waisted low down, fanned and rough along the top, rising out of the arch in one sweep
  float y0=.80f*H,sy=(p.y-y0)/S;float sc=cl(sy,-.2f,1.1f);float lean=(.05f+.13f*sc)*Le+.05f*Le*sinf(b->seed*2);
  float wx=(dors?.31f:.355f)*Le*(1+.05f*sinf(b->seed)+.24f*sq(sat(1-sc*2.6f))+(dors?.16f:.10f)*sq(sat(sc))-.10f*gauss(sc-.35f,.25f));
  float xx=p.x-lean;float th=(.050f+.13f*sq(sat(1-sc*1.6f))+.035f*ss(.70f,1,sc)-.012f*sq(xx/wx))*H*(1+.12f*gn(V(p.x*2/H,p.y*2/H,b->seed),6));
  float ytop=S*(1-.07f*sq(xx/wx)*1.2f+.035f*gn(V(p.x*3/H,b->seed,2),9));
  float bb=sdBox2(xx,p.y-y0-S*.5f,wx,ytop-S*.5f,.13f*Le);float bl=smax(bb,fabsf(p.z)-th,mx(th*1.2f,.02f*H));
  float br=(p.y-y0-S*(1-b->p[5])+.10f*S*gn(V(p.x*2.2f/H,3,b->seed),7)+.05f*S*gn(V(p.x*7/H,1,b->seed),8));if(b->p[5]>0)bl=smax(bl,br,.03f*H);
  d=smin(d,bl,.17f*H);
  if(!dors){ // short neck rib: a little hatchet blade pointing down and back
    v3 r=sub(p,V(-.03f*Le,-.27f*H,.38f*W));d=smin(d,sdEll(r,V(.21f*Le,.13f*H,.13f*W)),.10f*H);
    if(rs>0){float rl=rs*H*1.08f;float t2=cl(-r.y/rl,0,1.15f);float xc=(.02f+.15f*t2*t2)*Le,hw=Le*(.145f+.15f*ss(.15f,.75f,t2)-.10f*ss(.80f,1.08f,t2));
      float zc=(.10f*sinf(t2*2.2f)-.07f*t2)*W;float bx=(fabsf(r.x-xc-.035f*Le*gn(V(b->seed,t2*3,1),4))-hw)*.9f;float by=-r.y-rl+.05f*rl*gn(V(r.x*4/H,b->seed,3),5)+.5f*rl*sq((r.x-xc)/(Le*.5f));
      float bl2=smax(smax(bx,by*.85f,.10f*H),fabsf(r.z-zc)-(.085f-.035f*t2)*H,.055f*H);bl2=smax(bl2,r.y-.08f*H,.08f*H);d=smin(d,bl2,.10f*H);}
  }else{ // trunk: strong side process reaching toward us, snapped short
    float tp=sdCap(p,V(-.02f*Le,.74f*H,.20f*W),V(.06f*Le,.90f*H,.20f*W+rs*H),.17f*H,.13f*H,&t);tp=smax(tp,p.z-(.18f*W+rs*H)+.05f*H*gn(mul(p,4/H),9),.03f*H);d=smin(d,tp,.12f*H);}
  return d;}
// ---------------------------------------------------------------- skull, left side. snout tip x=0, jaw joint x~44.7, y=0 at the upper tooth line of the snout
static const float TOP[]={-.2f,1.5f, .5f,2.3f, 3,2.75f, 6,3.0f, 12.7f,3.9f, 19,4.75f, 24,5.45f, 27,6.35f, 30,7.2f, 33,7.8f, 35,8.0f, 38,7.75f, 40.5f,6.9f, 42.5f,5.6f, 44.3f,2.6f, 45.4f,-3};
static const float MARG[]={0,0, 3,-.55f, 5,-.75f, 7.6f,-.9f, 10.6f,-1.75f, 14,-2.25f, 21,-2.55f, 29,-3.05f, 32.5f,-3.35f, 35,-2.95f, 37.5f,-3.7f, 40,-5.6f, 42.5f,-8.3f, 44.7f,-9.6f};
static const float WID[]={-.3f,1.0f, 1,2.0f, 3,2.75f, 5,3.25f, 7.5f,3.6f, 10,4.4f, 13,5.4f, 16,6.0f, 20,7.1f, 25,7.9f, 30,8.4f, 35,8.8f, 40,9.1f, 44,8.8f, 46,7.6f, 50,5.8f};
static const float JTOP[]={0,-1.15f, 5,-2.1f, 10,-3.15f, 20,-3.85f, 27,-4.1f, 31,-3.3f, 33.5f,-3.5f, 37,-5.6f, 42,-8.8f, 44.5f,-10.5f, 46.5f,-10.2f, 50.2f,-8.9f};
static const float JBOT[]={-.2f,-2.6f, 1.2f,-3.9f, 4,-5.0f, 10,-6.2f, 20,-7.9f, 30,-9.8f, 36,-11.0f, 42,-12.3f, 46.5f,-12.4f, 49,-11.4f, 50.4f,-9.8f};
static const float UT[][2]={{.5f,1.7f},{2.1f,2.7f},{4.0f,3.6f},{6.2f,2.7f},{8.0f,2.2f},{9.6f,2.0f},{11.2f,4.3f},{13.2f,4.8f},{15.0f,2.7f},{16.4f,2.4f},{17.7f,2.3f},{19.0f,2.0f},{20.4f,1.9f},{21.7f,1.7f},{22.9f,1.5f},{24.0f,1.35f},{25.1f,1.2f},{26.1f,1.1f},{27.0f,.95f}};
static const float LT[][2]={{1.2f,2.3f},{3.1f,3.9f},{5.2f,4.1f},{7.2f,3.9f},{8.9f,2.9f},{10.4f,2.6f},{12.2f,2.4f},{14.1f,2.6f},{15.7f,2.7f},{17.1f,2.4f},{18.4f,2.2f},{19.8f,2.0f},{21.1f,1.8f},{22.4f,1.6f},{23.6f,1.4f},{24.7f,1.2f}};
#define SQZ .74f        // the shale has pressed the head flatter
static float tooth(v3 p,float x,float TLn,int up,float*along){ // slender curved cone
  float w=L(WID,x)*SQZ*.97f+.12f;float y=up?L(MARG,x)+.25f:L(JTOP,x)-.25f;float sg=up?-1:1;float j=h01((int)(x*10),up,3,4)-.5f,j2=h01((int)(x*10),up,5,4)-.5f;
  float lean=(.30f+.25f*j)*TLn-.16f*TLn*(x<4.5f);
  v3 a=V(x-.10f*lean,y-sg*.35f,w-.30f),m=V(x+.05f*lean,y+sg*TLn*.55f,w+.20f*TLn),c=V(x+lean,y+sg*TLn*(1+.06f*j2),w+.05f*TLn);
  float r=mn(.095f*TLn+.13f,.50f);float best=1e3f,bt=0;v3 pr=a;const int NS=6;
  for(int i=1;i<=NS;i++){float t=i/(float)NS;v3 q=add(add(mul(a,sq(1-t)),mul(m,2*t*(1-t))),mul(c,t*t));v3 pa=sub(p,pr),ba=sub(q,pr);float u=sat(dot(pa,ba)/dot(ba,ba));float tt=(i-1+u)/NS;float d=len(sub(pa,mul(ba,u)))-r*powf(1.0f-.97f*tt,.72f)*(1-.12f*gauss(tt-.10f,.08f));if(d<best){best=d;bt=tt;}pr=q;}
  if(along)*along=bt;return best;}
static float skullTeeth(v3 p,float*al){float d=1e3f;if(p.y>1.5f||p.y<-9.5f||p.x>30||p.z<0)return mx(mx(p.y-1.0f,-9.0f-p.y),mx(p.x-29.5f,-p.z))+.4f;
  for(int i=0;i<19;i++){if(fabsf(p.x-UT[i][0]-.4f)>2.6f)continue;if(i==4||i==14)continue;float a;float q=tooth(p,UT[i][0],UT[i][1],1,&a);if(q<d){d=q;if(al)*al=a;}}
  for(int i=0;i<16;i++){if(fabsf(p.x-LT[i][0]-.4f)>2.6f)continue;if(i==10)continue;float a;float q=tooth(p,LT[i][0],LT[i][1],0,&a);if(q<d){d=q;if(al)*al=a;}}
  return d>900?2.2f:d;}
static float skullBase(v3 p,int*part){ // part: 1 = lower jaw
  float x=p.x;p.z/=SQZ;float w=L(WID,x),yt=L(TOP,x),yb=L(MARG,x);
  float back=ss(24.5f,28.5f,x);
  // snout and cheek
  float bar=mix(yt,mix(mix(3.6f,1.9f,ss(26,33,x)),3.1f,ss(36,43,x)),back);   // top edge of the cheek behind the eye
  float yc=(bar+yb)*.5f,hy=(bar-yb)*.5f;float zc=mix(0,w-1.15f,ss(27,30.5f,x)),hz=mix(w,1.15f,ss(27,30.5f,x));
  float rnd=mix(2.1f,3.2f,sat(back+ss(12,20,x)*.3f));float zz=p.z-zc;
  float d=ell2(p.y-yc,zz,hy,hz,rnd);
  d=smax(d,-x-.25f-.30f*sq(cl(p.y-1.0f,-1.6f,1.6f)),.7f);d=smax(d,x-45.6f,.6f);
  // brain case and tall midline crest
  if(x>22){float cw=.45f+1.9f*sq(sat((yt-p.y)/7.5f))+.9f*ss(.2f,.9f,sat((yt-p.y)/9));float cr=ell2(p.y-(yt-6.2f)*.98f,p.z,6.2f,cw+.55f,4.2f);cr=mx(cr,sdBox2(p.y-(yt+(-5.5f))*.5f,p.z,(yt+5.5f)*.5f,cw+.4f,.4f));
    cr=smax(cr,24.5f-x,1.2f);cr=smax(cr,x-43.4f,1.0f);d=smin(d,cr,.9f);}
  // bar behind the eye, arch at the back, jaw hinge
  d=smin(d,sdBez(p,V(25.6f,5.3f,2.6f),V(26.6f,4.2f,5.9f),V(27.6f,1.6f,7.6f),1.0f,.95f,1.3f),.9f);
  d=smin(d,sdBez(p,V(40.8f,6.6f,1.2f),V(43.4f,4.2f,5.2f),V(44.4f,-.5f,7.9f),1.25f,1.45f,1.6f),1.0f);
  d=smin(d,sdBez(p,V(44.4f,-.5f,7.9f),V(44.6f,-5,8.0f),V(44.7f,-9.0f,7.8f),1.6f,1.45f,1.35f),.8f);
  // eye socket, nostril, window under the crest, hollow above the jaw joint
  float eye=sdEll(rz(sub(p,V(21.4f,2.45f,7.4f)),-.16f),V(3.5f,2.05f,6.2f));d=smax(d,-eye,.45f);
  float eo=len2((p.x-21.4f)/3.5f,(p.y-2.45f)/2.05f);d-=.16f*gauss(eo-1.16f,.13f)*(p.z>2); // raised rim
  float nar=sdEll(rz(sub(p,V(15.0f,1.45f,5.5f)),-.14f),V(1.35f,.50f,2.2f));d=smax(d,-nar,.25f);
  // lower jaw
  float jt=L(JTOP,x),jb=L(JBOT,x);float jc=(jt+jb)*.5f,jh=mx((jt-jb)*.5f,.3f);float jw=w*.965f;float jz=mix(0,jw-1.4f,ss(5,9,x)),jhz=mix(jw,1.4f,ss(5,9,x));
  float jd=ell2(p.y-jc,p.z-jz,jh,jhz,2.6f);jd=smax(jd,-x-.05f,.7f);jd=smax(jd,x-50.3f,.8f);
  float fos=sdEll(sub(p,V(37.5f,-7.6f,jw+.6f)),V(4.2f,1.0f,1.0f));jd=smax(jd,-fos,.9f);
  jd-=.18f*gauss(p.y-(jb+.32f*(jt-jb)),.45f)*ss(24,32,x);
  if(part)*part=jd<d;
  return mn(d,jd)*mix(1.f,SQZ,.75f);}
static float sutures(v3 p){float x=p.x,y=p.y;float zg=.28f*sinf(x*3.1f)+.17f*sinf(x*7.3f+1)+.10f*sinf(x*15.1f),zy=.28f*sinf(y*3.3f)+.18f*sinf(y*7.9f+2)+.1f*sinf(y*16);float d=9;
  #define SEG(ax,ay,bx,by,wg) {float t;float q=sdSeg2(x+(wg)*zy*1.2f,y+(wg)*zg,ax,ay,bx,by,&t);d=mn(d,q);}
  SEG(8.8f,-1.2f,13.2f,1.35f,.5f) SEG(16.6f,1.7f,18.0f,2.2f,.4f) SEG(13.2f,1.4f,17.5f,3.4f,.4f) SEG(17.5f,3.4f,25,5.3f,.4f) // premaxilla
  SEG(19.0f,.3f,22,-.6f,.4f) SEG(22,-.6f,31.5f,-2.6f,.5f) // cheek bone over the tooth bone
  SEG(34.5f,1.9f,34,-2.9f,.9f) SEG(25.5f,1.0f,27.5f,-.8f,.5f) SEG(27.5f,-.8f,28.5f,1.8f,.5f)
  SEG(31.5f,-3.9f,33.0f,-6.7f,1.5f) SEG(33.0f,-6.7f,29.5f,-9.6f,1.2f) SEG(33.0f,-6.9f,45,-10.9f,.4f) // lower jaw
  return d;}
static float prims(v3 p,const Bone*b){float t;switch(b->type){
  case CERV:return vert(p,b,0);case DORS:return vert(p,b,1);case SKULL:return skullBase(p,0);
  case TOOTH:{int i=(int)b->p[0],up=(int)b->p[1];float x=up?UT[i][0]:LT[i][0],ln=up?UT[i][1]:LT[i][1];float q=fabsf(p.x-x-.4f)-2.2f;return q>1.f?q:tooth(p,x,ln,up,0);}
  case RIB:{ // p: R radius of curve, half-angle, thick a (in plane), thick b, head swell, broken gap angle, gap size
    float R=b->p[0],A=b->p[1],a=b->p[2],c=b->p[3];v3 q=V(p.x,p.y+R*cosf(A)*.0f+R,p.z);float an=atan2f(q.x,q.y);float ac=cl(an,-A,A);float u=ac/A; // -1 head .. 1 tip
    float rr=R*(1+.05f*u*u*u);v3 c0=V(rr*sinf(ac),rr*cosf(ac),0);v3 dl=sub(q,c0);float cs=cosf(ac),sn=sinf(ac);float rad=dl.x*sn+dl.y*cs,tan=dl.x*cs-dl.y*sn;
    float th=mix(1,.55f,ss(-.2f,1,u))*(1+.12f*gn(V(u*4,b->seed,1),3))*(1+b->p[4]*gauss(u+1,.10f)-.18f*gauss(u+.84f,.10f));
    float d=ell2(rad,p.z,a*th,c*th,2.3f);float dt=mx(fabsf(tan)-.25f*a,0);d=len2(mx(d+.3f*a,0),dt)-.3f*a+mn(d+.3f*a,0);
    if(b->p[6]>0){float ga=b->p[5];float s=(an-ga)*R;float jag=.35f*a*gn(V(rad*1.5f/a,p.z*1.5f/c,b->seed),4);d=smax(d,b->p[6]*.5f-fabsf(s+jag),.08f*a);}
    return d;}
  case GAST:{float R=b->p[0],A=b->p[1],a=b->p[2],c=b->p[3];v3 q=V(p.x,p.y+R,p.z);float an=atan2f(q.x,q.y);float ac=cl(an,-A,A);float u=ac/A;v3 dl=sub(q,V(R*sinf(ac),R*cosf(ac),0));float th=(1-.80f*powf(fabsf(u),1.7f))*(1+.1f*gn(V(u*5,b->seed,1),3));float rad=dl.x*sinf(ac)+dl.y*cosf(ac),tan=dl.x*cosf(ac)-dl.y*sinf(ac);float d=ell2(rad,p.z,a*th,c*th,2);float dt=mx(fabsf(tan),0);return dt>0.01f?len2(mx(d,0),dt)-.05f*a:d;}
  case HUM:{float Le=b->p[0],r=b->p[1],W=b->p[2];float u=sat(p.x/Le);float w=r*(1-.18f*sinf(PI*sat(u*1.6f)))+(W*.5f-r)*powf(ss(.30f,1,u),1.25f);float th=mix(r*.98f,r*.50f,ss(.15f,1,u));float off=.12f*W*ss(.4f,1,u);
    float d=ell2(p.y+off*0,p.z,w,th,2.4f);float e=p.x-Le+.030f*sq(p.y)*(1.f/W)*6+.0f+(p.y>0?.10f:.22f)*fabsf(p.y);d=smax(d,e,.8f);d=smax(d,-p.x-r*.05f,1.2f);
    float hd=sdEll(sub(p,V(-r*.05f,0,0)),V(r*.95f,r*1.25f,r*1.18f));d=smin(d,hd,r*.5f);float tub=sdEll(sub(p,V(r*1.1f,r*.95f,r*.25f)),V(r*1.1f,r*.55f,r*.7f));return smin(d,tub,r*.4f);}
  case PEB:{float a=b->p[0],c=b->p[1],h=b->p[2];int n=(int)b->p[3];float d=-1e3f;for(int i=0;i<n;i++){float an=2*PI*i/n+.35f*(h01(i,(int)b->seed,2,3)-.5f)+b->p[4];float rr=1+.18f*(h01(i,(int)b->seed,4,3)-.5f);float e=(p.x*cosf(an)/a+p.y*sinf(an)/c)-rr*.93f;d=smax(d,e*mn(a,c),.22f*a);}
    float top=fabsf(p.z)-h*(1-.28f*gauss(len2(p.x/a,p.y/c),.6f));return smax(d,top,.35f*h);}
  case PHAL:{float hl=b->p[0]*.5f,w=b->p[1]*.5f,h=b->p[2]*.5f;float u=p.x/hl;float k=.62f+.38f*sq(mn(fabsf(u),1.f));float d=ell2(p.y,p.z,w*k,h*(.75f+.25f*k),2.3f);return smax(d,fabsf(p.x)-hl+.06f*w*sq(p.y/w)*2,.28f*w);}
  case PLATE:{float a=b->p[0],c=b->p[1],h=b->p[2];float ang=atan2f(p.y/c,p.x/a);float r=len2(p.x/a,p.y/c);float rim=1+.16f*gn(V(cosf(ang)*1.6f,sinf(ang)*1.6f,b->seed),3)+.05f*gn(V(cosf(ang)*6,sinf(ang)*6,b->seed),4);float d=(r-rim)*mn(a,c)*.8f;float th=h*(.55f+.75f*gauss(r-.05f,.45f)+.35f*ss(.6f,1,r));return smax(d,fabsf(p.z-.06f*p.x)-th,.6f*h);}
  case SLAB:{float a=b->p[0],c=b->p[1],h=b->p[2];float d=-1e3f;int n=7+((int)b->seed)%3;for(int i=0;i<n;i++){float an=2*PI*i/n+.7f*(h01(i,(int)b->seed,2,3)-.5f);float rr=.80f+.50f*(h01(i,(int)b->seed,4,3)-.5f);float e=(p.x*cosf(an)/a+p.y*sinf(an)/c)-rr+.05f*gn(V(p.x*.5f,p.y*.5f,b->seed),12)+.022f*gn(V(p.x*1.6f,p.y*1.6f,b->seed),13);d=mx(d,e*mn(a,c)*.9f);}
    d+=.35f*h*gn(V(p.x*.35f,p.y*.35f,p.z*1.7f/h),5);float lay=p.z/h+.15f*gn(V(p.x*.15f,p.y*.15f,b->seed),6);float ly=lay*3.2f;float st=(floorf(ly)+ss(.35f,.65f,ly-floorf(ly)))/3.2f;d+=.45f*h*(st-lay)*2.2f+.30f*h*(h01((int)floorf(ly+.5f),(int)b->seed,3,1)-.5f);
    float top=fabsf(p.z+.10f*h*gn(V(p.x*.3f,p.y*.3f,b->seed),7))-h;top+=.35f*h*ss(-.05f,.05f,gn(V(p.x*.16f+b->seed,p.y*.16f,2),8)-.12f);return smax(d,top,.10f*h);}
  case STONE:return sdEll(p,V(b->p[0],b->p[1],b->p[2]));}
  return 1e3f;}
static float size1(const Bone*b){switch(b->type){case CERV:case DORS:return b->p[1];case SKULL:return 12;case TOOTH:return 3;case RIB:case GAST:return b->p[2]*3;case HUM:return b->p[1]*2.4f;case PEB:return b->p[0]*1.6f;case PHAL:return b->p[1]*1.4f;case PLATE:return 9;default:return b->p[0];}}
static float cracks(v3 w,const Bone*b,float sc){ // drying and crushing cracks; distance-like (0 = in the crack)
  float f2;uint32_t id;v3 q=add(mul(V(w.x*.52f,w.y*1.15f,w.z*.8f),sc),V(b->seed*3.1f,b->seed*1.7f,0));q=add(q,mul(V(gn(mul(w,sc*1.6f),11)+.45f*gn(mul(w,sc*5.f),13)+.22f*gn(mul(w,sc*13.f),15),gn(mul(w,sc*1.6f),12)+.45f*gn(mul(w,sc*5.f),14)+.22f*gn(mul(w,sc*13.f),16),0),.34f));float f1=vor(q,1,17,&f2,&id,0);return (f2-f1)/sc;}
static float flake(v3 q,float S){return fbm(mul(V(q.x*.7f,q.y*1.2f,q.z),1.5f/S),4,48)+.05f*gn(mul(q,1.1f),49);} // >.24 : the outer skin of bone has popped off
static float bone(v3 w,const Bone*b,int det){v3 p=toL(b,w);float d=prims(p,b);
  if(!det)return d;
  if(b->type==TOOTH){if(d>.3f)return d;int i=(int)b->p[0],up=(int)b->p[1];float al;tooth(p,up?UT[i][0]:LT[i][0],up?UT[i][1]:LT[i][1],up,&al);float t=d;t+=.014f*gn(V(p.x*7,p.y*.9f,p.z*7),28)*ss(.05f,.15f,al)*ss(1,.6f,al);float c=fabsf(gn(V(p.x*1.7f+b->seed,p.y*.5f,p.z*1.7f),29));return t+.02f*(1-ss(0,.03f,c));}
  if(b->type==SKULL){
    if(d<.5f){float x=p.x;
      d+=.10f*gn(mul(p,.55f),21)+.045f*gn(V(p.x*.9f,p.y*2.1f,p.z*2),22)+.020f*gn(V(p.x*2.2f,p.y*5.5f,p.z*5),23)+.013f*gn(V(p.x*5,p.y*13,p.z*12),24)+.007f*gn(mul(p,14),34);
      float su=sutures(p);d+=.085f*(1-ss(.02f,.15f,su))*(p.z>1);
      // nutrient holes along the jaws and a pitted snout
      {uint32_t id;v3 cc;float c=vor(V(p.x*.95f,p.y*1.3f,0),.9f,25,0,&id,&cc);float yb=L(MARG,cc.x/.95f),jt=L(JTOP,cc.x/.95f);float yy=cc.y/1.3f;int nr=(yy>yb+.2f&&yy<yb+2.4f)||(yy<jt-.4f&&yy>jt-2.0f);float ra=.09f+.13f*idf(id,1);if(nr&&p.x<33&&p.z>1&&idf(id,2)>.35f)d+=.16f*(1-ss(ra*.4f,ra,c));}
      if(x<11){float c=vor(V(p.x*2.6f,p.y*2.6f,p.z*2.6f),1,26,0,0,0);d+=.045f*ss(11,3,x)*(1-ss(.1f,.42f,c));}
      float ck=cracks(p,b,.17f);d+=.10f*(1-ss(.0f,.09f,ck))*ss(-.35f,.1f,gn(mul(p,.22f),27));float ch=cracks(p,b,.52f);d+=.035f*(1-ss(0,.045f,ch))*ss(-.1f,.2f,gn(mul(p,.35f),47));d+=.075f*ss(.235f,.25f,flake(p,11));
      // tooth sockets swell
      float jm=L(MARG,x),jj=L(JTOP,x);float sw=.13f*sinf(x*4.1f)*gauss(p.y-jm-.5f,.6f)*(x<27)+.13f*sinf(x*3.9f+1)*gauss(p.y-jj+.5f,.6f)*(x<25);d-=sw*(p.z>1);}
    return d;}
  if(!det)return d;float S=size1(b);if(d>.06f*S+.25f)return d;
  if(b->type==SLAB){d+=.05f*gn(V(p.x*.9f,p.y*.9f,p.z*5),31)+.025f*gn(V(p.x*2.7f,p.y*2.7f,p.z*9),32)+.010f*gn(mul(p,9),33);float ck=cracks(p,b,.14f);return d+.07f*(1-ss(0,.08f,ck));}
  if(b->type==STONE)return d+.035f*S*gn(mul(p,.9f/S*2),34)+.006f*gn(mul(p,9),35);
  v3 q=add(p,V(b->seed*7.3f,b->seed*3.1f,b->seed));
  d+=.018f*S*gn(mul(q,2.2f/S),36)+.008f*S*gn(mul(q,5.5f/S),37);
  int lon=b->type==RIB||b->type==GAST||b->type==HUM||b->type==PHAL;v3 g;
  if(b->type==RIB||b->type==GAST){float R=b->p[0];float an=atan2f(p.x,p.y+R)*R;float rad=len2(p.x,p.y+R)-R;g=V(an*.5f+b->seed*5,rad*3.4f,p.z*3.4f);}else if(lon)g=V(q.x*.55f,q.y*3.4f,q.z*3.4f);else g=V(q.x*1.2f,q.y*2.0f,q.z*2.0f);
  {float fs=mn(1.f,S*.16f)*.6f+.5f;d+=(.034f*gn(g,38)+.022f*gn(mul(g,2.6f),39)+.012f*gn(mul(g,6.3f),46))*fs;}
  float ck=cracks(p,b,mx(.13f,mn(1.05f/S,.42f)));d+=.012f*S*(1-ss(.0f,.0085f*S+.012f,ck))*ss(-.35f,.15f,gn(mul(q,1.1f/S),40));
  d+=.011f*S*ss(.30f,.32f,flake(q,S));d+=.006f*gn(mul(q,13),44)*mn(1,S*.2f);{float ch=cracks(p,b,mx(.4f,mn(3.2f/S,1.3f)));d+=.0042f*S*(1-ss(0,.007f*S,ch))*ss(-.1f,.2f,gn(mul(q,1.6f/S),47));}
  {uint32_t id;float c=vor(mul(q,1.7f),1,41,0,&id,0);float ra=.10f+.20f*idf(id,1);d+=.07f*(1-ss(ra*.3f,ra,c))*ss(.10f,.45f,gn(mul(q,1.4f/S),42));}
  if(b->type==CERV||b->type==DORS){float u=fabsf(p.x)/(b->p[0]*.5f);float c=vor(mul(q,3.6f),1,43,0,0,0);d+=(.045f*ss(.78f,.98f,u)*(p.y<.5f*S)+.03f*ss(.80f*S+b->p[3]*.75f,.80f*S+b->p[3],p.y)+.012f)*(1-ss(.1f,.45f,c));d+=.010f*S*gn(V(q.x*.5f,q.y*9/S,q.z*9/S),45)*ss(.3f,.9f,u);
    float su=fabsf(p.y-.47f*S-.05f*S*sinf(p.x*7/S)-.025f*S*sinf(p.x*17/S+b->seed));d+=.013f*S*(1-ss(0,.022f*S,su))*(p.z>0)*ss(1.0f,.85f,u);
    if(b->type==CERV&&b->p[4]>0){float r=len2((p.x+.02f*b->p[0])/(.24f*b->p[0]),(p.y+.30f*S)/(.17f*S));d+=.012f*S*(1-ss(0,.10f,fabsf(r-1)))*(p.z>0);}} // where the rib is joined on
  return d;}
float map(v3 w){float d=1e3f;
  if(CUR>=0)d=bone(w,BN+CUR,1);
  else for(int i=0;i<NB;i++){const Bone*b=BN+i;v3 q=sub(w,b->pos);float r=len(q)-b->br;if(r>d-.01f||r>1e2f&&d<1e2f)continue;if(r>6){d=mn(d,r);continue;}d=mn(d,bone(w,b,GROUND!=1));}
  if(GROUND)d=mn(d,w.z-ZG);
  return d*.8f;}
float mapc(v3 w){return CUR>=0?bone(w,BN+CUR,0)*.85f:map(w);}
static float shaleTone(v3 p){return fbm(V(p.x*.12f,p.y*.35f,p.z),3,90);}
void shade(v3 w,v3 n,float ao,v3*rgb,float*rough){const Bone*b=0;float bd=1e9f;
  if(CUR>=0)b=BN+CUR;else for(int i=0;i<NB;i++){v3 q=sub(w,BN[i].pos);if(len(q)-BN[i].br>1)continue;float d=bone(w,BN+i,0);if(d<bd){bd=d;b=BN+i;}}
  if(!b||(CUR<0&&GROUND&&w.z-ZG<bd)){float t=shaleTone(w);*rgb=mixv(hex(0x3d3e40),hex(0x54514c),sat(.5f+t));*rough=.9f;return;}
  v3 p=toL(b,w);float S=size1(b);float r1=mx(.035f,.012f*S),r2=.07f*S;float c1=curv(w,r1),c2=curv(w,r2);
  float m=fbm(V(w.x*.030f,w.y*.045f,b->seed),3,91),m2=fbm(mul(w,.22f),4,92),m3=fbm(mul(w,1.1f),4,93),m4=fbm(mul(w,5),2,94);
  v3 q=add(p,V(b->seed*7.3f,b->seed*3.1f,b->seed));
  if(b->type==SLAB){float ly=gn(V(p.x*.1f,p.y*.1f,p.z*4),95);v3 k=mixv(hex(0x3b3d41),hex(0x5b5852),sat(.45f+m2+.5f*ly));k=mixv(k,hex(0x7a6a4c),.45f*ss(.1f,.5f,m3));k=mixv(k,hex(0x26272a),.5f*sat(-c1*2));*rgb=mul(k,.7f+.3f*ao);*rough=.88f;return;}
  if(b->type==STONE){float h=b->tone;v3 k=h<.33f?hex(0x4a4642):h<.66f?hex(0x7d7264):hex(0x8c5a3e);k=mul(k,1+.35f*m3);k=mixv(k,hex(0xb5aa96),.35f*ss(.2f,.5f,m2+.3f*m4));*rgb=mul(k,.7f+.3f*ao);*rough=.34f+.1f*m3;return;}
  v3 blk=hex(0x261c17),cho=hex(0x46311f),mid=hex(0x6b4a2c),hon=hex(0xa47a45),pal=hex(0xc9a873);
  float t=.36f+b->tone*.13f+.45f*m+.52f*m2+.24f*m3;               // 0 dark .. 1 honey
  float al=0;int isT=b->type==TOOTH;if(isT){int i=(int)b->p[0],up=(int)b->p[1];tooth(p,up?UT[i][0]:LT[i][0],up?UT[i][1]:LT[i][1],up,&al);}if(b->type==SKULL)t+=.05f;
  t+=.20f*sat(c2*1.2f)-.22f*sat(-c2*1.3f);t=sat(t);
  v3 k=t<.33f?mixv(blk,cho,t/.33f):t<.62f?mixv(cho,mid,(t-.33f)/.29f):mixv(mid,hon,(t-.62f)/.38f);
  float gr;{v3 g=(b->type==RIB||b->type==GAST)?V(atan2f(p.x,p.y+b->p[0])*b->p[0]*.5f+b->seed*5,(len2(p.x,p.y+b->p[0])-b->p[0])*5,p.z*5):V(q.x*.7f,q.y*5,q.z*5);gr=gn(g,96)*.6f+gn(mul(g,2.7f),97)*.4f;}
  k=mul(k,1+.24f*gr+.10f*m4);
  k=mixv(k,pal,.55f*sat(c1*1.9f)*sat(.55f+m3)*sat(.3f+t));             // edges rubbed to honey
  k=mixv(k,hex(0x84512a),.32f*ss(.12f,.5f,fbm(mul(w,.35f),3,98)));
  float fl=b->type==SKULL?ss(.235f,.25f,flake(p,11)):ss(.30f,.32f,flake(q,S));if(!isT)k=mixv(k,mixv(mul(k,1.15f),hex(0x9a7a52),.5f),.60f*fl);      // rust bloom
  float ck=b->type==SKULL?cracks(p,b,.17f):cracks(p,b,mx(.13f,mn(1.05f/S,.42f)));float cw=b->type==SKULL?.09f:.0085f*S+.012f;float cm=ss(-.35f,.15f,b->type==SKULL?gn(mul(p,.22f),27)+.1f:gn(mul(q,1.1f/S),40));
  float ci=(1-ss(cw*.35f,cw*1.15f,ck))*cm;float gy=ss(.0f,.25f,fbm(mul(w,.16f),3,99)+.05f);if(!isT)k=mixv(k,mixv(hex(0x17110d),hex(0xcdbf9f),gy),ci*mix(.75f,.80f,gy)); // cracks: dark, or healed with pale gypsum
  float ro=.60f+.14f*m3-.10f*t+.12f*gr+.18f*ci+.10f*m4;
  if(b->type==SKULL&&!isT){float su=sutures(p);k=mixv(k,hex(0x1c120c),.72f*(1-ss(.02f,.13f,su))*(p.z>1));}
  if(isT){k=mixv(hex(0x7a5836),hex(0x2a1c13),ss(.15f,.95f,al+.30f*m3));k=mixv(k,hex(0xa87c48),.45f*ss(.88f,1,al));k=mul(k,1+.22f*gn(V(p.x*9,p.y*.9f,p.z*9),28));ro=.20f+.10f*sat(m3+.3f);k=mixv(k,hex(0x9a7c58),.55f*ss(.22f,.06f,al));ro+=.25f*ss(.22f,.06f,al);}
  if(b->type==SKULL){float eo=len2((p.x-21.4f)/3.5f,(p.y-2.45f)/2.05f);float in=ss(1.02f,.85f,eo);k=mixv(k,mixv(hex(0x3a3a3b),hex(0x5b564c),sat(.5f+m3)),.8f*in);ro=mix(ro,.92f,in);}
  float grime=sat(sat(-c1*1.8f)*.8f+ss(1.6f+1.6f*m2,.1f,w.z-ZG)*.80f+.45f*ss(.25f,.55f,m2-.2f*c2+.15f*m3));grime*=sat(.72f+.8f*m3)*(isT?.35f:1);
  v3 dust=mixv(hex(0x4a4947),hex(0x6f6757),sat(.5f+m2+.5f*m4));k=mixv(k,dust,.80f*grime);ro=mix(ro,.90f,grime);if(!isT)ro=mix(ro,.72f,.7f*fl);
  *rgb=mul(k,.55f+.45f*sat(ao*1.45f));*rough=cl(ro,.16f,.97f);}
#include "fk_run.h"
void k_render2(uint8_t*o,int W,int H,const float*cam,float bx,float by,float bz,float br){k_render(o,W,H,cam,bx,by,bz,br);}
