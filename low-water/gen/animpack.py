import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import json,os,glob,numpy as np
from PIL import Image
from packveg import pack,A
os.chdir(LW+'/gen'); P=A+'pack/'; ids=[i for i in('heron','sunfish','minnow','turtle','crawfish','frog','damselfly','strider','kingfisher','deer') if os.path.exists(f'{A}animals/{i}_lod0.npz')]
pack('animals',{i:[f'{A}animals/{i}_lod0.npz',f'{A}animals/{i}_lod1.npz'] for i in ids},skin=True)
rig={}
for i in ids:
    f=f'{A}animals/{i}_rig.json'
    if os.path.exists(f):
        r=json.load(open(f)); 
        for c in r['clips'].values(): c['rot']=[[int(round(v*4096)) for q in fr for v in q] for fr in c['rot']]
        rig[i]=dict(bones=[[b['parent'],*[round(x,4) for x in b['pos']]] for b in r['bones']],clips=r['clips'])
    c=np.array(Image.open(f'{A}animals/{i}.png').convert('RGBA')); m=np.array(Image.open(f'{A}animals/{i}_n.png').convert('RGB')).astype(float); cut=c[...,3].min()<200
    C=Image.fromarray(np.dstack([np.clip(c[...,:3]*(.6+.4*m[...,2:]/255),0,255).astype(np.uint8),c[...,3:]]),'RGBA'); (C if cut else C.convert('RGB')).save(f'{P}a_{i}.webp',quality=85,method=5,exact=True); Image.fromarray(m.astype(np.uint8)).save(f'{P}a_{i}_n.webp',quality=82,method=5)
json.dump(rig,open(P+'rigs.json','w'),separators=(',',':')); 
d=np.load(A+'trees/log_a_wood_lod0.npz')['pos']; print('log',d.min(0).round(2),d.max(0).round(2))
tops={x:round(float(d[(np.abs(d[:,0]-x)<.12)&(np.abs(d[:,2])<.12)][:,1].max(initial=-1)),3) for x in np.arange(1,11,.5)}; print(tops); hi=d[d[:,1].argsort()[::-1][:400]]; print('stubs',hi[(hi[:,0]>2)][:3].round(2))
