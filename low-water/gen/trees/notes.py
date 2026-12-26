"""adds the reading notes to manifest.json (run last)"""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import json
O=LW+'/assets/trees/';J=json.load(open(O+'manifest.json'));A=json.load(open(O+'atlas.json'))
J['atlas']=dict(colour='leaves.png',normal='leaves_n.png',tiles='atlas.json',fallen_leaves=dict(tile=31,grid=[4,2],order=['sycamore','pecan leaflet','elm','red oak','cottonwood','willow','sycamore brown','red oak brown'],stalk='down'))
J['barks']=[dict(index=i,name=n,colour=f'bark_{n}.png',normal=f'bark_{n}_n.png') for i,n in enumerate(('sycamore','pecan','elm','cedar','dead'))]
J['ext']=['sway 0..255','phase','sky openness','wood: bark index 0..4; leaf: hue shift, 128 = none']
json.dump(J,open(O+'manifest.json','w'),indent=1);print({k:(v['height'],v['crown_radius'],v['crown_centre_xz'],v['lean_deg']) for k,v in J['trees'].items()})
