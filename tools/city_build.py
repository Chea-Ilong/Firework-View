# blender -b --factory-startup -P city_build.py -- <out.exr> <night|relief> <percent> <samples> [x0 y0 x1 y1]
# Builds Phnom Penh and renders it from across the river. "night" is the lit city; "relief" is how it answers
# white light from the left (red), above (green) and right (blue), so fireworks can light it live in the browser.
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.dont_write_bytecode = True
import city_parts as P
from city_parts import *
A = sys.argv[sys.argv.index('--')+1:]; OUT, MODE, PCT, SPP = A[0], A[1], float(A[2]), int(A[3]); CROP = [float(v) for v in A[4:8]]
W, HT, DIST, EYE = 240., 56.25, 300., 7.            # frame at the quay: 240 x 56.25 units
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene
if os.environ.get('THREADS'): sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ['THREADS'])

# one material reads colour, light and finish from the faces
m = bpy.data.materials.new('CITY'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear()
def node(t, **k):
    n = N.new(t)
    for a, v in k.items(): setattr(n, a, v)
    return n
col, em, pbr = [node('ShaderNodeAttribute', attribute_name=a) for a in ('col', 'em', 'pbr')]
geo = node('ShaderNodeNewGeometry'); wear = node('ShaderNodeTexNoise'); wear.inputs['Scale'].default_value = .55; wear.inputs['Detail'].default_value = 6
L.new(geo.outputs['Position'], wear.inputs['Vector']); ramp = node('ShaderNodeMapRange'); L.new(wear.outputs[0], ramp.inputs[0])
for i, v in zip((1, 2, 3, 4), (.3, .75, .72, 1.12)): ramp.inputs[i].default_value = v
stain = node('ShaderNodeVectorMath', operation='SCALE'); L.new(col.outputs['Color'], stain.inputs[0]); L.new(ramp.outputs[0], stain.inputs['Scale'])
sep = node('ShaderNodeSeparateXYZ'); L.new(pbr.outputs['Vector'], sep.inputs[0])
bs = node('ShaderNodeBsdfPrincipled'); out = node('ShaderNodeOutputMaterial'); L.new(bs.outputs[0], out.inputs[0])
L.new(sep.outputs[0], bs.inputs['Roughness'])
if MODE == 'night':
    L.new(stain.outputs[0], bs.inputs['Base Color']); L.new(sep.outputs[1], bs.inputs['Metallic']); L.new(em.outputs['Color'], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = 1.
else: bs.inputs['Base Color'].default_value = (.8, .8, .8, 1)
aov = node('ShaderNodeOutputAOV'); aov.aov_name = 'led'; L.new(sep.outputs[2], aov.inputs['Value'])
m.cycles.emission_sampling = 'NONE'

# ---- the city plan. The middle third holds the famous landmarks, so a phone sees them too.
quay(360); palace(0, 27); P.wall(-44, 23, 12.5)
sala(-26.5, 20, 1.); stupa(-34.5, 25, 17); stupa(-40.5, 22, 12.5)
edges, side_r, tip = vattanac(15.5, 58, 52)
tower(-15, 56, 13, 10, 35, WHITE, 'grid', .46, crown='frame', trim=(.35, .6, 1.), name='canadia')
independence(31, 21, 24)
museum(-62, 21); market(58, 27); watphnom(-92, 27); colonial(92, 16, 26, 4)
P.shops(38.2, 0, 14, 1); shops(-46.2, 1, 15, 1); shops(76.0, 1, 15, 3); shops(107, 6, 15, 4); shops(-125, 6, 15, 5); shops(-79, 1, 15.5, 6)
near = [(-50, 48, 12, 9, 26, CONC, 'balcony', None), (-73, 52, 10, 9, 31, (.50, .46, .42, .8, 0), 'punch', 'step'), (-33, 62, 10, 9, 27, (.30, .34, .40, .5, .2), 'fin', 'sign'), (41, 50, 11, 9, 29, (.62, .60, .56, .8, 0), 'punch', None),
        (52, 66, 11, 10, 40, (.28, .32, .38, .4, .3), 'fin', 'slope'), (75, 50, 13, 9, 25, WHITE, 'balcony', None), (86, 60, 10, 10, 37, (.45, .40, .36, .8, 0), 'grid', 'step'), (103, 48, 12, 9, 29, CONC, 'ribbon', 'sign'),
        (-104, 56, 11, 9, 34, (.36, .38, .44, .5, .2), 'fin', 'frame'), (-116, 46, 12, 9, 25, CREAM, 'balcony', None), (118, 58, 11, 10, 34, (.55, .52, .5, .8, 0), 'punch', None)]
for x, y, w, d, h, mat, st, cr in near: tower(x, y, w, d, h, mat, st, u(.34, .5), u(-.12, .12), cr, trim=(1., .55, .2) if R.random() < .2 else None, mast=R.choice((0, 0, 4))); flood(x-w*.35, y-d/2-4, 1, x, y-d/2, h*.6, 260, R.choice((COOL, SOFT)), 1.5, 90)
for i in range(34):                                        # hazier rows behind
    x = -190+i*11.6+u(-3, 3); y = u(95, 170); h = u(20, 40)*(1.25 if R.random() < .15 else .95); 
    if -34 < x < 40: h *= .72
    tower(x, y, u(9, 14), 9, h, tone(CONC, u(.7, 1.1)), R.choice(('punch', 'ribbon', 'grid')), u(.28, .45), u(-.2, .2), R.choice((None, None, 'step', 'slope')), cw=1.35, rh=1.35)
crane(-61, 70, 38, 13, 1); crane(68, 74, 41, 14, -1); crane(-126, 80, 36, 12, 1)
g = B('trees')
for i in range(118):
    x = -178+i*3.02+u(-.9, .9); 
    if abs(x) < 5: continue
    if R.random() < .2: palm(g, x, u(2.6, 4.4), u(4.6, 6.8)); 
    else: tree(g, x, u(3.2, 4.8), u(1.7, 2.5), u(.95, 1.45))
for x in (-20.5, -17.6, 17.8, 21, -47, 46.5, 70, -76, -108, 105): palm(g, x, 10.6, u(6.5, 9))
for _ in range(34): a = u(0, math.tau); k = u(.45, .95); g_x, g_y = -92+math.cos(a)*15*k, 27+math.sin(a)*8.6*k-1; tree(g, g_x, g_y, 6.6*(1-k)+2.4, u(1.2, 1.7))
g.done(); crowd(300, 330); cars(330, 46)
print('faces', sum(len(o.data.polygons) for o in bpy.data.objects))

# ---- light
def lamp(kind, loc, to, power, color, size, spread=180):
    d = bpy.data.lights.new('l', kind); d.energy = power; d.color = color
    if kind == 'AREA': d.shape = 'DISK'; d.size = size; d.spread = math.radians(min(180, spread))
    if kind == 'SUN': d.angle = size
    o = bpy.data.objects.new('l', d); o.location = loc; o.rotation_euler = (Vector(to)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o); return o
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
if MODE == 'night':
    bg.inputs[0].default_value = (.16, .20, .46, 1); bg.inputs[1].default_value = .075
    for x, y, z, a, b, c, p, cl, s, sp in P.LIGHTS: lamp('AREA', (x, y, z), (a, b, c), p*2.1, cl, s, sp)
    lamp('SUN', (-60, 90, 80), (0, 0, 0), .10, (.5, .6, 1.), .05)
else:
    bg.inputs[1].default_value = 0
    for loc, c in (((-210, -70, 120), (1, 0, 0)), ((0, -120, 190), (0, 1, 0)), ((210, -70, 120), (0, 0, 1))): lamp('SUN', loc, (0, 30, 8), 3.2, c, .35)

# ---- camera: level and shifted, so towers stay upright
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); bpy.context.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -DIST, EYE); cam.rotation_euler = (math.pi/2, 0, 0); cd.sensor_width = 36; cd.lens = 36*DIST/W; cd.shift_y = (HT/2-EYE)/W; cd.clip_end = 2000
r = sc.render; r.resolution_x = 4096; r.resolution_y = 960; r.resolution_percentage = int(PCT); r.film_transparent = True
if CROP: r.use_border = True; r.use_crop_to_border = True; r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = CROP
r.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.sample_clamp_indirect = 2; c.sample_clamp_direct = 12
vl = sc.view_layers[0]; vl.use_pass_mist = True; vl.cycles.denoising_store_passes = True; a = vl.aovs.add(); a.name = 'led'; a.type = 'VALUE'
w.mist_settings.start = DIST+25; w.mist_settings.depth = 210; w.mist_settings.falloff = 'LINEAR'
f = r.image_settings
if hasattr(f, 'media_type'): f.media_type = 'MULTI_LAYER_IMAGE'
f.file_format = 'OPEN_EXR_MULTILAYER'; f.color_depth = '16'; r.filepath = OUT
bpy.context.view_layer.update()
def on(p): v = world_to_camera_view(sc, cam, Vector(p)); return [round((v.x-.5)*W*10, 1), round(v.y*HT*10, 1)]
if MODE == 'night' and not CROP: json.dump({'tower': [on(e) for e in edges], 'towerRight': on(side_r)[0], 'tip': on(tip), 'beacons': [on(b) for b in P.BEACONS if abs(on(b)[0]) < 1200], 'road': on((0, 7.6, .5))[1], 'quay': on((0, 0, 1.1))[1]}, open(OUT.replace('.exr', '.json'), 'w'))
bpy.ops.render.render(write_still=True)
