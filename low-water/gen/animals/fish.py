"""longear sunfish and a silver shiner minnow. No skeleton: ext[0] nose 0 .. tail 255 (swim wave in the shader), ext[1] fin flex"""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kit import *
from heron import eye_part,eye_paint,hashr
V3=lambda *a:np.array(a,float); col=hexc
def fin(part,base,tips,isl,cols,rows=3,off=0.,lod1=(3,3),aid=0,curl=0.):
    """fin sheet between a base polyline and a tip polyline (matched), rows along the rays"""
    b=np.asarray(base,float);t=np.asarray(tips,float); u=np.linspace(0,1,cols); ub=np.linspace(0,1,len(b)); ut=np.linspace(0,1,len(t))
    B=np.stack([np.interp(u,ub,b[:,k]) for k in range(3)],1);T_=np.stack([np.interp(u,ut,t[:,k]) for k in range(3)],1); G=np.stack([B+(T_-B)*f+[curl*f*f,0,0] for f in np.linspace(0,1,rows)])
    at=np.stack([np.broadcast_to(np.linspace(0,1,rows)[:,None],(rows,cols)),np.broadcast_to(u[None],(rows,cols)),np.full((rows,cols),aid),np.zeros((rows,cols))],-1)
    uv=np.stack([(G[...,2]),-(G[...,1])+0*G[...,0]],-1) if aid!=3 else np.stack([G[...,2]*1.0,-np.hypot(G[...,1]-b[:,1].mean(),G[...,0]-b[:,0].mean())*np.sign(-(G[...,1]-b[:,1].mean())+1e-9)],-1)
    sheet(part,G,None,isl=isl,aid=aid,uvg=uv,at=at,lod1=lod1)
def fin_paint(rays,cfn,edge=.06,spiny=None):
    def paint(x):
        s,u,k,_=x.A.T; n=rays(k); r=u*n; f=np.abs(r-np.round(r))*2 # 0 on a ray
        ray=sstep(.42,.10,f); c=cfn(x,s,u,k,ray); x.h=ray*.00012; 
        notch=.10*np.abs(np.sin(r*np.pi))*sstep(.7,1,s); x.alpha=(sstep(1.0,.965,s+notch*.55)).astype(np.float32); return c
    return paint
def sunfish(tmp=False):
    # 14 cm, body from nose z=-.070 to tail base z=.045, tail to .070; deep, flat body. origin under the belly: centre line at y=.036
    yc=.0375; s=Sculpt()
    prof=[(-.0690,.0022,.0026,.0030,-.0020),(-.0655,.0050,.0074,.0070,-.0014),(-.0560,.0088,.0168,.0140,-.0006),(-.0410,.0112,.0252,.0218,0),(-.0220,.0116,.0305,.0268,0),(-.0040,.0106,.0302,.0262,.0002),(.0140,.0082,.0232,.0196,.0008),(.0300,.0052,.0125,.0110,.0010),(.0420,.0034,.0080,.0076,.0010),(.0490,.0022,.0074,.0072,.0010)]
    s.sweep('body',[[0,yc+dy,z,r,a,b,.0] for z,r,a,b,dy in prof],k=.002,p=2.15,n=150)
    s.ball('cheek',[.0050,yc-.0045,-.0480],[.0052,.0085,.0110],k=.005); s.sweep('lip',[[0,yc-.0022,-.0700,.0018,.0010,.0010],[.0036,yc-.0036,-.0645,.0014,.0011,.0011],[.0056,yc-.0062,-.0598,.0008,.0008,.0008]],k=.0016,up=(0,1,0))
    s.sweep('mouthcut',[[-.002,yc-.0040,-.0705,.0008],[.0044,yc-.0046,-.0640,.0005],[.0066,yc-.0068,-.0605,.0003]],op=1,k=.0006)
    s.ball('eyecut',[.0104,yc+.0066,-.0535],[.0030,.0054,.0054],op=1,k=.0012)
    ORG,TUR=col('e8761f'),col('27b3b0')
    def paint(x):
        P,N=x.P,x.N; y=P[:,1]-yc; z=P[:,2]; r=x.rng; n1=fbm(P,90,3); n2=fbm(P,320,3)
        t=(z+.0695)/.1185; prT=np.interp(z,[p[0] for p in prof],[p[2] for p in prof]);prB=np.interp(z,[p[0] for p in prof],[p[3] for p in prof]); v=np.where(y>0,y/prT,y/prB)
        gz=-.0345+.0090*(np.cos(np.clip((y-.002)/.0255,-1.1,1.1)*1.4)-.75); head=sstep(.0006,-.0006,z-gz)
        # scales in true rows
        D=np.tile([0,0,1.],(x.n,1)); D[:,1]=-.10*np.sin(v*2)*sstep(-.02,.04,z)*np.sign(1); sp=.00300; gy=np.arange(-14,14); rows=[]
        zz=np.arange(-.040,.052,sp*.80)
        for i,zq in enumerate(zz):
            for j in np.arange(-13,13): rows.append([0,(j+.5*(i%2))*sp*.92*np.interp(zq,[-.04,.0,.03,.05],[1,1,.62,.45]),zq])
        sd=np.array(rows); th=np.interp(sd[:,2],[p[0] for p in prof],[p[2] for p in prof]);bh=np.interp(sd[:,2],[p[0] for p in prof],[p[3] for p in prof]); ok=(sd[:,1]<th*.985)&(sd[:,1]>-bh*.985); sd=sd[ok]
        # drop the seeds onto the flank by nearest texel in side view
        from scipy.spatial import cKDTree
        fl=np.where(P[:,0]>-1)[0]; tr=cKDTree(np.c_[y[fl],z[fl]]); _,ix=tr.query(sd[:,1:]); ix=fl[ix]; Q=P[ix].copy(); dirs=np.tile([0,0,1.],(len(ix),1))
        sc_=np.interp(sd[:,2],[-.04,0,.03,.05],[1,1,.66,.5]); id0,s0,a0,_,_,_=stamp(x,Q,dirs,N[ix],.0046*sc_,.0019*sc_,-sd[:,2],shape=0.)
        sok=(id0>=0)&(head<.5); j=np.maximum(id0,0); tone=np.where(sok,r.uniform(-1,1,len(ix))[j],0); s0=np.where(sok,s0,.5);a0=np.where(sok,a0,0)
        # base: olive back, orange flank and belly, every scale carries a turquoise spot
        back=sstep(.28,.95,v+.10*n1); c=mix3(ORG,col('f2a03a'),np.clip(.35+.6*n1,0,1)); c=mix3(c,col('d2571b'),sstep(-.35,-.95,v)*.75); c=mix3(c,col('56713f'),back*.92); c=mix3(c,col('2f4a33'),sstep(.75,1.,v)*.7)
        sel=np.where(sok,(hashr(j*3.7)>.36-.25*sstep(.6,.0,v[ix][j] if len(ix) else 0)),0); spot=sstep(.62,.26,np.hypot((s0-.70)*2.6,a0*1.05)/(.72+.34*hashr(j*1.9)))*sel*sstep(-1.05,-.55,v); c=mix3(c,mix3(TUR,col('5fd3cf'),np.clip(.5+tone*.5,0,1)),spot*.92)
        c=mix3(c,c*.66,sstep(.86,1.,np.maximum(s0**1.5,np.abs(a0)*.96))*sok*.55); c=c*(1+.10*tone*(1-spot))[:,None]
        bars=sstep(.35,.9,np.sin(z*330+n1*1.5))*sstep(-.2,.5,v)*(1-head); c*=(1-.14*bars)[:,None]
        # head: orange cheek with wavy turquoise lines running back from mouth and eye
        hc=mix3(col('e58a2a'),col('d9671e'),np.clip(.5+n1,0,1)); hc=mix3(hc,col('6d7a3e'),sstep(.25,.85,v)*.9); hc=mix3(hc,col('ee9a3c'),sstep(-.3,-.9,v)*.6)
        w=np.sin((y+.0019*np.sin(z*210+.6+40*y)+.0011*np.sin(z*470+1)+.0022*n1-.10*(z+.05))*2*np.pi/.0049); ln=sstep(.34,.72,w+.0*n1)*sstep(-.62,-.38,fbm(P*[1,1.6,.7],210,2)+.25*np.sin(z*300+y*500))*sstep(.75,.40,v)*sstep(-.068,-.063,z); hc=mix3(hc,mix3(TUR,col('48c9d6'),np.clip(.5+n2,0,1)),ln*.93)
        g=np.abs(z+.0355+.0045*(1-np.cos(np.clip(y/.019,-1.6,1.6)*1.45))*-1); hc=mix3(hc,hc*.55,0*g)
        c=mix3(c,hc,head); edge=np.exp(-((z-gz)/.00055)**2)*sstep(.023,.019,np.abs(y)); c*=(1-.35*edge)[:,None]
        er=np.hypot(y-.0066,z+.0535); c=mix3(c,TUR,np.exp(-((er-.0071)/.0006)**2)*sstep(0,1,.7+np.sin(np.arctan2(y-.0062,z+.0525)*3))*.8)
        lip=sstep(-.0655,-.0685,z); c=mix3(c,col('b9823f'),lip*.6)
        my=-.0030-(z+.0690)*.62; mo=np.exp(-((y-my)/.00042)**2)*sstep(-.0600,-.0615,z); c=mix3(c,col('4a2416'),mo*.85); c=mix3(c,c*.8,np.exp(-((y-my+.0011)/.0006)**2)*sstep(-.0600,-.0615,z)*.8)
        x.h=np.where(sok,(s0*.00022+(1-a0**2)*.00008),0)+ln*head*.00008-edge*.0003-mo*.0004; return c
    body=sdf_part('body',s,None,.00085,430,110,paint,nw=.5,density=1.,seam_cost=8.,wsmooth=0)
    fins=loft_part('fins',None,None,mirror=False,density=.85); yt=lambda z:yc+np.interp(z,[p[0] for p in prof],[p[2]+p[4] for p in prof])-.0016; yb=lambda z:yc-np.interp(z,[p[0] for p in prof],[p[3]-p[4] for p in prof])+.0016
    # spiny then soft dorsal, anal, tail, and the pair fins
    zd=np.linspace(-.030,.031,12); hd=np.array([.0045,.0085,.0100,.0105,.0100,.0092,.0098,.0140,.0165,.0160,.0130,.0070]); fin(fins,[[0,yt(z),z] for z in zd],[[0,yt(z)+h*.93,z+h*.42] for z,h in zip(zd,hd)],0,12,rows=3,aid=0)
    za=np.linspace(.004,.032,8); ha=np.array([.0050,.0085,.0110,.0145,.0155,.0145,.0115,.0065]); fin(fins,[[0,yb(z),z] for z in za],[[0,yb(z)-h*.9,z+h*.5] for z,h in zip(za,ha)],1,8,rows=3,aid=1)
    a=np.linspace(-1,1,9); fin(fins,[[0,yc+.001+.0066*q,.0465] for q in a],[[0,yc+.001+.0190*q,.0700-.0052*(1-abs(q))**1.2-.0030*max(0,abs(q)-.75)*4] for q in a],2,9,rows=5,aid=2,lod1=(4,4))
    pair=loft_part('pairfins',None,None,mirror=True,density=.85)
    a=np.linspace(0,1,7); fin(pair,[[.0098,yc-.0075-.0035*q,-.0318+.0012*q] for q in a],[[.0135+.0045*np.sin(q*3.1),yc-.0035-.0150*q,-.0095-.0060*abs(q-.45)*1.6] for q in a],0,6,rows=4,aid=3)
    fin(pair,[[.0036,yb(-.020)+.0010-.0002*q,-.0245+.0070*q] for q in a],[[.0060,yb(-.02)-.0120+.0040*q,-.0135+.0095*q] for q in a],1,5,rows=3,aid=4)
    # the long black ear flap with its pale rim
    G=[]; 
    for i,f in enumerate(np.linspace(0,1,5)):
        w=.0036*np.sqrt(max(0,1-((f-.42)/.62)**2))+.0002; zq=-.0325+.0150*f; xo=.0112+.0010*np.sin(f*2.6); G.append([[xo-.0006*abs(q)**2,yc+.0045+.0010*f+w*q,zq] for q in np.linspace(-1,1,5)])
    sheet(pair,np.array(G),None,isl=2,aid=5,lod1=(2,2),flip=True)
    def cf_(x,s,u,k,ray):
        P=x.P; n1=fbm(P,160,3); soft=np.where(k==0,sstep(.50,.62,u),1.); base=mix3(col('c98a35'),col('dd7a26'),np.clip(.5+n1,0,1)); ol=col('6f7a45'); c=mix3(np.tile(ol,(x.n,1)),base,np.where(k==0,.35+.55*soft,np.where(k==2,.75,.9)))
        c=mix3(c,col('2fa9b4'),sstep(.55,.95,s+.25*n1)*.75*np.where(k<=2,1,.0)); c=mix3(c,col('d8a24e'),(k==3)*.85); c=mix3(c,c*.62,ray*.65); c=mix3(c,TUR,sstep(.35,.8,np.sin(s*13+u*7+n1*3))*sstep(.8,.3,s)*(k<=2)*.35); return c
    def cp(x):
        s,u,k,_=x.A.T; f=fin_paint(lambda k:np.where(k==3,12,6),cf_); flap=k>4.5
        c=f(x); q=(u-.5)*2; w=sstep(0,.05,s)*1.; rim=sstep(.62,.82,np.maximum(np.abs(q),(s-.45)/.55*1.02)); fc=mix3(np.tile(col('14161c'),(x.n,1)),col('eef0ea'),rim*.85); fc=mix3(fc,col('d9562c'),sstep(.25,.02,s)*.8); fc=mix3(fc,col('dc5b2c'),sstep(.80,.92,s)*sstep(.75,.3,np.abs(q))*.0)
        c=np.where(flap[:,None],fc,c); e=np.hypot(q,(s-.45)/.57); x.alpha=np.where(flap,sstep(1.06,.98,e),x.alpha).astype(np.float32); x.h=np.where(flap,0,x.h); return c
    fins.paint=fin_paint(lambda k:np.where(k==0,20,np.where(k==1,13,17)),cf_); pair.paint=cp
    eye=eye_part('eye',V3(.0108,yc+.0066,-.0535),V3(1,.10,-.12),.0050,None,eye_paint(col('d8542a'),col('b03a1c'),col('1b2320'),pupil=.50,hs=.14),density=2.2,rings=(3,2),segs=(10,6),depth=.55)
    def ext(p,l,mir):
        z=l['V'][:,2]; e=np.zeros((len(z),4)); e[:,0]=(z+.070)/.140*255; A=l['A']
        if p.name=='fins': e[:,1]=A[:,0]*255*np.where(A[:,2]==2,1.,.7)
        if p.name=='pairfins': e[:,1]=A[:,0]*255*np.where(A[:,2]==5,.12,1.); e[:,2]=np.where(A[:,2]==3,255,0); e[:,3]=128*0
        return e
    return build('sunfish',[body,fins,pair,eye],None,512,alpha=True,ext=ext,tmp=tmp)
def minnow(tmp=False):
    yc=.0055; p=loft_part('body',None,None,mirror=False,density=1.); c=[[0,yc-.0003,-.0248,.0003,.0004,.0004],[0,yc,-.0215,.0016,.0022,.0024],[0,yc+.0002,-.0150,.0027,.0040,.0042],[0,yc+.0003,-.0070,.0030,.0048,.0050],[0,yc+.0003,.0030,.0026,.0043,.0042],[0,yc+.0003,.0110,.0016,.0027,.0025],[0,yc+.0003,.0165,.0008,.0020,.0019]]
    tube(p,c,None,rings=(8,4),segs=(8,4),isl=0,aid=0,taper=False)
    f=loft_part('fins',None,None,mirror=False,density=1.3); a=np.linspace(-1,1,5)
    fin(f,[[0,yc+.0003+.0018*q,.0160] for q in a],[[0,yc+.0003+.0056*q,.0250-.0048*(1-abs(q))] for q in a],0,5,rows=3,aid=2,lod1=(2,2))
    fin(f,[[0,yc+.0043,-.004],[0,yc+.0040,.0015]],[[0,yc+.0088,.0005],[0,yc+.0052,.0040]],1,3,rows=2,aid=0,lod1=(1,2));fin(f,[[0,yc-.0040,.0040],[0,yc-.0030,.0085]],[[0,yc-.0076,.0070],[0,yc-.0040,.0105]],2,3,rows=2,aid=1,lod1=(1,2))
    pr=loft_part('pf',None,None,mirror=True,density=1.3); fin(pr,[[.0024,yc-.0018,-.0140],[.0022,yc-.0026,-.0134]],[[.0046,yc-.0026,-.0092],[.0036,yc-.0050,-.0100]],0,2,rows=2,aid=3,lod1=(1,1))
    def paint(x):
        t,th,_,rad=x.A.T; P=x.P; z=P[:,2]; a=np.abs(th)*2; q=np.clip((P[:,1]-yc)/.0046,-1.2,1.2); n=fbm(P,500,3)
        c=mix3(np.tile(col('cfd3cd'),(x.n,1)),col('7c7a55'),sstep(.25,.75,q+.08*n)); c=mix3(c,col('4c4d38'),sstep(.75,1.05,q)*.7); c=mix3(c,col('e6e6e0'),sstep(-.1,-.7,q)*.8); c=mix3(c,col('b7c6cc'),np.exp(-((q-.34)/.10)**2)*.6)
        st=np.exp(-((q-.10-.05*np.sin(z*400))/.13)**4); c=mix3(c,col('26272c'),st*.88*sstep(-.0245,-.020,z)); c=mix3(c,col('23242a'),np.exp(-((z-.0158)**2+(P[:,1]-yc-.0003)**2)/.0011**2)*.8)
        g=.00115; sy=(P[:,1]-yc)/g; sz=z/g; r1=np.floor(sz); u=sz-r1; v=sy+.5*(r1%2); v=v-np.floor(v)-.5; e=np.hypot(u*1.0,v*1.15); sc=sstep(.45,.62,e)*sstep(-.0135,-.0120,z); c*=(1-.16*sc)[:,None]
        er=np.hypot(P[:,1]-yc-.0008,z+.0202); c=mix3(c,col('d9d6b8'),sstep(.00145,.00130,er)); c=mix3(c,col('101014'),sstep(.00092,.00080,er)); c=mix3(c,col('fbfbf6'),sstep(.00034,.00022,np.hypot(P[:,1]-yc-.0012,z+.0205)))
        gl=np.exp(-((z+.0150+.0015*np.cos(q*1.6)-.0015)/.0003)**2)*(np.abs(q)<.75); c*=(1-.3*gl)[:,None]; mo=np.exp(-((P[:,1]-(yc-.0004-(z+.0248)*.35))/.00022)**2)*(z<-.0222); c*=(1-.6*mo)[:,None]; x.h=-sc*.00003; return c
    p.paint=paint
    def cf_(x,s,u,k,ray): c=mix3(np.tile(col('b9b08a'),(x.n,1)),col('8a8160'),ray*.8); return mix3(c,col('d9d3b8'),s*.5)
    def fp(x):
        c=fin_paint(lambda k:np.where(k==2,12,7),cf_)(x); return c
    f.paint=fp;pr.paint=fp
    def ext(p_,l,mir):
        z=l['V'][:,2]; e=np.zeros((len(z),4)); e[:,0]=(z+.025)/.050*255
        if p_.name!='body': e[:,1]=l['A'][:,0]*255
        if p_.name=='pf': e[:,2]=255
        return e
    return build('minnow',[p,f,pr],None,256,alpha=True,ext=ext,tmp=tmp)
def make(tmp=False): return dict(sunfish=sunfish(tmp),minnow=minnow(tmp))
if __name__=='__main__': print(make('tmp' in sys.argv))
