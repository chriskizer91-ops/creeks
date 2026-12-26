import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# Finds: shapes, big pictures for the hand, one small shared sheet for the ones lying in the gravel
import json,os,numpy as np,sys
from PIL import Image
from packveg import pack,A
M=json.load(open(A+'finds/manifest.json'))['pieces']; I=json.load(open(A+'finds/finds.json')); P=A+'pack/'
ids=[i for i in I if i!='libonectes' and os.path.exists(f'{A}finds/{i}_lod1.npz') and os.path.exists(f'{A}finds/{i}_n.png') and i in M]
os.chdir(LW+'/gen'); pack('finds',{i:[f'{A}finds/{i}_lod0.npz',f'{A}finds/{i}_lod1.npz'] for i in ids})
US=[('grew 5 metres long','grew 16 feet long'),('about 8 metres long','about 26 feet long'),('about 5 metres long','about 16 feet long'),('metres','feet'),('coloured','colored'),('colour','color'),('favourite','favorite'),('this autumn','this fall'),('In the 1930s a farmer found one near Cedar Hill, and it is','In the 1930s one was found on a farm near Cedar Hill, and it is')]
for v in I.values():
    for a,b in US:
        for k in('about','age'): v[k]=v[k].replace(a,b)
assert I['cretoxyrhina']['about'].count('26 feet') and I['xiphactinus']['about'].count('16 feet')
T=256; at=Image.new('RGBA',(6*T,5*T)); an=Image.new('RGB',(6*T,5*T),(128,128,200)); info={}
for q,i in enumerate(ids):
    c=np.array(Image.open(f'{A}finds/{i}.png').convert('RGBA')).astype(np.float32); m=np.array(Image.open(f'{A}finds/{i}_n.png').convert('RGBA')).astype(np.float32); cut=bool(M[i].get('cutout'))
    if not cut: c[...,3]=255
    ao=m[...,2:3]/255; c[...,:3]*=(.55+.45*ao); n=np.dstack([m[...,0],m[...,1],m[...,3]]).astype(np.uint8); C=Image.fromarray(np.clip(c,0,255).astype(np.uint8),'RGBA'); N=Image.fromarray(n)
    (C if cut else C.convert('RGB')).save(f'{P}find_{i}.webp',quality=86,method=5); N.save(f'{P}find_{i}_n.webp',quality=86,method=5)
    x,y=q%6*T,q//6*T; at.paste(C.resize((T,T),Image.BOX),(x,y)); an.paste(N.resize((T,T),Image.BOX),(x,y))
    info[i]=dict(name=I[i]['name'],about=I[i]['about'],age=I[i]['age'],kind=I[i]['kind'],leave=bool(I[i].get('leave') or M[i].get('leave')),size=[round(float(v),4) for v in M[i]['size']],tile=[q%6/6,q//6/5,1/6,1/5],cut=cut)
info['libonectes']=dict(name=I['libonectes']['name'],about=I['libonectes']['about'],age=I['libonectes']['age'])
at.save(P+'findatlas.webp',quality=86,method=5); an.save(P+'findatlas_n.webp',quality=84,method=5); json.dump(info,open(P+'findinfo.json','w')); print(len(ids),ids)
