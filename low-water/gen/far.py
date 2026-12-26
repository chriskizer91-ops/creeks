# The land beyond the banks: coarse, only ever seen past the trees. Also the creek carrying on under the bridge.
import numpy as np, json
Z=np.load('/tmp/w/far.npz'); H,s,n,w0,wb,ny,gx,gz=[Z[k] for k in('H','s','n','w0','wb','ny','gx','gz')]; a=np.abs(n); C=1.25; D,W=H.shape
x,z=np.meshgrid(gx,gz); keep=(a>16.2)|(z>26.2)|(z<-347.2)|(x<-45)|(x>43); keep&=a<62
y=H-np.where((a<19)&(z<26)&(z>-347),.12,0)
dz,dx=np.gradient(H,C); N=np.stack([-dx,np.ones_like(H),-dz],-1); N/=np.linalg.norm(N,axis=-1,keepdims=True)
q=keep[:-1,:-1]&keep[1:,:-1]&keep[:-1,1:]&keep[1:,1:]; j,i=np.nonzero(q); idv=j*W+i; T=np.concatenate([np.stack([idv,idv+W,idv+W+1],1),np.stack([idv,idv+W+1,idv+1],1)]); used,inv=np.unique(T,return_inverse=True); T=inv.reshape(-1,3).astype(np.uint32)
sm=lambda p,q,v:np.clip((v-p)/(q-p),0,1); up=sm(0,1.5,a-(w0+wb+.8)); steep=np.maximum(sm(.92,.72,ny),sm(w0*0+.2,1.2,a-w0-.6)*(1-up)); M=np.zeros((D,W,8),np.uint8); M[...,0]=255*(1-up)*(1-steep); M[...,4]=255*steep; M[...,5]=165; hw=np.clip(y-.32,-4,4) if True else 0; hw=np.where(z>20,y-.33,3.); e=np.sign(hw)*np.sqrt(np.abs(hw)/4); M[...,6]=np.clip(e*127+128,0,255); M[...,7]=128
P=np.stack([x,y,z],-1).reshape(-1,3)[used].astype(np.float32); P.tofile('/tmp/w/far.pos'); N.reshape(-1,3)[used].astype(np.float32).tofile('/tmp/w/far.nrm'); T.tofile('/tmp/w/far.idx'); M.reshape(-1,8)[used].tofile('/tmp/w/far.aux')
(600+15*(2*np.floor((P[:,2]+405)/85)+(P[:,0]>0))+.5).astype(np.float32).tofile('/tmp/w/far.s'); print('far',len(P),len(T))
np.savez('/tmp/w/farw.npz',x=x,z=z,H=H,a=a,w0=w0)
