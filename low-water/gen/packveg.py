import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import numpy as np, glob, os, json, subprocess, sys
A=LW+'/assets/'
def oct_(n):
    n=n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9); l=np.abs(n).sum(1,keepdims=True); p=n[:,:2]/l; m=n[:,2]<0; q=p.copy(); sg=np.where(p>=0,1,-1); q[m]=(1-np.abs(p[m][:,::-1]))*sg[m]; return np.clip(np.round(q*127),-127,127).astype(np.int8)
def pack(setn,files,skin=False):
    raw=b'';J={}
    for name,fl in files.items():
        ds=[np.load(f) for f in fl]; sc=max(float(np.abs(d['pos']).max()) for d in ds)*1.0001; uvs=[max(1.,float(d['uv'][:,k].max())) for k in(0,1) for d in ds]; us=max(uvs[:len(ds)]); vs=max(uvs[len(ds):]); J[name]=dict(sc=sc,uv=[us,vs],l=[])
        for d in ds:
            n=len(d['pos']); st=24 if skin else 16; dt=[('p','<i2',3),('o','i1',2),('u','<u2',2),('e','u1',4)]+([('j','u1',4),('w','u1',4)] if skin else [])
            r=np.zeros(n,dtype=dt); r['p']=np.round(d['pos']/sc*32767); r['o']=oct_(d['nrm']); uv=np.clip(d['uv']/[us,vs],0,1); r['u']=np.round(uv*65535); r['e']=d['ext'] if 'ext' in d else 0
            if skin and 'joint' in d: r['j']=d['joint']; r['w']=d['weight']
            b=r.tobytes(); i=d['idx'].astype('<u4').tobytes(); J[name]['l'].append(dict(n=n,st=st,v=len(raw),i=len(raw)+len(b),m=d['idx'].size)); raw+=b+i
    open(f'/tmp/w/{setn}.raw','wb').write(raw); json.dump(J,open(f'/tmp/w/{setn}.json','w')); subprocess.run(['node','packveg.mjs',setn],check=True,cwd=LW+'/gen')
def lods(d,base): return [f for k in range(3) if os.path.exists(f:=f'{A}{d}/{base}_lod{k}.npz')]
if __name__=='__main__':
    w=sys.argv[1:] or ['trees','plants']
    if 'trees' in w:
        names=sorted({os.path.basename(f)[:-9] for f in glob.glob(A+'trees/*_lod0.npz')}); pack('trees',{n:lods('trees',n) for n in names})
    if 'plants' in w:
        names=sorted({os.path.basename(f)[:-9] for f in glob.glob(A+'plants/*_lod0.npz')}); pack('plants',{n:lods('plants',n) for n in names})
    from PIL import Image
    P=A+'pack/'
    for d,s in(('trees','leaves'),('plants','plants')):
        if d in w and os.path.exists(f'{A}{d}/{s}.png'):
            Image.open(f'{A}{d}/{s}.png').convert('RGBA').save(P+s+'.webp',quality=86,method=5,exact=True,alpha_quality=80); Image.open(f'{A}{d}/{s}_n.png').convert('RGB').save(P+s+'_n.webp',quality=82,method=5)
    if 'trees' in w:
        for n in('sycamore','pecan','elm','cedar','dead'):
            if os.path.exists(f'{A}trees/bark_{n}.png'): Image.open(f'{A}trees/bark_{n}.png').convert('RGB').save(P+f'bark_{n}.webp',quality=82,method=5); Image.open(f'{A}trees/bark_{n}_n.png').convert('RGB').save(P+f'bark_{n}_n.webp',quality=80,method=5)
