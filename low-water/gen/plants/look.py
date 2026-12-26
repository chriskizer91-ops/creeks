"""Test pictures (Blender Cycles): python3 look.py scene.json out.jpg W H spp"""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import bpy, numpy as np, json, sys, math, os
from mathutils import Vector
sc_ = json.load(open(sys.argv[1])); out = sys.argv[2]; W, H, SPP = map(int, sys.argv[3:6]); A = LW+'/assets/plants/'
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
X = lambda p: (p[0], -p[2], p[1])
tc = sc_.get('tex', A+'plants.png'); tn = tc.replace('.png', '_n.png') if 'base' not in tc else '/tmp/plants/base_n.png'
def mat():
    m = bpy.data.materials.new('leaf'); m.use_nodes = True; N = m.node_tree; n = N.nodes; n.clear(); L = N.links.new
    ic = n.new('ShaderNodeTexImage'); ic.image = bpy.data.images.load(tc); ii = n.new('ShaderNodeTexImage'); ii.image = bpy.data.images.load(tn); ii.image.colorspace_settings.name = 'Non-Color'; ic.image.alpha_mode = 'CHANNEL_PACKED'
    ex = n.new('ShaderNodeAttribute'); ex.attribute_name = 'ext'; sx = n.new('ShaderNodeSeparateColor'); L(ex.outputs['Color'], sx.inputs[0]); hs = n.new('ShaderNodeHueSaturation')
    def mth(op, a, b, c=None):
        q = n.new('ShaderNodeMath'); q.operation = op
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: L(v, q.inputs[i])
        return q.outputs[0]
    L(ic.outputs[0], hs.inputs['Color']); L(mth('MULTIPLY_ADD', sx.outputs[0], .12, .44), hs.inputs['Hue']); L(mth('MULTIPLY_ADD', sx.outputs[0], .5, .75), hs.inputs['Value'])
    sn = n.new('ShaderNodeSeparateColor'); L(ii.outputs[0], sn.inputs[0]); cn = n.new('ShaderNodeCombineColor'); L(sn.outputs[0], cn.inputs[0]); L(sn.outputs[1], cn.inputs[1]); cn.inputs[2].default_value = .93
    nm = n.new('ShaderNodeNormalMap'); nm.uv_map = 'uv'; L(cn.outputs[0], nm.inputs['Color'])
    d = n.new('ShaderNodeBsdfDiffuse'); t = n.new('ShaderNodeBsdfTranslucent'); g = n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .45; g.inputs['Color'].default_value = (.9, .95, 1, 1)
    gm = n.new('ShaderNodeGamma'); gm.inputs[1].default_value = .8; tint = n.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs[0].default_value = 1; tint.inputs[7].default_value = (1.15, 1.05, .62, 1)
    L(hs.outputs[0], gm.inputs[0]); L(gm.outputs[0], tint.inputs[6]); L(hs.outputs[0], d.inputs[0]); L(tint.outputs[2], t.inputs[0]); L(nm.outputs[0], d.inputs['Normal']); L(nm.outputs[0], g.inputs['Normal'])
    m1 = n.new('ShaderNodeMixShader'); L(mth('MULTIPLY', sn.outputs[2], .5), m1.inputs[0]); L(d.outputs[0], m1.inputs[1]); L(t.outputs[0], m1.inputs[2]); m2 = n.new('ShaderNodeMixShader'); m2.inputs[0].default_value = .035; L(m1.outputs[0], m2.inputs[1]); L(g.outputs[0], m2.inputs[2])
    tr = n.new('ShaderNodeBsdfTransparent'); m3 = n.new('ShaderNodeMixShader'); L(mth('GREATER_THAN', ic.outputs[1], .45), m3.inputs[0]); L(tr.outputs[0], m3.inputs[1]); L(m2.outputs[0], m3.inputs[2]); o = n.new('ShaderNodeOutputMaterial'); L(m3.outputs[0], o.inputs[0]); return m
LM = mat(); cache = {}
def mesh(name, lod):
    k = (name, lod)
    if k in cache: return cache[k]
    z = np.load(A+'%s_lod%d.npz' % (name, lod)); p, nr, t, e, f = z['pos'], z['nrm'], z['uv'], z['ext'], z['idx'].astype(np.int32); me = bpy.data.meshes.new(name); me.from_pydata([X(q) for q in p.tolist()], [], f.tolist()); u = me.uv_layers.new(name='uv'); t2 = t[f.ravel()].copy(); t2[:, 1] = 1-t2[:, 1]; u.data.foreach_set('uv', t2.ravel())
    a = me.attributes.new('ext', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[e[:, 3], e[:, 0], e[:, 2], e[:, 1]].astype(np.float32).ravel()/255); me.shade_smooth(); me.normals_split_custom_set_from_vertices([X(q) for q in nr.tolist()]); me.materials.append(LM); cache[k] = me; return me
for i in sc_['items']:
    ob = bpy.data.objects.new('i', mesh(i['n'], i.get('lod', 0))); ob.location = X(i['p']); ob.rotation_euler = (0, 0, i.get('ry', 0)); s = i.get('s', 1); ob.scale = (s, s, s); S.collection.objects.link(ob)
def ground(m, dark, light, scale):
    m.use_nodes = True; n = m.node_tree.nodes; L = m.node_tree.links.new; b = n['Principled BSDF']; b.inputs['Roughness'].default_value = .95; q = n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = scale; q.inputs['Detail'].default_value = 9; c = n.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color = (*dark, 1); c.color_ramp.elements[1].color = (*light, 1); c.color_ramp.elements[0].position = .35; c.color_ramp.elements[1].position = .68; co = n.new('ShaderNodeTexCoord'); L(co.outputs['Object'], q.inputs['Vector']); L(q.outputs[0], c.inputs[0]); L(c.outputs[0], b.inputs['Base Color']); bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .6; bp.inputs['Distance'].default_value = .02; L(q.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal']); return m
dirt = ground(bpy.data.materials.new('dirt'), (.045, .028, .017), (.17, .115, .07), 14); chalk = ground(bpy.data.materials.new('chalk'), (.33, .27, .19), (.62, .55, .43), 6)
if 'ground' in sc_:
    g = sc_['ground']; me = bpy.data.meshes.new('g'); me.from_pydata([X(p) for p in g['v']], [], g['f']); me.shade_smooth(); me.materials.append(dirt); S.collection.objects.link(bpy.data.objects.new('g', me))
for st in sc_.get('stones', []):
    import bmesh; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=9, use_grid_fill=True); rr = np.random.default_rng(int(st['seed'])); k = rr.uniform(1, 4, (4, 3)); ph = rr.uniform(0, 6, 4)
    for v in bm.verts:
        c = v.co; q = np.array(c); q = q/ (np.sum(np.abs(q)**5)**.2); w = 1+.07*sum(math.sin(float(np.dot(k[j], q))*1.6+ph[j]) for j in range(4)); v.co = Vector(q*w)
    me = bpy.data.meshes.new('s'); bm.to_mesh(me); me.shade_smooth(); me.materials.append(chalk); ob = bpy.data.objects.new('s', me); ob.location = X(st['p']); ob.scale = (st['r'][0], st['r'][2], st['r'][1]); ob.rotation_euler = (0, 0, st.get('ry', 0)); S.collection.objects.link(ob)
for wl in sc_.get('walls', []):
    me = bpy.data.meshes.new('w'); x0, x1, y0, y1, z = wl; me.from_pydata([X(p) for p in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))], [], [(0, 1, 2, 3)]); me.materials.append(chalk); S.collection.objects.link(bpy.data.objects.new('w', me))
if 'water' in sc_:
    m = bpy.data.materials.new('w'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.05, .05, .03, 1); b.inputs['Roughness'].default_value = .06; b.inputs['Transmission Weight'].default_value = .5; x0, x1, z0, z1, y = sc_['water']; me = bpy.data.meshes.new('w'); me.from_pydata([X(p) for p in ((x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0))], [], [(0, 1, 2, 3)]); me.materials.append(m); S.collection.objects.link(bpy.data.objects.new('w', me))
su = bpy.data.lights.new('sun', 'SUN'); su.energy = sc_.get('sunE', 9.); su.color = (1, .76, .48); su.angle = .02; so = bpy.data.objects.new('sun', su); d = Vector(X(sc_['sun'])); so.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); S.collection.objects.link(so)
wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; n = wd.node_tree.nodes; L = wd.node_tree.links.new; bg = n['Background']; bg.inputs[1].default_value = sc_.get('skyE', 1.1); co = n.new('ShaderNodeTexCoord'); se = n.new('ShaderNodeSeparateXYZ'); cr = n.new('ShaderNodeValToRGB'); L(co.outputs['Generated'], se.inputs[0]); L(se.outputs[2], cr.inputs[0]); L(cr.outputs[0], bg.inputs[0]); e = cr.color_ramp.elements; e[0].color = (.16, .15, .07, 1); e[1].color = (.16, .34, .78, 1); q = e.new(.10); q.color = (.95, .72, .42, 1); q = e.new(.38); q.color = (.36, .55, .88, 1); q = e.new(.02); q.color = (.22, .22, .09, 1)
c = sc_['cam']; cd = bpy.data.cameras.new('c'); cd.clip_start = .02; co = bpy.data.objects.new('c', cd); co.location = X(c['p']); co.rotation_euler = (Vector(X(c['t']))-Vector(X(c['p']))).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(co); S.camera = co; cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(c.get('fov', 50))
if 'ortho' in c: cd.type = 'ORTHO'; cd.ortho_scale = c['ortho']; cd.sensor_fit = 'HORIZONTAL'
if 'dof' in c: cd.dof.use_dof = True; cd.dof.focus_distance = c['dof']; cd.dof.aperture_fstop = 5.6
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = SPP; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .06; S.cycles.max_bounces = 5; S.cycles.diffuse_bounces = 3; S.cycles.transparent_max_bounces = 40; S.cycles.use_denoising = True; S.cycles.sample_clamp_indirect = 3
S.render.resolution_x = W; S.render.resolution_y = H; S.view_settings.view_transform = 'Khronos PBR Neutral'; S.view_settings.exposure = sc_.get('exp', .35); S.render.image_settings.file_format = 'JPEG'; S.render.image_settings.quality = 92; S.render.filepath = out; S.render.threads_mode = 'FIXED'; S.render.threads = 2; bpy.ops.render.render(write_still=True)
