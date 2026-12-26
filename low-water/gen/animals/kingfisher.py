"""belted kingfisher (female: blue band and rust band), 30 cm"""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kit import *
import heron
from heron import eye_part,eye_paint,hashr,barbs
V3=lambda *a:np.array(a,float); col=hexc; a2=heron.a2
S0=V3(.0245,.1120,-.0040); AH,AF,AD=25,-20,5; E0=S0+.044*a2(AH);W0=E0+.050*a2(AF);T0=W0+.034*a2(AD)
KN,AN,FO=V3(.0125,.0420,.0060),V3(.0130,.0170,.0140),V3(.0130,.0045,.0050); HB=V3(0,.1180,-.0080); CRB=V3(0,.1520,-.0080)
def skeleton():
    k=Skel();k.add('root',None,[0,0,0]);k.add('body','root',[0,.0700,.0100]);k.add('tail','body',[0,.0330,.0420]);k.add('neck','body',HB);k.add('head','neck',[0,.1300,-.0140]);k.add('jaw','head',[0,.1335,-.0390]);k.add('crest','head',CRB)
    k.add2('tibia','body',KN);k.add2('tarsus','tibia',AN);k.add2('foot','tarsus',FO)
    k.add2('humerus','body',S0);k.add2('forearm','humerus',E0);k.add2('hand','forearm',W0)
    for i in range(3):k.add2(f'prim{i+1}','hand',W0+(T0-W0)*(i/2)*.96)
    for i in range(2):k.add2(f'sec{i+1}','forearm',W0+(E0-W0)*(.04+.86*i))
    k.add2('tert1','humerus',E0+(S0-E0)*.25);return k.done()
SK=skeleton()
def cw(parts):
    v=np.zeros(len(SK.names))
    for n,w in parts:v[SK.i(n)]+=w
    return lambda t:np.tile(v,(len(t),1))
def hw(names,f): f=np.clip(f,0,len(names)-1);i=int(min(np.floor(f),len(names)-2));return [(names[i],1-(f-i)),(names[i+1],f-i)]
PA=lambda f:np.interp(f,[0,2,4,6,7],[80,64,45,25,13]);SA=lambda f:np.interp(f,[0,6],[83,93])
def sculpt():
    s=Sculpt()
    s.sweep('trunk',[[0,.0270,.0480,.0060,.0050,.0050],[0,.0400,.0370,.0150,.0110,.0130],[0,.0620,.0200,.0245,.0200,.0230],[0,.0860,.0040,.0285,.0230,.0265],[0,.1060,-.0060,.0270,.0210,.0235],[0,.1220,-.0110,.0225,.0195,.0190]],k=.008,n=60,skin=[(0,'body'),(.80,'body'),(1,'neck')],up=(0,.5,1))
    s.sweep('head',[[0,.1330,.0080,.0120,.0140,.0140],[0,.1400,-.0060,.0195,.0195,.0190],[0,.1420,-.0200,.0205,.0190,.0190],[0,.1395,-.0350,.0150,.0130,.0140],[0,.1370,-.0460,.0085,.0080,.0085],[0,.1362,-.0520,.0062,.0060,.0062]],k=.014,n=50,skin='head')
    s.sweep('neckf',[[0,.1120,-.0060,.0230,.0200,.0200],[0,.1350,-.0100,.0190,.0180,.0180]],k=.012,skin=[(0,'neck'),(.4,'neck'),(1,'head')],up=(0,0,1))
    s.ball('eyecut',[.0186,.1440,-.0300],[.0030,.0044,.0048],op=1,k=.003)
    s.sweep('thigh',[[.0110,.0480,.0100,.0110,.0110],[.0128,.0300,.0095,.0070,.0075],[.0130,.0190,.0135,.0032,.0034]],k=.010,n=16,skin=[(0,'body'),(.4,'tibiaR'),(1,'tibiaR')],up=(0,0,1)); return s
SL,SL2,WH,RUF,DK=col('5f7689'),col('7f95a5'),col('ebe7de'),col('a85f36'),col('2b333c')
def paint_body(x):
    P,N=x.P,x.N;r=x.rng;sc=x.sc; Q={k:sc.q(k,P) for k in('trunk','head','thigh')};n1=fbm(P,60,3);n2=fbm(P,260,3);X,Y,Z=P.T
    hd=sstep(.1160,.1240,Y); D=nz(V3(0,-.82,.45))[None]*(1-hd)[:,None]+hd[:,None]*np.c_[np.zeros(x.n),-.15-.9*sstep(-.01,.02,Z),np.full(x.n,1.)]; D=nz(D); size=lerp(.0125,.0055,hd); S_,L_=[],[]
    for ln,sp in((.0125,.0036),(.0085,.0026),(.0055,.0017)): i=scatter(P,N,sp,r);m=np.abs(np.log(size[i]/ln))<.32;S_.append(i[m]);L_.append(np.full(m.sum(),ln))
    i=np.concatenate(S_);L=np.concatenate(L_)*r.uniform(.85,1.15,len(i)); fl=np.where(hd[i]>.5,-Z[i]+1,Y[i]-Z[i]*.6); id0,s0,a0,_,_,_=stamp(x,P[i],D[i]+r.normal(0,.13,(len(i),3)),N[i],L,L*.25,fl+r.uniform(0,.002,len(i)),shape=.35)
    ok=id0>=0;j=np.maximum(id0,0);tone=np.where(ok,r.uniform(-1,1,len(i))[j],0);s0=np.where(ok,s0,.5);a0=np.where(ok,a0,0);R=np.where(ok[:,None],P[i][j],P)*.5+P*.5; RX,RY,RZ=R.T
    back=N[:,2]*.75+.10*n1+RZ*4; c0=mix3(np.tile(SL,(x.n,1)),SL2,np.clip(.35+.5*tone,0,1)); c0=mix3(c0,DK,np.exp(-(a0/.09)**2)*.45)
    front=mix3(np.tile(WH,(x.n,1)),col('d9d4c8'),np.clip(.3*tone+n1,0,1)); h=RY+.10*np.abs(RX)+.0012*tone   # measured up the breast
    front=mix3(front,c0,sstep(.0935,.0955,h)*sstep(.1150,.1130,h)*.97); rb=sstep(.0745,.0765,h+.004*np.cos(RX*70))*sstep(.0880,.0860,h); front=mix3(front,mix3(np.tile(RUF,(x.n,1)),col('bd7447'),np.clip(.5+.5*tone,0,1)),rb*.95); front=mix3(front,RUF,sstep(.0205,.0250,np.abs(X))*sstep(.050,.060,Y)*sstep(.092,.080,Y)*.9)
    sh=Z-.0105+.35*(Y-.08)*0; tk=Q['trunk'][2]; side=sstep(-.10,.22,np.cos(tk)+.10*n1); c=mix3(front,c0,side*(1-hd))
    # head: slate with a clean white collar and throat, white spot before the eye
    hy=P[:,1]-(.1300+.10*(-.02-Z)); col_=sstep(.0004,-.0010,hy+.0006*tone)*1.; hc=mix3(c0,DK,sstep(.1520,.1580,Y)*.35); hc=mix3(hc,WH,col_); lo=np.exp(-(((Y-.1405)/.0021)**2+((Z+.0415)/.0030)**2)); hc=mix3(hc,WH,np.clip(lo*1.5,0,1)); hc=mix3(hc,WH,sstep(-.0455,-.0480,Z)*0); un=np.exp(-(((Y-.1385)/.0010)**2+((Z+.0290)/.0030)**2)); hc=mix3(hc,WH,np.clip(un*1.3,0,1)*.8)
    er=np.hypot(Y-.1440,Z+.0305); hc=mix3(hc,DK,sstep(.0064,.0050,er)*.8); c=mix3(c,hc,hd); c=mix3(c,WH,sstep(.1190,.1205,h-.0*hd)*(1-hd))
    c=mix3(c,WH,sstep(.0004,-.001,Q['thigh'][0]-Q['trunk'][0])*sstep(.036,.030,Y)*.9)
    fr=np.maximum(sstep(.78,1.,s0),sstep(.75,1.,np.abs(a0))); Lp=np.where(ok,L[j],.008); b=barbs(s0,a0,Lp,Lp*.22,1500); c=mix3(c,np.clip(c*1.2+.02,0,1),fr*.4); c*=(1+.07*tone+.03*b)[:,None]; c*=(1-.13*sstep(.3,0,s0))[:,None]; x.h=(s0**1.3*.00026+(1-a0**2)*.0001+b*.00001)*(Lp/.0085); return c
# card kinds: 0/1 primary, 2 secondary, 3 tertial, 4 covert, 5 tail, 6 crest, 7 scapular
LEN=[.112,.100,.066,.070,.034,.086,.030,.052];WID=[.0165,.0165,.0190,.0215,.0170,.0150,.0085,.0170]
def paint_feathers(x):
    s,a,k,_=x.A.T;s=np.clip(s,0,1);k=np.round(k).astype(int);L=np.array(LEN)[k];W=np.array(WID)[k];n1=fbm(np.c_[s*L,a*W,k*.37],150,3);n2=fbm(np.c_[s*L*.6,a*W*4,k*.37],500,2)
    base=np.array([col(v) for v in('2a3038','2f3740','4d6172','5a7082','5f7689','4a5d6e','4f6477','647b8e')]);b2=np.array([col(v) for v in('454f5a','4d5964','71889a','7b92a4','7f96a8','6b8193','6d8598','869cac')]); out=np.clip(.5+.5*np.sign(a)*sstep(0,.3,np.abs(a)),0,1); c=base[k]+(b2[k]-base[k])*np.clip(.15+.6*out+.35*n1,0,1)[:,None]
    big=k!=6; tip=.84; rnd=np.where(s>tip,np.sqrt(np.maximum(0,1-((s-tip)/(1-tip))**2)),1.); lan=np.maximum(0,1-s**1.8)**.8; nt=.05*fbm(np.c_[s*L*20,np.sign(a)*3,k*1.7],100,2); edge=np.where(big,rnd*.97+nt*.7*(s>.2),lan*.95+nt+.10*np.sin(s*22+a*6)*(s>.35)); x.alpha=sstep(-.10,.07,edge-np.abs(a)).astype(np.float32)
    ridge=np.exp(-(a*W/2/.0005)**2); b=barbs(s,a,L,W/2,1300); c*=(1+.05*b*(.6+.4*n2))[:,None]; c=mix3(c,c*.5,ridge*.8)
    # white spots: rows on tail and secondaries, big white patch at the root of the primaries
    sp=lambda n,ph,w:sstep(w,w-.12,np.hypot((((s*n+ph)%1)-.5)*1.7,(np.abs(a)-.62)*2.2)); c=mix3(c,WH,np.where(k==5,sp(8,.2,.62)*sstep(.12,.2,s),np.where((k==2)|(k==3),sp(5,.5,.36)*sstep(.3,.45,s)*.85,0))); c=mix3(c,WH,(k<=1)*sstep(.42,.34,s+.05*n1)*sstep(.16,.22,s)*(a<.45)*.95); c=mix3(c,WH,np.isin(k,[2,4,5,7])*sstep(.93,.975,s+.02*n1)*.75); c=mix3(c,WH,(k==4)*sstep(.35,.18,np.hypot((s-.80)*2.2,a-.45))*.7)
    c=mix3(c,DK,(k==6)*(.25+.4*ridge)); x.h=b*.00001+ridge*.00015+(1-np.abs(a))*.0001; x.ao=np.clip(.6+.4*sstep(-.05,.4,s),0,1).astype(np.float32); return c
def feathers():
    p=loft_part('feathers',SK,paint_feathers); up=V3(0,1,0); pr=['prim1R','prim2R','prim3R'];se=['sec1R','sec2R']
    F=lambda k,r,d,n,w,segs,sc=1.,**q:feather(p,r,d,n,LEN[k]*sc,WID[k],w,segs=segs,isl=k,aid=k,**q)
    for i in range(8):
        r=W0+(T0-W0)*(.03+.96*i/7)+[0,-.0005*i-.0004,0];an=PA(i);n=qrot(qax(a2(an),np.radians(5)),up);k=i%2; F(k,r,a2(an),n,cw(hw(pr,i/7*2)),(4,1),np.interp(i,[0,3,5,7],[.72,.94,1.,.86])*(1 if k==0 else 1.12),shape=.35 if i<5 else .7,bend=.10,camber=.14,sweep=.02+.05*i/7)
        if i%2==0: F(4,r+[0,.0014,0]+a2(an)*.003,a2(an),n,cw(hw(pr,i/7*2)),(2,0),.95,bend=.08,camber=.2)
    for i in range(7):
        f=i/6;r=W0+(E0-W0)*(.04+.93*f)+[0,.0002+.0005*i,0];an=SA(i);n=qrot(qax(a2(an),np.radians(5)),up);w=cw(hw(se,f)); F(2,r,a2(an),n,w,(3,1),1.,shape=.1,bend=.16,camber=.16); F(4,r+[0,.0019,.0040],a2(an),n,w,(2,1) if i%2==0 else (2,0),1.,shape=.1,bend=.12,camber=.2)
    for i in range(3):
        f=i/2;r=E0+(S0-E0)*(.05+.5*f)+[0,.0044+.0006*i,.001];an=96+7*f; n=qrot(qax(a2(an),np.radians(5)),up); F(3,r,a2(an),n,'tert1R',(3,1),1-.06*i,shape=.3,bend=.22,camber=.2); F(4,r+[0,.0016,.003],a2(an),n,'tert1R',(2,0),1.05,bend=.15,camber=.2)
    for i in range(5): f=i/4; d=nz(V3(.02+.17*f,-.86,.50)); F(5,[.0014+.0060*f,.0400-.001*f,.0370-.0008*i],d,nz(V3(.10+.3*f,.50,.86)),'tail',(3,1),1-.05*f,shape=.05,bend=.06,camber=.12)
    for row,(y0,z0,nn) in enumerate(((.116,.0085,3),(.102,.0150,3))):
        for i in range(nn): th=np.radians(12+26*i); st,ct=np.sin(th),np.cos(th); n=nz(V3(st,.35,ct)); F(7,V3(.0235*st+.001,y0-.002*i,z0-.0235*(1-ct))-n*.0010,nz(V3(.10*st+.03,-.86,.42)+n*.10),n,'body',(2,1),1.,shape=.4,bend=.12,camber=.2)
    # the shaggy double crest
    rg=np.random.default_rng(3)
    for i,(x_,y_,z_,el,ln) in enumerate(((.0015,.1605,-.0230,38,.80),(.0060,.1590,-.0205,30,.75),(.0020,.1610,-.0150,34,1.0),(.0075,.1580,-.0120,24,.95),(.0025,.1590,-.0060,24,1.15),(.0085,.1550,-.0040,12,1.05),(.0030,.1550,.0020,8,1.15),(.0095,.1490,.0030,-8,1.0),(.0035,.1490,.0075,-14,1.0),(.0100,.1420,.0080,-32,.85))):
        e=np.radians(el+rg.uniform(-5,5)); d=V3(.10+x_*22,np.sin(e),np.cos(e)); n=nz(V3(.35+x_*50,np.cos(e),-np.sin(e))); F(6,V3(x_,y_-.0030,z_),d,n,'crest' if i<9 else 'head',(2,1),ln,shape=1.,bend=.25+.1*(i%3),camber=.3,rootw=.9)
    return p
def plate():
    p=loft_part('plate',SK,None,density=.9); xs=np.r_[np.linspace(0,1,5)*(E0[0]-S0[0])+S0[0],np.linspace(.2,1,5)*(W0[0]-E0[0])+E0[0],np.linspace(.35,1.08,3)*(T0[0]-W0[0])+W0[0]]; r=len(xs); I=lambda a:np.interp(xs,[S0[0],E0[0],W0[0],T0[0]],a)
    bz=I([S0[2],E0[2],W0[2],T0[2]]);le=np.interp(xs,[S0[0],S0[0]+.013,W0[0],T0[0]+.004],[S0[2]-.006,S0[2]-.0085,W0[2]-.0070,T0[2]-.0025]);te=bz+I([.0115,.0125,.0100,.0050]);st=I([.0040,.0042,.0004,-.0034]);th=I([.0060,.0050,.0042,.0022])
    q=[(0,0),(.10,.6),(.32,1.),(.64,.95),(1.,.70),(.64,-.42),(.32,-.62),(.10,-.42),(0,0)]; G=np.array([[[xs[i],S0[1]+st[i]*f+.0012*(f>.9)+h*th[i],le[i]+(te[i]-le[i])*f] for f,h in q] for i in range(r)]); c=len(q)
    wg=np.zeros((r,c,len(SK.names)));H,Fo,Ha,B=[SK.i(n) for n in('humerusR','forearmR','handR','body')]
    for j in range(c):
        x,z=G[:,j,0],G[:,j,2];fr=np.clip((bz-z)/.025,0,1);e=sstep(-1,1,(x-E0[0])/(.006+.020*fr));h=sstep(-1,1,(x-W0[0])/.004);wg[:,j,H]=1-e;wg[:,j,Fo]=e*(1-h);wg[:,j,Ha]=e*h;bb=sstep(.015,0,x-S0[0])*.8;wg[:,j]*=(1-bb)[:,None];wg[:,j,B]+=bb
    sheet(p,G,None,wg=wg,lod1=(3,2),nfix=((3,2),(4,2)),closed=True)
    def paint(x):
        P,N=x.P,x.N;r=x.rng;i=scatter(P,N,.0021,r);L=np.full(len(i),.0075);id0,s0,a0,_,_,_=stamp(x,P[i],np.tile([.12,0,1.],(len(i),1))+r.normal(0,.08,(len(i),3)),N[i],L,L*.27,-P[i,2]+r.uniform(0,.0008,len(i)),shape=.15);ok=id0>=0;tone=np.where(ok,r.uniform(-1,1,len(i))[np.maximum(id0,0)],0);s0=np.where(ok,s0,.5);a0=np.where(ok,a0,0)
        c=mix3(np.tile(SL,(x.n,1)),SL2,np.clip(.35+.5*tone,0,1));c=mix3(c,DK,np.exp(-(a0/.09)**2)*.45);c=mix3(c,WH,(tone>.80)*sstep(.6,.8,s0)*sstep(.6,.3,np.abs(a0))*.8);c=mix3(mix3(np.tile(WH,(x.n,1)),col('c9ccc9'),np.clip(.5+tone,0,1)),c,sstep(-.3,.1,N[:,1]));c*=(1-.15*sstep(.3,0,s0))[:,None];x.h=s0**1.4*.0002+(1-a0**2)*.0001;return c
    p.paint=paint;return p
def bill():
    p=loft_part('bill',SK,None,mirror=False,density=1.3)
    tube(p,[[0,.1375,-.0400,.0078,.0060,.0030],[0,.1373,-.0530,.0060,.0052,.0022],[0,.1355,-.0720,.0040,.0040,.0022],[0,.1330,-.0920,.0022,.0024,.0014],[0,.1312,-.1060,.0005,.0006,.0004]],'head',rings=(8,4),segs=(8,5),isl=0,aid=0,taper=False)
    tube(p,[[0,.1335,-.0400,.0072,.0030,.0052],[0,.1332,-.0530,.0054,.0026,.0042],[0,.1322,-.0720,.0035,.0022,.0032],[0,.1306,-.0915,.0019,.0014,.0018],[0,.1298,-.1030,.0004,.0004,.0005]],'jaw',rings=(7,4),segs=(7,4),isl=1,aid=1,taper=False)
    def paint(x): t,th,k,_=x.A.T;a=np.abs(th)*2;n=fbm(x.P*[1,1,.2],900,3);c=mix3(np.tile(col('33363b'),(x.n,1)),col('4b4f55'),np.clip(.5+n,0,1));c=mix3(c,col('9a9c94'),(k>.5)*sstep(.5,.05,t)*sstep(.3,.7,a)*.6);c=mix3(c,col('8e9295'),(k<.5)*np.exp(-((a-.80)/.10)**2)*.35);x.h=n*.00002;return c
    p.paint=paint;return p
def feet():
    p=loft_part('feet',SK,None,density=1.);tube(p,[[*(KN+(AN-KN)*.7),.0024,.0024],[*AN,.0024,.0024],[*(AN+(FO-AN)*.5),.0018,.0019],[*FO,.0021,.0021]],[(0,'tibiaR'),(.25,'tibiaR'),(.5,'tarsusR'),(.9,'tarsusR'),(1,'footR')],rings=(5,3),segs=(6,4),up=(0,0,1),isl=0,aid=0,taper=False)
    for an,L in((-14,.0125),(4,.0150),(26,.0110),(176,.0075)):
        d=V3(np.sin(np.radians(an)),0,-np.cos(np.radians(an)));tube(p,[[*(FO+[0,-.0010,0]),.0018,.0018],[*(FO+d*L*.5+[0,-.0016,0]),.0015,.0017],[*(FO+d*L*.85+[0,-.0022,0]),.0011,.0013],[*(FO+d*L*1.16+[0,-.0040,0]),.0002,.0003]],'footR',rings=(5,3),segs=(5,3),isl=1,aid=1,taper=False)
    def paint(x): t,th,k,_=x.A.T;n=fbm(x.P,500,3);c=mix3(np.tile(col('5d5047'),(x.n,1)),col('7a685a'),np.clip(.5+n,0,1));r=np.abs(((t*np.where(k>.5,11,9))%1)-.5)*2;c*=(.78+.22*sstep(1,.7,r))[:,None];c=mix3(c,col('26221f'),(k>.5)*sstep(.76,.80,t));x.h=sstep(1,.7,r)*.0001;return c
    p.paint=paint;return p
def make(tmp=False):
    HC=V3(0,.140,-.022);wp=lambda p:HC+(p-HC)*(1+.7*np.exp(-(np.linalg.norm(p-HC,axis=1)/.028)**2))[:,None]
    b=sdf_part('body',sculpt(),SK,.0011,560,120,paint_body,warp=wp,nw=.5,soft=.005,seam_cost=5.);h=heron.SK;heron.SK=SK
    e=eye_part('eye',V3(.0190,.1440,-.0312),nz(V3(1,.08,-.42)),.0046,'head',eye_paint(col('3a2a1e'),col('241a14'),col('15120f'),pupil=.60,hs=.15,hl=(.30,-.36)),density=2.6,depth=.6,rings=(3,2),segs=(10,7));heron.SK=h
    return build('kingfisher',[b,feathers(),plate(),bill(),feet(),e],SK,512,alpha=True,tmp=tmp)
if __name__=='__main__':print(make('tmp' in sys.argv))
