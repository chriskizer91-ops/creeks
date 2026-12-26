import numpy as np
from scipy.ndimage import map_coordinates
def vnoise(x,z,scale,seed,oct=4,gain=.5):
    r=np.random.default_rng(seed); o=np.zeros_like(x); a=1.;tot=0
    for k in range(oct):
        g=r.standard_normal((256,256)).astype(np.float32); f=2**k/scale
        o+=a*map_coordinates(g,[(z*f+37.1*k)%256,(x*f+11.7*k)%256],order=3 if k<2 else 1,mode='grid-wrap'); tot+=a*a; a*=gain
    return o/np.sqrt(tot)*.95
