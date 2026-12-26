"""ebony jewelwing damselfly and water strider (no skeletons, the shader moves them)"""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kit import *
V3=lambda *a:np.array(a,float); col=hexc
def damselfly(tmp=False):
    """5 cm, level body at rest height .012 on its legs. ext[0]: 128 + wing flap weight for the right wings, 128 - weight for the left; ext[1] hind wing 255 / fore wing 0 (hind wings lag a little); hinge line is x=0, y=HY"""
    y=.0120;HY=y+.0034;b=loft_part('body',None,None,mirror=False,density=1.)
    tube(b,[[0,y+.0010,-.0125,.0006,.0006,.0006],[0,y+.0010,-.0118,.0018,.0010,.0011],[0,y+.0008,-.0100,.0021,.0012,.0012],[0,y+.0006,-.0088,.0008,.0007,.0007],[0,y+.0006,-.0080,.0006,.0006,.0006],[0,y+.0010,-.0068,.0013,.0014,.0013],[0,y+.0012,-.0040,.0017,.0024,.0019],[0,y+.0010,-.0010,.0014,.0020,.0015],[0,y+.0006,.0010,.0007,.0008,.0008],[0,y+.0004,.0030,.0006,.0006,.0006],[0,y+.0002,.0200,.00055,.00055,.00055],[0,y-.0002,.0320,.0007,.0008,.0007],[0,y-.0004,.0365,.0007,.0008,.0007],[0,y-.0006,.0385,.0002,.0002,.0002]],None,rings=(18,8),segs=(6,4),rows=[0,.02,.05,.075,.09,.115,.17,.23,.265,.30,.42,.55,.70,.80,.88,.93,.97,1],isl=0,aid=0,taper=False)
    e=loft_part('bits',None,None,mirror=True,density=1.); dome(e,V3(.0027,y+.0012,-.0106),V3(1,.35,-.25),V3(0,1,0),.0013,None,1.,(2,1),(6,5),isl=0,aid=0)
    for i,(z,kx,kz,fx,fz) in enumerate(((-.0058,.0040,-.0100,.0052,-.0128),(-.0044,.0050,-.0050,.0068,-.0060),(-.0026,.0050,.0005,.0066,.0040))): tube(e,[[.0008,y-.0004,z,.00022],[kx,y-.0030,kz,.00018],[fx,.0002,fz,.00008]],None,rings=(3,2),segs=(3,3) if i!=1 else (3,3),isl=1,aid=1,taper=False)
    w=loft_part('wings',None,None,mirror=True,density=.62)
    for k,(z0,L,W,sw,yy) in enumerate(((-.0050,.0290,.0092,.16,0.),(-.0022,.0275,.0098,.30,-.0004))):
        # wings half raised in the bind pose: 22 degrees up, so both a flat stroke and a closed rest read well
        u=np.radians(22); d=nz(V3(np.cos(u),np.sin(u),sw)); n=nz(V3(-np.sin(u),np.cos(u),0)); root=V3(.0006,HY+yy,z0); feather(w,root,d,n,L,W,None,segs=(5,2),cols=(3,2),isl=k,aid=k,bend=.10,camber=.06,sweep=.02,profile=lambda s:np.interp(s,[0,.08,.25,.5,.72,.88,1],[.16,.30,.62,.92,1.,.86,.42]))
    def pb(x):
        t,th,_,_=x.A.T; z=x.P[:,2];n=fbm(x.P,900,3); f=np.cos(th*2*np.pi); g=mix3(np.tile(col('0f6b4d'),(x.n,1)),col('1fa06a'),np.clip(.5+.9*n+.35*f,0,1)); g=mix3(g,col('1b6f8f'),np.clip(.35*np.sin(z*260)+.25-f*.3,0,1)*.6); seg=np.abs(((z-.0030)/.0045)%1-.0); g=mix3(g,col('0b1a1c'),(z>.002)*np.maximum(sstep(.10,.03,seg),sstep(.92,.98,seg))*.9); g=mix3(g,col('0c1b1e'),sstep(.0355,.0375,z)*.7); g=mix3(g,col('0a2620'),sstep(-.0,-.7,f)*.45); su=np.exp(-((np.abs(th)-.17)/.018)**2)*(z<0)*(z>-.0068); g=mix3(g,col('0a1a16'),su*.7); return g
    def pe(x): t,a,k,_=x.A.T; c=mix3(np.tile(col('1c1512'),(x.n,1)),col('5a2f22'),sstep(.3,1,t)*.6); hl=sstep(.42,.28,np.hypot(t*np.sin(a*2*np.pi)+.25,t*np.cos(a*2*np.pi)-.42)); c=mix3(c,col('e9efe6'),hl*.9*(k<.5)); return np.where((k>.5)[:,None],col('17181a')*np.ones((x.n,1)),c)
    def pw(x):
        s,a,k,_=x.A.T;s=np.clip(s,0,1); L=.029;c=mix3(np.tile(col('17151c'),(x.n,1)),col('2b2330'),np.clip(.5+fbm(np.c_[s*L,a*.0045,k],300,3)+.3*s,0,1)); c=mix3(c,col('1f3550'),np.exp(-((s-.45)/.25)**2)*.35)
        v=np.minimum(np.abs(((a*3.5+.4*np.sin(s*3)+.5)%1)-.5),1)*2; ve=sstep(.20,.06,v); cr=np.abs(((s*26+np.floor(a*3.5+.4*np.sin(s*3)+.5)*.37)%1)-.5)*2; ve=np.maximum(ve,sstep(.18,.05,cr)*.7); c=mix3(c,col('4d4452'),ve*.45); r=np.hypot((s-.955)/.05,(a+.35)/.35); c=mix3(c,col('58505c'),0*r)
        edge=np.where(s>.80,np.sqrt(np.maximum(0,1-((s-.80)/.20)**2)),1.)*(1/np.interp(s,[0,.88,1],[1.,.98,.80])); x.alpha=sstep(1.03,.95,np.abs(a)/np.maximum(edge,.02)).astype(np.float32); x.h=ve*.00002; return c
    b.paint=pb;e.paint=pe;w.paint=pw
    def ext(p,l,mir):
        o=np.zeros((len(l['V']),4));o[:,0]=128
        if p.name=='wings': f=np.clip(l['A'][:,0],0,1)*127;o[:,0]=128+(-f if mir else f);o[:,1]=l['A'][:,2]*255
        return o
    i=build('damselfly',[b,e,w],None,256,alpha=True,ext=ext,tmp=tmp);i['hinge_y']=round(HY,4);i['wing_bind_up_deg']=22;return i
def strider(tmp=False):
    """body 1.5 cm, middle and hind legs span 5 cm; feet touch y=0 (the water skin). ext[0]: 0 body, 85 front, 170 middle (the rowing pair), 255 hind; ext[1] = 0 at the hip .. 255 at the foot"""
    y=.0042;b=loft_part('body',None,None,mirror=False,density=1.6);tube(b,[[0,y+.0003,-.0074,.0004,.0004,.0004],[0,y+.0003,-.0064,.0008,.0008,.0007],[0,y+.0004,-.0030,.0014,.0010,.0011],[0,y+.0003,.0020,.0013,.0008,.0010],[0,y+.0004,.0062,.0007,.0005,.0006],[0,y+.0005,.0076,.0002,.0002,.0002]],None,rings=(6,4),segs=(5,4),isl=0,aid=0,taper=False)
    l=loft_part('legs',None,None,mirror=True,density=.8)
    for k,c in((1,[[.0007,y-.0002,-.0058,.00022],[.0030,y+.0002,-.0082,.00018],[.0040,.0002,-.0115,.00012]]),(2,[[.0011,y,-.0012,.00028],[.0125,y+.0036,-.0075,.00022],[.0205,y-.0012,-.0125,.00015],[.0250,.0001,-.0175,.00010]]),(3,[[.0010,y,.0004,.00026],[.0110,y+.0032,.0085,.00020],[.0180,y-.0014,.0145,.00014],[.0215,.0001,.0200,.00010]])): tube(l,c,None,rings=(3,2) if k==1 else (6,3),segs=(3,3),isl=k,aid=k,taper=False)
    def pb(x): t,th,_,_=x.A.T;n=fbm(x.P,900,3);f=np.cos(th*2*np.pi);c=mix3(np.tile(col('4a3d2c'),(x.n,1)),col('2c261f'),np.clip(.5+n+.3*np.abs(np.sin(t*30)),0,1));c=mix3(c,col('b9b6a4'),sstep(.0,-.6,f)*.75);c=mix3(c,col('8c6a3c'),np.exp(-((np.abs(th)-.13)/.02)**2)*(t<.6)*.6);e=np.exp(-(((t-.12)/.035)**2+((np.abs(th)-.2)/.09)**2));c=mix3(c,col('0f0d0c'),np.clip(e*1.5,0,1));hl=np.exp(-(((t-.11)/.012)**2+((np.abs(th)-.16)/.03)**2));return mix3(c,col('f2efe4'),np.clip(hl*1.2,0,1))
    b.paint=pb;l.paint=lambda x:mix3(np.tile(col('5b4a34'),(x.n,1)),col('33291e'),np.clip(x.A[:,0]*1.1+.3*np.sin(x.A[:,0]*40)*.3,0,1))
    def ext(p,m,mir):
        o=np.zeros((len(m['V']),4))
        if p.name=='legs':o[:,0]=m['A'][:,2]*85;o[:,1]=np.clip(m['A'][:,0],0,1)*255;o[:,2]=0 if mir else 255
        return o
    return build('strider',[b,l],None,128,ext=ext,tmp=tmp)
def make(tmp=False): return dict(damselfly=damselfly(tmp),strider=strider(tmp))
if __name__=='__main__':print(make('tmp' in sys.argv))
