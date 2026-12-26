"""southern leopard frog, 7 cm. Bound half-open so the legs can both fold and stretch."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kit import *
import heron
from heron import eye_part,eye_paint,hashr
V3=lambda *a:np.array(a,float); col=hexc
SH,EL,WR=V3(.0105,.0175,-.0130),V3(.0198,.0120,-.0065),V3(.0190,.0022,-.0165)
HI,KN,AN,FT,TO=V3(.0058,.0135,.0245),V3(.0290,.0150,.0090),V3(.0345,.0070,.0400),V3(.0425,.0026,.0260),V3(.0530,.0010,.0035)
EYR=.0043;EAX=nz(V3(1,.32,-.38));EY=V3(.0124,.0338,-.0215);EYC=EY-EAX*EYR
def skeleton():
    k=Skel();k.add('root',None,[0,0,0]);k.add('body','root',[0,.0150,.0180]);k.add('head','body',[0,.0230,-.0090]);k.add('throat','body',[0,.0195,-.0060]);k.add2('lid','head',EYC)
    k.add2('armA','body',SH);k.add2('armB','armA',EL);k.add2('hand','armB',WR);k.add2('thigh','body',HI);k.add2('shank','thigh',KN);k.add2('tarsus','shank',AN);k.add2('foot','tarsus',FT);k.add2('toes','foot',FT+(TO-FT)*.42);return k.done()
SK=skeleton()
def sculpt():
    s=Sculpt()
    s.sweep('trunk',[[0,.0125,.0320,.0030,.0030,.0030],[0,.0145,.0260,.0085,.0062,.0060],[0,.0180,.0120,.0130,.0098,.0092],[0,.0212,-.0030,.0140,.0104,.0112],[0,.0240,-.0140,.0136,.0094,.0108],[0,.0258,-.0230,.0118,.0076,.0092],[0,.0262,-.0300,.0082,.0056,.0070],[0,.0258,-.0350,.0042,.0032,.0046],[0,.0252,-.0372,.0012,.0012,.0022]],k=.004,n=90,p=2.15,skin=[(0,'body'),(.55,'body'),(.72,'head'),(1,'head')])
    s.ball('hump',[0,.0262,.0080],[.0060,.0030,.0080],k=.006,skin='body')
    s.ball('eyebump',EYC+[-.0004,.0002,0],[.0052,.0050,.0054],k=.003,skin='head')
    s.ball('eyecut',EY+EAX*.0002,[.0034,.0036,.0039],op=1,k=.0008)
    s.ball('throatb',[0,.0168,-.0215],[.0080,.0045,.0085],k=.005,skin='throat')
    s.sweep('fold',[[.0112,.0318,-.0145,.0006,.0006],[.0122,.0290,-.0040,.0009,.0009],[.0112,.0262,.0080,.0009,.0009],[.0070,.0212,.0200,.0007,.0007],[.0040,.0182,.0265,.0003,.0003]],k=.0018,n=30,skin='body')
    s.sweep('arm',[[*(SH+(SH-EL)*.35),.0044,.0044],[*(SH+(EL-SH)*.4),.0038,.0040],[*EL,.0031,.0032],[*(EL+(WR-EL)*.45),.0032,.0033],[*WR,.0021,.0021],[*(WR+[-.0006,-.0006,-.0022]),.0025,.0014]],k=.003,n=36,skin=[(0,'body'),(.12,'armAR'),(.36,'armAR'),(.52,'armBR'),(.82,'armBR'),(.94,'handR')],up=(0,0,1))
    s.sweep('leg',[[*(HI+(HI-KN)*.12),.0060,.0060],[*(HI+(KN-HI)*.35),.0070,.0066],[*(HI+(KN-HI)*.75),.0052,.0050],[*KN,.0036,.0036],[*(KN+(AN-KN)*.32),.0046,.0044],[*(KN+(AN-KN)*.75),.0030,.0029],[*AN,.0023,.0023],[*(AN+(FT-AN)*.5),.0020,.0019],[*FT,.0025,.0016],[*(FT+(TO-FT)*.12),.0030,.0012]],k=.0035,n=90,up=(0,1,0),skin=[(0,'body'),(.07,'thighR'),(.22,'thighR'),(.335,'shankR'),(.60,'shankR'),(.72,'tarsusR'),(.88,'tarsusR'),(.97,'footR')])
    s.sweep('mouth',[[0,.0238,-.0385,.0003],[.0050,.0236,-.0345,.0003],[.0098,.0232,-.0270,.0003],[.0134,.0226,-.0180,.0003],[.0150,.0214,-.0125,.0002]],op=1,k=.0007,n=30)
    return s
GR,BR,SPO,CREAM,GOLD=col('6f8b3e'),col('8a7a45'),col('3a3a20'),col('e6e0c6'),col('d9b25c')
SPB=np.array([[.0045,-.0010,.0030],[.0040,.0110,.0028],[.0062,-.0115,.0024],[.0010,.0045,.0022],[.0032,.0200,.0022],[.0000,-.0170,.0020],[.0018,-.0070,.0019],[.0066,.0050,.0021],[.0005,.0155,.0017]])   # on the back: x z r
SPS=np.array([[.0060,.0215,.0021],[-.0025,.0200,.0026],[.0045,.0175,.0020],[.0105,.0165,.0024],[.0165,.0150,.0020],[-.0005,.0160,.0018],[.0135,.0195,.0016],[-.0085,.0185,.0017]])  # flank: z y r
def paint(x):
    P,N=x.P,x.N;sc=x.sc; Q={k:sc.q(k,P) for k in('trunk','arm','leg','fold','throatb')}; D=np.stack([np.minimum(Q['trunk'][0],np.inf),Q['arm'][0],Q['leg'][0]],1); w=np.exp(-(D-D.min(1,keepdims=True))/.0008);w/=w.sum(1,keepdims=True); n1=fbm(P,190,4);n2=fbm(P,900,3); X,Y,Z=P.T; ax=np.abs(X)
    up=N[:,1]+.10*n1; g=mix3(np.tile(GR,(x.n,1)),BR,np.clip(.35+1.2*fbm(P,85,3),0,1)); fl=mix3(g,col('a3a060'),sstep(.45,.05,up)*.5)
    def spots(u,v,S,wob=.0004):
        d=np.min(np.stack([np.hypot(u-a,(v-b)*.85)/(r*(1+.18*np.sin(np.arctan2(v-b,u-a)*3+a*900))) for a,b,r in S],1),1)+.10*n2; return sstep(1.0,.82,d),sstep(1.32,1.12,d)*(1-sstep(1.0,.82,d))
    c=fl; foldx=np.interp(Z,[-.0145,-.004,.008,.020,.0265],[.0112,.0122,.0112,.0070,.0040]); back=sstep(.0002,-.0010,ax-foldx)*(up>.2)
    m,h=spots(ax,Z,SPB); hd=Z<-.0135; m2,h2=spots(Z,Y-(.0),SPS); tr=w[:,0]; c=mix3(c,SPO,m*back*.90*tr); c=mix3(c,col('a8b568'),h*back*.55*tr); sd=(1-back)*sstep(.75,.55,up)*(~hd); c=mix3(c,SPO,m2*sd*.8*tr);c=mix3(c,col('b9bb7c'),h2*sd*.4*tr)
    fo=sstep(.0011,.0003,Q['fold'][0])*tr*(~hd|(Z>-.0150)); c=mix3(c,GOLD,fo*.85)
    # head: jaw line, mask, ear drum with its pale centre
    my=np.interp(Z,[-.0385,-.0345,-.0270,-.0180,-.0125],[.0238,.0236,.0232,.0226,.0214]); hz=sstep(-.0118,-.0128,Z)*tr; lipl=sstep(.0004,.0009,Y-my)*sstep(.0026,.0019,Y-my-.0003*n1)*hz; c=mix3(c,CREAM,lipl*.85); msk=sstep(.0028,.0034,Y-my)*sstep(.0062,.0050,Y-my-.10*np.maximum(0,-.0215-Z)*0)*hz*sstep(.7,.3,up)*(Z>-.0355); c=mix3(c,col('5b4a28'),msk*.55); mo=np.exp(-((Y-my)/.00028)**2)*hz; c=mix3(c,col('2a2414'),mo*.85)
    td=np.hypot(Z+.0128,Y-.0262)*(1+(ax<.008)*9); c=mix3(c,col('94713a'),sstep(.0025,.0022,td)*tr); c=mix3(c,col('5a4524'),np.exp(-((td-.0025)/.00025)**2)*tr*.8); c=mix3(c,col('efe6c4'),sstep(.0010,.0006,td)*tr*.9)
    nos=np.exp(-((np.hypot(ax-.0022,Z+.0345))/.0005)**2)*(up>.0); c=mix3(c,col('1c180e'),nos*.9); er=np.linalg.norm(P-EY,axis=1); c=mix3(c,GOLD,np.exp(-((er-.0047)/.0005)**2)*.5*(hd|(Z<-.012)))
    bel=sstep(.05,-.45,N[:,1])*tr; under=np.maximum(bel,sstep(.0,-.0012,Y-my)*hz); c=mix3(c,CREAM,under*.95); c=mix3(c,col('cfc59a'),under*np.clip(n1*1.4,0,1)*.4)
    # legs: dark bars across, pale underside
    la=Q['leg'];bars=np.sin(la[1]*2*np.pi*9.0+.8+.5*n1); b=sstep(.10,.38,bars)*sstep(-.25,.15,N[:,1]+.25)*(la[1]>.09)*(la[1]<.96); lc=mix3(mix3(np.tile(GR,(x.n,1)),BR,np.clip(.55+n1,0,1)),SPO,b*.85); lc=mix3(lc,col('b7b86f'),sstep(-.18,.0,bars)*sstep(.12,.0,bars)*.45); lc=mix3(lc,CREAM,sstep(-.15,-.6,N[:,1])*.9); c=mix3(c,lc,w[:,2])
    aa=Q['arm'];b2=sstep(.25,.5,np.sin(aa[1]*2*np.pi*3.2+2.4+.6*n1))*sstep(-.1,.2,N[:,1]+N[:,0]*.5+.2); ac=mix3(mix3(np.tile(BR,(x.n,1)),GR,np.clip(.4+n1,0,1)),SPO,b2*.75); ac=mix3(ac,CREAM,sstep(-.1,-.55,N[:,1])*.9); c=mix3(c,ac,w[:,1])
    a_,b_,_=worley(P,1/.0009,1.); wart=sstep(.45,.2,a_)*(1-under); c*=(1+.07*n2+.05*wart)[:,None]; x.h=wart*.00003+n2*.00002-mo*.0002+np.exp(-((td-.0025)/.0003)**2)*tr*.00008-nos*.0002; return c
def feet():
    p=loft_part('feet',SK,None,density=1.05)
    for i,(an,L) in enumerate(((-52,.0062),(-18,.0072),(14,.0088),(48,.0070))):
        d=V3(np.sin(np.radians(an+14)),0,-np.cos(np.radians(an+14))); r=WR+[-.0006,-.0008,-.0022]+d*.0010; tube(p,[[*r,.0011,.0010],[*(r+d*L*.5+[0,-.0002,0]),.0008,.0009],[*(r+d*L*.93+[0,-.0007,0]),.0008,.0007],[*(r+d*L+[0,-.0008,0]),.0002,.0002]],'handR',rings=(4,3),segs=(4,3),isl=0,aid=0,taper=False)
    # webbed hind foot: five toe ridges with scooped web between
    ax=nz((TO-FT)*[1,0,1]);sd=np.cross([0,1,0],ax); ang=np.linspace(-40,34,9)[::1]; rl=np.array([.0165,.0125,.0215,.0165,.0290,.0190,.0232,.0135,.0160])*.93; rows=5;G=np.zeros((rows,9,3))
    for j,(a_,l) in enumerate(zip(ang,rl)):
        d=ax*np.cos(np.radians(a_))+sd*np.sin(np.radians(a_)); st=FT+ax*.0008+sd*np.interp(a_,[-40,34],[-.0021,.0021])
        for i,f in enumerate(np.linspace(0,1,rows)): G[i,j]=st+d*l*f; G[i,j,1]=np.interp(f,[0,.3,1],[FT[1]+.0002,.0016,.0007])+(.0004 if j%2==0 else -.0001)*np.sin(np.pi*min(1,f*1.2))
    W=np.zeros((rows,9,len(SK.names))); f=np.linspace(0,1,rows)[:,None]*rl[None]/rl.max(); k=sstep(.22,.55,f); W[...,SK.i('footR')]=1-k;W[...,SK.i('toesR')]=k
    N0=G; sheet(p,G,None,wg=W,isl=1,aid=1,lod1=(2,2),flip=True)
    def paint_(x):
        s,u,k,_=x.A.T; n=fbm(x.P,300,3); toe=np.abs(((u*4+.5)%1)-.5)*2; c=mix3(np.tile(col('8a7c46'),(x.n,1)),col('6e7a3c'),np.clip(.5+n,0,1)); web=mix3(np.tile(col('8d7a4a'),(x.n,1)),col('a08a5a'),np.clip(.5+n,0,1)); r=sstep(.45,.18,toe); w=mix3(web,c,r); w=mix3(w,SPO,r*sstep(.35,.6,np.sin(s*17+u*3))*.5); w*=(1-.25*np.exp(-((toe-.42)/.10)**2))[:,None]; o=np.where((k>.5)[:,None],w,mix3(c,CREAM,.25*np.ones(x.n))); x.h=(k>.5)*r*.00035; return o
    p.paint=paint_; return p
def lids():
    p=loft_part('lids',SK,None,density=2.); dome(p,EY+EAX*.0003,EAX,V3(0,1,0),EYR+.0003,'lidR',.92,(3,2),(10,6))
    def paint_(x): Y=(x.P-EY)[:,1]/EYR; n=fbm(x.P,900,3); c=mix3(np.tile(col('7d7c42'),(x.n,1)),col('9a8c4e'),np.clip(.4+.6*n,0,1)); return mix3(c,col('2a2414'),np.exp(-((Y+.30)/.06)**2)*.8)
    p.paint=paint_; return p
def make(tmp=False):
    s=sculpt(); HC=V3(0,.028,-.024); wp=lambda p:HC+(p-HC)*(1+.45*np.exp(-(np.linalg.norm(p-HC,axis=1)/.016)**2))[:,None]
    b=sdf_part('body',s,SK,.00045,930,170,paint,warp=wp,nw=.55,soft=.0018,seam_cost=5.,bend=lambda P:ringattr(s,'leg',P,6),bw=.02)
    h=heron.SK;heron.SK=SK; e=eye_part('eye',EY,EAX,EYR,'headR' if False else 'head',eye_paint(col('e0b048'),col('a8752c'),col('1a160e'),pupil=.50,hs=.15,hl=(.30,-.26),oval=(1.15,.85)),density=2.4,depth=.74,rings=(4,2),segs=(10,7));heron.SK=h
    return build('frog',[b,feet(),lids(),e],SK,512,tmp=tmp)
if __name__=='__main__': print(make('tmp' in sys.argv))
