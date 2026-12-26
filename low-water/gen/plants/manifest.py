import json, sys, os, numpy as np
sys.argv = ['x']; import plants as P
c = json.load(open('/tmp/plants/counts.json')); out = dict(
 about='Plants below head height, late October, North Texas creek. Metres, Y up, origin at ground level (hanging plants: where they are rooted, wall at z=0, facing +Z).',
 atlas=dict(colour='plants.png', extra='plants_n.png', size=2048, alpha_cut=.42, note='colour is sRGB with the cut-out in alpha. extra: R,G = tangent bump (+X right, +Y up the picture), B = light passing through (1 = thin leaf, 0 = wood). Bumps: z = sqrt(1-x*x-y*y).'),
 ext=['sway 0 root .. 255 tip', 'random phase per stem', 'sky openness 255 = open', 'hue shift per blade, 128 = none (suggested: hue +-0.35 rad at the ends, brightness +-35%)'],
 drawing=['Draw both sides. Do NOT flip the vertex normals on back faces: they lean upward on purpose so clumps shade softly. Triangles wind so the front face agrees with the vertex normal.', 'Light through leaves: when the sun is behind the face you see, add pow(colour,.8)*(1.12,1.05,.55)*sun*B*0.75*max(0,-dot(face normal toward eye, sun)). This is what makes them glow.', 'Discard alpha below .42 (or alpha to coverage). Keep mipmaps on, anisotropy 4 or more.', 'Sky light: multiply by .18+.82*open*open.'],
 lod='lod0 within about 5 m, lod1 to about 14 m, lod2 beyond. lod2 are cards showing a small picture (im_ tiles) of the same plant.',
 plants={}, tiles={k: dict(x=v[0], y=v[1], w=v[2], h=v[3]) for k, v in P.LAY.items()})
for n, k in c.items():
    z = np.load(P.OUT+n+'_lod0.npz')['pos']; m = P.PL[n][1]; q = dict(files=['%s_lod%d.npz' % (n, i) for i in range(3)], triangles=k['tris'], vertices=k['verts'], height=round(float(z[:, 1].max()), 3), radius=round(float(np.percentile(np.hypot(z[:, 0], z[:, 2]), 98)), 3), box_min=k['size'][0], box_max=k['size'][1], grows=m['grow'], spacing=m['space'])
    if m.get('hang'): q['hangs_down'] = round(-float(z[:, 1].min()), 2); q['wall'] = 'wall at z=0, plant toward +Z'
    out['plants'][n] = q
json.dump(out, open(P.OUT+'manifest.json', 'w'), indent=1)
