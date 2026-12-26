"""creek crawfish, 9 cm nose to tail, olive going to rust"""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kit import *
import heron
from heron import eye_part,eye_paint,hashr
V3=lambda *a:np.array(a,float); col=hexc
CB=V3(.0072,.0118,-.0290);CE=V3(.0178,.0150,-.0385);CW=V3(.0200,.0142,-.0455);CP=V3(.0190,.0126,-.0590);CD=V3(.0152,.0130,-.0588);CT=V3(.0148,.0112,-.0755)
LB=[V3(.0078,.0092,-.0215),V3(.0085,.0090,-.0140),V3(.0085,.0090,-.0060),V3(.0078,.0092,.0010)]
LK=[V3(.0205,.0195,-.0275),V3(.0225,.0200,-.0165),V3(.0225,.0200,-.0035),V3(.0195,.0190,.0095)]
LT=[V3(.0305,.0006,-.0365),V3(.0350,.0006,-.0195),V3(.0350,.0006,-.0010),V3(.0300,.0006,.0185)]
AB=[.0035+.0058*i for i in range(6)]; ABY=lambda z:np.interp(z,[0,.035],[.0143,.0125])
AN=[V3(.0040,.0172,-.0385),V3(.0130,.0215,-.0560),V3(.0290,.0225,-.0740),V3(.0480,.0165,-.0890)]
def skeleton():
    k=Skel();k.add('root',None,[0,0,0]);k.add('body','root',[0,.0145,-.014]);p='body'
    for i,z in enumerate(AB): k.add(f'ab{i+1}',p,[0,ABY(z)+.0012,z]);p=f'ab{i+1}'
    k.add2('fan','ab6',[.0022,.0120,.0345]); k.add2('eyestalk','body',[.0045,.0195,-.0360])
    k.add2('clawA','body',CB);k.add2('clawB','clawA',CE);k.add2('hand','clawB',CW);k.add2('finger','hand',CD)
    for i in range(4): k.add2(f'leg{i+1}a','body',LB[i]);k.add2(f'leg{i+1}b',f'leg{i+1}a',LK[i]);k.add2(f'leg{i+1}c',f'leg{i+1}b',LT[i])
    k.add2('ant1','body',AN[0]);k.add2('ant2','ant1',AN[1]);k.add2('ant3','ant2',AN[2]); return k.done()
SK=skeleton()
def body_sculpt():
    s=Sculpt()
    s.sweep('carapace',[[0,.0208,-.0440,.0003,.0004,.0004],[0,.0204,-.0405,.0018,.0010,.0012],[0,.0186,-.0360,.0046,.0030,.0040],[0,.0166,-.0300,.0076,.0060,.0068],[0,.0156,-.0200,.0098,.0080,.0082],[0,.0152,-.0100,.0106,.0088,.0082],[0,.0150,-.0010,.0098,.0082,.0072],[0,.0148,.0040,.0084,.0070,.0050]],k=.002,skin='body',n=70)
    s.sweep('ridge',[[.0012,.0206,-.0420,.0004],[.0030,.0208,-.0370,.0007],[.0036,.0214,-.0310,.0004]],k=.0012,skin='body',n=12)
    s.ball('socket',[.0052,.0192,-.0372],[.0020,.0022,.0022],op=1,k=.0012)
    s.sweep('groove',[[0,.0243,-.0140,.0005],[.0050,.0226,-.0150,.0006],[.0092,.0180,-.0185,.0006],[.0104,.0140,-.0215,.0004]],op=1,k=.0008,n=16,up=(0,0,1))
    c=[];n=6
    for i in range(6):
        z0=.0020+.0056*i; f=i/5; rx_=.0088-.0026*f; rt=.0066-.0024*f; rb=.0034-.0008*f
        for q,b in ((0.,1.),(.5,1.03),(.93,.985)): z=z0+.0056*q; c.append([0,ABY(z),z,rx_*b,rt*b,rb])
        c.append([0,ABY(z0+.0055),z0+.0055,rx_*.93,rt*.92,rb*.95])
    s.sweep('abdomen',c,k=.0008,n=110,skin=[(0,'body'),(.03,'body')]+[(.03+(i+.55)*.158,f'ab{i+1}') for i in range(6)],p=2.2)
    for i in range(5): # pleura: rounded side flaps
        z=.0052+.0056*i;f=i/5; s.ball(f'pl{i}',[.0076-.0022*f,ABY(z)-.0022,z+.0006],[.0014,.0034-.0008*f,.0026],k=.0014,skin=f'ab{i+1}')
    s.sweep('mouth',[[.0024,.0108,-.0310,.0015,.0014,.0014],[.0026,.0102,-.0355,.0011,.0011,.0011],[.0018,.0118,-.0385,.0005,.0005,.0005]],k=.002,skin='body',n=10)
    s.ball('antbase',[.0040,.0158,-.0380],[.0020,.0018,.0030],k=.0014,skin='body')
    return s
def claw_sculpt():
    s=Sculpt()
    s.sweep('arm',[[*(CB+[-.0015,-.0002,.001]),.0022,.0022],[*(CB+(CE-CB)*.45),.0024,.0026],[*(CE+[-.0006,0,.0008]),.0030,.0032]],k=.0010,n=18,skin='clawAR')
    s.sweep('wrist',[[*(CE+[.0004,0,-.0012]),.0028,.0028],[*((CE+CW)/2),.0036,.0034],[*(CW+[-.0002,0,.0010]),.0028,.0026]],k=.0009,n=14,skin='clawBR')
    s.sweep('palm',[[*(CW+[0,0,-.0004]),.0026,.0024],[*(CW+[-.0002,-.0002,-.0045]),.0050,.0040],[*(CW+[-.0008,-.0010,-.0095]),.0056,.0042],[*(CP+[.0004,0,-.0008]),.0040,.0036],[*(CP+[.0008,-.0004,-.0060]),.0024,.0025],[*(CT+[.0026,.0002,.0040]),.0016,.0017],[*(CT+[.0006,.0002,-.0002]),.0005,.0006]],k=.0010,n=60,skin='handR',up=(0,1,.05))
    return s
def finger_sculpt():
    s=Sculpt(); s.sweep('dactyl',[[*(CD+[.0004,-.0002,.0016]),.0018,.0022],[*(CD+[-.0008,-.0004,-.0030]),.0021,.0023],[*(CD+[-.0014,-.0010,-.0090]),.0015,.0017],[*(CT+[-.0014,.0004,.0036]),.0010,.0012],[*(CT+[-.0002,.0004,.0002]),.0004,.0005]],k=.001,n=40,skin='fingerR',up=(0,1,.05)); return s
OL,OL2,RU,RU2,YE=col('6e673c'),col('575231'),col('a4552b'),col('7d3c22'),col('d99a45')
def speck(P): 
    a,b,c=worley(P,1/.00115,1.); d,e,f=worley(P,1/.0024,1.); return a,b,c,d,f
def paint_body(x):
    P,N=x.P,x.N;sc=x.sc; n1=fbm(P,180,4);n2=fbm(P,900,3); da,ta,aa=sc.q('abdomen',P);dc,tc,ac=sc.q('carapace',P); a_,b_,c_,d_,f_=speck(P); ab=sstep(.0010,-.0005,da-dc)*sstep(.0010,.0030,P[:,2])
    y=np.cos(ac); c=mix3(np.tile(OL,(x.n,1)),OL2,np.clip(.5+1.1*n1,0,1)); c=mix3(c,RU,np.clip(.25+.9*fbm(P,75,3)+.35*sstep(.4,-.4,y),0,1)*.75); 
    # abdomen: dark saddle on every ring, rusty hind edge
    q=np.mod((P[:,2]-.0020)/.0056,1); on=np.where(P[:,2]>.0020,1,0); d=mix3(np.tile(col('7a6a3a'),(x.n,1)),RU,np.clip(.4+.8*n1,0,1)); d=mix3(d,col('3f3622'),sstep(.75,.35,np.abs(q-.42)*2)*sstep(.0045,.0025,np.abs(np.abs(P[:,0])-.0028+.0006*n1))*.75); d=mix3(d,col('c07a3c'),sstep(.80,.92,q)*.7); d*=(1-.45*sstep(.96,1,q)-.35*sstep(.06,0,q))[:,None]
    c=mix3(c,d,ab)
    bel=sstep(-.25,-.7,N[:,1]); c=mix3(c,col('b59a68'),bel*.75)
    gr=np.exp(-(np.maximum(sc.q('groove',P)[0],0)/.0006)**2)*(1-ab); c*=(1-.28*gr)[:,None]; are=np.exp(-((np.abs(P[:,0])-.0011-.0016*np.abs((P[:,2]+.006)/.008)**2)/.00022)**2)*(P[:,2]>-.0135)*(P[:,2]<.0045)*(N[:,1]>.3)*(1-ab); c*=(1-.35*are)[:,None]
    dot=sstep(.36,.20,a_)*(c_>.35); c=mix3(c,col('2f2a1b'),dot*.38*(1-bel)); big=sstep(.30,.16,d_)*(f_>.55); c=mix3(c,YE*.9,big*.40*(1-ab)*(1-bel)); 
    rost=sstep(-.0365,-.0400,P[:,2]); c=mix3(c,RU,rost*.6); c=mix3(c,RU2,sstep(-.0325,-.0345,P[:,2])*sstep(.0150,.0125,P[:,1])*.6)
    c*=(1+.10*n2)[:,None]; x.h=-dot*.00006+big*.00007+n2*.00003-are*.00012-gr*.0001-ab*sstep(.94,1,q)*.0002; return c
def paint_claw(x):
    P,N=x.P,x.N; n1=fbm(P,170,4);n2=fbm(P,900,3); a_,b_,c_,d_,f_=speck(P); f=sstep(-.0440,-.0740,P[:,2]); c=mix3(np.tile(col('7b6b3a'),(x.n,1)),RU,np.clip(.35+.55*f+.8*n1,0,1)); c=mix3(c,OL2,np.clip(n1*1.6-.1,0,1)*.5); c=mix3(c,col('c0602b'),sstep(.45,.85,f)*.7); c=mix3(c,col('e8a94e'),sstep(.90,1.0,f)*.85); c=mix3(c,col('3a2a1a'),np.exp(-((f-.885)/.022)**2)*.45)
    c=mix3(c,col('c98b4d'),sstep(-.2,-.75,N[:,1])*.6); tub=sstep(.34,.18,d_)*(f_>.35)*sstep(.98,.8,f); c=mix3(c,YE,tub*.55); dot=sstep(.36,.2,a_)*(c_>.4); c=mix3(c,col('33291a'),dot*.35)
    # pale joint at the base of the hand
    c=mix3(c,col('d8a262'),np.exp(-((P[:,2]-CW[2])/.0007)**2)*.55); c=mix3(c,col('cf8a4c'),np.exp(-(np.linalg.norm(P-CE-[0,0,-.0002],axis=1)/.0024)**2)*.35); c*=(1+.10*n2)[:,None]; x.h=tub*.00016-dot*.00005+n2*.00003; return c
def limbs():
    p=loft_part('limbs',SK,None,density=1.05)
    for i in range(4):
        b,k,t=LB[i],LK[i],LT[i]; m=b+(k-b)*.45+[0,.0012,0]; l1=k+(t-k)*.30+[.0014,-.0006,0]; l2=k+(t-k)*.68+[.0008,0,0]
        c=[[*(b-(k-b)*.12),.0013,.0015],[*m,.0012,.0015],[*(k-(k-b)*.04),.0012,.0013],[*l1,.0010,.0011],[*l2,.0007,.0008],[*t,.00015,.00015]]; tk=ctrl_t(norm_ctrl(c))[2]
        tube(p,c,[(0,f'leg{i+1}aR'),(tk-.03,f'leg{i+1}aR'),(tk+.03,f'leg{i+1}bR'),(1,f'leg{i+1}bR')],rows=[0,tk*.5,tk-.05,tk+.04,tk+.3*(1-tk),tk+.65*(1-tk),1],rings=(7,4),segs=(5,3),isl=0,aid=0,taper=False)
    c=[[*(AN[0]+[0,0,.003]),.0011,.0011],[*(AN[0]+(AN[1]-AN[0])*.18),.0008,.0008],[*(AN[0]+(AN[1]-AN[0])*.36),.0004,.0004],[*AN[1],.00034,.00034],[*AN[2],.00026,.00026],[*AN[3],.00010,.00010]]; ta=ctrl_t(norm_ctrl(c))
    tube(p,c,[(0,'body'),(.05,'ant1R'),(ta[3]-.08,'ant1R'),(ta[3]+.08,'ant2R'),(ta[4]-.08,'ant2R'),(ta[4]+.10,'ant3R'),(1,'ant3R')],rows=[0,.06,.12,.3,.45,.6,.75,.88,1],rings=(9,4),segs=(4,3),isl=1,aid=1,taper=False)
    for j,(dx,dy) in enumerate(((.0030,.0030),(.0062,.0008))): tube(p,[[.0020,.0186,-.0385,.0005],[.0020+dx*.5,.0186+dy*.7,-.0440,.0003],[.0020+dx,.0186+dy,-.0510,.0001]],'body',rings=(4,2) if j==0 else (4,0),segs=(3,3),isl=2,aid=2,taper=False)
    feather(p,[.0046,.0165,-.0370],V3(.32,.10,-1),V3(.1,1,.1),.0085,.0034,'body',segs=(2,0),isl=3,aid=3,rootw=.7)
    tube(p,[[.0040,.0188,-.0352,.0011],[.0052,.0196,-.0366,.0012]],'eyestalkR',rings=(2,0),segs=(6,4),isl=4,aid=4,taper=False)
    def paint(x):
        t,th,k,_=x.A.T;k=np.round(k); n1=fbm(x.P,260,3); c=mix3(np.tile(col('8a7040'),(x.n,1)),col('9a5a30'),np.clip(.4+n1+.4*np.sin(t*9),0,1)); c=mix3(c,col('4d4226'),(k==0)*np.exp(-((np.mod(t*5+.2,1)-.5)/.16)**2)*.6); c=mix3(c,col('d8a05a'),(k==0)*np.exp(-((t-.44)/.035)**2)*.7); c=mix3(c,col('d79a52'),(k==0)*sstep(.8,.97,t)*.7)
        ring=np.sin(t*2*np.pi*70); c=mix3(c,col('7a3a22')*(1+.18*ring)[:,None],(k==1)*.9); c=mix3(c,col('8d5a34'),(k==2)*.7); c=mix3(c,col('a9854c'),(k>=3)*.5); return c
    p.paint=paint; return p
def fan():
    p=loft_part('fan',SK,None,density=1.05)
    def blade(root,ang,L,W,b,aid,y,dy=-.10):
        d=V3(np.sin(np.radians(ang)),dy,np.cos(np.radians(ang))); feather(p,root,d,V3(.12*np.sign(ang),1,.1),L,W,b,segs=(4,2) if aid else (4,2),isl=aid,aid=aid,bend=.22,camber=.16,profile=lambda s:np.interp(s,[0,.15,.6,.85,1],[.42,.62,1.,.92,.50]))
    blade([.0026,.0122,.0338],20,.0125,.0066,'fanR',1,0);blade([.0036,.0117,.0332],46,.0125,.0068,'fanR',2,0)
    def paint(x):
        s,a,k,_=x.A.T; n1=fbm(x.P,300,3); c=mix3(np.tile(col('7d6438'),(x.n,1)),RU,np.clip(.3+.6*s+n1,0,1)); mid=np.exp(-(a/.07)**2); c=mix3(c,YE*.8,mid*.35); hair=np.sin(a*70+np.sin(s*9))*sstep(.72,.95,s); c=mix3(c,col('c98a52'),sstep(.78,.98,s)*.6); c*=(1+.12*hair)[:,None]; c=mix3(c,col('3a2c1a'),np.exp(-((s-.74)/.03)**2)*.55); c=mix3(c,c*.7,sstep(.8,1,np.abs(a))*.5); x.h=mid*.00015+hair*.00003; return c
    p.paint=paint
    q=loft_part('telson',SK,None,mirror=False,density=1.05); feather(q,[0,.0128,.0340],V3(0,-.10,1),V3(0,1,.1),.0125,.0072,'ab6',segs=(4,2),isl=0,aid=0,bend=.16,camber=.2,profile=lambda s:np.interp(s,[0,.6,.85,1],[1,.86,.80,.50])); q.paint=paint; return [p,q]
def make(tmp=False):
    b=sdf_part('body',body_sculpt(),SK,.00042,720,150,paint_body,nw=.55,soft=.0008,density=1.,seam_cost=5.,bend=lambda P:ringattr(BS,'abdomen',P,6),bw=.03)
    def cl(sc,nm,t,t1): return sdf_part(nm,sc,SK,.00030,t,t1,paint_claw,half=False,nw=.5,soft=.0006,density=1.1,seam_cost=5.,keep='all')
    cs=cl(claw_sculpt(),'claw',400,84);fs=cl(finger_sculpt(),'finger',90,24)
    for q in(cs,fs): q.mirror=True;q.kind='sdf2'
    h=heron.SK;heron.SK=SK; e=eye_part('eye',V3(.0072,.0206,-.0384),nz(V3(.75,.35,-.55)),.0018,'eyestalkR',eye_paint(col('2b2622'),col('1c1917'),col('141210'),pupil=.6,hs=.17,hl=(.25,-.35)),density=2.2,depth=1.15,rings=(4,2),segs=(8,5));heron.SK=h
    return build('crawfish',[b,cs,fs,limbs(),*fan(),e],SK,512,alpha=False,tmp=tmp)
BS=body_sculpt()
if __name__=='__main__': print(make('tmp' in sys.argv))
