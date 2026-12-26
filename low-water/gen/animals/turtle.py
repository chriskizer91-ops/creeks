"""red-eared slider, 22 cm shell to tail"""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kit import *
import heron
from heron import eye_part,eye_paint,hashr
V3=lambda *a:np.array(a,float); col=hexc
# shell: 0.19 long, 0.145 wide, dome 0.075; underside of the plastron sits 0.018 off the ground
YB=.018; ZC=.010; LS=.096; WS=.0725
HIPF=V3(.046,.036,-.056);ELB=V3(.074,.030,-.071);WRI=V3(.0800,.0085,-.0830)
HIPH=V3(.042,.034,.070);KNE=V3(.068,.030,.078);ANK=V3(.0820,.0085,.0940)
NK=[V3(0,.044,-.052),V3(0,.049,-.078),V3(0,.061,-.098),V3(0,.072,-.112)]
EAX=nz(V3(1,.24,-.36));EY=V3(.0134,.0790,-.1284);EYR=.0049;EYC=EY-EAX*EYR
def skeleton():
    k=Skel();k.add('root',None,[0,0,0]);k.add('shell','root',[0,.040,.01])
    k.add('neck1','shell',NK[0]);k.add('neck2','neck1',NK[1]);k.add('neck3','neck2',NK[2]);k.add('head','neck3',NK[3]);k.add('jaw','head',[0,.071,-.119]);k.add2('lid','head',EYC)
    for a,b,c,n in ((HIPF,ELB,WRI,'F'),(HIPH,KNE,ANK,'H')):
        k.add2('up'+n,'shell',a);k.add2('lo'+n,'up'+n,b);k.add2('ft'+n,'lo'+n,c);k.add2('tip'+n,'ft'+n,c+([.004,-.003,-.012] if n=='F' else [.008,-.003,.012]))
    k.add('tail','shell',[0,.032,.090]);return k.done()
SK=skeleton()
def shell_h(P):   # height field of the carapace, 1 = rim
    x=P[:,0]/WS;z=(P[:,2]-ZC)/LS; w=np.where(z>0,1.04-.02*z,1.0-.05*z*z); return np.sqrt((x/w)**2+z**2)
def sculpt():
    s=Sculpt()
    # carapace: dome over a flared rim, hollow edge above the limbs
    s.sweep('dome',[[0,.0395,ZC-.0830,.030,.0080,.006],[0,.0405,ZC-.066,.0510,.0250,.008],[0,.0405,ZC-.036,.0640,.0410,.010],[0,.0405,ZC,.0685,.0475,.010],[0,.0400,ZC+.034,.0670,.0420,.010],[0,.0385,ZC+.064,.0530,.0270,.008],[0,.0365,ZC+.0840,.0300,.0100,.006]],k=.004,skin='shell',n=60,p=2.25)
    a=np.linspace(0,np.pi,24); rim=[[np.sin(q)*(WS+.0010)*(1.02 if q>1.5 else .99),.0395-.0035*np.sin(q)**2*0-.0025*(1-np.cos(q))*.5+.0025*np.cos(q)**2*(q<1.57),ZC-np.cos(q)*(LS-.001),.0085,.0036,.0040] for q in a]
    s.sweep('rim',rim,k=.010,skin='shell',n=70,up=(0,1,0),cap=.004)
    s.sweep('plastron',[[0,.0275,ZC-.076,.028,.005,.006],[0,.0260,ZC-.055,.041,.008,.0078],[0,.0255,ZC,.044,.010,.0078],[0,.0260,ZC+.050,.040,.008,.0078],[0,.0275,ZC+.074,.028,.005,.005]],k=.004,skin='shell',n=36,p=2.6)
    s.sweep('bridge',[[.045,.033,ZC-.026,.016,.010,.010],[.047,.033,ZC+.026,.016,.010,.010]],k=.008,skin='shell',n=8)
    s.sweep('pocketF',[[.018,.0390,-.082,.012,.009,.009],[.048,.0375,-.066,.013,.0095,.0085],[.068,.0365,-.050,.010,.0080,.0080]],op=1,k=.004,n=14); s.sweep('pocketN',[[0,.0420,-.092,.020,.0080,.0100],[0,.0420,-.060,.017,.0075,.0100]],op=1,k=.004,n=8)
    s.sweep('pocketH',[[.012,.0345,.106,.010,.0070,.007],[.046,.0345,.088,.012,.0080,.0075],[.066,.0345,.062,.010,.0070,.0070]],op=1,k=.004,n=14)
    return s
def soft():
    s=Sculpt(); nk=[(0,'shell'),(.10,'neck1'),(.36,'neck1'),(.48,'neck2'),(.70,'neck2'),(.80,'neck3'),(1,'head')]
    s.sweep('neck',[[0,.0415,-.046,.0175,.0085,.0095],[0,.0445,-.060,.0165,.0090,.0100],[0,.0500,-.079,.0150,.0112,.0112],[0,.0600,-.0965,.0130,.0114,.0110],[0,.0700,-.1090,.0122,.0106,.0100]],k=.006,skin=nk,n=50,up=(0,1,.35))
    s.sweep('head',[[0,.0712,-.1070,.0118,.0102,.0096],[0,.0745,-.1160,.0140,.0106,.0110],[0,.0754,-.1255,.0124,.0096,.0106],[0,.0748,-.1350,.0088,.0074,.0090],[0,.0742,-.1412,.0052,.0050,.0064]],k=.006,skin='head',n=60)
    s.ball('brow',[.0088,.0822,-.1268],[.0036,.0026,.0066],k=.003,skin='head'); s.ball('snout',[0,.0772,-.1417],[.0036,.0028,.0028],k=.003,skin='head')
    s.ball('eyecut',[.0136,.0790,-.1284],[.0030,.0050,.0054],op=1,k=.0012)
    s.sweep('mouth',[[0,.0716,-.1480,.0004],[.0052,.0716,-.1424,.0004],[.0090,.0712,-.1350,.0004],[.0126,.0705,-.1255,.0004],[.0142,.0716,-.1190,.0003]],op=1,k=.0008,n=24)
    f=lambda a,b,t:a+(b-a)*t
    # fore leg: upper arm out of the shell, forearm down to a broad webbed foot
    s.sweep('legF',[[*f(HIPF,ELB,-.45),.0125,.0110,.0100],[*f(HIPF,ELB,.45),.0112,.0110,.0100],[*(ELB+[.001,0,0]),.0098,.0102,.0098],[*f(ELB,WRI,.55),.0088,.0088,.0086],[*(WRI+[0,.0006,0]),.0088,.0066,.0066],[*(WRI+[.0030,-.0022,-.0090]),.0104,.0040,.0042],[*(WRI+[.0050,-.0030,-.0150]),.0098,.0024,.0032]],k=.006,n=48,up=(0,1,.02),skin=[(0,'shell'),(.14,'upFR'),(.34,'upFR'),(.48,'loFR'),(.66,'loFR'),(.78,'ftFR'),(.90,'ftFR'),(1,'tipFR')])
    s.sweep('legH',[[*f(HIPH,KNE,-.45),.0130,.0110,.0100],[*f(HIPH,KNE,.5),.0125,.0110,.0100],[*KNE,.0108,.0100,.0095],[*f(KNE,ANK,.55),.0092,.0084,.0084],[*(ANK+[0,.0006,0]),.0096,.0064,.0066],[*(ANK+[.0068,-.0022,.0090]),.0128,.0040,.0042],[*(ANK+[.0110,-.0030,.0165]),.0132,.0024,.0032]],k=.006,n=48,up=(0,1,.02),skin=[(0,'shell'),(.14,'upHR'),(.34,'upHR'),(.46,'loHR'),(.62,'loHR'),(.74,'ftHR'),(.88,'ftHR'),(1,'tipHR')])
    s.sweep('tail',[[0,.034,.082,.010,.008,.008],[0,.029,.104,.0055,.0050,.0050],[0,.0205,.121,.0026,.0026,.0026],[0,.0165,.130,.0008,.0008,.0008]],k=.006,skin=[(0,'shell'),(.25,'tail'),(1,'tail')],n=24)
    return s
# ---- scute layout on the carapace, seen from above (half): x across, z along. cells by nearest seed keep the real 5 vertebral / 4 costal / 12 marginal pattern
VZ=np.array([-.075,-.045,-.006,.034,.069])+ZC; CZ=np.array([-.055,-.018,.024,.060])+ZC
def scutes(P):
    x=np.abs(P[:,0]);z=P[:,2]; rr=shell_h(P); ang=np.arctan2(x/WS,-(z-ZC)/LS)/np.pi
    e_m=.845+.012*np.cos(ang*24*np.pi); marg=rr>e_m
    # vertebral width wavers, zig-zagging to the costal seams
    vb=np.array([-.062,-.026,.014,.052])+ZC; cb=np.array([-.040,.003,.043])+ZC
    zz=np.interp(z,[ZC-.10,*sorted(np.r_[vb,cb]),ZC+.10],[.020,.0165,.0215,.0165,.0215,.0165,.0205,.0135,.020][:9])
    vert=(x<zz)
    dV=np.min(np.abs(z[:,None]-vb[None]-.10*x[:,None]*np.sign(vb-ZC)[None]*0),1); iV=np.searchsorted(vb,z)
    sl=(x-.0215)/.045; cbz=cb[None]+sl[:,None]*np.array([-.012,.001,.012])[None]; dC=np.min(np.abs(z[:,None]-cbz),1); iC=(z[:,None]>cbz).sum(1)
    mk=ang*12.0; iM=np.floor(mk).astype(int); dM=np.abs(mk-np.round(mk))*np.pi*(LS+WS)/2/12*.95
    d_vc=np.abs(x-zz)*.93; d_m=np.abs(rr-e_m)*WS*.95
    d=np.where(marg,np.minimum(dM,d_m),np.where(vert,np.minimum(dV,np.minimum(d_vc,d_m)),np.minimum(dC,np.minimum(d_vc,d_m))))
    idx=np.where(marg,40+iM,np.where(vert,iV,10+iC))
    cen=np.zeros((len(P),2)); vz=np.array([-.078,-.044,-.006,.033,.068])+ZC; cz=np.array([-.054,-.020,.024,.060])+ZC
    cen[:,0]=np.where(marg,np.sin((iM+.5)/12*np.pi)*WS*.94,np.where(vert,0,.043)); cen[:,1]=np.where(marg,ZC-np.cos((iM+.5)/12*np.pi)*LS*.94,np.where(vert,vz[np.clip(iV,0,4)],cz[np.clip(iC,0,3)]))
    return d,idx,marg,vert,cen,rr,ang
def paint_shell(x):
    P,N=x.P,x.N; d,idx,marg,vert,cen,rr,ang=scutes(P); n1=fbm(P,60,4);n2=fbm(P,260,3); n3=fbm(P*[1,.3,1],30,3)
    top=(P[:,1]>.0385-.0010)&(N[:,1]>-.35); top=np.where(rr>.93,N[:,1]>-.15,top)&(P[:,1]>.034)
    ds=P[:,[0,2]]*[1,1]-cen; ds[:,0]=np.abs(P[:,0])-cen[:,0]; r=np.hypot(ds[:,0],ds[:,1]); h=hashr(idx*7.13)
    base=mix3(np.tile(col('5b5236'),(x.n,1)),col('47432f'),np.clip(.5+.9*n1,0,1)); base=mix3(base,col('6b5f3a'),np.clip(n3*1.2,0,1)*.6)
    # golden streaks: vertical bars on the costals, a broken ring on the vertebrals, one bar on each marginal
    wv=.0035*n1+.0015*n2; 
    bar=np.where(vert,sstep(.0032,.0012,np.abs(r-.0125+wv))*.75+sstep(.0022,.0008,np.abs(ds[:,0]-.006+wv*.6))*.6,np.where(marg,0,sstep(.0042,.0016,np.abs(ds[:,1]-.004*np.sin(ds[:,0]*90)+wv))+sstep(.0020,.0007,np.abs(np.abs(ds[:,1]+wv)-.0115))*.75))
    ma=(ang*12)%1; bar=np.where(marg,sstep(.15,.06,np.abs(ma-.5+n1*.12)),bar)
    c=mix3(base,mix3(np.tile(col('b08f35'),(x.n,1)),col('c9a548'),np.clip(.5+n2,0,1)),np.clip(bar,0,1)*(.62+.2*n1)); c=mix3(c,col('2e2c20'),sstep(.006,.0015,r+.002*n2)*.45*(~marg))
    c=mix3(c,col('7a8a4c'),np.clip(fbm(P,24,3)*1.4-.15,0,1)*.28)        # a little algae
    gd=np.minimum(d,.02); ring=np.sin(gd*2*np.pi/.0034+n1*1.5); seam=sstep(.0011,.0003,d); c*=(1+.05*ring*sstep(0,.004,d))[:,None]; c=mix3(c,col('1f1d16'),seam*.85); c=mix3(c,np.clip(c*1.25+.03,0,1),sstep(.0028,.0014,d)*(1-seam)*.35)
    c*=(1+.10*(h-.5))[:,None]; streak=fbm(P*[1,1,1],700,2); c*=(1+.05*streak)[:,None]
    # under the rim and plastron: yellow with dark smudged rings
    yl=mix3(np.tile(col('d6a93c'),(x.n,1)),col('c08a2c'),np.clip(.5+.8*n1,0,1)); rm=(rr>.80); ring2=sstep(.0060,.0045,np.hypot((ma-.5)*.0185,(rr-.915)*WS))*rm; hole=sstep(.0028,.0018,np.hypot((ma-.5)*.0185,(rr-.915)*WS)); yl=mix3(yl,col('3a3324'),np.clip(ring2-.55*hole,0,1)*.88)
    pz=(P[:,2]-ZC); pb=np.array([-.052,-.026,.0,.028,.056]); ip=(pz[:,None]>pb).sum(1); ce=np.array([-.064,-.039,-.013,.014,.042,.066])[ip]; bl=np.hypot((np.abs(P[:,0])-.020)/1.5,pz-ce)+.003*n1+.002*n2; und=(P[:,1]<.028)&(rr<.74); yl=mix3(yl,col('453b28'),sstep(.0088,.0064,bl)*und*.8); dp=np.minimum(np.min(np.abs(pz[:,None]-pb),1),np.abs(P[:,0])); sp=sstep(.0009,.0003,dp)*und; yl=mix3(yl,col('6b4f1f'),sp*.7)
    t=top.astype(float); inside=x.sc.q('pocketF',P)[0]; ins=np.minimum(np.minimum(x.sc.q('pocketF',P)[0],x.sc.q('pocketH',P)[0]),x.sc.q('pocketN',P)[0]); 
    c=mix3(yl,c,t); pocket=sstep(.0012,.0002,ins); c=mix3(c,col('5e5430'),pocket*.85)
    c=mix3(c,col('d0a844'),sstep(.0022,.0008,np.abs(N[:,1]+.02)*.004+np.abs(rr-1.03)*.02)*0)
    x.h=(-seam*.0006+ring*.00005*sstep(0,.004,d)+sstep(0,.006,d)*.0005)*t-(1-t)*sp*.0003+n2*.00006; x.ao=x.ao*np.where(pocket>.3,.75,1); return c
def paint_soft(x):
    P,N=x.P,x.N;sc=x.sc; Q={k:sc.q(k,P) for k in('neck','head','legF','legH','tail')}; ks=list(Q); D=np.stack([Q[k][0] for k in ks],1); w=np.exp(-(D-D.min(1,keepdims=True))/.0018);w/=w.sum(1,keepdims=True); n1=fbm(P,110,3);n2=fbm(P,500,3)
    dark,mid,yel=col('3c4230'),col('5c6644'),col('dfc458'); base=mix3(np.tile(dark,(x.n,1)),mid,np.clip(.5+.9*n1,0,1))
    c=base.copy(); st=np.zeros(x.n)
    # neck and head stripes run lengthwise: angle around the body, 0 top, 1 chin
    an=np.where(w[:,1]>.5,np.abs(Q['head'][2]),np.abs(Q['neck'][2]))/np.pi; t=np.where(w[:,1]>.5,.62+.38*Q['head'][1],.62*Q['neck'][1]); nh=w[:,0]+w[:,1]
    an2=an+.018*np.sin(t*14+an*9)+.012*n1; lines=[(.10,.012),(.20,.011),(.40,.016),(.50,.013),(.60,.022),(.70,.014),(.80,.020),(.905,.014),(1.0,.030)]
    for p,wd in lines: st=np.maximum(st,sstep(wd*1.25,wd*.65,np.abs(an2-p)))
    sh=np.zeros(x.n); an3=an+.010*n1+.05*np.sin((P[:,2]+.12)*160)*sstep(.3,.6,an)
    for p,wd in ((.0,.020),(.235,.014),(.47,.016),(.62,.034),(.80,.026),(1.0,.040)): sh=np.maximum(sh,sstep(wd*1.25,wd*.65,np.abs(an3-p)))
    hb=sstep(-.1105,-.1150,P[:,2]); st=st*(1-hb)+sh*hb*sstep(-.1435,-.1385,P[:,2])
    y,z=P[:,1],P[:,2]
    # on the head the cheek band runs from under the eye, the chin is yellow barred
    c=mix3(c,mix3(np.tile(yel,(x.n,1)),col('c8a83e'),np.clip(.5+n2,0,1)),st*nh*.92)
    # THE red ear: broad patch behind the eye
    ear=sstep(1.15,.80,np.hypot((an-.325+.05*(z+.110)/.012*.3)/.078,(z+.1075)/.0150)+.10*n1)*nh; red=mix3(np.tile(col('d23a20'),(x.n,1)),col('e4642c'),np.clip(.4+.8*n1,0,1)); eb=sstep(1.42,1.15,np.hypot((an-.325)/.078,(z+.1075)/.0150))*nh; c=mix3(c,dark,eb*.7); c=mix3(c,red,ear)
    # eye skin, lips
    er=np.hypot(y-.0790,z+.1284); c=mix3(c,mid,sstep(.0074,.0058,er)*w[:,1]); c=mix3(c,yel*.95,np.exp(-((er-.0066)/.0006)**2)*w[:,1]*.75); my=np.interp(z,[-.148,-.1424,-.135,-.1255,-.119],[.0718,.0715,.0711,.0705,.0718]); lip=np.exp(-((y-my)/.00045)**2)*w[:,1]*sstep(-.1175,-.1195,z); c=mix3(c,col('1c1d14'),lip*.8); nos=np.exp(-(((np.abs(P[:,0])-.0013)/.0005)**2+((y-.0776)/.0005)**2))*(z<-.1420); c=mix3(c,col('0f0f0c'),nos)
    beak=sstep(-.1330,-.1370,z)*w[:,1]; c=mix3(c,col('8f8a4e'),beak*.55)
    # limbs: big overlapping scales and yellow stripes
    lh=np.zeros(x.n)
    for k,nm in((2,'legF'),(3,'legH'),(4,'tail')):
        d,t_,a_=Q[nm]; an_=a_/np.pi; s2=np.zeros(x.n)
        for p,wd in ((-.62,.045),(-.32,.04),(.0,.035),(.32,.05),(.60,.04),(.88,.05)) if k<4 else ((-.5,.09),(0,.1),(.5,.09),(1,.1)): s2=np.maximum(s2,sstep(wd*1.3,wd*.6,np.abs(((an_-p+1)%2)-1+.03*n1+.02*np.sin(t_*20))))
        c=mix3(c,yel*np.array([.97,.93,.9]),s2*w[:,k]*.88*sstep(1.0,.84,t_)); lh+=w[:,k]
    # scales
    sp=np.where(lh>.5,.0036,.0019); f1,f2,cid=worley(P,1/.0031,.85); g1,g2,gid=worley(P,1/.00125,.9); k_=sstep(.3,.7,lh); e=sstep(.02,.24,f2-f1)*k_+sstep(.02,.28,g2-g1)*(1-k_); cd=cid*k_+gid*(1-k_); hd=w[:,1]*sstep(-.112,-.118,z); e=e*(1-hd)+hd
    # wrinkles where the neck slides under the shell
    nt=Q['neck'][1]; wr=np.sin(nt*2*np.pi*16+n1*3+2*np.cos(Q['neck'][2]))*w[:,0]*sstep(.62,.25,nt)
    c*=(.70+.30*e)[:,None]*(1+.14*(cd-.5))[:,None]; c*=(1+.06*wr)[:,None]
    # webs and toes painted on the feet
    toe=np.zeros(x.n); 
    for k,nm,W0,dz in((2,'legF',WRI,-1),(3,'legH',ANK,1)):
        d,t_,a_=Q[nm]; m=(w[:,k]>.5)&(t_>.80); ax=V3(.25,0,-1) if dz<0 else V3(.62,0,1); ax=nz(ax); sd=np.cross([0,1,0],ax); u=(P-W0)@sd; v=(P-W0)@ax; f=u/np.maximum(.0040+.42*np.maximum(v,0),1e-4); web=sstep(.10,.45,np.abs(((f*2.0+10.5)%1)-.5)*2); toe=np.where(m,1-web,toe)
    c*=(1-.30*toe)[:,None]
    x.h=e*.00030*(k_*.8+.35)+wr*.00022-toe*.0006+n2*.00004; return c
def claws():
    p=loft_part('claws',SK,None,density=1.1)
    for W0,ax,b,ln,k in((WRI+[.0050,-.0030,-.0140],V3(.25,0,-1),'tipFR',.0092,0),(ANK+[.0105,-.0030,.0155],V3(.62,0,1),'tipHR',.0078,1)):
        ax=nz(ax);sd=np.cross([0,1,0],ax)
        for i in range(5 if k==0 else 4):
            f=(i/(4 if k==0 else 3)-.5)*2; d=nz(ax+sd*f*.52); r=W0+sd*f*.0082*(1.35 if k else 1)-ax*(.0022*f*f+.001); q=[[*(r-d*.003+[0,.0004,0]),.0019,.0019],[*(r+d*ln*.35+[0,.0008,0]),.0015,.0017],[*(r+d*ln*.75+[0,-.0008,0]),.0008,.0010],[*(r+d*ln+[0,-.0030,0]),.00015,.0002]]
            tube(p,q,b,rings=(4,2),segs=(5,3),isl=0,aid=0,taper=False)
    def paint(x): t=x.A[:,0]; return mix3(mix3(np.tile(col('5a4c34'),(x.n,1)),col('c3b182'),sstep(.1,.6,t)),col('6d6148'),sstep(.7,1,t))
    p.paint=paint; return p
def lids():
    p=loft_part('lids',SK,None,density=2.); dome(p,EY+EAX*.0004,EAX,V3(0,1,0),EYR+.0004,'lidR',.92,(3,2),(10,6))
    
    def paint(x): Y=(x.P-EY)[:,1]/EYR; n=fbm(x.P,900,3); c=mix3(np.tile(col('4d5437'),(x.n,1)),col('7d7c46'),np.clip(.4+.6*n+.35*np.sin(Y*13),0,1)); return mix3(c,col('1d1e14'),np.exp(-((Y+.32)/.055)**2)*.85)
    p.paint=paint; return p
def make(tmp=False):
    s=sculpt();q=soft(); HC=V3(0,.0745,-.125)
    wp=lambda p:HC+(p-HC)*(1+.9*np.exp(-(np.linalg.norm(p-HC,axis=1)/.024)**2))[:,None]
    sh=sdf_part('shell',s,SK,.00095,760,150,paint_shell,nw=.7,seam_cost=5.); so=sdf_part('soft',q,SK,.0006,1150,210,paint_soft,warp=wp,nw=.45,soft=.003,keep='all',density=1.15,seam_cost=5.,bend=lambda P:ringattr(q,'neck',P,4),bw=.03)
    e0=eye_paint(col('d8c04a'),col('b9a23a'),col('1a1a12'),pupil=.42,hs=.13,hl=(.24,-.16))
    def ey(x):   # the dark bar that runs through a slider's eye
        c=e0(x); r=x.A[:,0]; Y=r*np.cos(a_ang(x)); return mix3(c,col('15150f'),sstep(.17,.09,np.abs(Y))*sstep(.9,.8,r)*.85*(np.hypot(r*np.sin(a_ang(x))-.24,Y-.16)>.17))
    a_ang=heron.a_fix; heron_sk=heron.SK; heron.SK=SK; eye=eye_part('eye',EY,EAX,EYR,'head',ey,density=2.6,depth=.70,rings=(4,2),segs=(10,7)); heron.SK=heron_sk
    return build('turtle',[sh,so,claws(),lids(),eye],SK,1024,tmp=tmp)
if __name__=='__main__': print(make('tmp' in sys.argv))
