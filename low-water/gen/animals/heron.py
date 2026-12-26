"""great blue heron"""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kit import *
V3=lambda *a:np.array(a,float)
# ------------------------------------------------------------ landmarks
S0=V3(.052,.655,-.085); a2=lambda deg:V3(np.cos(np.radians(deg)),0,np.sin(np.radians(deg)))
AH,AF,AD=25,-20,5; LH,LF,LD=.165,.195,.12
E0=S0+LH*a2(AH); W0=E0+LF*a2(AF); T0=W0+LD*a2(AD)
HIP=V3(.030,.545,.035);KNE=V3(.043,.475,-.035);ANK=V3(.043,.262,.028);FOO=V3(.043,.016,.0)
NECK=np.array([[0,.650,-.118,.047,.040,.062],[0,.688,-.172,.036,.031,.043],[0,.752,-.206,.027,.025,.030],[0,.832,-.203,.0215,.021,.023],[0,.915,-.186,.0190,.019,.0195],[0,.995,-.178,.0180,.0185,.018],[0,1.062,-.197,.0190,.020,.019]])
NA,NT=spline(NECK,200)
NN=8
def skeleton():
    k=Skel(); k.add('root',None,[0,0,0]); k.add('body','root',[0,.58,.03]); k.add('tail','body',[0,.512,.215])
    par='body'
    for i in range(NN):
        p=np.array([np.interp(i/NN,NT,NA[:,j]) for j in range(3)]); k.add(f'neck{i+1}',par,p); par=f'neck{i+1}'
    k.add('head',par,NA[-1,:3]); k.add('jaw','head',[0,1.083,-.247]); k.add('crest','head',[0,1.105,-.198]); k.add('plume','neck1',[0,.665,-.185])
    k.add2('femur','body',HIP);k.add2('tibia','femur',KNE);k.add2('tarsus','tibia',ANK);k.add2('foot','tarsus',FOO)
    k.add2('toeI','foot',FOO+[-.006,-.006,-.006]);k.add2('toeM','foot',FOO+[0,-.006,-.010]);k.add2('toeO','foot',FOO+[.006,-.006,-.006]);k.add2('toeB','foot',FOO+[-.002,-.006,.006])
    k.add2('humerus','body',S0);k.add2('forearm','humerus',E0);k.add2('hand','forearm',W0)
    for i in range(5): k.add2(f'prim{i+1}','hand',W0+(T0-W0)*(i/4)*.96)
    for i in range(4): k.add2(f'sec{i+1}','forearm',W0+(E0-W0)*(i/3)*.92)
    for i in range(2): k.add2(f'tert{i+1}','humerus',E0+(S0-E0)*(.06+.42*i))
    return k.done()
SK=skeleton()
nk=[(max(0,(i+.45)/NN),f'neck{i+1}') for i in range(NN)]
nk=[(0,'body'),(.03,'body')]+nk+[(.965,f'neck{NN}'),(1,'head')]
def sculpt():
    s=Sculpt()
    s.sweep('trunk',[[0,.500,.262,.012,.009,.010],[0,.520,.205,.022,.021,.025],[0,.552,.130,.030,.034,.044],[0,.590,.030,.041,.046,.070],[0,.628,-.060,.050,.046,.080],[0,.655,-.115,.043,.039,.066]],k=.02,skin='body',n=36)
    s.sweep('neck',NECK,k=.03,skin=nk,n=60,up=(0,.35,1))
    s.sweep('head',[[0,1.066,-.180,.0165,.016,.019],[0,1.092,-.204,.0215,.0215,.021],[0,1.097,-.235,.0208,.0185,.0215],[0,1.090,-.268,.0140,.0118,.0150],[0,1.085,-.290,.0095,.0085,.0105]],k=.018,skin='head',n=30)
    s.ball('brow',[.0150,1.1035,-.241],[.0056,.0032,.018],k=.006,skin='head',rot=np.array([[1,0,0],[0,.97,.2],[0,-.2,.97]]).T)
    s.ball('cheek',[.0095,1.081,-.226],[.0125,.0135,.024],k=.012,skin='head')
    s.sweep('orbit',[[.0165,1.0965,-.250,.0068]],op=1,k=.004) if False else None
    s.ball('orbit',[.0232,1.0962,-.2475],[.0058,.0072,.0078],op=1,k=.005)
    s.sweep('thigh',[[.024,.548,.030,.020,.030,.030],[.036,.482,-.024,.0195,.026,.0235],[.0425,.420,-.016,.0135,.0152,.0152],[.0435,.360,.000,.0098,.0105,.0105],[.0435,.318,.012,.0072,.0072,.0072]],k=.03,up=(0,0,-1),n=36,skin=[(0,'body'),(.18,'femurR'),(.38,'tibiaR'),(1,'tibiaR')])
    return s
HC=V3(0,1.092,-.235)
def warp(p):   # give the head and upper neck more triangles and texels
    f=np.exp(-(np.linalg.norm(p-HC,axis=1)/.085)**2)[:,None]; q=HC+(p-HC)*(1+1.35*f); return q
# ------------------------------------------------------------ colours
def col(h): return hexc(h)
SLATE,SLATE2,SLATED=col('7d8893'),col('9ca4ab'),col('565e68'); BLACK=col('23252d'); WHITE=col('e4e1da'); NECKC=col('a89892'); NECKB=col('8d8488'); RUF=col('9c5a34'); BUFF=col('c9b29c')
def barbs(s,a,L,W,f=900):  # fine barb ridges sweeping toward the tip
    return np.sin((s*L-np.abs(a)*W*.9)*f*2*np.pi)
def body_flow(x):
    sc=x.sc; dt,tt,at=sc.q('trunk',x.P); dn,tn,an=sc.q('neck',x.P); dh,th,ah=sc.q('head',x.P); dl,tl,al=sc.q('thigh',x.P)
    x.q=dict(trunk=(dt,tt,at),neck=(dn,tn,an),head=(dh,th,ah),thigh=(dl,tl,al))
    d=np.stack([dt,dn,dh,dl],1); w=np.exp(-(d-d.min(1,keepdims=True))/.008); w/=w.sum(1,keepdims=True); x.w=w
    def tang(nm,t):
        n=sc.N[sc.names.index(nm)]; i=np.clip((t*(len(n)-1)).astype(int),0,len(n)-1); return n[i,9:12]
    D=-tang('trunk',tt)*w[:,:1]-tang('neck',tn)*w[:,1:2]-tang('head',th)*w[:,2:3]*1.+tang('thigh',tl)*w[:,3:4]
    D[:,1]-=.12*(w[:,0]+w[:,1]); return nz(D)
def paint_body(x):
    P,N=x.P,x.N; D=body_flow(x); (dt,tt,at),(dn,tn,an),(dh,th,ah),(dl,tl,al)=[x.q[k] for k in('trunk','neck','head','thigh')]; w=x.w
    r=x.rng; headw=sstep(.80,.96,tn)*0+w[:,2]
    # --- feather bed: size by place
    size=.030*w[:,0]+(.024-.012*tn)*w[:,1]+.0085*w[:,2]+.020*w[:,3]
    out=None; sp=.0034; seeds=[]
    lvl=[(.030,.0085),(.022,.0062),(.013,.0040),(.0078,.0025)]
    S_,L_=[],[]
    for ln,sp in lvl:
        i=scatter(P,N,sp,r); m=np.abs(np.log(np.maximum(size[i],.006)/ln))<.38; S_.append(i[m]);L_.append(np.full(m.sum(),ln))
    i=np.concatenate(S_);L=np.concatenate(L_)*r.uniform(.85,1.15,len(i))
    order=np.where(w[i,2]>.5,-P[i,2]*0+P[i,2]*-1.,0)   # head: front feathers underneath? nearer the bill overlies
    flowc=np.where(w[i].argmax(1)==1,1+tn[i],np.where(w[i].argmax(1)==2,2+th[i],np.where(w[i].argmax(1)==3,1.2-tl[i],tt[i])))
    prio=flowc*1.0+r.uniform(0,.03,len(i))
    jit=r.normal(0,.12,(len(i),3)); id0,s0,a0,id1,s1,a1=stamp(x,P[i],D[i]+jit,N[i],L,L*np.where(w[i,1]>.5,.17,.24),prio,shape=np.where(w[i,1]>.5,.7,.3))
    ok=id0>=0; tone=np.where(ok,r.uniform(-1,1,len(i))[np.maximum(id0,0)],0); s0=np.where(ok,s0,.5);a0=np.where(ok,a0,0); Lp=np.where(ok,L[np.maximum(id0,0)],.01)
    # where a feather sits: colour is taken at its root position so each feather is one tone
    R=np.where(ok[:,None],P[i][np.maximum(id0,0)],P); mixr=.55; Q=P*(1-mixr)+R*mixr
    tnR=tn+(tn[i][np.maximum(id0,0)]-tn)*np.where(ok,.6,0); anR=an+(an[i][np.maximum(id0,0)]-an)*np.where(ok&(np.abs(an)<2.6),.6,0)
    # --- base colours
    c=np.zeros((x.n,3)); nz1=fbm(P,18,3); nz2=fbm(P,90,3)
    trunk=mix3(SLATE,SLATE2,np.clip(.45+.5*nz1,0,1)); belly=sstep(.55,.9,np.abs(at)/np.pi); 
    trunk=mix3(trunk,mix3(BLACK,WHITE,sstep(.15,.45,np.sin(Q[:,0]*260)+nz2*.8)*.75),belly*sstep(.10,.3,tt)*.85)
    # neck: warm grey with a white, black-streaked front
    fr=np.abs(np.abs(anR)-0)  # 0 = up/back side ... frame up is +Y so front is |an|~pi
    front=sstep(1.95,2.65,np.abs(an)); nc=mix3(NECKC,NECKB,sstep(.25,.0,tn)+.35*nz1.clip(0,1)); nc=mix3(nc,col('b9a79c'),sstep(.5,.9,tn)*.6)
    st=np.abs(np.abs(anR)-2.72); sa=np.pi-np.abs(an); r1=sstep(.20,.08,np.abs(sa-.20)+.07*nz2)*sstep(-.5,.1,np.sin(tn*48+2*fbm(P,40,2))+.3*nz2); r2=sstep(.17,.06,np.abs(sa-.62)+.08*nz2)*sstep(-.15,.4,np.sin(tn*48+2.4+2.4*fbm(P,40,2))+.3*nz2); streak=np.maximum(r1,.8*r2)*sstep(1.02,.80,tn)
    ncf=mix3(WHITE,BLACK,streak*.88); ruf=sstep(.34,.18,np.abs(st-.34))*.55; ncf=mix3(ncf,RUF,ruf*.6)
    nc=mix3(nc,ncf,front*sstep(-.02,.10,tn))
    # head: white face and crown stripe, broad black stripe over the eye to the nape
    y=P[:,1]-(1.0925+(P[:,2]+.235)*.12); z=P[:,2]; ax=np.abs(P[:,0])
    hc=np.tile(WHITE,(x.n,1)); 
    band=sstep(-.0005,.0035,y-(.0055+.030*sstep(-.25,-.29,z)*.3-.012*sstep(-.225,-.185,z)))*sstep(.0060,.0105,ax+.002*nz2+.004*sstep(-.262,-.288,z))
    band=band*sstep(-.292,-.268,z)
    hc=mix3(hc,BLACK,band); hc=mix3(hc,col('c9c2b8'),sstep(-.010,-.024,y)*.35)
    lore=sstep(-.262,-.276,z)*sstep(.0085,.004,np.abs(y+.004)); hc=mix3(hc,col('8d9a8e'),lore*.75); hc=mix3(hc,col('b99d4c'),sstep(-.279,-.289,z)*.9)
    er=np.linalg.norm((P-V3(.0205,1.0962,-.2475))/[1,1,1.12],axis=1); hc=mix3(hc,col('8f9a86'),sstep(.0098,.0078,er)*.9); hc=mix3(hc,col('4a4a40'),sstep(.0080,.0070,er)*.9)
    nape=sstep(.86,.98,tn)*sstep(.012,.024,P[:,1]-1.055)*0
    lg=mix3(col('a9714a'),col('b9895f'),np.clip(.5+nz1,0,1)); lg=mix3(lg,BUFF,sstep(.45,.8,tl)*.7); lg=mix3(lg,col('6c6258'),sstep(.86,.97,tl))
    c=trunk*w[:,:1]+nc*w[:,1:2]+hc*w[:,2:3]+lg*w[:,3:4]
    # epaulette shade where the wing starts
    ep=np.exp(-(np.linalg.norm((P-V3(.052,.640,-.108))/[1,1.5,.9],axis=1)/.024)**2); c=mix3(c,BLACK,np.clip(ep*1.4,0,1)*.9)
    # feather shading: darker root, pale fringe, barbs, soft shadow at overlap edges
    fr=np.maximum(sstep(.80,1.,s0),sstep(.72,1.,np.abs(a0))); lum=1+.10*tone+.10*(s0-.5)
    amp=1-.55*headw; c=c*(lum*1.0)[:,None]*(1-.0*fr)[:,None]; c=mix3(c,np.clip(c*1.22+.02,0,1),fr*.55*amp)
    b=barbs(s0,a0,Lp,Lp*.2,700); c*=(1+.035*b*amp)[:,None]; c*=(1-.10*sstep(.06,.0,np.abs(a0))*amp)[:,None]
    sh=sstep(.30,.0,s0); c*=(1-.10*sh)[:,None]
    x.h=((s0**1.3)*.00055+(1-a0**2)*.00025+b*.00003)*(Lp/.02).clip(.35,1.4)*(1-.35*headw)
    return c
# ------------------------------------------------------------ feathers
def paint_wingplate(x):
    # A: s along span, across chord loop param (0..1 top front->trailing, 1..2 below)
    P=x.P; r=x.rng; D=np.tile([.10,0,1.],(x.n,1)); D[:,0]=np.interp(P[:,0],[S0[0],E0[0],W0[0],T0[0]],[-.05,-.02,.18,.45])
    N=x.N; L1=np.interp(P[:,2],[-.13,-.06,0.03],[.012,.024,.036]); S_=[];L_=[]
    for ln,sp in ((.034,.0105),(.023,.0070),(.0135,.0044)):
        i=scatter(P,N,sp,r); m=np.abs(np.log(L1[i]/ln))<.33; S_.append(i[m]);L_.append(np.full(m.sum(),ln))
    i=np.concatenate(S_);L=np.concatenate(L_)*r.uniform(.9,1.12,len(i)); id0,s0,a0,_,_,_=stamp(x,P[i],D[i]+r.normal(0,.08,(len(i),3)),N[i],L,L*.27,-P[i,2]+r.uniform(0,.003,len(i)),shape=.15)
    ok=id0>=0;j=np.maximum(id0,0);tone=np.where(ok,r.uniform(-1,1,len(i))[j],0);s0=np.where(ok,s0,.5);a0=np.where(ok,a0,0);Lp=np.where(ok,L[j],.02)
    top=sstep(-.2,.2,N[:,1]); c=mix3(col('8391a1'),col('97a3ae'),np.clip(.5+.4*tone+.3*fbm(P,20,3),0,1)); und=mix3(col('7d8792'),col('8d969e'),np.clip(.5+.5*tone,0,1)); c=mix3(und,c,top)
    le=sstep(-.098,-.118,P[:,2]+.02*sstep(.36,.44,P[:,0])*-1-.004*tone); c=mix3(c,mix3(WHITE,RUF,sstep(-.2,.3,tone+.4)*.8),le*.8*sstep(.350,.372,P[:,0])*sstep(.425,.405,P[:,0]))
    fr=np.maximum(sstep(.80,1.,s0),sstep(.75,1.,np.abs(a0))); c=mix3(c,col('b7c0c7'),fr*.40); b=barbs(s0,a0,Lp,Lp*.25,650); c*=(1+.035*b)[:,None]; c*=(1-.16*sstep(.07,0,np.abs(a0)))[:,None]; c*=(1-.16*sstep(.3,0,s0))[:,None]
    x.h=(s0**1.4)*.0008+(1-a0**2)*.00035+b*.00003; return c
KIND=dict(P=0,P2=1,S=2,S2=3,T=4,GC=5,GC2=6,PC=7,TAIL=8,SCAP=9,SCAP2=10,PLUME=11,CREST=12,EPA=13,EPR=14,SCAPB=15)
def paint_feathers(x):
    s,a,k,_=x.A.T; s=np.clip(s,0,1); k=np.round(k).astype(int); c=np.zeros((x.n,3)); LEN={0:.31,1:.29,2:.24,3:.24,4:.24,5:.115,6:.115,7:.10,8:.15,9:.19,10:.18,11:.14,12:.15,13:.075,14:.06,15:.12}; WID={0:.048,1:.048,2:.052,3:.052,4:.060,5:.046,6:.046,7:.034,8:.036,9:.023,10:.023,11:.022,12:.0075,13:.026,14:.02,15:.034}
    L=np.array([LEN[i] for i in range(16)])[k];W=np.array([WID[i] for i in range(16)])[k]
    n1=fbm(np.c_[s*L,a*W,k*.37],60,3); n2=fbm(np.c_[s*L*.6,a*W*4,k*.37],160,3)
    base={0:('2b303a','3b434f'),1:('2f3540','414a57'),2:('4b5664','66727f'),3:('525d6b','6d7986'),4:('6f7d8d','8794a2'),5:('73818f','8b98a4'),6:('7a8896','929faa'),7:('3f4753','56606c'),8:('5b6673','75818d'),9:('8f9ba7','b4bcc2'),10:('83909e','a7b0b8'),11:('c3bdb6','dcd8d1'),12:('20222a','30333d'),13:('20222a','31343e'),14:('97532f','b06c43'),15:('7c8a99','95a1ad')}
    A0=np.array([hexc(base[i][0]) for i in range(16)]);B0=np.array([hexc(base[i][1]) for i in range(16)])
    outer=np.clip(.5+.5*np.sign(a)*sstep(0,.3,np.abs(a)),0,1)  # one vane paler
    t=np.clip(.15+.55*outer+.35*n1+.25*sstep(.5,1,np.abs(a)),0,1); c=A0[k]+(B0[k]-A0[k])*t[:,None]
    big=np.isin(k,[0,1,2,3,4,5,6,7,8,13,14,15]); pl=np.isin(k,[9,10]); hair=np.isin(k,[11]); cr=k==12
    # outline
    tip=np.where(k<=1,.80,.86); rnd=np.where(s>tip,np.sqrt(np.maximum(0,1-((s-tip)/(1-tip))**2)),1.); lan=np.maximum(0,1-s**2.6)**.75; 
    # the cards already taper: a is measured on the card, so ask for the shape inside it
    notch=.05*fbm(np.c_[s*L*9,np.sign(a)*3,k*1.7],60,2); edge=np.where(big,rnd*.97+notch*(s>.2)*.8,1.); al=sstep(-.10,.06,edge-np.abs(a))
    e2=lan*(.96)+notch; al=np.where(pl,sstep(-.12,.08,e2-np.abs(a)),al)
    # loose hackle strands for the long chest plumes
    st=np.abs(((a*1.5+.09*np.sin(s*9+k)+.5)%1)-.5)*2; ln=np.floor(a*1.5+.09*np.sin(s*9)+.5); endd=1-.13*np.abs(ln)-.05*(ln>0); strand=sstep(.80,.55,st+.55*sstep(.35,1.,s/endd))*(s<endd); al=np.where(hair,strand,al)
    al=np.where(cr,sstep(1.05,.85,np.abs(a)),al)
    b=np.where(big|pl,barbs(s,a,L,W/2,520),0); rach=sstep(.05,.02,np.abs(a)*W*50*(.6+s*.9)); ridge=np.exp(-(a*W/2/.0011)**2)
    c*=(1+.05*b*(.6+.4*n2))[:,None]; c=mix3(c,np.where((k<=3)[:,None],hexc('191b21')*np.ones((x.n,1)),c*.62),ridge*.8*(big|pl)); 
    fringe=sstep(.80,.98,np.abs(a)/np.maximum(edge,.2))*big; c=mix3(c,np.clip(c*1.3+.03,0,1),fringe*.32); c=mix3(c,np.clip(c*1.35+.02,0,1),sstep(.93,.99,s)*.5*(k>=4)*big)
    c=mix3(c,WHITE*1.0,pl*(sstep(.45,1,s)*.45+.25*ridge)); c*=(1-.30*sstep(.28,.0,s)*(k<9))[:,None]
    c=mix3(c,c*.72,hair*sstep(.35,.75,st)); c=mix3(c,BLACK,hair*(np.abs(ln)<.5)*sstep(.55,.25,s)*.0)
    x.h=b*.00004+ridge*.0005+(1-np.abs(a))*.0002; x.alpha=al.astype(np.float32); x.ao=np.clip(.55+.45*sstep(-.05,.45,s),0,1).astype(np.float32); x.ao[k>=9]=np.clip(.75+.25*sstep(0,.3,s),0,1)[k>=9]; return c
def on(p,k): return p
# wing layout: root, in-plane heading (deg from +X toward +Z), length, bone weights
WL=[]
def hw(names,f):   # blend between feather bones
    f=np.clip(f,0,len(names)-1);i=int(min(np.floor(f),len(names)-2));return [(names[i],1-(f-i)),(names[i+1],f-i)]
def cw(parts): 
    v=np.zeros(len(SK.names))
    for n,w in parts:v[SK.i(n)]+=w
    return lambda t:np.tile(v,(len(t),1))
PA=lambda f:np.interp(f,[0,2,5,7,9],[80,66,44,28,13])   # P1..P10 heading
SA=lambda f:np.interp(f,[0,10],[83,93])
def feathers():
    p=loft_part('feathers',SK,paint_feathers); up=V3(0,1,0)
    for i in range(10):
        f=i; r=W0+(T0-W0)*(.02+.97*i/9)*1.0+[0,-.0012*i-.001,0]; L=np.interp(i,[0,4,7,9],[.245,.300,.315,.265]); an=PA(f); roll=qax(a2(an),np.radians(5)); n=qrot(roll,up)
        ks='P' if i%2 else 'P2'; feather(p,r,a2(an),n,L,.050,cw(hw([f'prim{j+1}R' for j in range(5)],i/9*4)),segs=(6,2),isl=KIND[ks],aid=KIND[ks],shape=.25 if i<6 else .6,bend=.10,camber=.14,sweep=.02+.05*i/9)
        if i<9: feather(p,r+[0,.0035,0]+a2(an)*.012,a2(an),n,.100-.03*i/9,.036,cw(hw([f'prim{j+1}R' for j in range(5)],i/9*4)),segs=(2,1) if i%2 else (2,0),isl=KIND['PC'],aid=KIND['PC'],bend=.08,camber=.2)
    for i in range(11):
        f=i/10; r=W0+(E0-W0)*(.03+.95*f)+[0,.0004+.0010*i,0]; an=SA(i); n=qrot(qax(a2(an),np.radians(5)),up); w=cw(hw([f'sec{j+1}R' for j in range(4)],f*3))
        ks='S' if i%2 else 'S2'; feather(p,r,a2(an),n,.232+.012*np.sin(f*3),.054,w,segs=(5,2),isl=KIND[ks],aid=KIND[ks],shape=.1,bend=.16,camber=.16)
        ks='GC' if i%2 else 'GC2'; feather(p,r+[0,.0048,.018],a2(an),n,.118,.048,w,segs=(3,1),isl=KIND[ks],aid=KIND[ks],shape=.1,bend=.12,camber=.2)
    for i in range(4):
        f=i/3; r=E0+(S0-E0)*(.05+.5*f)+[0,.0125+.0014*i,.004]; an=96+7*f; w=cw(hw(['tert1R','tert2R'],f))
        feather(p,r,a2(an),qrot(qax(a2(an),np.radians(5)),up),.245-.02*i,.062,w,segs=(5,2),isl=KIND['T'],aid=KIND['T'],shape=.3,bend=.22,camber=.2)
        feather(p,r+[0,.0042,.012],a2(an),qrot(qax(a2(an),np.radians(5)),up),.118,.052,w,segs=(3,1),isl=KIND['GC2'],aid=KIND['GC2'],shape=.1,bend=.15,camber=.2)
    # tail fan
    for i in range(6):
        f=i/5; d=nz(V3(.03+.30*f,-.36-.02*f,1)); feather(p,[.003+.012*f,.512-.006*f,.205],d,nz(V3(.10+.32*f,1,.33)),.158-.012*f,.038,'tail',segs=(3,1),isl=KIND['TAIL'],aid=KIND['TAIL'],shape=.05,bend=.10,camber=.15)
    # scapulars: long pale plumes draped over the folded wing
    rg=np.random.default_rng(4)
    sc=[]
    for row,(z0,y0,x0,ln,nn) in enumerate([(-.070,.697,.022,.115,4),(-.040,.690,.018,.165,5),(.000,.671,.016,.195,5)]):
        for i in range(nn):
            f=i/(nn-1); th=np.interp(f,[0,1],[8,72 if row<2 else 62]); R=.0; ct,st=np.cos(np.radians(th)),np.sin(np.radians(th))
            cx=st*(.066 if row<2 else .068)+.002; cy=y0-.052+ct*.060+.002*row; root=V3(cx,cy,z0+.02*f+rg.uniform(-.004,.004)); n=nz(V3(st,ct,.30)); d=nz(V3(.05*st+.02,-.33-.10*f,1.)+n*.09)
            wide=row==0; kd='SCAPB' if wide else ('SCAP' if i%2 else 'SCAP2'); feather(p,root-n*.0025,d,n,ln*(1-.12*f)+rg.uniform(-.008,.008),.036 if wide else .025,'body',segs=(4 if not wide else 3,1),isl=KIND[kd],aid=KIND[kd],shape=.7 if not wide else .2,bend=.16,camber=.2)
    # black epaulette + rufous edge
    for i in range(6):
        f=i/5; root=V3(.043+.011*np.sin(f*3),.664-.056*f,-.121+.012*f); n=nz(V3(1,.5-.5*f,-.35)); d=nz(V3(.50-.12*f,-.50-.25*f,.9)); feather(p,root-n*.001,d,n,.078,.028,'body',segs=(3,1) if i%2==0 else (3,0),isl=KIND['EPA'],aid=KIND['EPA'],shape=.4,bend=.05,camber=.25)
    for i in range(3):
        f=i/2; root=V3(.044,.668-.040*f,-.127+.004*f); n=nz(V3(1,.3-.3*f,-.55)); feather(p,root+n*.001,nz(V3(.50,-.45-.2*f,.75)),n,.046,.02,'body',segs=(2,1) if i==0 else (2,0),isl=KIND['EPR'],aid=KIND['EPR'],shape=.3,bend=0,camber=.25)
    # chest plumes hang from the base of the neck
    for i in range(7):
        f=i/6; t=.30-.24*(i%4)/3; q=np.array([np.interp(t,NT,NA[:,j]) for j in range(NA.shape[1])]); sx=(.004+.018*f); root=V3(sx,q[1]-q[5]*.55,q[2]-q[5]*.62+.018*f); d=nz(V3(.04+.10*f,-1,.05+.42*f)); n=nz(V3(.25+.5*f,-.05,-1)); feather(p,root,d,n,.115+.035*np.sin(i*2.1)+.01*f,.024,[(0,'plume'),(1,'plume')],segs=(4,2) if i%2==0 else (4,0),isl=KIND['PLUME'],aid=KIND['PLUME'],shape=0,rootw=.9,bend=.25,camber=.2)
    for i,(y,l) in enumerate([(1.1045,.150),(1.1005,.105)]):
        feather(p,[.0125-.003*i,y,-.200],nz(V3(-.055,-.36-.1*i,1)),nz(V3(.75,1,.3)),l,.0085,'crest',segs=(4,2) if i==0 else (3,0),isl=KIND['CREST'],aid=KIND['CREST'],shape=1.,bend=.30,camber=.3,rootw=.7)
    return p
def wingplate():
    p=loft_part('plate',SK,paint_wingplate,density=.85); R=15; xs=np.r_[np.linspace(0,1,6)*(E0[0]-S0[0])+S0[0],np.linspace(.17,1,6)*(W0[0]-E0[0])+E0[0],np.linspace(.25,1.06,4)*(T0[0]-W0[0])+W0[0]]; r=len(xs)
    bz=np.interp(xs,[S0[0],E0[0],W0[0],T0[0]],[S0[2],E0[2],W0[2],T0[2]]); le=np.interp(xs,[S0[0],S0[0]+.05,W0[0],T0[0],T0[0]+.02],[S0[2]-.022,-.112,-.108,-.088,-.078]); te=bz+np.interp(xs,[S0[0],E0[0]-.05,E0[0],E0[0]+.05,W0[0],T0[0],T0[0]+.02],[.040,.050,.046,.042,.034,.022,.012]); st=np.interp(xs,[S0[0],E0[0],W0[0],T0[0]],[.010,.0105,.001,-.009]) # follows the feather stack
    top=[0,.10,.30,.62,1.];bot=[.62,.30,.10]; prT=[0,.6,1.,.95,.70];prB=[-.42,-.62,-.42]
    c=len(top)+len(bot)+1; G=np.zeros((r,c,3)); thick=np.interp(xs,[S0[0],E0[0],W0[0],T0[0],T0[0]+.02],[.020,.017,.014,.009,.004])
    for i in range(r):
        q=[(f,h) for f,h in zip(top,prT)]+[(f,h) for f,h in zip(bot,prB)]+[(0,0)]
        for j,(f,h) in enumerate(q): G[i,j]=[xs[i],S0[1]+st[i]*f+(.0035*(f>.9))+h*thick[i],le[i]+(te[i]-le[i])*f]
    # weights: linear zones, wider along the skin fold in front
    wg=np.zeros((r,c,len(SK.names))); H,Fo,Ha=SK.i('humerusR'),SK.i('forearmR'),SK.i('handR'); b=SK.i('body')
    for j in range(c):
        x,z=G[:,j,0],G[:,j,2]; fr=np.clip((bz-z)/.09,0,1); w1=.020+.075*fr; e=sstep(-1,1,(x-E0[0])/w1); w2=.014; h=sstep(-1,1,(x-W0[0])/w2)
        wg[:,j,H]=(1-e);wg[:,j,Fo]=e*(1-h);wg[:,j,Ha]=e*h; bb=sstep(.055,.0,x-S0[0])*.8; wg[:,j]*=(1-bb)[:,None]; wg[:,j,b]+=bb
    sheet(p,G,None,wg=wg,lod1=(3,2),nfix=((3,2),(4,2)),closed=True); return p
def beak():
    p=loft_part('bill',SK,None,mirror=False,density=1.5); 
    up=[[0,1.0905,-.262,.0098,.0082,.0040],[0,1.0895,-.288,.0082,.0072,.0024],[0,1.0850,-.330,.0058,.0056,.0028],[0,1.0780,-.380,.0036,.0036,.0022],[0,1.0700,-.428,.0008,.0009,.0004]]
    lo=[[0,1.0845,-.262,.0086,.0030,.0068],[0,1.0838,-.288,.0072,.0030,.0062],[0,1.0808,-.330,.0050,.0026,.0050],[0,1.0752,-.378,.0031,.0020,.0032],[0,1.0692,-.424,.0007,.0003,.0008]]
    tube(p,up,'head',rings=(9,4),segs=(8,5),isl=0,aid=0,taper=False);tube(p,lo,'jaw',rings=(8,4),segs=(7,4),isl=1,aid=1,taper=False)
    def paint(x):
        t,th,k,_=x.A.T; a=np.abs(th)*2; n=fbm(x.P,220,3);n2=fbm(x.P*[1,1,.15],900,2); yl=mix3(col('cf9b3b'),col('d8ac52'),np.clip(.5+n,0,1)); dk=mix3(col('4c4a3f'),col('6a6249'),np.clip(.5+n,0,1))
        c=mix3(yl,dk,np.where(k<.5,sstep(.62,.18,a+.12*n)*sstep(1.1,.35,t),0)*.9); c=mix3(c,col('8d9a8a'),sstep(.22,.02,t)*np.where(k<.5,.55,.45)); c=mix3(c,col('7a5a2a'),sstep(.94,1.,t)*.5)
        c*=(1+.05*n2)[:,None]; gr=np.exp(-((a-.60)/.05)**2)*sstep(.55,.1,t)*(k<.5); c*=(1-.35*gr)[:,None]; nos=np.exp(-(((a-.60)/.055)**2+((t-.13)/.045)**2))*(k<.5); c=mix3(c,col('23211c'),np.clip(nos*1.6,0,1)); c*=(1-.35*sstep(.90,1.,a))[:,None] if False else 1
        x.h=n2*.00005-gr*.0004-nos*.0004; return c
    p.paint=paint; return p
def legs():
    p=loft_part('legs',SK,None,density=1.1)
    tl=[(ANK-KNE)*.52+KNE,(ANK-KNE)*.80+KNE]
    c=[[*(KNE+(ANK-KNE)*.50),.0075],[*(KNE+(ANK-KNE)*.80),.0062],[*(KNE+(ANK-KNE)*.95),.0086],[*(ANK+[0,-.004,.0015]),.0100,.0092,.0098],[*(ANK+(FOO-ANK)*.09),.0082],[*(ANK+(FOO-ANK)*.20),.0056],[*(ANK+(FOO-ANK)*.70),.0052],[*(ANK+(FOO-ANK)*.93),.0066],[*(FOO+[0,-.007,-.002]),.0050]]
    LT=ctrl_t([r if len(r)==6 else r+[r[3]]*2 for r in c]); tj=LT[3]
    tube(p,c,[(0,'tibiaR'),(tj-.035,'tibiaR'),(tj+.035,'tarsusR'),(.955,'tarsusR'),(1,'footR')],rows=[0,.12,.24,tj-.06,tj-.03,tj,tj+.03,tj+.07,.62,.85,.93,1],rings=(12,6),segs=(8,4),up=(0,0,-1),isl=0,aid=0,taper=False)
    def toe(b,root,ang,L,k,rr=(12)):
        d=V3(np.sin(np.radians(ang)),0,-np.cos(np.radians(ang))); r=root; y0=.0078
        q=[[*(r+d*0),.0052,.0050,.0050]]
        for f in (.12,.30,.36,.58,.64,.86): 
            kk=.0048 if f in(.12,) else .0043; bump=.0007 if f in(.36,.64) else -.0002; pp=r+d*L*f; q.append([pp[0],np.interp(f,[0,.12,1],[r[1],.0062,.0046]),pp[2],kk*(1-.32*f)+bump,kk*(1-.32*f)+bump,.0042*(1-.25*f)])
        e=r+d*L; q+= [[e[0],.0048,e[2],.0022,.0026,.0020],[*(e+d*.012)[[0]],.0014,(e+d*.012)[2],.0004,.0004,.0004]]
        tube(p,q,b,rings=(9,4),segs=(6,3),isl=1+k,aid=1+k,taper=False)
    toe('toeIR',FOO+[-.004,-.006,-.004],-34,.076,0);toe('toeMR',FOO+[0,-.006,-.006],-2,.098,1);toe('toeOR',FOO+[.004,-.006,-.004],33,.082,2);toe('toeBR',FOO+[-.002,-.006,.004],168,.056,3)
    def paint(x):
        t,th,k,rad=x.A.T; n=fbm(x.P,70,4);n2=fbm(x.P,420,3); tibia=(k<.5)*sstep(tj+.02,tj-.12,t); c=mix3(col('55504a'),col('6d665c'),np.clip(.5+.8*n,0,1)); c=mix3(c,col('8a7a66'),tibia*.6); c=mix3(c,col('6e6a4c'),.25*np.clip(n2+.2,0,1))
        ln=np.where(k<.5,.47,np.array([0,.09,.112,.096,.07])[np.round(k).astype(int)]); s=t*ln; fr=np.abs(th)*2
        # scutes: broad plates in front, small hex net behind
        ro=s/np.where(k<.5,.0062,.0036); row=np.floor(ro); f=ro-row; e=np.minimum(f,1-f)*2; plate=sstep(0,.25,e)
        w1,w2,cid=worley(np.c_[s*1.0,th*2*np.pi*rad*1.0,k],330,.8); net=sstep(.02,.22,w2-w1); fm=sstep(.55,.40,fr); hh=plate*fm+net*(1-fm)
        c*=(.72+.28*hh)[:,None]*(1+.08*(hashr(row+k*31)-.5)*fm+.08*(cid-.5)*(1-fm))[:,None]
        if True: claw=(k>.5)*sstep(.885,.905,t); c=mix3(c,col('2e2a26'),claw); hh=hh*(1-claw)+claw
        x.h=hh*.00035+n2*.00006; x.ao=np.where((k>.5)&(fr>.75),.75,1.).astype(np.float32); return c
    p.paint=paint; return p
def hashr(v): return np.mod(np.sin(np.asarray(v)*127.1)*43758.5453,1)
EYE=(V3(.0213,1.0962,-.2482),nz(V3(1,.05,-.24)),.0072)
def eye_paint(iris1,iris2,ringc,pupil=.50,hl=(.34,-.42),oval=(1,1),hs=.13):
    def paint(x):
        r,a,_,_=x.A.T; ang=a_fix(x); X=r*np.sin(ang);Y=r*np.cos(ang); f=fbm(np.c_[np.cos(ang)*3,np.sin(ang)*3,r*1.2],3.,3); rr=np.hypot(X/oval[0],Y/oval[1])
        c=mix3(iris2,iris1,sstep(pupil-.02,.80,r+.12*f)); c=mix3(c,np.array(iris2)*.55,sstep(.70,.80,r)*.7); c=mix3(c,ringc,sstep(.78,.84,r)); c=mix3(c,hexc('0c0b0d'),sstep(pupil+.03,pupil-.03,rr))
        sh=np.hypot(X-hl[0],Y-(-hl[1])); c=mix3(c,hexc('fbfaf4'),sstep(hs*1.25,hs*.75,sh)); s2=np.hypot(X+hl[0]*.9,Y+(-hl[1])*.95); c=mix3(c,c+.16,sstep(.26,.08,s2)); return np.clip(c,0,1)
    return paint
def a_fix(x): # angle is unsafe to interpolate across the wrap: rebuild from the uv-free position
    d=x.P-x.eye_c; return np.arctan2((d@x.eye_s),(d@x.eye_u))
def eye_part(name,c,axis,r,bone,paint,up=(0,1,0),depth=.62,density=5.,rings=(4,2),segs=(12,8),bulge=1.,front=(0,0,-1)):
    p=loft_part(name,SK if bone is not None else None,None,density=density); axis=nz(axis);u=nz(np.asarray(up,float)-axis*np.dot(up,axis));fr=np.cross(axis,u); fr=fr if np.dot(fr,front)>0 else -fr
    dome(p,c,axis,up,r,bone,depth,rings,segs,bulge=bulge)
    def pf(x): x.eye_c=np.asarray(c);x.eye_u=u;x.eye_s=fr; return paint(x)
    p.paint=pf; return p
def make(tmp=False):
    s=sculpt(); body=sdf_part('body',s,SK,.0024,1850,360,paint_body,warp=warp,nw=.6,bend=lambda P:ringattr(s,'neck',P,9))
    parts=[body,feathers(),wingplate(),beak(),legs(),eye_part('eye',*EYE[:2],EYE[2],'head',eye_paint(hexc('f0c53a'),hexc('dba62a'),hexc('1c1a18'),pupil=.41))]
    return build('heron',parts,SK,1024,alpha=True,tmp=tmp)
if __name__=='__main__':
    print(make(tmp='tmp' in sys.argv))
