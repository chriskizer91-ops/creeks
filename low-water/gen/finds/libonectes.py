"""libonectes.py - lays out the skeleton, meshes and bakes it.  -p : preview render of the whole wall;  -p x0 y0 w : close-up"""
import sys
from fkbake import *
rng=np.random.default_rng(93)
CERV,DORS,RIB,GAST,HUM,PEB,PHAL,SLAB,STONE,SKULL,PLATE,TOOTH=range(12)
def rot(z=0,x=0,y=0):
    cz,sz,cx,sx,cy,sy=np.cos(z),np.sin(z),np.cos(x),np.sin(x),np.cos(y),np.sin(y)
    return np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
B=[]
def add(t,pos,R,p,br,tone=0,tris=300,tex=1.,name='',zc=-1.8):
    B.append(dict(t=t,pos=np.array(pos,float),R=R,p=list(p)+[0]*(8-len(p)),br=br,tone=tone,tris=tris,tex=tex,name=name,zc=zc,seed=float(rng.integers(1,900))/7.))
u=lambda a,b:rng.uniform(a,b)
def spline(P,n=4000):
    P=np.array(P,float);P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]);o=[]
    for i in range(1,len(P)-2):
        t=np.linspace(0,1,n//(len(P)-3),endpoint=False)[:,None];a,b,c,d=P[i-1:i+3];o.append(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))
    o=np.concatenate(o);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(o,axis=0),axis=1))];return o,s
# --- skull: snout to the left, a little nose-down
hs=np.radians(-7.);add(SKULL,(-371,34,1.0),rot(hs,.06,.03),[0],56,tone=.25,tris=12500,tex=2.45,name='skull')
UTx=[.5,2.1,4.0,6.2,8.0,9.6,11.2,13.2,15.0,16.4,17.7,19.0,20.4,21.7,22.9,24.0,25.1,26.1,27.0];LTx=[1.2,3.1,5.2,7.2,8.9,10.4,12.2,14.1,15.7,17.1,18.4,19.8,21.1,22.4,23.6,24.7]
_wid=lambda x:np.interp(x,[-.3,1,3,5,7.5,10,13,16,20,25,30],[1.0,2.0,2.75,3.25,3.6,4.4,5.4,6.0,7.1,7.9,8.4])*.74
for up,xs in((1,UTx),(0,LTx)):
    for i,x in enumerate(xs):
        if (up and i in(4,14)) or (not up and i==10): continue
        c=B[0]['pos']+B[0]['R']@np.array([x+.4,np.interp(x,[0,10,20,30],[0,-1.7,-2.5,-3])-(1.4 if up else .6),_wid(x)]);add(TOOTH,B[0]['pos'],B[0]['R'],[i,up],56,tone=0,tris=112,tex=2.45,name=f't{up}{i}',zc=float(c[2]-1.0));B[-1]['box']=(c,3.6)
occ=np.array([-371,34])+np.array([[np.cos(hs),-np.sin(hs)],[np.sin(hs),np.cos(hs)]])@np.array([46.3,-1.0])
# --- neck: 62 bones in a loose S
N=62;tt=np.arange(N)/(N-1);Lc=3.5+7.6*tt**.8;ratio=1.04+.27*np.sin(np.pi*np.clip(tt*1.02,0,1))**.8;Hc=Lc/ratio;gap=.35+.022*Lc+rng.uniform(0,.35,N)
need=(Lc+gap).sum()
def path(a): return spline([occ,(-291,4-32*a),(-226,-15-56*a),(-156,-12-34*a),(-88,28+34*a),(-22,40+56*a),(42,34+34*a),(98,34+8*a)])
lo,hi=0,2.2
for _ in range(40):
    m=(lo+hi)/2; lo,hi=(m,hi) if path(m)[1][-1]<need else (lo,m)
PT,SS=path(lo);print('neck %.1f cm, amplitude %.2f'%(need,lo))
def at(s): 
    i=min(np.searchsorted(SS,s),len(PT)-3);d=PT[min(i+40,len(PT)-1)]-PT[max(i-40,0)];return PT[i],np.arctan2(d[1],d[0])
s=.6
for i in range(N):
    L,H=Lc[i],Hc[i];s+=L/2;P,a=at(s);s+=L/2+gap[i];j=1 if i>1 else .3
    dx,dy,da=u(-.05,.05)*H*j,u(-.09,.09)*H*j,u(-.05,.05)*j;tx,ty=u(-.16,.16)*j,u(-.10,.10)*j;bur=u(.20,.40)
    if i in(23,24): dy+=(-.55,.30)[i-23]*H;da+=(-.42,.20)[i-23];tx+=.25          # a little slump in the neck
    if i==43: dy-=.5*H;da+=.3;ty+=.25
    if i==52: tx-=.42;dy+=.15*H
    W=1.14*H;S=H*(.80+.42*tt[i]);br=(0 if rng.random()>.38 else u(.12,.5))
    rs=(.42+.36*tt[i])*(0 if rng.random()<.10 else u(.85,1.15))
    n=np.array([-np.sin(a),np.cos(a)]);q=P+n*dy+np.array([np.cos(a),np.sin(a)])*dx
    add(CERV,(q[0],q[1],W*(.5-bur)),rot(a+da,tx,ty),[L,H,W,S,rs,br],max(L*.85,H*.95+S+.12*H)*1.06+.3,tone=u(-1,1),tris=int(330+38*H),tex=1.32-.30*tt[i],name=f'c{i}')
# --- trunk
D=[(112,41,.05),(123.5,42.5,.10),(135.5,43.5,.02),(147.5,43,-.06),(160,44.5,.12),(171.5,43.5,-.10),(184,40.5,-.16),(196.5,37,-.30),(214,41,.55)]
for k,(x,y,a) in enumerate(D):
    H=11.4+.12*k;L=10.0;W=12.8;add(DORS,(x,y+u(-.8,.8),W*(.5-u(.22,.36))),rot(a,u(-.2,.2),u(-.12,.12)),[L,H,W,H*1.18,u(.38,.62),u(.0,.35)*(rng.random()<.6)],H*2.3,tone=u(-1,1),tris=820,tex=.98,name=f'd{k}')
# tumbled trunk bones: one facing us end-on, one on its back
add(DORS,(243,57,4.2),rot(.5,.12,1.36),[9.6,12,13,13,.3,.5],26,tone=.5,tris=1000,tex=1.05,name='d_end')
add(DORS,(281,22,3.4),rot(-1.05,.5,-.55),[9.8,12,13,12,.4,.3],26,tone=-.4,tris=850,tex=.95,name='d_tum')
add(DORS,(338,51,3.0),rot(2.3,-.3,.9),[9.8,12,13,12,.4,.45],26,tone=.1,tris=800,tex=.95,name='d_tum2')
# --- ribs: hung from the trunk bones, slumped, some snapped
def rib(x,y,ang,R,half,a,c,z,tone=0,brk=None,tilt=0,name='rib',tris=420):
    # curve starts (head) at (x,y) and runs along 'ang'
    M=rot(ang-half,0,tilt) # local arc: head at angle -half ; tangent there
    # local head position: (R sin(-A), R cos(-A)-R)
    A=half;h=np.array([-R*np.sin(A),R*np.cos(A)-R,0]);g=rot(ang-A,tilt,0);p=np.array([x,y,z])-g@h
    add(RIB,p,g,[R,A,a,c,u(.35,.7),brk[0]*A if brk else 0,brk[1] if brk else 0],R*np.sin(A)+R*(1-np.cos(A))+a*3,tone=tone,tris=tris,tex=.86,name=name)
ribs=[(116,31,-1.42,62,.62,1.75,1.45,.7,None),(127,32,-1.30,66,.64,1.8,1.5,1.5,(.35,2.6)),(139,33,-1.36,70,.62,1.9,1.5,.9,None),(151,33,-1.22,72,.62,1.9,1.55,1.9,(-.1,3.2)),(163,33,-1.34,70,.63,1.9,1.5,.8,None),(175,32,-1.12,70,.60,1.85,1.5,1.4,(.55,2.2)),(188,30,-1.25,66,.60,1.8,1.45,.7,None),(200,26,-.98,64,.58,1.7,1.4,1.5,None)]
for k,(x,y,a,R,h,aa,c,z,b) in enumerate(ribs): rib(x+u(-2.5,2.5),y+u(-3,3),a-.04+u(-.13,.13),R*u(.9,1.08),h,aa,c,z,tone=u(-1,1),brk=b,name=f'r{k}',tris=520)
rib(226,20,-.30,72,.55,1.8,1.5,1.3,tone=.4,brk=(.15,2.6),name='r_loose',tris=480)
rib(262,88,-.62,64,.50,1.7,1.4,1.0,tone=-.3,name='r_loose2',tris=440)
rib(352,8,-2.5,60,.45,1.6,1.3,.8,tone=.7,brk=(-.3,2.4),name='r_loose3',tris=400)
# --- belly ribs: slim spindles in overlapping rows
for r in range(6):
    y=-74-9.0*r+u(-1,1);x0=96+7*r
    for c in range(3):
        if rng.random()<.12: continue
        L=u(27,36);R=u(48,80);A=L/2/R;add(GAST,(x0+c*24+u(-3,3),y+u(-1.8,1.8)-(c-1)*2.2,u(.15,.75)),rot(u(-.16,.16)-.06,0,u(-.04,.04)),[R,A,u(.85,1.15),u(.75,.95)],L*.56,tone=u(-.6,1),tris=190,tex=.85,name=f'g{r}{c}',zc=-1.2)
# --- paddle: upper arm, two forearm bones, wrist blocks, five long fingers; the last finger slides under the shale
O=np.array([226.,-52.]);pa=-.40;ca,sa=np.cos(pa),np.sin(pa);PW=lambda x,y:(O[0]+x*ca-y*sa,O[1]+x*sa+y*ca)
add(HUM,(*PW(0,0),2.4),rot(pa,.10,-.03),[35,5.0,21,0],40,tone=.6,tris=1500,tex=1.05,name='humerus')
def peb(x,y,a,c,h,n,z,ph=0,tris=150,nm='carpal'): add(PEB,(*PW(x,y),z),rot(pa+u(-.12,.12),u(-.14,.14),u(-.14,.14)),[a,c,h,n,ph],max(a,c)*1.45+1,tone=u(-.6,1),tris=tris,tex=.95,name=nm,zc=-1.4)
peb(43.2,5.4,6.2,5.6,2.3,6,.9,.2,230,'radius');peb(42.8,-6.4,5.4,5.8,2.2,6,.7,.6,220,'ulna')
for x,y,a,c in[(53.2,8.0,3.7,3.6),(53.4,.1,3.9,3.9),(52.4,-7.9,3.6,3.7),(61.0,9.0,3.2,3.2),(61.4,2.2,3.2,3.2),(61.0,-4.8,3.2,3.3),(59.0,-11.6,2.9,2.9)]: peb(x+u(-.5,.5)-.6,y+u(-.4,.4),a*1.12,c*1.12,1.7,6 if a>3.3 else 5,u(.3,.9),u(0,1))
F=[(66.6,10.4,.10,7),(67,5.2,.03,9),(67.2,.0,-.03,10),(66.4,-5.4,-.10,9),(64.4,-11.4,-.20,8)]
for f,(x,y,a,n) in enumerate(F):
    L=7.0 if f else 6.0;w=3.3;x,y,a=x+1,y,a
    for k in range(n):
        cx,cy=x+np.cos(a)*L/2,y+np.sin(a)*L/2;j=k/n;drift=u(-.7,.7)*(1+1.5*j)
        if rng.random()>.05 and not(f==0 and k>4):
            q=PW(cx-np.sin(a)*drift,cy+np.cos(a)*drift);add(PHAL,(*q,(.75-.9*j*(f<2)+u(-.15,.25))*w*.45),rot(pa+a+u(-.10,.10)*(1+2*j),u(-.2,.2),u(-.06,.06)),[L*.94,w,w*.80],L*.62+w*.5,tone=u(-.7,1),tris=128 if k<5 else 96,tex=.95,name=f'p{f}{k}',zc=-1.1)
        x+=np.cos(a)*L;y+=np.sin(a)*L;a-=.022+.012*f*0;L*=.90;w*=.905
# --- a broad shoulder plate, mostly still in the rock
add(PLATE,(300,-27,.3),rot(.35,.10,-.06),[21,15,1.9],31,tone=-.2,tris=900,tex=.8,name='plate')
# --- stomach stones, a small spill of them
for k in range(15):
    r=abs(rng.normal(0,8.5));a=u(0,6.28);q=np.array([u(1.3,2.9),0,0]);add(STONE,(214+1.5*r*np.cos(a),-88+r*np.sin(a)*.8,q[0]*u(.1,.4)),rot(u(0,6.28),u(-.3,.3),u(-.3,.3)),[q[0],q[0]*u(.65,.9),q[0]*u(.5,.75)],q[0]*1.1+.2,tone=rng.random(),tris=70,tex=.9,name=f's{k}',zc=-1.)
# --- a few loose plates of shale
for x,y,a,c,h in[(-352,-14,15,8,.75),(-338,55,17,8,.8),(-300,42,10,6,.6),(-258,-52,15,8,.8),(-205,12,12,6.5,.6),(-150,-62,17,8,.8),(-112,-20,9,5.5,.55),(-60,84,15,7,.7),(-20,18,13,7,.65),(40,88,16,8,.8),(62,-12,17,9,.8),(88,-48,10,6,.6),(105,80,13,7,.7),(196,82,17,8,.8),(222,-15,11,6.5,.6),(172,-134,16,8,.8),(262,-112,15,8,.75),(330,-22,14,7,.7),(362,80,12,7,.6),(310,-128,12,6,.6)]:
    add(SLAB,(x+u(-3,3),y+u(-3,3),u(.2,.9)),rot(u(-.35,.35),u(-.10,.10),u(-.10,.10)),[a,c,h],a*1.25+1,tris=150,tex=.52,name='slab',zc=-1.)
def table():
    T=np.zeros((len(B),32),f32)
    for i,b in enumerate(B): T[i,:17]=[b['t'],1,*b['pos'],*b['R'].ravel(),b['br'],b['seed'],b['tone']];T[i,17:25]=b['p']
    return T
S=Sculpt('libonectes.c',(-375,-150,-2),(375,150,16))
Tb=table();S.L.k_bones(fp(Tb),len(B))
def cur(i,ground): S.L.k_cur(int(i),int(ground))
print(len(B),'bones; triangle plan',sum(b['tris'] for b in B))
if __name__=='__main__' and '-p' in sys.argv:
    a=[float(v) for v in sys.argv[sys.argv.index('-p')+1:]];t=time.time()
    L0,H0=S.lo.copy(),S.hi.copy()
    if a:
        for k in range(0,len(a),5): # x y width yaw pitch, repeated
            x,y,w,yaw,pitch=a[k:k+5];S.lo=np.array([x-w/2,y-w*.33,-2.]);S.hi=np.array([x+w/2,y+w*.33,14.]);S.ao=None;cur(-1,1);S.prep_ao(130);cur(-1,2)
            Image.fromarray(S.render(960,640,yaw=yaw,pitch=pitch,zoom=1.1,sun=(-.6,.62,.42))).save(f'{TMP}/lib_z{k//5}.jpg',quality=90);print(f'{k//5} {time.time()-t:.0f}s',flush=True)
    else:
        cur(-1,1);S.prep_ao(360);cur(-1,2);Image.fromarray(S.render(1600,680,zoom=1.1,sun=(-.6,.62,.42))).save(f'{TMP}/lib.jpg',quality=90);print(f'{time.time()-t:.0f}s')

def bonemesh(i,b,scale):
    cur(i,0);br=b['br'];c0=b['pos'];zc=b['zc']
    if 'box' in b: c0,br=b['box']
    lo=c0-br;hi=c0+br;lo[2]=zc
    s_=Sculpt.__new__(Sculpt);s_.L=S.L;s_.ao=None;s_.lo=lo;s_.hi=hi
    g,d,l,h=s_.grid(44);w=np.where(g<h*.9);mn_=l+np.array([w[2].min(),w[1].min(),0])*h-h*1.5;mx_=l+np.array([w[2].max(),w[1].max(),w[0].max()])*h+h*1.5
    n=330 if b['t']==SKULL else 150 if b['t'] in(DORS,HUM,PLATE,RIB) else 120 if b['t']==CERV else 80
    h=float((mx_-mn_)[:2].max()/n);lo=np.array([mn_[0],mn_[1],zc]);d=np.ceil((mx_-lo)/h).astype(int)+3
    g=np.empty((d[2],d[1],d[0]),f32);S.L.k_grid(fp(g),int(d[0]),int(d[1]),int(d[2]),*[C.c_float(v) for v in lo],C.c_float(h))
    g=np.minimum.accumulate(g[::-1],axis=0)[::-1].copy()                      # no overhangs: everything below a bone is solid, it runs down into the wall
    mv=1500000;V=np.empty((mv,3),f32);F=np.empty((2*mv,3),np.uint32);nf=C.c_int(0);k=S.L.k_nets(fp(g),int(d[0]),int(d[1]),int(d[2]),*[C.c_float(v) for v in lo],C.c_float(h),fp(V),mv,fp(F),2*mv,C.byref(nf));V=V[:k].copy();F=F[:nf.value].copy()
    F,V=biggest(V,F,.5);V=np.ascontiguousarray(V,f32);e=S.eval(V);m=np.abs(e)<h*.7;q=np.ascontiguousarray(V[m]);S.L.k_project(fp(q),len(q),3,C.c_float(h*.4),C.c_float(h*.3));V[m]=q
    N=vnormal(V,F).astype(f32);T=int(b['tris']*scale);G,_=simplify(V,F,T,err=.2,attr=N,w=[.10]*3)
    if len(G)>T*1.15: G,_=simplify(V,F,T,err=.6)
    G,Vl=compact(G,V);return Vl.astype(f32),G,len(F)
def main():
    t=time.time();W=2048;scale=68800/sum(b['tris'] for b in B);VV=[];FF=[];CH=[];off=0;hi=0
    for i,b in enumerate(B):
        V,G,n=bonemesh(i,b,scale);hi+=n;VV.append(V);FF.append(G+off);CH.append(np.full(len(G),i));off+=len(V)
        if i%30==0: print(i,len(G),f'{time.time()-t:.0f}s',flush=True)
    V=np.concatenate(VV);F=np.concatenate(FF);ch=np.concatenate(CH);print('light mesh',len(F),'tris from',hi,f'{time.time()-t:.0f}s',flush=True)
    import pickle;pickle.dump((V,F,ch,hi),open(TMP+'/lib_mesh.pkl','wb'));uvs()
def uvs():
    import pickle;V,F,ch,hi=pickle.load(open(TMP+'/lib_mesh.pkl','rb'));t=time.time()
    V=V.copy();lo=V[:,2]<0;V[lo,2]*=.6                                     # only about 1 cm needs to go into the wall
    N=vnormal(V,F);U=np.zeros((len(F),3,2));x=0;parts=[]
    for i,b in enumerate(B):                                                 # one flat piece per bone, steep sides get fewer picture dots than the face
        m=ch==i;f,v=compact(F[m],V);q=v.copy();q[:,2]*=.40 if b['t']!=TOOTH else .8;w=arap(q,f);e1=w[f[:,1]]-w[f[:,0]];e2=w[f[:,2]]-w[f[:,0]];sa=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]
        if i==0 or (sa<0).mean()>.05: print('  ',b['name'],'folded faces %.1f%% (area %.2f%%)'%((sa<0).mean()*100,100*np.abs(sa[sa<0]).sum()/np.abs(sa).sum()))
        w=(w-w.min(0))*b['tex'];U[m]=w[f]+np.array([x,0]);x+=w[:,0].max()+3
    print(f'flattened {time.time()-t:.0f}s',flush=True);U=pack(U,ch,1,16,5);print(f'packed {time.time()-t:.0f}s',flush=True)
    for i in range(len(B)): 
        m=ch==i;f,v,n=compact(F[m],V,N);parts.append(split(v,n,f,U[m]))
    pickle.dump((parts,hi),open(TMP+'/lib_parts.pkl','wb'));bakeall()
def bakeall():
    import pickle;parts,hi=pickle.load(open(TMP+'/lib_parts.pkl','rb'));t=time.time();W=2048
    alb=np.zeros((W,W,3),np.uint8);nor=np.zeros((W,W,4),np.uint8);nor[...,:2]=128;nor[...,2:]=255;mask=np.zeros((W,W),np.uint8);S.L.k_bake.restype=C.c_int
    for i,b in enumerate(B):
        P,N,Uv,I=[np.ascontiguousarray(x) for x in parts[i]];ex=float(np.ptp(P,axis=0).max());pad=ex*.12+2
        S.lo=P.min(0)-pad;S.hi=P.max(0)+pad;S.ao=None;S.lo[2]=-1.5;cur(-1,1);S.ao=S.grid(190 if b['t']==SKULL else 70);S.prep_ao();cur(i,0)
        cage={SKULL:.9,TOOTH:.25}.get(b['t'],.05*ex+.12);ne={SKULL:.035,TOOTH:.025}.get(b['t'],.045)
        S.L.k_bake(fp(P.astype(f32)),fp(N.astype(f32)),fp(np.ascontiguousarray(Uv,f32)),fp(np.ascontiguousarray(I,np.uint32)),len(I),W,C.c_float(cage),C.c_float(ne),24,C.c_float(ex*.35+1),fp(alb),fp(nor),fp(mask),C.c_float(0))
        if i%30==0: print('baked',i,f'{time.time()-t:.0f}s',flush=True)
    print('used %.1f%%'%((mask==2).mean()*100));Image.fromarray(dilate(alb,mask,16)).save(TMP+'/lib_alb.png');gain();Image.fromarray(dilate(nor,mask,16),'RGBA').save(OUT+'/libonectes_n.png');lods()
def gain(g=1.42):
    # lift the bones (not the shale plates) so they stand out from the dark wall
    import pickle,cv2;parts,_=pickle.load(open(TMP+'/lib_parts.pkl','rb'));a=np.array(Image.open(TMP+'/lib_alb.png'));m=np.zeros(a.shape[:2],np.uint8)
    for b,p in zip(B,parts):
        if b['t'] in(SLAB,STONE):
            for f in p[3]: cv2.fillConvexPoly(m,(p[2][f]*2048).astype(np.int32),1)
    m=cv2.GaussianBlur(cv2.dilate(m,np.ones((13,13),np.uint8)).astype(f32),(5,5),0)[...,None];l=(a/255.)**2.2;l=l*(1+(g-1)*(1-m));l=l/(1+.10*l);o=(l.clip(0,1)**(1/2.2)*255+.5).astype(np.uint8);Image.fromarray(o).save(OUT+'/libonectes.png');print('mean albedo',(l.mean((0,1))).round(3))
def lods():
    import pickle;parts,hi=pickle.load(open(TMP+'/lib_parts.pkl','rb'));lim=[-172,72];cid=[int(np.searchsorted(lim,b['pos'][0]+(20 if b['t'] in(SKULL,TOOTH) else 0))) for b in B];files={};tot=[]
    n0=np.array([len(p[3]) for p in parts],float)
    for L,budget in((0,None),(1,13900),(2,2980)):
        if L:
            nom={SKULL:2300,CERV:112,DORS:190,RIB:110,GAST:44,HUM:260,PEB:44,PHAL:34,SLAB:34,STONE:24,PLATE:170,TOOTH:30} if L==1 else {SKULL:300,CERV:20,DORS:30,RIB:24,GAST:8,HUM:44,PEB:10,PHAL:7,SLAB:6,STONE:6,PLATE:26,TOOTH:6}
            T=np.array([nom[b['t']] for b in B],float);T=np.minimum(T*budget/T.sum(),n0)
        cs=[[],[],[]];tt=0
        for i,p in enumerate(parts):
            q=p if L==0 else lodmesh(p[0].astype(f32),p[1].astype(f32),p[2].astype(f32),p[3],max(4,int(T[i])),err=.6,w=(.10,.25) if L==1 else (.02,.05));cs[cid[i]].append(q);tt+=len(q[3])
        for c in range(3):
            o=0;P=[];N=[];Uv=[];I=[]
            for q in cs[c]: P.append(q[0]);N.append(q[1]);Uv.append(q[2]);I.append(q[3]+o);o+=len(q[0])
            P=np.concatenate(P)*.01;I=np.concatenate(I);save_npz(f'{OUT}/libonectes_{c+1}_lod{L}.npz',P,np.concatenate(N),np.concatenate(Uv),I);files[f'chunk{c+1}_lod{L}']=dict(file=f'libonectes_{c+1}_lod{L}.npz',tris=len(I),verts=len(P),min=P.min(0).round(3).tolist(),max=P.max(0).round(3).tolist())
        tot.append(tt);print('lod',L,tt)
    A=np.concatenate([p[0] for p in parts])*.01;man('libonectes',dict(files=files,albedo='libonectes.png',normal_ao_rough='libonectes_n.png',size=np.ptp(A,axis=0).round(3).tolist(),tris=tot,dense_tris=hi,skull_centre=[-3.47,.27,.05],leave=True,note='relief in the XY plane, +Z toward the viewer, all chunks share one origin; the shale face belongs at z=0, bones run back to about z=-0.018 and are open behind, so give the wall real thickness there. Neck about 5.2 m.'))
if __name__=='__main__' and '-b' in sys.argv: main()
if __name__=='__main__' and '-u' in sys.argv: uvs()
if __name__=='__main__' and '-bb' in sys.argv: bakeall()
if __name__=='__main__' and '-l' in sys.argv: gain();Image.open(OUT+'/libonectes_n.png').load();lods()
