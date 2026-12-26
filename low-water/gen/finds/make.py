"""make.py id [id..] : build finished pieces.   make.py -p id : quick preview of the sculpt"""
import sys
from fkbake import *
R={}
def reg(id,src,lo,hi,views=((0,0),(35,30),(180,-5),(90,0)),**k): R[id]=(src,lo,hi,views,k)
top_side=lab_dirs([[0,0,1],[0,0,-1]])
reg('ptychodus','ptychodus.c',(-1.85,-1.5,-1.45),(1.85,1.5,1.0),views=((0,0),(30,35),(180,-10),(0,-80)),cage=.16,label=lambda V,F:np.where(V[F].mean(1)[:,2]>-.30,0,1),scale=lambda c,n:1.12 if n[2]>0 else .8,n=280,tri0=6000)
exec(open(HERE+'/pieces.py').read()) if os.path.exists(HERE+'/pieces.py') else None
if __name__=='__main__':
    a=sys.argv[1:];pv=a and a[0]=='-p';a=a[1:] if pv else a
    for id in (a or list(R)):
        src,lo,hi,views,k=R[id];s=Sculpt(src,lo,hi)
        if pv: t=time.time();sheet(s,id,views=views,W=360,H=360,aon=110);print(id,f'{time.time()-t:.0f}s')
        else: build(s,id,**k)
