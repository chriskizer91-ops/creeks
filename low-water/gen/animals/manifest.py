"""writes manifest.json from the finished files"""
import json,os,glob,numpy as np,sys
sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kit import OUT
from PIL import Image
I=dict(
 heron=dict(name='Great blue heron',real='1.15 m tall standing, 1.6 m wingspan',double_sided=True,rough=.9,strides=dict(stalk=.34),notes='alpha cut-outs (feather tips). takeoff ends about 0.76 m up and 1.45 m ahead (see root) in the pose fly starts from; fly keeps its place, move it at about 7 m/s.'),
 sunfish=dict(name='Longear sunfish',real='0.14 m',double_sided=True,rough=.42,notes='no skeleton. ext[0] nose 0 .. tail 255, ext[1] fin flex (0 at the root), ext[2] 255 = breast fins (scull these). Suggested wave: x += 0.012*(e0*e0)*sin(t*9 - e0*4.5); fins x += e1*0.003*sin(t*7 + e0*9).'),
 minnow=dict(name='Silver shiner minnow',real='0.05 m',double_sided=True,rough=.35,notes='same ext as the sunfish; wave amplitude about 0.004, faster (t*16).'),
 turtle=dict(name='Red-eared slider',real='0.22 m shell to outstretched tail',double_sided=False,rough=.62,strides=dict(walk=.05),notes='slide moves the root 0.15 m forward and ends nose-down going under; bask rests the plastron on the ground.'),
 crawfish=dict(name='Creek crawfish',real='0.09 m body',double_sided=True,rough=.5,strides=dict(walk=.03),notes='threat rises and holds: stay on the last frame. flick throws the root 0.15 m BACKWARD (+Z).'),
 frog=dict(name='Southern leopard frog',real='0.07 m nose to vent',double_sided=True,rough=.38,notes='leap carries the root 0.34 m forward (-Z) and lands in the sit pose: add that to the frog position when the clip ends.'),
 damselfly=dict(name='Ebony jewelwing',real='0.05 m body',double_sided=True,rough=.35,notes='no skeleton. ext[0]: 128 = still, above 128 = right wings, below = left; |ext0-128|/127 is 0 at the hinge .. 1 at the tip. ext[1] 255 = hind wings (lag them a little). Hinge line x=0, y=0.0154. Wings are modelled 22 degrees up; perched rest = rotate each side a further ~60 degrees up about the hinge (wings closed over the back); flight = +-45 degrees at 10-15 Hz.'),
 strider=dict(name='Water strider',real='0.015 m body, legs span 0.05 m',double_sided=False,rough=.6,notes='no skeleton. y=0 is the water surface. ext[0] 0 body, 85 front, 170 middle (rowing) , 255 hind legs; ext[1] 0 hip .. 255 foot; ext[2] 255 = right side.'),
 kingfisher=dict(name='Belted kingfisher (female)',real='0.30 m',double_sided=True,rough=.88,notes='origin is where the feet grip: the tail hangs a little below y=0, so put her on a branch, root or snag, not on flat ground. dive_ready holds its last frame. fly at about 9 m/s.'),
 deer=dict(name='White-tailed doe',real='0.95 m at the shoulder',double_sided=False,rough=.85,notes='drink reaches y=0 about 0.5 m ahead of the origin. alert holds its last frame. bound stays in place: move at the given speed.'))
SP=dict(deer=dict(bound=5.0*.72))
def main():
    m=dict(units='metres, Y up, facing -Z, +X = the animal\'s right',normal_maps='R,G tangent normal (OpenGL, +Y up the picture), B = ambient occlusion: rebuild z = sqrt(1-x*x-y*y). In three.js with top-left uv use normalScale (1,-1).',skinning='rest rotation of every bone is identity; the skin is bound to the bone positions in the rig file. Birds, frog and doe are bound in a working pose (wings spread), so always play a clip.',animals={})
    for k,i in I.items():
        if not os.path.exists(f'{OUT}/{k}_lod0.npz'): print('missing',k);continue
        d=dict(name=i['name'],real_size=i['real'],files=[],double_sided=i['double_sided'],roughness=i['rough']); im=Image.open(f'{OUT}/{k}.png');d['texture']=im.size[0];d['alpha_cutout']=im.mode=='RGBA'
        for l in(0,1):
            z=np.load(f'{OUT}/{k}_lod{l}.npz');d[f'lod{l}']=dict(tris=int(len(z['idx'])),verts=int(len(z['pos'])));
            if l==0:d['bind_bounds']=[np.round(z['pos'].min(0),4).tolist(),np.round(z['pos'].max(0),4).tolist()]
        r=f'{OUT}/{k}_rig.json'
        if os.path.exists(r):
            R=json.load(open(r));d['bones']=len(R['bones']);d['clips']={}
            for n,c in R['clips'].items():
                F=len(c['rot']);s=F/c['fps'] if c['loop'] else (F-1)/c['fps'];q=dict(seconds=round(s,3),fps=c['fps'],frames=F,loop=c['loop']); st=i.get('strides',{}).get(n) or SP.get(k,{}).get(n)
                if st:q['speed_m_s']=round(st/s,4)
                rt=np.array(c['root']); mv=rt[-1]-rt[0]
                if not c['loop'] and np.abs(mv).max()>.02:q['root_travel']=np.round(mv,3).tolist()
                d['clips'][n]=q
        d['notes']=i['notes'];d['files']=sorted(os.path.basename(f) for f in glob.glob(f'{OUT}/{k}_*')+[f'{OUT}/{k}.png'] if os.path.basename(f).split('_')[0].split('.')[0]==k);m['animals'][k]=d
    json.dump(m,open(OUT+'/manifest.json','w'),indent=1);return m
if __name__=='__main__':
    m=main()
    for k,d in m['animals'].items():print(k,d['lod0'],d['lod1'],{n:(c['seconds'],c.get('speed_m_s'),c.get('root_travel')) for n,c in d.get('clips',{}).items()})
