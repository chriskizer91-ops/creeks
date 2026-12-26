import numpy as np
from scipy.interpolate import CubicSpline
P=np.array([(0,24),(1,8),(3,-14),(11,-34),(15,-56),(6,-78),(-12,-94),(-24,-112),(-22,-136),(-4,-152),(15,-166),(21,-188),(10,-210),(-11,-222),(-25,-242),(-24,-268),(-9,-286),(1,-302),(2,-322),(4,-345)],float)
def path(step=0.1):
    t=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
    cx,cz=CubicSpline(t,P[:,0]),CubicSpline(t,P[:,1])
    u=np.linspace(0,t[-1],20000); x,z=cx(u),cz(u)
    s=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(z)))]
    S=np.arange(0,s[-1],step); X=np.interp(S,s,x); Z=np.interp(S,s,z)
    tx=np.gradient(X,step); tz=np.gradient(Z,step); l=np.hypot(tx,tz); tx/=l; tz/=l
    k=np.gradient(np.unwrap(np.arctan2(tz,tx)),step)
    return S,X,Z,tx,tz,k
if __name__=='__main__':
    S,X,Z,tx,tz,k=path()
    print('length',S[-1]); 
    for i in range(0,len(S),100): print(int(S[i]),round(X[i],1),round(Z[i],1),'curve radius',round(1/k[i],1) if abs(k[i])>1e-3 else 'straight')
