"""Blender: looks straight down on all the 3D leaves and takes three flat pictures (colour, bumps, light passing through)."""
import bpy, numpy as np, sys
S = 2048; SPP = int(sys.argv[1]) if len(sys.argv) > 1 else 12
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
d = np.load('/tmp/plants/tiles.npz'); p, c, t, f = d['p'], d['c'], d['t'], d['f']
me = bpy.data.meshes.new('t'); me.vertices.add(len(p)); me.vertices.foreach_set('co', (p*.01).ravel()); nf = len(f)
me.loops.add(nf*3); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(nf); me.polygons.foreach_set('loop_start', np.arange(nf, dtype=np.int32)*3)
me.update(calc_edges=True); me.shade_smooth()
a = me.attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[c, np.ones(len(c))].astype(np.float32).ravel()); a = me.attributes.new('thk', 'FLOAT', 'POINT'); a.data.foreach_set('value', t)
ob = bpy.data.objects.new('t', me); sc.collection.objects.link(ob); del d, p, c, t, f
m = bpy.data.materials.new('m'); m.use_nodes = True; N = m.node_tree; N.nodes.clear(); em = N.nodes.new('ShaderNodeEmission'); o = N.nodes.new('ShaderNodeOutputMaterial'); N.links.new(em.outputs[0], o.inputs[0]); me.materials.append(m)
ca = N.nodes.new('ShaderNodeAttribute'); ca.attribute_name = 'col'; th = N.nodes.new('ShaderNodeAttribute'); th.attribute_name = 'thk'
g = N.nodes.new('ShaderNodeNewGeometry'); v = N.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = (.5, .5, .5); v.inputs[2].default_value = (.5, .5, .5); N.links.new(g.outputs['Normal'], v.inputs[0])
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = S*.01; cam.clip_end = 100; co = bpy.data.objects.new('c', cam); co.location = (S*.005, S*.005, 20); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP; sc.cycles.use_adaptive_sampling = False; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.cycles.filter_width = 1.3
sc.render.resolution_x = sc.render.resolution_y = S; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.render.use_persistent_data = True; sc.render.dither_intensity = 0
for name, src in (('col', ca.outputs['Color']), ('nrm', v.outputs[0]), ('thk', th.outputs['Fac'])):
    N.links.new(src, em.inputs['Color']); sc.render.filepath = '/tmp/plants/r_%s.png' % name; bpy.ops.render.render(write_still=True)
