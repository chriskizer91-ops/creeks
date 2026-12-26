"""Draws a small picture of every near plant straight into its atlas tile (for the far level). Software drawing in numpy/cv2: no light, just the plant's own colours."""
import numpy as np, json, cv2, sys
sys.argv = ['x']; import plants as P
S = 2048; A = P.OUT; C = cv2.imread('/tmp/plants/base_c.png', -1).astype(np.float32)/255; NN = cv2.imread('/tmp/plants/base_n.png', -1).astype(np.float32)/255; C0 = C.copy(); N0 = NN.copy(); SS = 6
lin = lambda c: c**2.2
import subprocess, ctypes, os
SRC = r'''
#include <math.h>
#include <string.h>
// z-buffered triangles with a texture cut-out; writes linear colour, light-through, normal, coverage
void draw(int nt,const float*xy,const float*z,const float*uv,const float*nr,const float*hue,const int*id,const float*tx,const float*tn,int S,int W,int H,float*zb,float*out){
 for(int t=0;t<nt;t++){int a=id[t*3],b=id[t*3+1],c=id[t*3+2];float x0=xy[a*2],y0=xy[a*2+1],x1=xy[b*2],y1=xy[b*2+1],x2=xy[c*2],y2=xy[c*2+1];float d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(d)<1e-7)continue;
 int mx=(int)floorf(fminf(x0,fminf(x1,x2))),Mx=(int)ceilf(fmaxf(x0,fmaxf(x1,x2))),my=(int)floorf(fminf(y0,fminf(y1,y2))),My=(int)ceilf(fmaxf(y0,fmaxf(y1,y2)));if(mx<0)mx=0;if(my<0)my=0;if(Mx>=W)Mx=W-1;if(My>=H)My=H-1;
 for(int y=my;y<=My;y++)for(int x=mx;x<=Mx;x++){float px=x+.5f,py=y+.5f;float w1=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/d,w2=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/d,w0=1-w1-w2;if(w0<0||w1<0||w2<0)continue;
 float Z=w0*z[a]+w1*z[b]+w2*z[c];int o=y*W+x;if(Z<=zb[o])continue;float u=(w0*uv[a*2]+w1*uv[b*2]+w2*uv[c*2])*S,v=(w0*uv[a*2+1]+w1*uv[b*2+1]+w2*uv[c*2+1])*S;int iu=(int)u,iv=(int)v;if(iu<0)iu=0;if(iv<0)iv=0;if(iu>=S)iu=S-1;if(iv>=S)iv=S-1;const float*q=tx+(iv*S+iu)*4;if(q[3]<.42f)continue;zb[o]=Z;float*r=out+o*8;float h=w0*hue[a]+w1*hue[b]+w2*hue[c];
 r[0]=q[0]*h;r[1]=q[1]*h;r[2]=q[2]*h;r[3]=1;r[4]=tn[(iv*S+iu)*4];for(int k=0;k<3;k++)r[5+k]=w0*nr[a*3+k]+w1*nr[b*3+k]+w2*nr[c*3+k];}}}
'''
open('/tmp/plants/ras.c', 'w').write(SRC); subprocess.check_call(['gcc', '-O3', '-ffast-math', '-shared', '-fPIC', '-o', '/tmp/plants/ras.so', '/tmp/plants/ras.c', '-lm']); lib = ctypes.CDLL('/tmp/plants/ras.so'); f = lambda a: a.ctypes.data_as(ctypes.c_void_p)
TX = np.ascontiguousarray(np.dstack([lin(C0[..., :3]), C0[..., 3]]).astype(np.float32)); TN = np.ascontiguousarray(np.dstack([N0, N0[..., :1]]).astype(np.float32)); info = {}
for key in P.LAY:
    if not key.startswith('im_'): continue
    name = key[3:]; x, y, w, h = P.LAY[key]; top = name.startswith(('litter', 'ivy')); g = np.load(A+name+'_lod0.npz'); p, n, t, e, i = g['pos'], g['nrm'], g['uv'], g['ext'], g['idx'].astype(np.int32)
    q = np.stack([p[:, 0], p[:, 2], p[:, 1]], 1) if top else np.stack([p[:, 0], -p[:, 1], p[:, 2]], 1); lo, hi = np.percentile(q[:, :2], 0.0, 0), np.percentile(q[:, :2], 100, 0)
    if not top and P.PL[name][1].get('op'): hi[1] = 0; m = max(-lo[0], hi[0]); lo[0], hi[0] = -m, m  # stands on the ground, stem line in the middle
    pad = 3; k = min((w-2*pad)/(hi[0]-lo[0]), (h-2*pad)/(hi[1]-lo[1])); kx = (w-2*pad)/(hi[0]-lo[0]); ky = (h-2*pad)/(hi[1]-lo[1])  # fill the tile; the cards undo the stretch
    ox = lo[0]-pad/kx; oy = lo[1]-pad/ky; W, H = w*SS, h*SS; acc = np.zeros((H, W, 8), np.float32); zb = np.full((H, W), -1e9, np.float32)
    xy = np.stack([(q[:, 0]-ox)*kx*SS, (q[:, 1]-oy)*ky*SS], 1).astype(np.float32); hv = ((1+(e[:, 3]/255.-.5)*.7)*(.80+.20*np.clip(e[:, 2]/255., 0, 1))).astype(np.float32); sh = np.clip(e[:, 2]/255., 0, 1)
    lib.draw(len(i), f(np.ascontiguousarray(xy)), f(np.ascontiguousarray(q[:, 2].astype(np.float32))), f(np.ascontiguousarray(t)), f(np.ascontiguousarray(n)), f(hv), f(np.ascontiguousarray(i)), f(TX), f(TN), S, W, H, f(zb), f(acc))
    b = acc.reshape(h, SS, w, SS, 8).mean((1, 3)); a = b[..., 3]; col = b[..., :3]/np.maximum(a, 1e-4)[..., None]; th = b[..., 4]/np.maximum(a, 1e-4)
    # thin blades would vanish with a hard cut: push coverage so the drawn area above the cut equals the real area
    want = a.mean(); lo_, hi_ = 1., 3.
    for _ in range(20):
        m = (lo_+hi_)/2
        if (np.clip(a*m, 0, 1) > .42).mean() < want*1.02: lo_ = m
        else: hi_ = m
    al = np.clip(a*m, 0, 1); al[al < .12] = 0; al[:1] = 0; al[:, :1] = 0; al[:, -1:] = 0
    from scipy.ndimage import distance_transform_edt
    ix = distance_transform_edt(a < .06, return_distances=False, return_indices=True); col = col[ix[0], ix[1]]; th = th[ix[0], ix[1]]
    PAD = 4; cc = np.pad(col, ((PAD, PAD), (PAD, PAD), (0, 0)), 'edge'); tt = np.pad(th, PAD, 'edge')
    C[y-PAD:y+h+PAD, x-PAD:x+w+PAD, :3] = np.clip(cc, 0, 1)**(1/2.2); C[y-PAD:y+h+PAD, x-PAD:x+w+PAD, 3] = 0; C[y:y+h, x:x+w, 3] = al
    NN[y-PAD:y+h+PAD, x-PAD:x+w+PAD, 0] = tt; NN[y-PAD:y+h+PAD, x-PAD:x+w+PAD, 1:] = .5
    x0, x1 = ox, ox+w/kx; y0, y1 = oy, oy+h/ky; info[name] = dict(view='top', rect=[x0, x1, y0, y1], h=float(np.percentile(p[:, 1], 70))) if top else dict(view='front', rect=[x0, x1, -y1, -y0]); info[name]['rect'] = [float(v) for v in info[name]['rect']]; info[name]['gain'] = round(m, 2)
json.dump(info, open('/tmp/plants/imp.json', 'w')); print({k: v['gain'] for k, v in info.items()})
cv2.imwrite(A+'plants.png', np.round(C*255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9]); cv2.imwrite(A+'plants_n.png', np.round(NN*255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9])
