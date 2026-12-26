"""feather.py - great blue heron flight feather: thin curved sheet with cut-out edges, painted barb by barb"""
from fkbake import *
import cv2
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def hexl(h): c=np.array([(h>>16)&255,(h>>8)&255,h&255])/255.;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
rng=np.random.default_rng(7);L=28.0  # cm along Y ; quill at bottom
# outline half widths along t=0 (quill tip) .. 1 (feather tip): left = narrow leading vane, right = broad trailing vane
def wl(t): return 1.25*smooth(.15,.27,t)*(1-smooth(.80,1.0,t)**1.8)*(1-.18*smooth(.3,.9,t))
def wr(t): return 3.05*smooth(.13,.30,t)*(1-smooth(.74,1.0,t)**2.1)
def cx(t): return .85*np.sin((t-.1)*1.55)**2*1.0-.35      # gentle sweep of the shaft
def zsh(t): return .95*(t-.45)**2*2.2                      # the feather curves toward the back
def shr(t): return .17*(1-.86*np.clip(t,0,1)**.8)
W=1024
# picture layout: whole feather upright in the picture, two halves of the length side by side would waste sharpness, so it is cut in two pieces
# strip 0: t 0..0.5 , strip 1: t 0.5..1 ; each strip is 512 wide x 1024 high  -> 7.3 px/mm
U0=[(0,.0),(.5,.5)];SW=4.9 # cm of width per strip
def paint():
    S2=2;H=W*S2;w=H//2;alb=np.zeros((H,H,3),f32);al=np.zeros((H,H),f32);hgt=np.zeros((H,H),f32);ro=np.full((H,H),.62,f32)
    n1=np.array(Image.fromarray((rng.random((64,64))*255).astype(np.uint8)).resize((H,H),Image.BICUBIC),f32)/255-.5;n2=cv2.resize(rng.random((400,400)).astype(f32),(H,H),interpolation=cv2.INTER_CUBIC)-.5;n3=cv2.resize(rng.random((30,12)).astype(f32),(H,H),interpolation=cv2.INTER_CUBIC)-.5
    for s in range(2):
        y=(np.arange(H)+.5)/H;t=(1-y)*.5+.5*s;t=t[:,None]*np.ones((1,w),f32);x=((np.arange(w)+.5)/w-.5)*SW+.55;x=x[None,:]*np.ones((H,1),f32)   # x: distance from the shaft
        nn=n2[:, s*w:(s+1)*w];nl=n1[:, s*w:(s+1)*w];n3_=n3[:, s*w:(s+1)*w]
        side=np.where(x<0,-1,1);ax=np.abs(x);sl=np.where(x<0,1.75,1.05)              # barbs leave the shaft at an angle and curve up
        tb=t-(ax*sl/L)*(1-.10*ax);bid=tb*L*15.5+.18*nl                       # barb number ~ 15 per cm (drawn a little coarse)
        k=np.floor(bid);f=bid-k;r=np.modf(np.abs(np.sin(k*12.9898+side*4.1)*43758.5453))[0];r2=np.modf(np.abs(np.sin(k*3.17+side*9.7)*24634.63))[0]
        wd=np.where(x<0,wl(tb),wr(tb));
        # splits: groups of barbs that have come unzipped
        gaps=np.zeros_like(x)
        for sd,tt,wdt,dep in[(1,.335,.010,.45),(1,.52,.007,.62),(1,.655,.012,.40),(1,.80,.006,.55),(-1,.47,.008,.35),(-1,.72,.010,.30),(1,.232,.02,.2),(1,.245,.012,.1)]:
            m=(side==sd);u=ax/np.maximum(wd,.05);gaps=np.maximum(gaps,m*(np.abs(tb-tt-.004*(u-dep))<wdt*np.clip((u-dep)/(1-dep),0,1)*.9))
        edge=wd*(1-.035*r-.05*r2*(r>.86))-ax;hair=np.where(f<.62,1,0)
        a=np.where(edge>.10,1.,np.where(edge>0,hair,0.));a=a*(1-gaps*np.where((f<.30)&(r>.6),0,1))
        down=smooth(.29,.15,tb)*(t>.12);dn=(np.abs(np.modf(bid*.33+.8*nn+.6*nl)[0]-.5)<.30+.2*down)*(ax<np.where(x<0,1.2,1.6)*smooth(.10,.19,tb)*(1-.3*r));a=np.where(tb<.24,np.maximum(a*(tb>.2),dn*1.),a)
        sh=shr(t);quill=ax<sh*(1+.9*smooth(.20,.05,t)*0);a=np.where((t>.004),np.maximum(a,quill*1.),0)
        base=hexl(0x6b7885)[None,None]*1.0;lead=hexl(0x4d5965)[None,None];pale=hexl(0xa2abb1)[None,None];tipc=hexl(0x363f49)[None,None];downc=hexl(0xc4c4bd)[None,None]
        c=base+(lead-base)*(np.where(x<0,.75,smooth(1.1,2.9,ax)*.45))[...,None];c=c+(pale-c)*(np.where(x>0,smooth(1.5,.15,ax)*.38,0)*(1-smooth(.6,.95,t)))[...,None];c=c+(tipc-c)*(.80*smooth(.62,1.0,t+.05*nl))[...,None];c=c+(downc-c)*(.85*smooth(.30,.18,tb+.04*nn))[...,None]
        c=c*(1+.16*(r[...,None]-.5)+.22*(np.clip(1-np.abs(f-.3)*2.2,0,1)[...,None]-.45)+.10*nn[...,None]+.22*n3_[...,None]);c=c+(hexl(0x7d6a4e)-c)*(.35*np.clip(n3_*2.2,0,1)*smooth(.55,.2,t))[...,None]
        c=c*(1-.35*np.exp(-np.maximum(edge,0)/.05)[...,None]*(edge<.2)[...,None]*0-.25*np.exp(-np.maximum(ax-sh,0)/.05)[...,None])
        qc=hexl(0xcfc3a6)+(hexl(0x4a4640)-hexl(0xcfc3a6))*(.86*smooth(.30,.85,t))[...,None];qc=qc*(1.05-.45*(ax/np.maximum(sh,1e-3))[...,None]**2*.8+.12*nn[...,None]);c=np.where(quill[...,None],qc,c)
        h_=np.where(quill,.06*np.sqrt(np.clip(1-(ax/np.maximum(sh,1e-3))**2,0,1)),.010*np.clip(1-np.abs(f-.3)*2.4,0,1)+.004*nn)
        al[:,s*w:(s+1)*w]=a;alb[:,s*w:(s+1)*w]=c;hgt[:,s*w:(s+1)*w]=h_;ro[:,s*w:(s+1)*w]=np.where(quill,.42,.60+.12*nn)
    px=SW/w;gx=cv2.Sobel(hgt,cv2.CV_32F,1,0,ksize=3)/8/px;gy=cv2.Sobel(hgt,cv2.CV_32F,0,1,ksize=3)/8/px;nx,ny=-gx,gy;nz=1/np.sqrt(1+nx*nx+ny*ny);nx*=nz;ny*=nz  # +Y up the picture
    d=lambda im:cv2.resize(im,(W,W),interpolation=cv2.INTER_AREA);A=d(al);wgt=np.maximum(d(al),1e-4)[...,None];C_=d(alb*al[...,None])/wgt;C_=np.clip(C_,0.002,1);srgb=np.where(C_<=.0031308,12.92*C_,1.055*C_**(1/2.4)-.055)
    m=(A>.35).astype(np.uint8)*2;rgb=dilate((srgb*255+.5).clip(0,255).astype(np.uint8),m,40);A=np.clip((A-.5)*1.6+.5,0,1)
    ao=np.clip(1-.35*np.exp(-np.abs(d(hgt)*0+1))*0,0,1);N=np.stack([d(nx)*.5+.5,d(ny)*.5+.5,ao*.96,d(ro)],-1)
    Image.fromarray(np.dstack([rgb,(A*255).astype(np.uint8)]),'RGBA').save(OUT+'/feather.png');Image.fromarray((N*255+.5).clip(0,255).astype(np.uint8),'RGBA').save(OUT+'/feather_n.png')
def sheet_mesh(nt,xs,sides=True):
    P=[];U=[];F=[]
    for s in range(2):
        ts=np.linspace(.5*s,.5*s+.5,nt+1)
        for back in((0,1) if sides else (0,)):
            o=sum(len(p) for p in P);g=[];u=[]
            for t in ts:
                lo=-max(wl(t)*1.06,1.35*smooth(.10,.2,t)*(t<.32),shr(t)*1.6)-.05;hi=max(wr(t)*1.05,1.7*smooth(.10,.2,t)*(t<.32),shr(t)*1.6)+.05;lo=max(lo,-SW/2+.56);hi=min(hi,SW/2+.54)
                for q in xs:
                    x=-lo*q if q<0 else hi*q;  # q -1..1, 0 = shaft
                    z=zsh(t)+(-.115*x*x*(1 if x>0 else 1.6)*(1-.4*t)+.10*np.exp(-(x/.3)**2)*0)+.10*np.sin(t*21+x)*smooth(.6,2.6,abs(x))-(.02 if back else 0)
                    g.append((cx(t)+x,(t-.5)*L,z));u.append((.5*s+.5*((x-.55)/SW+.5),1-(t-.5*s)*2))
            P.append(np.array(g));U.append(np.array(u));m=len(xs);f=[]
            for i in range(nt):
                for j in range(m-1):
                    a,b,c,d=i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j;f+=[(a,b,c),(a,c,d)] if not back else [(a,c,b),(a,d,c)]
            F.append(np.array(f)+o)
    return np.concatenate(P),np.concatenate(U),np.concatenate(F)
def shaft(nt,k):
    P=[];U=[];F=[]
    for s in range(2):
        ts=np.linspace(.5*s,.5*s+.5-.02*s,nt+1);o=sum(len(p) for p in P);g=[];u=[]
        for t in ts:
            r=shr(t)*(1-.75*smooth(.02,0,t))
            for j in range(k+1):
                a=2*np.pi*j/k;g.append((cx(t)+r*np.cos(a)*.95,(t-.5)*L,zsh(t)+r*np.sin(a)*.95));u.append((.5*s+.5*((r*np.cos(a)*.8-.55)/SW+.5),1-(t-.5*s)*2))
        P.append(np.array(g));U.append(np.array(u));m=k+1;f=[]
        for i in range(nt):
            for j in range(k): a,b,c,d=i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j;f+=[(a,b,c),(a,c,d)]
        F.append(np.array(f)+o)
    return np.concatenate(P),np.concatenate(U),np.concatenate(F)
def fmesh(nt,xs,ns,k):
    P,U,F=sheet_mesh(nt,xs)
    if ns: p,u,f=shaft(ns,k);F=np.concatenate([F,f+len(P)]);P=np.concatenate([P,p]);U=np.concatenate([U,u])
    P=P.astype(f32);F=F.astype(np.uint32)[:, :]
    # smooth normals across the cut between the two picture strips
    fn=fnormal(P,F);N=np.zeros_like(P)
    for i in range(3): np.add.at(N,F[:,i],fn)
    key=np.round(P*200).astype(np.int64);s=np.sign(N[:,2]+1e-9)[:,None].astype(np.int64);_,iv=np.unique(np.concatenate([key,s],1),axis=0,return_inverse=True);iv=iv.ravel();M=np.zeros((iv.max()+1,3));np.add.at(M,iv,N);N=M[iv];N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-20
    return P,N.astype(f32),U.astype(f32),F
paint();r=[]
for l,(nt,xs,ns,k) in enumerate([(20,[-1,-.5,-.08,.08,.36,.68,1],12,8),(6,[-1,0,.5,1],3,4)]):
    P,N,U,F=fmesh(nt,xs,ns,k);c=(P.min(0)+P.max(0))/2;save_npz(f'{OUT}/feather_lod{l}.npz',(P-c)*.01,N,U,F);r.append((len(F),len(P)))
man('feather',dict(files=dict(lod0='feather_lod0.npz',lod1='feather_lod1.npz',albedo='feather.png',normal_ao_rough='feather_n.png'),size=(np.ptp(P,axis=0)*.01).round(4).tolist(),tris=[a for a,b in r],verts=[b for a,b in r],cutout=True,leave=True,note='the colour picture has an ALPHA channel: cut out at 0.5 (alpha test). Front and back sheets are both in the mesh, so draw single sided.'));print('feather',r)
