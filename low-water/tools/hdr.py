import numpy as np,sys
def load(p):
    b=open(p,'rb').read();i=b.index(b'\n\n')+2;j=b.index(b'\n',i);_,h,_,w=b[i:j].split();h,w=int(h),int(w);d=np.frombuffer(b,np.uint8,offset=j+1);o=np.zeros((h,w,4),np.uint8);k=0
    for y in range(h):
        assert d[k]==2 and d[k+1]==2;k+=4
        for c in range(4):
            x=0
            while x<w:
                n=int(d[k]);k+=1
                if n>128:o[y,x:x+n-128,c]=d[k];k+=1;x+=n-128
                else:o[y,x:x+n,c]=d[k:k+n];k+=n;x+=n
    return o[...,:3].astype(np.float32)*np.ldexp(1.0,o[...,3].astype(int)-136)[...,None].astype(np.float32)
def sun(a):
    l=a.sum(2);y,x=np.unravel_index(l.argmax(),l.shape);h,w=l.shape;return 90-180*(y+.5)/h,360*(x+.5)/w
