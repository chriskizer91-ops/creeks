CFG={}
CFG['sycamore_a']=dict(species='American sycamore',seed=4,bark='sycamore',D=.27,r13=.38,ycrown=4.0,rc=1.89,attract=8500,dk=1.25,light=.30,lean=True,roots=6,kink=.13,stubs=7,scars=4,
  stems=[dict(pts=[(0,0,0),(.35,2.2,.05),(1.35,5,.22),(2.3,8,.05),(3.5,11,.3),(4.0,13.5,.1),(4.6,15.2,.25)],
   limbs=dict(n=11,t0=.38,t1=.95,len=[5.2,5.4,4.2,2.2],el=(20,60),up=.45,sub=4,az0=2.0),
   extra=[dict(y=3.6,az=6,el=17,len=8.6,up=.10,sag=.10,sub=6,s0=.42),dict(y=4.9,az=170,el=28,len=5.0,up=.3,sub=4)])],
  tiles=dict(sycamore_0=.45,sycamore_1=.38,sycamore_2=.17),far='far_sycamore',cards=3900,size=.80,wood0=15800,cards1=1200,cards2=310,droop=.22,hang=-.12)

def st(pts,limbs=None,extra=(),**k): return dict(pts=pts,limbs=limbs,extra=list(extra),**k)
CFG['sycamore_b']=dict(species='American sycamore',seed=12,bark='sycamore',D=.30,r13=.42,ycrown=8.0,rc=2.14,attract=8500,dk=1.25,light=.12,roots=7,kink=.12,stubs=8,scars=6,
  stems=[st([(0,0,0),(.10,4,-.12),(-.12,8,.10),(.15,12,.2),(-.1,16,0),(.2,19.4,.1)],dict(n=14,t0=.42,t1=.96,len=[4.6,5.2,4.4,2.2],el=(22,62),up=.45,sub=4,az0=1.0),[dict(y=7.0,az=200,el=30,len=3.2,up=.3,sub=2)])],
  tiles=dict(sycamore_0=.36,sycamore_1=.44,sycamore_2=.20),far='far_sycamore',cards=3900,size=.84,wood0=15800,droop=.22,hang=-.12)
CFG['pecan_a']=dict(species='Pecan',seed=21,bark='pecan',D=.27,r13=.38,ycrown=4.2,rc=2.07,attract=9500,dk=1.2,light=.25,lean=True,roots=6,kink=.14,stubs=7,scars=4,
  stems=[st([(0,0,0),(.15,2.2,.05),(.45,4.5,-.10),(.9,7.5,.35),(1.0,10.5,.1),(1.5,13.8,.3)],dict(n=10,t0=.34,t1=.95,len=[7.0,6.6,5.0,2.6],el=(26,64),up=.42,sub=5,az0=.6),[dict(y=4.3,az=10,el=30,len=7.6,up=.18,sag=.05,sub=5)])],
  tiles=dict(pecan_0=.58,pecan_1=.31,pecan_2=.11),far='far_pecan',cards=3950,size=.86,wood0=15600,droop=.35,hang=-.30)
CFG['pecan_b']=dict(species='Pecan',seed=27,bark='pecan',D=.23,r13=.215,ycrown=3.4,rc=1.66,attract=6500,dk=1.25,roots=5,kink=.13,stubs=5,scars=3,
  stems=[st([(0,0,0),(-.12,2,.05),(.05,4.5,.2),(.3,7.5,.0),(.2,11.2,.2)],dict(n=11,t0=.30,t1=.96,len=[4.0,4.4,3.2,1.7],el=(30,64),up=.42,sub=4,az0=3.0))],
  tiles=dict(pecan_0=.30,pecan_1=.45,pecan_2=.25),far='far_pecan',cards=3000,size=.68,wood0=11500,wood1=2700,cards1=1000,droop=.35,hang=-.30)
CFG['elm_a']=dict(species='Cedar elm',seed=31,bark='elm',D=.21,r13=.175,ycrown=2.8,rc=1.15,attract=8000,dk=1.25,light=.1,roots=5,kink=.15,stubs=5,scars=3,trop=[0,.08,0],
  stems=[st([(0,0,0),(.08,1.6,-.05),(-.05,3.4,.1),(.15,6.2,.0),(.1,10.6,.15)],dict(n=12,t0=.24,t1=.88,len=[2.7,4.2,4.9,3.4],el=(48,64),up=.02,sub=5,az0=0.4))],
  tiles=dict(elm_0=.56,elm_1=.34,elm_2=.10),far='far_elm',cards=3900,size=.68,wood0=14500,droop=.25,hang=-.15)
CFG['elm_b']=dict(species='Cedar elm',seed=37,bark='elm',D=.18,r13=.155,ycrown=2.0,rc=1.17,attract=6500,dk=1.25,light=.15,roots=5,kink=.24,stubs=6,scars=4,trop=[0,.04,0],
  stems=[st([(0,0,0),(.35,1.2,.1),(.15,2.5,.45),(.65,4.0,.25),(.35,5.8,.5),(.8,7.8,.3)],dict(n=10,t0=.26,t1=.95,len=[3.2,3.2,2.4,1.2],el=(18,58),up=.25,sub=4,az0=1.4),wob=2.)],
  tiles=dict(elm_0=.34,elm_1=.42,elm_2=.24),far='far_elm',cards=3300,size=.66,wood0=12500,wood1=2700,cards1=1100,droop=.25,hang=-.15)
CFG['redoak_a']=dict(species='Shumard red oak',seed=44,bark='pecan',D=.24,r13=.25,ycrown=3.0,rc=1.72,attract=8500,dk=1.25,light=.18,roots=6,kink=.17,stubs=7,scars=4,
  stems=[st([(0,0,0),(-.1,2,.1),(.15,4.2,.05),(.05,7.5,.3),(.4,11.8,.1)],dict(n=13,t0=.24,t1=.96,len=[4.8,5.0,3.6,1.8],el=(12,58),up=.36,sub=4,az0=2.2))],
  tiles=dict(redoak_0=.42,redoak_1=.38,redoak_2=.20),far=['redoak_0','far_redoak','far_redoak'],cards=3900,size=.80,wood0=15500,droop=.15,hang=0.)
CFG['cottonwood_a']=dict(species='Eastern cottonwood',seed=53,bark='pecan',D=.30,r13=.45,ycrown=7.0,rc=2.21,attract=8500,dk=1.25,light=.22,lean=True,roots=6,kink=.13,stubs=9,scars=5,flare=.85,
  stems=[st([(0,0,0),(.2,3.5,.1),(.55,7,-.15),(.75,11,.35),(1.4,15,.1),(1.6,18.6,.4)],dict(n=12,t0=.36,t1=.95,len=[6.2,6.4,4.8,2.4],el=(28,64),up=.42,sub=4,az0=.3),[dict(y=6.4,az=350,el=32,len=6.5,up=.25,sub=5)])],
  tiles=dict(cottonwood_0=.5,cottonwood_1=.5),far='far_cottonwood',cards=3950,size=1.12,wood0=15600,droop=.3,hang=-.2)
CFG['willow_a']=dict(species='Black willow',seed=61,bark='elm',D=.17,r13=.13,ycrown=1.6,rc=1.10,attract=5200,dk=1.3,light=.45,lean=True,roots=5,kink=.15,stubs=4,scars=2,trop=[.05,.0,0],
  stems=[st([(0,0,0),(.55,1.3,.05),(1.35,2.8,.2),(2.0,4.6,.1),(2.7,6.4,.3)],dict(n=10,t0=.30,t1=.95,len=[3.0,3.2,2.4,1.3],el=(24,56),up=-.25,sub=4,az0=.2)),st([(-.05,0,.12),(.05,1.3,.45),(.35,2.9,.95),(.55,4.9,1.3)],dict(n=6,t0=.36,t1=.95,len=[2.2,2.2,1.6,.9],el=(26,56),up=-.25,sub=3,az0=2.2),top=True)],
  tiles=dict(willow_0=.72,willow_1=.28),far='far_willow',cards=2100,size=1.10,cw=.66,wood0=12000,wood1=2700,droop=.10,hang=-1.9,along=.5,roll=1.4,ymin=1.6)
_c=lambda H,n,l,**k:dict(n=n,t0=.07,t1=.97,tp=1.05,len=l,el=(8,56),up=.45,sub=3,s0=.3,**k)
CFG['cedar_a']=dict(species='Eastern red cedar',seed=71,bark='cedar',D=.14,r13=.095,ycrown=.6,rc=.40,attract=8500,dk=1.25,roots=5,kink=.12,stubs=8,scars=1,flare=.6,ymin=.45,flat=.9,
  stems=[st([(0,0,0),(.05,1.5,-.03),(-.03,3.2,.05),(.06,5.75,0)],_c(6,44,[1.55,1.5,1.0,.30]))],tiles=dict(cedar_0=.68,cedar_1=.32),far='far_cedar',cards=5200,size=.80,wood0=9500,wood1=1800,cards1=1470,cards2=330,wood2=180,droop=.10,hang=.35,along=.9,kk=.45)
CFG['cedar_b']=dict(species='Eastern red cedar',seed=77,bark='cedar',D=.10,r13=.050,ycrown=.3,rc=.30,attract=5200,dk=1.25,roots=4,kink=.12,stubs=2,scars=0,flare=.5,ymin=.22,flat=.95,
  stems=[st([(0,0,0),(-.04,.9,.03),(.04,2.0,0),(-.02,3.3,.03)],_c(3.5,32,[.95,.9,.6,.18]))],tiles=dict(cedar_0=.8,cedar_1=.2),far='far_cedar',cards=3000,size=.66,wood0=5000,wood1=1200,cards1=1000,cards2=240,wood2=140,droop=.08,hang=.35,along=.9,kk=.55)
def _multi(ns,H,sp,seed,**k):
    r=__import__('numpy').random.default_rng(seed);o=[]
    for i in range(ns):
        a=i*2.4+r.uniform(-.3,.3);R=sp*r.uniform(.6,1.1)*(0.35 if i==0 else 1);h=H*r.uniform(.78,1.);b=.07 if i else 0
        import math;c,s=math.cos(a),math.sin(a);o.append(st([(b*c,0,b*s),(b*c+R*.35*c,h*.33,b*s+R*.35*s),(R*.75*c,h*.68,R*.75*s),(R*c,h,R*s)],dict(az0=a,**k)))
    return o
CFG['dogwood_a']=dict(species='Roughleaf dogwood',seed=81,bark='elm',D=.10,r13=.022,ycrown=.7,rc=.34,attract=3000,dk=1.3,kink=.13,stubs=1,scars=0,rtip=.0028,ymin=.55,stemtree=True,
  stems=_multi(6,2.75,.95,5,n=6,t0=.32,t1=.95,len=[.9,.9,.7,.4],el=(24,58),up=.4,sub=2),tiles=dict(dogwood_0=.55,dogwood_1=.45),far='dogwood_1',cards=900,size=.55,wood0=5000,wood1=1100,cards1=360,cards2=150,wood2=150,droop=.15,hang=0.)
CFG['possumhaw_a']=dict(species='Possumhaw holly',seed=83,bark='dead',D=.10,r13=.024,ycrown=.7,rc=.34,attract=3400,dk=1.25,kink=.17,stubs=2,scars=0,rtip=.0026,ymin=.6,stemtree=True,
  stems=_multi(5,2.75,.9,9,n=7,t0=.30,t1=.95,len=[.9,.95,.7,.4],el=(20,52),up=.35,sub=3),tiles=dict(possumhaw_0=.85,bare_0=.15),far='possumhaw_0',cards=360,size=.60,wood0=6000,wood1=1300,cards1=230,cards2=120,wood2=170,droop=.06,hang=0.,kk=.25)
CFG['sapling_a']=dict(species='Cedar elm sapling',seed=95,bark='elm',D=.12,r13=.021,ycrown=1.0,rc=.30,attract=900,dk=1.4,kink=.14,stubs=1,scars=0,rtip=.003,ymin=.9,stemtree=True,
  stems=[st([(0,0,0),(.08,1.2,.05),(.02,2.5,.12),(.2,3.8,.05)],dict(n=11,t0=.28,t1=.95,len=[.9,1.0,.75,.35],el=(24,55),up=.3,sub=2,az0=.5))],tiles=dict(elm_1=.6,elm_2=.4),far='elm_2',cards=260,size=.60,wood0=2600,wood1=700,cards1=120,cards2=60,wood2=90,droop=.2,hang=-.1,kk=.3)

for _n,(_h,_t) in dict(sycamore_a=(18,.75),sycamore_b=(22,.75),pecan_a=(17,.7),pecan_b=(13,.65),elm_a=(12,.5),elm_b=(9,.5),redoak_a=(14,.5),cottonwood_a=(21,.65),willow_a=(8,.3),cedar_a=(6,.4),cedar_b=(3.5,.35),dogwood_a=(3,.3),possumhaw_a=(3,.32),sapling_a=(4,.35)).items(): CFG[_n].update(H=_h,top=_t)
