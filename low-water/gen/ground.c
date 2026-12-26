// Ground pictures made the way ground is made: stones and leaves dropped one at a time and left lying where they rest. All tile.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define S 2048
#define M (S-1)
typedef float F;static F hh[S][S],col[S][S][3],ro[S][S];static F PX;/* metres a dot */
static inline F cl(F v,F a,F b){return v<a?a:v>b?b:v;}static inline F ss(F a,F b,F v){v=cl((v-a)/(b-a),0,1);return v*v*(3-2*v);}static inline F mx(F a,F b,F t){return a+(b-a)*t;}
static unsigned sd=1;static F R(){sd^=sd<<13;sd^=sd>>17;sd^=sd<<5;return (sd&0xffffff)/16777216.f;}static F RR(F a,F b){return a+(b-a)*R();}
static inline unsigned hs(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*1274126177u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static inline F h1(int x,int y,int z){return (hs(x,y,z)&0xffffff)/16777215.f;}
static F nz(F x,F y,int per,int k){int i=floorf(x),j=floorf(y);x-=i;y-=j;x=x*x*(3-2*x);y=y*y*(3-2*y);
#define G(a,b) h1(((i+a)%per+per)%per,((j+b)%per+per)%per,k)
 return mx(mx(G(0,0),G(1,0),x),mx(G(0,1),G(1,1),x),y)*2-1;}
static F fb(F u,F v,int per,int o,int k){F a=1,s=0,t=0;for(int i=0;i<o;i++){s+=a*nz(u*per,v*per,per,k+i*17);t+=a;a*=.5f;per*=2;}return s/t;} // u,v 0..1
static F wor(F u,F v,int px,int py,int k,F*f2,int*id){F x=u*px,y=v*py;int i=floorf(x),j=floorf(y);F a=9,b=9;for(int q=-1;q<=1;q++)for(int p=-1;p<=1;p++){int ii=((i+p)%px+px)%px,jj=((j+q)%py+py)%py;F dx=i+p+h1(ii,jj,k)-x,dy=j+q+h1(ii,jj,k+1)-y,d=sqrtf(dx*dx+dy*dy);if(d<a){b=a;a=d;*id=ii*997+jj;}else if(d<b)b=d;}*f2=b;return a;}
typedef struct{F r,g,b;}C3;
static const C3 PEB[]={{.68,.62,.50},{.74,.70,.60},{.62,.54,.40},{.56,.47,.33},{.50,.47,.42},{.66,.60,.49},{.40,.36,.31},{.44,.29,.165},{.20,.18,.165},{.60,.39,.215},{.70,.66,.57},{.34,.32,.31}};
static const F PW[]={.13,.10,.14,.13,.10,.09,.08,.08,.035,.07,.02,.03};
static C3 pick(){F r=R(),s=0;for(int i=0;i<12;i++){s+=PW[i];if(r<s)return PEB[i];}return PEB[0];}
static void pebble(F cx,F cy,F a,F b,F c,F an,C3 k,F sink){ // sizes in dots
  F ca=cosf(an),sa=sinf(an);int r=a*1.25f+2;F p=RR(1.9,2.7),w1=RR(0,6.28),w2=RR(0,6.28),am=RR(.03,.12);int sk=hs((int)cx,(int)cy,3)%999;
  static F q[64];int nq=0;for(int i=0;i<48;i++){F t=i/48.f*6.2832f,e=RR(.2,.95);F x=cx+cosf(t)*a*e*ca-sinf(t)*b*e*sa,y=cy+cosf(t)*a*e*sa+sinf(t)*b*e*ca;q[nq++]=hh[(int)(y+S*4)&M][(int)(x+S*4)&M];}
  for(int i=1;i<nq;i++){F v=q[i];int j=i;while(j&&q[j-1]>v){q[j]=q[j-1];j--;}q[j]=v;}F base=q[(int)(nq*.72f)]-c*sink;
  F tx=RR(-.12,.12),ty=RR(-.12,.12);F band=R()<.18f?RR(.3,.8):0,ba=RR(0,3.14),bf=RR(3,8);F tone=RR(.82,1.12);
  for(int y=-r;y<=r;y++)for(int x=-r;x<=r;x++){F u=(x*ca+y*sa)/a,v=(-x*sa+y*ca)/b,t=atan2f(v,u);F rr=powf(powf(fabsf(u),p)+powf(fabsf(v),p),1/p)*(1+am*sinf(2*t+w1)+am*.6f*sinf(3*t+w2));if(rr>=1)continue;
    int X=((int)cx+x)&M,Y=((int)cy+y)&M;F uu=X/(F)S,vv=Y/(F)S;F z=c*powf(1-rr*rr,.45f)+c*.10f*fb(uu,vv,64,3,sk)+c*(tx*u+ty*v)+base+c*.35f;if(z<=hh[Y][X])continue;
    hh[Y][X]=z;F m=.90f+.16f*fb(uu,vv,128,3,sk+5)+.10f*fb(uu,vv,512,2,sk+9);F bb=band*ss(.55f,.9f,sinf((u*cosf(ba)+v*sinf(ba))*bf+2*fb(uu,vv,32,2,sk)));F e=1-.28f*ss(.72f,1,rr);m*=e*tone;
    col[Y][X][0]=mx(k.r*m,.78f,bb*.5f);col[Y][X][1]=mx(k.g*m,.74f,bb*.5f);col[Y][X][2]=mx(k.b*m,.66f,bb*.5f);ro[Y][X]=.62f+.2f*fb(uu,vv,64,2,sk+2);}}
static F lw(int kind,F s,F t,F*ang){return 0;}
static void leaf(F cx,F cy,F L,F an,int kind,C3 k,F lift){F ca=cosf(an),sa=sinf(an);int r=L*1.05f;F curl=RR(-.25,.5),fold=RR(-.3,.35),tw=RR(-.2,.2);int sk=hs((int)cx,(int)cy,9)%999;F base=0;int n=0;for(int i=0;i<24;i++){F x=cx+RR(-.45,.45)*L*.8f,y=cy+RR(-.45,.45)*L*.8f;base+=hh[(int)(y+S*4)&M][(int)(x+S*4)&M];n++;}base=base/n+lift;
  for(int y=-r;y<=r;y++)for(int x=-r;x<=r;x++){F u=(x*ca+y*sa)/L,v=(-x*sa+y*ca)/L;F ins=-1,vein=0;
    if(kind==2){F uu=u+.30f,a=atan2f(v,uu),q=sqrtf(uu*uu+v*v)/.72f,m=0;static const F LC[5]={0,.80f,-.80f,1.65f,-1.65f},LL[5]={1,.86f,.86f,.52f,.52f};for(int i=0;i<5;i++){F e=fabsf(a-LC[i])/.44f;if(e<1.2f){F w=LL[i]*(1-.56f*powf(e/1.2f,1.1f))*(1+.07f*cosf(e*14));if(w>m)m=w;}F ve=fabsf(sinf(a-LC[i]))*q;if(cosf(a-LC[i])>0)vein=fmaxf(vein,1-ve/.02f);}if(fabsf(a)<2.3f)m=fmaxf(m,.34f);ins=m-q;}
    else{F s=u+.5f;if(s<0||s>1)continue;F w;if(kind==0)w=.20f*powf(sinf(3.1416f*powf(s,.85f)),.85f);else{F b=powf(sinf(3.1416f*fminf(1,powf(s,.8f))),.7f)*(.55f+.55f*s)*(1-.25f*s),l=.5f+.5f*cosf(s*6.2832f*3.6f+.3f);w=.34f*b*(.40f+.64f*powf(l,.7f));}ins=(w-fabsf(v))*3;vein=1-fabsf(v)/.008f;F ob=fabsf(sinf((s*9-fabsf(v)*(kind?7:14))*3.1416f));vein=fmaxf(vein,(1-ob/.13f)*.7f);}
    if(ins<=0)continue;int X=((int)cx+x)&M,Y=((int)cy+y)&M;F uu=X/(F)S,vv=Y/(F)S;F z=base+L*(curl*(u*u)*.30f+fold*fabsf(v)*.30f+tw*u*v)+L*.012f*fb(uu,vv,64,3,sk)+cl(vein,0,1)*L*.010f+4;if(z<hh[Y][X])continue;hh[Y][X]=z;
    F spot=ss(.25f,.7f,fb(uu,vv,64,4,sk+4)),m=.92f+.20f*fb(uu,vv,128,3,sk+5);m*=1-.18f*(1-ss(0,.12f,ins));F ve=cl(vein,0,1)*.28f;
    col[Y][X][0]=mx(mx(k.r*m,k.r*.42f,spot*.7f),k.r*1.4f+.05f,ve);col[Y][X][1]=mx(mx(k.g*m,k.g*.38f,spot*.7f),k.g*1.4f+.05f,ve);col[Y][X][2]=mx(mx(k.b*m,k.b*.4f,spot*.7f),k.b*1.3f+.03f,ve);ro[Y][X]=.72f;}}
static void twig(F x,F y,F len,F w,C3 k){F a=RR(0,6.28);int n=len;F b=hh[(int)(y+S*4)&M][(int)(x+S*4)&M]+w*1.6f;for(int i=0;i<n;i++){a+=RR(-.02,.02);x+=cosf(a);y+=sinf(a);F ww=w*(1-.6f*i/n);b=mx(b,hh[(int)(y+S*8)&M][(int)(x+S*8)&M]+ww,.04f);int r=ww+1;for(int q=-r;q<=r;q++)for(int p=-r;p<=r;p++){F d=sqrtf(p*p+q*q)/ww;if(d>=1)continue;int X=(int)(x+p+S*8)&M,Y=(int)(y+q+S*8)&M;F z=b+ww*sqrtf(1-d*d);if(z<hh[Y][X])continue;hh[Y][X]=z;F m=.8f+.3f*h1(X/2,Y/2,4);col[Y][X][0]=k.r*m;col[Y][X][1]=k.g*m;col[Y][X][2]=k.b*m;ro[Y][X]=.8f;}}}
static void base(C3 a,C3 b,F amp,int per,int k){for(int y=0;y<S;y++)for(int x=0;x<S;x++){F u=x/(F)S,v=y/(F)S,f=fb(u,v,per,6,k),g=fb(u,v,256,3,k+50);hh[y][x]=amp*f+amp*.12f*g;F t=cl(.5f+.8f*f,0,1),m=.9f+.22f*g;col[y][x][0]=mx(a.r,b.r,t)*m;col[y][x][1]=mx(a.g,b.g,t)*m;col[y][x][2]=mx(a.b,b.b,t)*m;ro[y][x]=.85f;}}
#define E(m) ((m)/PX)
static void out(const char*nm,F str,F aos){ // height, normal, shade -> raw rgba float
  static unsigned char A[S][S][4],N[S][S][4];static F bl[S][S],tm[S][S];memcpy(bl,hh,sizeof hh);for(int it=0;it<2;it++){int r=E(.012f)*(it+1);for(int y=0;y<S;y++){F s=0;for(int x=-r;x<=r;x++)s+=bl[y][x&M];for(int x=0;x<S;x++){tm[y][x]=s/(2*r+1);s+=bl[y][(x+r+1)&M]-bl[y][(x-r)&M];}}for(int x=0;x<S;x++){F s=0;for(int y=-r;y<=r;y++)s+=tm[y&M][x];for(int y=0;y<S;y++){bl[y][x]=s/(2*r+1);s+=tm[(y+r+1)&M][x]-tm[(y-r)&M][x];}}}
  F lo=1e9,hi=-1e9;double sm=0,sq=0;for(int y=0;y<S;y++)for(int x=0;x<S;x++){sm+=hh[y][x];sq+=hh[y][x]*hh[y][x];}F me=sm/(S*S),de=sqrtf(sq/(S*S)-me*me);lo=me-2.2f*de;hi=me+2.4f*de;
  for(int y=0;y<S;y++)for(int x=0;x<S;x++){F dx=(hh[y][(x+1)&M]-hh[y][(x-1)&M])*.5f*str,dy=(hh[(y+1)&M][x]-hh[(y-1)&M][x])*.5f*str,l=sqrtf(dx*dx+dy*dy+1);N[y][x][0]=cl(-dx/l*.5f+.5f,0,1)*255;N[y][x][1]=cl(dy/l*.5f+.5f,0,1)*255;N[y][x][2]=cl(ro[y][x],0,1)*255;
    F ao=cl(1-(bl[y][x]-hh[y][x])*aos/E(.012f),.25f,1);N[y][x][3]=255*ao;F cv=.62f+.38f*ao;for(int c=0;c<3;c++){F v=cl(col[y][x][c]*cv,0,1);v=v<=.0031308f?v*12.92f:1.055f*powf(v,1/2.4f)-.055f;A[y][x][c]=v*255+.5f;}A[y][x][3]=cl((hh[y][x]-lo)/(hi-lo),0,1)*255;}
  char p[99];sprintf(p,"/tmp/w/g_%s.a",nm);FILE*f=fopen(p,"wb");fwrite(A,1,sizeof A,f);fclose(f);sprintf(p,"/tmp/w/g_%s.n",nm);f=fopen(p,"wb");fwrite(N,1,sizeof N,f);fclose(f);printf("%s\n",nm);}
static void gravel(){PX=1.6f/S;sd=77;base((C3){.30,.24,.155},(C3){.44,.365,.25},E(.006f),8,1);for(int i=0;i<60000;i++){F a=E(.0016f)*RR(.6,1.7);pebble(R()*S,R()*S,a,a*RR(.7,1),a*.6f,R()*6.28f,pick(),.4f);}
  for(int i=0;i<5200;i++){F a=E(RR(.004,.010));pebble(R()*S,R()*S,a,a*RR(.6,.95),a*RR(.4,.6),R()*6.28f,pick(),.35f);}
  for(int i=0;i<900;i++){F a=E(RR(.010,.024));pebble(R()*S,R()*S,a,a*RR(.6,.95),a*RR(.35,.55),R()*6.28f,pick(),.35f);}
  for(int i=0;i<95;i++){F a=E(RR(.026,.055));pebble(R()*S,R()*S,a,a*RR(.6,.9),a*RR(.32,.5),R()*6.28f,pick(),.45f);}
  for(int i=0;i<2600;i++){F a=E(RR(.0025,.008));pebble(R()*S,R()*S,a,a*RR(.6,.95),a*RR(.4,.6),R()*6.28f,pick(),.2f);}
  C3 lf[]={{.42,.26,.10},{.50,.36,.13},{.34,.20,.09},{.46,.20,.08}};for(int i=0;i<16;i++)leaf(R()*S,R()*S,E(RR(.03,.075)),R()*6.28f,i%3,lf[(int)(R()*4)],2);for(int i=0;i<5;i++)twig(R()*S,R()*S,E(RR(.06,.18)),E(.0022f),(C3){.24,.17,.11});out("gravel",1.0f,2.2f);}
static void chalk(){PX=2.4f/S;sd=5;for(int y=0;y<S;y++)for(int x=0;x<S;x++){F u=x/(F)S,v=y/(F)S,wu=u+.075f*fb(u,v,4,6,71),wv=v+.075f*fb(u,v,4,6,75);F f=fb(u,v,4,7,11),g=fb(u,v,24,5,13);F f2;int id;F f1=wor(wu,wv,4,4,20,&f2,&id);F wd=ss(.05f,.5f,fb(u,v,6,4,77));F cr=(1-ss(0,.012f+.016f*wd,(f2-f1)))*wd;F f3;int id2;F p1=wor(u,v,46,46,31,&f3,&id2);F pr=.16f+.30f*h1(id2,1,1);F pit=h1(id2,2,2)<.20f+.75f*fb(u,v,5,3,78)?(1-ss(pr*.3f,pr,p1)):0;F p2=wor(u,v,150,150,33,&f3,&id2);F pin=h1(id2,3,2)<.25f+.6f*fb(u,v,7,3,79)?1-ss(.12f,.34f,p2):0;
   F sh=fb(u,v,9,4,44);F step=ss(-.02f,.03f,sh)*.5f+ss(.24f,.27f,sh)*.4f; // thin broken skins of stone
   hh[y][x]=E(.034f)*f+E(.0085f)*g+E(.006f)*step-E(.0055f)*pit-E(.0016f)*pin-E(.012f)*cr*(.35f+.65f*h1(id%61,3,3))+E(.0012f)*fb(u,v,200,3,17);
   F st=ss(-.1f,.55f,fb(u,v,3,5,81)),oc=ss(.18f,.6f,fb(u,v,6,6,85)),gr=ss(.15f,.6f,fb(u,v,14,5,89));F m=.95f+.13f*g+.09f*fb(u,v,180,4,19)-.13f*pit-.10f*pin-.28f*cr+.05f*step;
   F r=mx(.66f,.73f,st),gg=mx(.595f,.675f,st),b=mx(.455f,.565f,st);r=mx(r,.56f,oc*.6f);gg=mx(gg,.41f,oc*.6f);b=mx(b,.22f,oc*.6f);r=mx(r,.42f,gr*.42f);gg=mx(gg,.41f,gr*.42f);b=mx(b,.36f,gr*.42f);col[y][x][0]=r*m;col[y][x][1]=gg*m;col[y][x][2]=b*m;ro[y][x]=.82f+.1f*g;}out("chalk",1.35f,2.0f);}
static void shale(){PX=1.8f/S;sd=9;for(int y=0;y<S;y++)for(int x=0;x<S;x++){F u=x/(F)S,v=y/(F)S,wv=v+.012f*fb(u,v,4,4,51)+.003f*fb(u,v,20,3,52),wu=u+.01f*fb(u,v,8,3,53);F f2;int id;F f1=wor(wu,wv,7,46,60,&f2,&id);F lv=h1(id,1,5);F ed=1-ss(0,.10f,f2-f1);F g2;int ib;F g1=wor(wu,wv,16,130,64,&g2,&ib);F l2=h1(ib,1,6),e2=1-ss(0,.12f,g2-g1);F lam=nz(0.5f,wv*220,220,66)*.6f+nz(.5f,wv*90,90,67);F f=fb(u,v,5,6,68);
   hh[y][x]=E(.020f)*f+E(.016f)*lv+E(.005f)*l2+E(.0015f)*lam-E(.006f)*ed-E(.002f)*e2+E(.001f)*fb(u,v,256,2,69);
   F ash=ss(.80f,.92f,nz(.5f,wv*11,11,70))*.75f*ss(-.3f,.2f,fb(u,v,10,3,72)),ru=ss(.22f,.6f,fb(u,v,5,5,73)+.25f*lam*.5f);F m=.78f+.36f*lv+.16f*l2+.10f*lam+.10f*fb(u,v,220,3,74)-.35f*ed-.2f*e2;F r=.150f,g=.148f,b=.150f;r=mx(r,.30f,ru*.6f);g=mx(g,.185f,ru*.6f);b=mx(b,.09f,ru*.6f);r=mx(r,.52f,ash);g=mx(g,.48f,ash);b=mx(b,.39f,ash);col[y][x][0]=r*m;col[y][x][1]=g*m;col[y][x][2]=b*m;ro[y][x]=.66f+.12f*l2;}out("shale",1.25f,2.2f);}
static void silt(){PX=1.8f/S;sd=21;for(int y=0;y<S;y++)for(int x=0;x<S;x++){F u=x/(F)S,v=y/(F)S,f=fb(u,v,4,6,91),wv=v+.02f*fb(u,v,4,4,92);F rp=sinf(6.2832f*(wv*26+1.2f*fb(u,v,3,3,93)))*ss(-.2f,.4f,fb(u,v,3,3,94));F g=fb(u,v,300,3,95);F f2;int id;F wu=u+.01f*fb(u,v,12,3,96),wq=v+.01f*fb(u,v,12,3,97);F f1=wor(wu,wq,15,15,98,&f2,&id);F dry=ss(.12f,.4f,fb(u,v,3,4,99));F cr=(1-ss(.0f,.05f,f2-f1))*dry;hh[y][x]=E(.012f)*f+E(.0028f)*rp*(1-dry)+E(.0011f)*g-E(.005f)*cr+E(.0016f)*dry*ss(0,.3f,f2-f1);F m=.92f+.12f*f+.12f*g+.05f*rp-.45f*cr+.10f*dry;F t=ss(-.4f,.5f,fb(u,v,5,5,90));col[y][x][0]=mx(.315f,.42f,t)*m;col[y][x][1]=mx(.245f,.34f,t)*m;col[y][x][2]=mx(.155f,.235f,t)*m;ro[y][x]=.80f;}
  for(int i=0;i<2500;i++){F a=E(RR(.0012,.0045));pebble(R()*S,R()*S,a,a*RR(.7,1),a*.5f,R()*6.28f,pick(),.55f);}for(int i=0;i<26;i++){F a=E(RR(.008,.022));pebble(R()*S,R()*S,a,a*RR(.6,.95),a*.45f,R()*6.28f,pick(),.7f);}
  C3 lf[]={{.36,.22,.09},{.46,.32,.12},{.28,.16,.07},{.40,.17,.07}};for(int i=0;i<34;i++)leaf(R()*S,R()*S,E(RR(.03,.085)),R()*6.28f,i%3,lf[(int)(R()*4)],1);for(int i=0;i<14;i++)twig(R()*S,R()*S,E(RR(.04,.2)),E(RR(.001,.003)),(C3){.22,.15,.10});out("silt",1.0f,2.0f);}
static void soil(){PX=1.8f/S;sd=31;for(int y=0;y<S;y++)for(int x=0;x<S;x++){F u=x/(F)S,v=y/(F)S,wu=u+.05f*fb(u,v,8,6,101),wv=v+.05f*fb(u,v,8,6,102);F f2;int id;F f1=wor(wu,wv,13,17,103,&f2,&id);F g2;int ib;F g1=wor(wu,wv,42,50,105,&g2,&ib);F f=fb(u,v,4,6,107),g=fb(u,v,220,4,108);F l=h1(id,1,1),l2=h1(ib,1,1);F e=ss(0,.6f,f2-f1),e2=ss(0,.5f,g2-g1);F bu=fb(u,v,14,6,113);hh[y][x]=E(.036f)*f+E(.004f)*l*e+E(.0015f)*e+E(.016f)*bu+E(.009f)*fb(u,v,40,4,111)+E(.005f)*l2*e2+E(.0016f)*g;F m=.80f+.10f*l+.08f*l2+.03f*e+.03f*e2+.17f*g+.20f*bu;F t=ss(-.4f,.5f,fb(u,v,3,5,109)+.3f*(l-.5f));col[y][x][0]=mx(.225f,.345f,t)*m;col[y][x][1]=mx(.150f,.235f,t)*m;col[y][x][2]=mx(.088f,.140f,t)*m;ro[y][x]=.92f;}
  for(int i=0;i<1300;i++){F a=E(RR(.0012,.006));pebble(R()*S,R()*S,a,a*RR(.7,1),a*.5f,R()*6.28f,pick(),.6f);}for(int i=0;i<16;i++){F a=E(RR(.01,.028));pebble(R()*S,R()*S,a,a*RR(.6,.95),a*.45f,R()*6.28f,pick(),.8f);}
  for(int i=0;i<170;i++)twig(R()*S,R()*S,E(RR(.05,.35)),E(RR(.0006,.0022)),(C3){.36,.25,.155});for(int i=0;i<5;i++)twig(R()*S,R()*S,E(RR(.1,.3)),E(RR(.0015,.003)),(C3){.27,.19,.12});out("soil",1.1f,2.2f);}
static void litter(){PX=1.7f/S;sd=41;base((C3){.10,.068,.040},(C3){.19,.13,.075},E(.010f),6,120);C3 lf[]={{.33,.20,.085},{.43,.29,.12},{.24,.145,.07},{.40,.175,.065},{.50,.37,.13},{.29,.19,.10},{.38,.27,.14},{.44,.24,.09},{.30,.20,.11}};
  for(int i=0;i<1700;i++){C3 k=lf[(int)(R()*9)];F d=.55f;k.r*=d;k.g*=d;k.b*=d;leaf(R()*S,R()*S,E(RR(.03,.085)),R()*6.28f,R()<.5?0:R()<.6?1:2,k,0);}for(int i=0;i<60;i++)twig(R()*S,R()*S,E(RR(.05,.3)),E(RR(.001,.003)),(C3){.20,.14,.09});
  for(int i=0;i<2300;i++){C3 k=lf[(int)(R()*9)];F d=RR(.6,1.05);k.r*=d;k.g*=d;k.b*=d;F q=R();leaf(R()*S,R()*S,q<.55?E(RR(.028,.065)):q<.8?E(RR(.06,.11)):E(RR(.08,.15)),R()*6.28f,q<.55?0:q<.8?1:2,k,R()*3);}for(int i=0;i<16;i++)twig(R()*S,R()*S,E(RR(.1,.45)),E(RR(.0015,.0045)),(C3){.26,.19,.13});out("litter",.9f,1.7f);}
int main(int c,char**v){(void)lw;const char*w=c>1?v[1]:"all";int a=!strcmp(w,"all");if(a||!strcmp(w,"gravel"))gravel();if(a||!strcmp(w,"chalk"))chalk();if(a||!strcmp(w,"shale"))shale();if(a||!strcmp(w,"silt"))silt();if(a||!strcmp(w,"soil"))soil();if(a||!strcmp(w,"litter"))litter();return 0;}
