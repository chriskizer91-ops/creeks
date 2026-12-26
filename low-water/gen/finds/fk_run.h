// fk_run.h - the engine side: grid sampling, surface nets, projection, baking and preview raymarching
float PRM[64];
void k_prm(const float*p,int n){for(int i=0;i<n&&i<64;i++)PRM[i]=p[i];}
SI v3 grad(v3 p,float e){float a=map(V(p.x+e,p.y-e,p.z-e)),b=map(V(p.x-e,p.y-e,p.z+e)),c=map(V(p.x-e,p.y+e,p.z-e)),d=map(V(p.x+e,p.y+e,p.z+e));
  return mul(V(a-b-c+d,-a-b+c+d,-a+b-c+d),1.f/(4*e));}
void k_eval(const float*p,int n,float*o){
#pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++)o[i]=map(V(p[3*i],p[3*i+1],p[3*i+2]));}
void k_grid(float*o,int nx,int ny,int nz,float ox,float oy,float oz,float h){const int B=6;
#pragma omp parallel for collapse(2) schedule(dynamic,4)
 for(int bz=0;bz<nz;bz+=B)for(int by=0;by<ny;by+=B)for(int bx=0;bx<nx;bx+=B){
  float d=map(V(ox+(bx+(B-1)*.5f)*h,oy+(by+(B-1)*.5f)*h,oz+(bz+(B-1)*.5f)*h));int far=fabsf(d)>B*h*2.6f;
  for(int k=bz;k<bz+B&&k<nz;k++)for(int j=by;j<by+B&&j<ny;j++)for(int i=bx;i<bx+B&&i<nx;i++)
   o[(size_t)(k)*ny*nx+j*nx+i]=far?d:map(V(ox+i*h,oy+j*h,oz+k*h));}}
// naive surface nets. returns vert count; quads as triangles
int k_nets(const float*g,int nx,int ny,int nz,float ox,float oy,float oz,float h,float*vo,int maxv,uint32_t*fo,int maxf,int*nf){
 int*id=malloc((size_t)nx*ny*nz*4);memset(id,255,(size_t)nx*ny*nz*4);int n=0,f=0;
#define G(i,j,k) g[(size_t)(k)*ny*nx+(j)*nx+(i)]
#define I(i,j,k) id[(size_t)(k)*ny*nx+(j)*nx+(i)]
 for(int k=0;k<nz-1;k++)for(int j=0;j<ny-1;j++)for(int i=0;i<nx-1;i++){float c[8];int m=0;for(int q=0;q<8;q++){c[q]=G(i+(q&1),j+((q>>1)&1),k+(q>>2));if(c[q]<0)m|=1<<q;}
  if(m==0||m==255)continue;float sx=0,sy=0,sz=0;int cnt=0;
  static const int E[12][2]={{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}};
  for(int e=0;e<12;e++){int a=E[e][0],b=E[e][1];if(((m>>a)&1)==((m>>b)&1))continue;float t=c[a]/(c[a]-c[b]);
   sx+=(a&1)+t*((b&1)-(a&1));sy+=((a>>1)&1)+t*(((b>>1)&1)-((a>>1)&1));sz+=(a>>2)+t*((b>>2)-(a>>2));cnt++;}
  if(n>=maxv){free(id);return -1;}vo[3*n]=ox+(i+sx/cnt)*h;vo[3*n+1]=oy+(j+sy/cnt)*h;vo[3*n+2]=oz+(k+sz/cnt)*h;I(i,j,k)=n++;}
#define Q(a,b,c,d,fl) {if(f+2>maxf){free(id);return -2;}uint32_t A=a,B_=b,C=c,D=d;if(fl){uint32_t t=B_;B_=D;D=t;}\
  float*pa=vo+3*A,*pb=vo+3*B_,*pc=vo+3*C,*pd=vo+3*D;float l1=sq(pa[0]-pc[0])+sq(pa[1]-pc[1])+sq(pa[2]-pc[2]),l2=sq(pb[0]-pd[0])+sq(pb[1]-pd[1])+sq(pb[2]-pd[2]);\
  if(l1<=l2){fo[3*f]=A;fo[3*f+1]=B_;fo[3*f+2]=C;f++;fo[3*f]=A;fo[3*f+1]=C;fo[3*f+2]=D;f++;}else{fo[3*f]=A;fo[3*f+1]=B_;fo[3*f+2]=D;f++;fo[3*f]=B_;fo[3*f+1]=C;fo[3*f+2]=D;f++;}}
 for(int k=1;k<nz-1;k++)for(int j=1;j<ny-1;j++)for(int i=1;i<nx-1;i++){int s=G(i,j,k)<0;
  if(s!=(G(i+1,j,k)<0))Q(I(i,j-1,k-1),I(i,j,k-1),I(i,j,k),I(i,j-1,k),!s)
  if(s!=(G(i,j+1,k)<0))Q(I(i-1,j,k-1),I(i-1,j,k),I(i,j,k),I(i,j,k-1),!s)
  if(s!=(G(i,j,k+1)<0))Q(I(i-1,j-1,k),I(i,j-1,k),I(i,j,k),I(i-1,j,k),!s)}
 free(id);*nf=f;return n;}
void k_project(float*p,int n,int it,float maxstep,float e){
#pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++){v3 q=V(p[3*i],p[3*i+1],p[3*i+2]);for(int k=0;k<it;k++){float d=map(q);v3 g=grad(q,e);float gg=dot(g,g)+1e-3f;float s=cl(-d/gg,-maxstep,maxstep);q=mad(q,g,s);}
  p[3*i]=q.x;p[3*i+1]=q.y;p[3*i+2]=q.z;}}
void k_normals(const float*p,int n,float e,float*o){
#pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++){v3 g=norm(grad(V(p[3*i],p[3*i+1],p[3*i+2]),e));o[3*i]=g.x;o[3*i+1]=g.y;o[3*i+2]=g.z;}}
// ---- ambient occlusion from a sampled grid
static const float*AG;static int ANX,ANY,ANZ;static float AOX,AOY,AOZ,AH;
void k_aogrid(const float*g,int nx,int ny,int nz,float ox,float oy,float oz,float h){AG=g;ANX=nx;ANY=ny;ANZ=nz;AOX=ox;AOY=oy;AOZ=oz;AH=h;}
SI float tri(v3 p){float x=(p.x-AOX)/AH,y=(p.y-AOY)/AH,z=(p.z-AOZ)/AH;if(x<0||y<0||z<0||x>=ANX-1||y>=ANY-1||z>=ANZ-1)return 1e3f;
 int i=(int)x,j=(int)y,k=(int)z;x-=i;y-=j;z-=k;const float*q=AG+(size_t)k*ANY*ANX+j*ANX+i;int Y=ANX;size_t Z=(size_t)ANX*ANY;
 return mix(mix(mix(q[0],q[1],x),mix(q[Y],q[Y+1],x),y),mix(mix(q[Z],q[Z+1],x),mix(q[Z+Y],q[Z+Y+1],x),y),z);}
static float aoray(v3 p,v3 n,int N,float maxd,uint32_t seed){if(!AG)return 1;v3 t=fabsf(n.z)<.9f?norm(cross(n,V(0,0,1))):norm(cross(n,V(1,0,0))),b=cross(n,t);p=mad(p,n,AH*1.2f);float s=0;
 float r0=h01(seed,1,2,3);
 for(int i=0;i<N;i++){float u=(i+.5f)/N,ph=2*PI*(i*.61803399f+r0);float r=sqrtf(u),z=sqrtf(1-u);v3 d=add(add(mul(t,r*cosf(ph)),mul(b,r*sinf(ph))),mul(n,z));
  float tt=AH*.5f,v=1;for(int k=0;k<40&&tt<maxd;k++){float q=tri(mad(p,d,tt));if(q>=1e3f)break;if(q<AH*.12f){v=sat(tt/maxd)*.8f;break;}tt+=mx(q*.8f,AH*.35f);}s+=v;}
 return s/N;}
// ---- bake. tri list with uv (0..1, v down). tangent frame identical to three.js getTangentFrame (with v flipped so +Y is up the picture)
// out: per texel  pos3, colour3(linear), n3(tangent), ao, rough, mask  -> written straight to 8 bit
extern float mapc(v3) __attribute__((weak)); // optional quick version without fine detail, for the search
int k_bake(const float*P,const float*N,const float*T,const uint32_t*F,int nf,int W,float cage,float ne,int aon,float aod,uint8_t*alb,uint8_t*nor,uint8_t*mask,float offs){
 int miss=0;
#pragma omp parallel for schedule(dynamic,8) reduction(+:miss)
 for(int f=0;f<nf;f++){uint32_t a=F[3*f],b=F[3*f+1],c=F[3*f+2];float ax=T[2*a]*W,ay=T[2*a+1]*W,bx=T[2*b]*W,by=T[2*b+1]*W,cx=T[2*c]*W,cy=T[2*c+1]*W;
  float ar=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(fabsf(ar)<1e-9f)continue;
  v3 A=V(P[3*a],P[3*a+1],P[3*a+2]),B=V(P[3*b],P[3*b+1],P[3*b+2]),C=V(P[3*c],P[3*c+1],P[3*c+2]);v3 Na=V(N[3*a],N[3*a+1],N[3*a+2]),Nb=V(N[3*b],N[3*b+1],N[3*b+2]),Nc=V(N[3*c],N[3*c+1],N[3*c+2]);
  // dP/du, dP/dv(up) on the flat triangle
  v3 e1=sub(B,A),e2=sub(C,A);float du1=bx-ax,dv1=-(by-ay),du2=cx-ax,dv2=-(cy-ay);float q=1.f/(du1*dv2-du2*dv1);
  v3 Pu=mul(sub(mul(e1,dv2),mul(e2,dv1)),q),Pv=mul(sub(mul(e2,du1),mul(e1,du2)),q);
  float pad=1.5f;int x0=(int)floorf(mn(ax,mn(bx,cx))-pad),x1=(int)ceilf(mx(ax,mx(bx,cx))+pad),y0=(int)floorf(mn(ay,mn(by,cy))-pad),y1=(int)ceilf(mx(ay,mx(by,cy))+pad);
  x0=x0<0?0:x0;y0=y0<0?0:y0;x1=x1>W-1?W-1:x1;y1=y1>W-1?W-1:y1;float la=len2(bx-cx,by-cy)/fabsf(ar),lb=len2(ax-cx,ay-cy)/fabsf(ar),lc=len2(ax-bx,ay-by)/fabsf(ar);
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f;float w1=((px-ax)*(cy-ay)-(cx-ax)*(py-ay))/ar,w2=((bx-ax)*(py-ay)-(px-ax)*(by-ay))/ar,w0=1-w1-w2;
   int in=w0>=-1e-4f&&w1>=-1e-4f&&w2>=-1e-4f;int m;if(!in){if(w0<-la*1.3f||w1<-lb*1.3f||w2<-lc*1.3f)continue;m=1;}else m=2;
   if(mask[y*W+x]>=m)continue;mask[y*W+x]=m;
   v3 p=add(add(mul(A,w0),mul(B,w1)),mul(C,w2)),n=norm(add(add(mul(Na,w0),mul(Nb,w1)),mul(Nc,w2)));
   // find the sculpt surface along the normal, from outside in
   float t=cage;int hit=0;for(int k=0;k<48;k++){float d=mapc?mapc(mad(p,n,t)):map(mad(p,n,t));if(d<1e-4f*cage+1e-5f){hit=k>0;break;}t-=mx(d*.7f,cage*.006f);if(t<-cage)break;}
   v3 h;if(hit)h=mad(p,n,t);else{h=p;miss++;}
   for(int k=0;k<(hit?(mapc?3:2):5);k++){float d=map(h);v3 g=grad(h,ne);h=mad(h,g,cl(-d/(dot(g,g)+1e-3f),-cage,cage));}
   v3 hn=hit?norm(grad(h,ne)):n;float ao=aoray(hit?h:p,hn,aon,aod,x*7919+y);if(!hit)ao=mx(ao,.35f);if(offs>0){float tl=sqrtf(mx(dot(Pu,Pu),dot(Pv,Pv)));float bw=ss(offs,offs*2.4f,tl);if(bw>0)hn=norm(mixv(hn,n,bw));}v3 col=V(.5f,.5f,.5f);float ro=.6f;shade(h,hn,ao,&col,&ro);
   v3 Tt=sub(Pu,mul(n,dot(n,Pu))),Bt=sub(Pv,mul(n,dot(n,Pv)));float s=1.f/sqrtf(mx(dot(Tt,Tt),dot(Bt,Bt))+1e-30f);Tt=mul(Tt,s);Bt=mul(Bt,s);
   // solve hn = x T + y B + z n   (T,B perpendicular to n)
   float tt_=dot(Tt,Tt),bb=dot(Bt,Bt),tb=dot(Tt,Bt),ht=dot(hn,Tt),hb=dot(hn,Bt),de=tt_*bb-tb*tb;float X,Y;if(de<1e-6f){X=Y=0;}else{X=(ht*bb-hb*tb)/de;Y=(hb*tt_-ht*tb)/de;}
   float Z=mx(dot(hn,n),.08f);v3 o=norm(V(X,Y,Z));uint8_t*u=nor+4*(y*W+x),*cc=alb+3*(y*W+x);
   u[0]=(uint8_t)(cl(o.x*.5f+.5f,0,1)*255+.5f);u[1]=(uint8_t)(cl(o.y*.5f+.5f,0,1)*255+.5f);u[2]=(uint8_t)(sat(ao)*255+.5f);u[3]=(uint8_t)(cl(ro,.04f,1)*255+.5f);
   float ch[3]={col.x,col.y,col.z};float dz=(h01(x,y,3,9)-.5f)*.8f;for(int k=0;k<3;k++){float l=cl(ch[k],0,1);l=l<=.0031308f?12.92f*l:1.055f*powf(l,1/2.4f)-.055f;cc[k]=(uint8_t)cl(l*255+.5f+dz,0,255);}
  }}
 return miss;}
// ---- preview: raymarch the sculpt with warm sun + sky
SI v3 sky(v3 d){float t=sat(d.y*.5f+.5f);v3 g=V(.30f,.24f,.17f),s=mixv(V(.95f,.80f,.62f),V(.32f,.50f,.85f),ss(.5f,.95f,t));return t<.5f?mixv(g,V(.95f,.80f,.62f),ss(.42f,.5f,t)):s;}
void k_render(uint8_t*o,int W,int H,const float*cam,float bx,float by,float bz,float br){ // cam: eye3, right3, up3, fwd3, tanhalf, sun3
 v3 E=V(cam[0],cam[1],cam[2]),R=V(cam[3],cam[4],cam[5]),U=V(cam[6],cam[7],cam[8]),Fw=V(cam[9],cam[10],cam[11]);float th=cam[12];v3 S=norm(V(cam[13],cam[14],cam[15]));v3 bc=V(bx,by,bz);
#pragma omp parallel for schedule(dynamic,2)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float sx=(2*(x+.5f)/W-1)*th*W/H,sy=(1-2*(y+.5f)/H)*th;v3 d=norm(add(Fw,add(mul(R,sx),mul(U,sy))));
  v3 oc=sub(E,bc);float b=dot(oc,d),c=dot(oc,oc)-br*br,D=b*b-c;v3 col=V(.33f,.31f,.29f);col=mul(col,.9f-.25f*sat(sy/th*.5f+.5f));
  if(D>0){float t=mx(-b-sqrtf(D),0),t1=-b+sqrtf(D);int hit=0;float px=th*2/H;for(int k=0;k<220&&t<t1;k++){float q=map(mad(E,d,t));if(q<px*t*.35f){hit=1;break;}t+=q*.75f;}
   if(hit){v3 p=mad(E,d,t);v3 n=norm(grad(p,px*t*.6f));if(dot(n,d)>0)n=norm(mad(n,d,-dot(n,d)*1.01f));float ao=aoray(p,n,20,br*.7f,x*31+y);v3 a;float r=.6f;shade(p,n,ao,&a,&r);r=mx(r,.06f);
    float sh=1;{float s=br*.01f;v3 q0=mad(p,n,br*.006f);for(int k=0;k<60&&s<br*2;k++){float q=AG?tri(mad(q0,S,s)):map(mad(q0,S,s));if(q>=1e3f)break;sh=mn(sh,.5f+.5f*q*14/s);if(sh<=0)break;s+=mx(q*.8f,br*.012f);}sh=ss(0,1,sat(sh));}
    float nl=sat(dot(n,S))*sh;v3 sun=V(3.6f,2.75f,1.75f);v3 v=mul(d,-1),h=norm(add(S,v));float nh=sat(dot(n,h)),nv=sat(dot(n,v))+1e-3f,vh=sat(dot(v,h));float al=r*r,a2=al*al;float Dd=a2/(PI*sq(nh*nh*(a2-1)+1));float k=al*.5f;float G=1/((nv*(1-k)+k)*(sat(dot(n,S))*(1-k)+k)*4);float Fr=.045f+.955f*powf(1-vh,5);
    v3 amb=mul(add(mul(sky(n),.6f),V(.10f,.12f,.16f)),ao);v3 rf=sub(d,mul(n,2*dot(d,n)));float fe=.045f+(mx(1-r,.045f)-.045f)*powf(1-nv,5);v3 env=mul(mixv(sky(rf),sky(n),r),fe*(1-r*.55f)*mix(ao,1,.3f));
    col=add(mulv(a,add(mul(sun,nl/PI*1.15f),amb)),add(mul(sun,nl*Dd*G*Fr),env));}}
  float ch[3]={col.x,col.y,col.z};for(int k=0;k<3;k++){float l=ch[k]*1.05f;l=(l*(2.51f*l*.6f+.03f)*1.0f)/(l*(2.43f*l*.6f+.59f)+.14f)*1.25f;l=cl(l,0,1);l=l<=.0031308f?12.92f*l:1.055f*powf(l,1/2.4f)-.055f;o[3*(y*W+x)+k]=(uint8_t)(l*255+.5f);}
 }}
