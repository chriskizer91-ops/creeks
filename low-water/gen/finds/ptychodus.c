#include "fk.h"
// Ptychodus tooth, crown up (+Z). x = across the jaw, y = front-back (back of crown toward -y is slightly notched)
static float crownQ(float x,float y,float*ox,float*oy){float a=1.76f,b=1.40f;y+=.10f*x*x*.55f-.04f; // outline bows
  float X=fabsf(x)/a,Y=fabsf(y)/b;float q=powf(powf(X,3.6f)+powf(Y,3.6f),1/3.6f);if(ox)*ox=X;if(oy)*oy=Y;return q;}
static float ckd(v3 p){ // two old hairline cracks: distance to them
  float a=fabsf(p.x*.55f+p.y*.83f+.31f+.16f*gn(mul(p,1.7f),40)+.05f*gn(mul(p,6),41));float b=fabsf(p.x*.93f-p.y*.36f-.88f+.14f*gn(mul(p,1.9f),42)+.04f*gn(mul(p,7),43));
  return mn(a+.03f*ss(.2f,.5f,gn(mul(p,1.1f),44)),b+.05f*ss(-.2f,.3f,p.y));}
static float ridgeH(v3 p,float*crest){ // returns relief height in cm on the crown top
  float ax=fabsf(p.x);float q=crownQ(p.x,p.y,0,0);
  float wob=.045f*gn(V(p.x*1.3f,p.y*1.1f,3),5)+.022f*gn(V(p.x*4,p.y*3,1),6);
  float end=ss(.55f,1.30f,ax);
  float bend=.42f*end*end*p.y*1.05f; // the ends fan outward and wrap toward the rim
  float yy=(p.y+wob)*(1-.0f)+.10f*ax*ax-bend;
  float sp=.205f;float ph=yy/sp;float ce=cosf(2*PI*ph)*.5f+.5f;float r1=powf(ce,.62f);
  int k=(int)floorf(ph+.5f);float jag=h01(k,p.x>0,3,7)-.5f;float lenv=.92f+.24f*jag-.20f*sq(yy/.95f);
  float side=1-ss(.95f,1.15f,fabsf(yy+.02f));float in=(1-ss(lenv-.20f,lenv+.10f,ax))*side;
  float in2=(1-ss(lenv+.16f,lenv+.36f,ax))*side*(1-in); // each ridge splits in finer ones before the grains
  float r3=powf(cosf(2*PI*(ph*2+.35f*gn(V(p.x*5,p.y*5,2),8)))*.5f+.5f,.8f);
  float rr=(1-q)*1.5f+.06f*gn(V(p.x*3.1f,p.y*3.1f,2),9)+.022f*gn(V(p.x*8,p.y*8,2),19);
  float f=cosf(2*PI*rr/.082f)*.5f+.5f;v3 vp=V(p.x*13+.6f*gn(mul(p,5),20),p.y*13,p.z*11);float f2;float c1=vor(vp,.95f,3,&f2,0,0);
  float gr=ss(.02f,.55f,f2-c1);float brk=ss(-.3f,.45f,gn(V(p.x*4,p.y*4,7),12)+.05f);float r2=mix(gr,f*(.45f+.55f*gr),brk);
  float wear=1-.45f*gauss(len2(p.x*.8f,p.y-.05f),.62f);
  float rest=1-in-in2;float h=in*(.082f*r1*wear+.012f)+in2*(.045f*r3+.008f)+rest*(.030f*r2);if(crest)*crest=in*r1+in2*r3*.9f+rest*r2*.8f;return h;}
float map(v3 p){
  float q=crownQ(p.x,p.y,0,0);float bnd=mx(q*1.4f-1.75f,mx(p.z-1.35f,-p.z-1.5f));if(bnd>.45f)return bnd-.12f;
  {float c0=(q-1)*1.42f,t0=p.z-.95f;float b0=mx(mx(c0,t0),-p.z-1.36f);if(b0>.22f)return b0*.8f-.06f;}
  // crown
  float dome=.66f*expf(-powf(sq(p.x/1.02f)+sq((p.y-.02f)/.98f),1.35f));float top=.10f+dome-.13f*sq(sq(q))+.03f*gn(mul(p,1.1f),2);
  float h=ridgeH(p,0);float side=(q-1)*1.42f;
  float slope=1.f/sqrtf(1+1.0f*dome*dome*2.2f);
  float dt=(p.z-top-h)*slope; float und=-(p.z+.42f)*.92f-.30f*(1-q); // underside rises toward the root
  float cr=smax(smax(dt,side-.7f*h*ss(-.35f,.0f,p.z),.34f),und,.16f);
  cr-=.004f*gn(mul(p,14),31);
  // hairline cracks and one chipped corner
  cr+=.011f*(1-ss(0,.013f,ckd(p)));
  float chip=sdEll(sub(p,V(1.72f,-1.02f,.12f)),V(.40f,.36f,.30f))+.05f*gn(mul(p,3.2f),50)+.012f*gn(mul(p,12),51);cr=smax(cr,-chip,.03f);
  // root: a blocky foot, narrower than the crown, a groove along the bottom, spongy
  v3 r=sub(p,V(.03f,.04f,-.76f));float taper=1+.16f*r.z;float bx=1.16f*taper+.05f*gn(mul(p,1.1f),67),by=.90f*taper+.05f*gn(mul(p,1.2f),68);
  float rt=sdBox(V(r.x,r.y+.07f*r.x*r.x,r.z+.05f*r.x*r.x),V(bx,by,.50f),.40f);
  rt=smax(rt,-(len2(r.y+.10f*gn(V(p.x*1.4f,0,0),60),(r.z+.80f)*.9f)-.50f),.30f);        // groove for the blood supply
  rt=smax(rt,-(len2(r.y-1.15f,r.z+.05f)-.34f+.1f*gn(V(p.x*1.5f,1,0),69)),.3f);
  rt+=.075f*gn(mul(p,1.7f),61)+.030f*gn(mul(p,4.3f),62)+.012f*gn(mul(p,11),59);
  {float g=fbm(mul(p,1.6f),2,64);uint32_t id;v3 q2=V(p.x*4.2f+.5f*gn(mul(p,3),57),p.y*4.2f+.5f*gn(mul(p,3),58),p.z*2.6f);float c=vor(q2,1,63,0,&id,0);float R=.08f+.34f*idf(id,1)*idf(id,2);rt+=.085f*(1-ss(R*.4f,R,c))*ss(-.3f,.2f,g);
   q2=V(p.x*10,p.y*10,p.z*5.5f);c=vor(q2,1,65,0,&id,0);R=.10f+.30f*idf(id,1);rt+=.020f*(1-ss(R*.3f,R,c))*ss(-.2f,.3f,g+.2f);rt-=.005f*gn(mul(p,22),66);}
  return smin(cr,rt,.14f)*.82f;}
void shade(v3 p,v3 n,float ao,v3*rgb,float*rough){
  float q=crownQ(p.x,p.y,0,0);float cz=-.42f+.30f*(1-q);int crown=p.z>cz-.03f+.035f*gn(mul(p,4),70);
  float c1=curv(p,.03f),c2=curv(p,.12f);
  if(crown){float cr;ridgeH(p,&cr);float m=fbm(mul(p,1.3f),4,71),m2=fbm(mul(p,5.5f),3,72);
    v3 a=hex(0x9d8b72),b=hex(0x6f6963),c=hex(0xc2a67c),d=hex(0x4a3e34);
    v3 k=mixv(a,b,ss(-.25f,.45f,m));k=mixv(k,c,.65f*ss(.0f,.55f,m2+.3f*c2-.4f*m));
    k=mixv(k,hex(0x453f3c),.55f*ss(.02f,.5f,fbm(mul(p,.85f),3,76)));k=mixv(k,hex(0xc2a27a),.35f*ss(.1f,.5f,fbm(mul(p,1.05f),3,77)));
    float topw=ss(.25f,.75f,p.z);k=mixv(k,hex(0xaca08e),.45f*topw);
    k=mixv(k,d,.62f*sat((.55f-cr)*1.6f)*sat(.6f+m2));             // silt stain in the grooves
    k=mixv(k,hex(0xd0b888),.42f*sat(c1*2.2f)*cr);                    // pale worn crests
    k=mixv(k,hex(0x2f2620),.75f*(1-ss(.003f,.018f,ckd(p))));
    float r=.20f+.16f*sat((.6f-cr))+.10f*sat(m2+.2f)+.05f*gn(mul(p,20),73);
    float chip=sdEll(sub(p,V(1.72f,-1.02f,.12f)),V(.40f,.36f,.30f))+.05f*gn(mul(p,3.2f),50)+.012f*gn(mul(p,12),51);
    if(chip<.012f){k=mixv(hex(0xc9b594),hex(0xa98d66),sat(.5f+gn(mul(p,9),74)));r=.62f;}
    *rgb=mul(k,.92f+.10f*m2);*rough=cl(r,.13f,.8f);
    float edge=ss(cz+.10f,cz+.0f,p.z);*rgb=mixv(*rgb,hex(0x7a6650),.6f*edge);*rough=mix(*rough,.6f,edge);
  }else{float m=fbm(mul(p,1.7f),4,81),m2=fbm(mul(p,7),3,82);
    v3 k=mixv(hex(0xb3a184),hex(0x8d7658),ss(-.35f,.4f,m));k=mixv(k,hex(0xcabb9d),.5f*sat(m2*1.5f));k=mixv(k,hex(0x594634),.75f*sat(-c1*2.6f)+.35f*sat(-c2*2));
    k=mixv(k,hex(0x9b6a3c),.35f*ss(.15f,.5f,fbm(mul(p,2.3f),3,83)));*rgb=k;*rough=.86f-.08f*sat(m2);}
  *rgb=mul(*rgb,.62f+.38f*sat(ao*1.35f));}
#include "fk_run.h"
