"""Simulate, dress and render one noren.
Blender -b -P noren.py -- NAME WORKDIR SCALE SAMPLES   (writes WORKDIR/NAME-raw.png; the drape is cached there)"""
import math, sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector

CLOTH = "322F62"   # what the cloth reads as in mid light: the indigo of the shop's own noren (山本駅前店)

here = Path(__file__).parent
sys.path.insert(0, str(here))
sys.dont_write_bytecode = True
from spec import SPECS

name, work, scale, samples = sys.argv[sys.argv.index("--") + 1:][:4]
work = Path(work)
s = SPECS[name]
W, H, S, n, R = s["W"], s["H"], s["S"], len(s["words"]), s["pole"]
pw, seam, slit = W / n, s["seam"], s["slit"]
rng = np.random.default_rng(s["seed"] + 100)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
to_world = lambda x, y, z: np.stack([(np.asarray(x) - W / 2) * S, -np.asarray(z) * S, -np.asarray(y) * S], -1)  # viewer at -Y


def lin(h, k=1.0):
    return [min(1, k * ((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4) for i in (0, 2, 4)] + [1]


def smooth1d(x, cell, r=rng):
    pts = r.standard_normal(int(W / cell) + 4)
    t = x / cell + 1
    i = np.clip(t.astype(int), 0, len(pts) - 2)
    f = t - i
    f = f * f * (3 - 2 * f)
    return pts[i] * (1 - f) + pts[i + 1] * f


# --- mesh: over the pole, down to the pole seam, then n panels that part below the slit tops
NX = 28 if n == 8 else 30
ys = [("back", y) for y in np.linspace(seam, R, 4)[:-1]]
ys += [("arc", a) for a in np.linspace(-math.pi / 2, math.pi / 2, 11)]
ys += [("front", y) for y in np.linspace(R, seam, 5)[1:]]
first_free = len(ys)
dy = pw / NX
ys += [("hang", y) for y in np.linspace(seam, slit, round((slit - seam) / dy) + 1)[1:]]
slit_row = len(ys) - 1
ys += [("hang", y) for y in np.linspace(slit, H, round((H - slit) / dy) + 1)[1:]]
part_by = rng.uniform(.15, 1.1, n + 1)            # how far each slit stands open
verts, uvs, pin, ident, faces = [], [], [], {}, []


def vid(row, panel, c):
    if row <= slit_row and c == NX and panel < n - 1:
        panel, c = panel + 1, 0                      # joined part: neighbours share the column
    key = (row, panel, c)
    if key not in ident:
        kind, v = ys[row]
        x = (panel + c / NX) * pw
        if kind == "arc":
            y, z = R - R * math.cos(v), R * math.sin(v)
        elif kind in ("front", "back"):
            y, t = v, (v - R) / (seam - R)
            z = R * (1 - t * t * (3 - 2 * t)) + (.4 if kind == "front" else 3 * t)
            z *= 1 if kind == "front" else -1
        else:
            y, z = v, .4
        gx = x
        if row > slit_row:
            t = min(1, (y - slit) / 30)
            gx += t * part_by[panel + (c == NX)] * ((c == 0 and panel > 0) - (c == NX and panel < n - 1))
        ident[key] = len(verts)
        verts.append((gx, y, z))
        uvs.append((x / W, 1 - y / H if kind != "back" else 1))
        pin.append(1.0 if row < first_free else 0.0)
    return ident[key]


for row in range(len(ys) - 1):
    for p in range(n):
        for c in range(NX):
            faces.append((vid(row, p, c), vid(row + 1, p, c), vid(row + 1, p, c + 1), vid(row, p, c + 1)))
v = np.array(verts)
me = bpy.data.meshes.new("noren")
me.from_pydata([tuple(q) for q in to_world(*v.T)], [], faces)
uvl = me.uv_layers.new(name="rest")
uvl.data.foreach_set("uv", np.array(uvs)[[i for f in faces for i in f]].ravel())
cloth = bpy.data.objects.new("noren", me)
scene.collection.objects.link(cloth)

# --- drape (cached)
cache = work / f"{name}-drape.npy"
if not cache.exists():
    hang = v[:, 1] > seam
    start = v.copy()
    start[hang, 2] += (smooth1d(v[:, 0], pw * .31) * 2.2 + smooth1d(v[:, 0] + v[:, 1] * .15, pw * .13) * .9)[hang] * np.minimum(1, (v[hang, 1] - seam) / 40)
    me.vertices.foreach_set("co", to_world(*start.T).ravel())
    g = cloth.vertex_groups.new(name="pin")
    g.add([i for i, q in enumerate(pin) if q], 1.0, "REPLACE")
    # each stretch of cloth has its own surplus width, so no two panels fold alike
    sg = cloth.vertex_groups.new(name="surplus")
    surplus = np.clip(.45 + .33 * smooth1d(v[:, 0], pw * .45), 0, 1)
    for i, q in enumerate(surplus):
        sg.add([i], float(q), "REPLACE")
    m = cloth.modifiers.new("cloth", "CLOTH")
    c = m.settings
    c.quality, c.mass, c.air_damping = 8, .03, 1.0
    c.tension_stiffness = c.compression_stiffness = 25
    c.shear_stiffness, c.bending_stiffness = 10, .06
    c.tension_damping = c.compression_damping = c.shear_damping = 15
    c.bending_damping = .5
    c.vertex_group_mass, c.pin_stiffness = "pin", 1
    c.vertex_group_shrink, c.shrink_min, c.shrink_max = "surplus", -.004, -.034
    m.collision_settings.use_collision = False
    for kind, power, axis in (("WIND", .5, (math.radians(80), 0, 0)), ("TURBULENCE", .8, (0, 0, 0))):
        bpy.ops.object.effector_add(type=kind, location=(0, .5, -.4), rotation=axis)
        f = bpy.context.object.field
        f.seed = s["seed"]
        if kind == "TURBULENCE":
            f.size = pw * S * 1.3
        f.strength = power
        f.keyframe_insert("strength", frame=1)
        f.strength = 0
        f.keyframe_insert("strength", frame=35)
    END = 110
    scene.frame_end = m.point_cache.frame_end = END
    for fr in range(1, END + 1):
        scene.frame_set(fr)
    ev = cloth.evaluated_get(bpy.context.evaluated_depsgraph_get())
    co = np.empty(len(v) * 3, np.float32)
    ev.data.vertices.foreach_get("co", co)
    np.save(cache, co)
    cloth.modifiers.remove(m)
    for o in [o for o in scene.objects if o.type == "EMPTY"]:
        bpy.data.objects.remove(o)
co = np.load(cache)
q = co.reshape(-1, 3) / S
d = np.c_[q[:, 0] + W / 2, -q[:, 2], -q[:, 1]]
low = v[:, 1] > H - 1
print("DRAPE z", d[low, 2].min(), d[low, 2].max(), "sd", d[low, 2].std(), "x", d[:, 0].min(), d[:, 0].max(), "bottom", d[low, 1].min(), d[low, 1].max())
for p in range(1, n):                                # where each slit really is, on the cloth's own scale
    i = [vid(r, p, 0) for r in range(slit_row, len(ys))]
    j = [vid(r, p - 1, NX) for r in range(slit_row + 1, len(ys))]
    print("SLIT", p, "top", round(slit + s["top"], 1), round(p * pw, 1), "right edge", d[i, 0].min().round(1), d[i, 0].max().round(1), "left edge", d[j, 0].min().round(1), d[j, 0].max().round(1))

# --- the hand's part: a few long soft folds that wander as they fall, and panels that each turn and curl a little
x, y = v[:, 0], v[:, 1]
fall = np.clip((y - seam) / (H - seam), 0, 1)
fold = np.zeros(len(v))
for x0 in np.arange(pw * .2, W, pw * .36) + rng.uniform(-.14, .14, len(np.arange(pw * .2, W, pw * .36))) * pw:
    wide, lean, birth = pw * rng.uniform(.07, .17), rng.uniform(-.09, .09), rng.uniform(-.5, .55)
    e = (x - x0 - lean * (y - seam) - pw * .02 * np.sin(y / pw * 3 + x0)) / (wide * (.65 + .6 * fall))
    e = np.where(e > 0, e / rng.uniform(.8, 1.5), e)
    fold += rng.choice([1, 1, -1]) * wide * rng.uniform(.20, .42) * np.exp(-e * e) * np.clip((fall - birth) / .5, 0, 1) * np.clip((y - seam) / (pw * .25), 0, 1)
part = np.clip((y - slit) / (H - slit), 0, 1) ** 1.3
which = np.array([k[1] for k in ident])              # panel of every vertex, in creation order
across = (x / pw - which - .5) * 2
yaw, curl = rng.uniform(-1, 1, n) * pw * .035, rng.uniform(-.6, 1, n) * pw * .03
fold += part * (yaw[which] * across + curl[which] * across ** 2)
co = co.reshape(-1, 3)
rows = np.array([k[0] for k in ident])               # keep the free outer edge from flaring past the links
flare = np.array([max(0, co[vid(k, n - 1, NX), 0] / S - W / 2) for k in range(len(ys))])
co[:, 0] -= (.75 * S * flare[rows] * np.where(which == n - 1, (across + 1) / 2, 0) ** 2).astype(np.float32)
co[:, 1] -= (fold * S).astype(np.float32)
me.vertices.foreach_set("co", co.ravel())

# --- subdivide, then press the sewn relief into the surface
sub = cloth.modifiers.new("sub", "SUBSURF")
sub.levels = sub.render_levels = 3
sub.boundary_smooth = "PRESERVE_CORNERS"
dense = bpy.data.meshes.new_from_object(cloth.evaluated_get(bpy.context.evaluated_depsgraph_get()))
cloth.modifiers.clear()
cloth.data = dense
nv, nl = len(dense.vertices), len(dense.loops)
P3, N3 = np.empty(nv * 3, np.float32), np.empty(nv * 3, np.float32)
dense.vertices.foreach_get("co", P3)
dense.vertex_normals.foreach_get("vector", N3)
li, luv = np.empty(nl, np.int32), np.empty(nl * 2, np.float32)
dense.loops.foreach_get("vertex_index", li)
dense.uv_layers[0].data.foreach_get("uv", luv)
vuv = np.zeros((nv, 2), np.float32)
vuv[li] = luv.reshape(-1, 2)
rel = np.load(work / f"{name}-relief.npy")
hh, ww = rel.shape
fx, fy = np.clip(vuv[:, 0] * ww - .5, 0, ww - 1.001), np.clip((1 - vuv[:, 1]) * hh - .5, 0, hh - 1.001)
ix, iy = fx.astype(int), fy.astype(int)
ax, ay = fx - ix, fy - iy
h = (rel[iy, ix] * (1 - ax) + rel[iy, ix + 1] * ax) * (1 - ay) + (rel[iy + 1, ix] * (1 - ax) + rel[iy + 1, ix + 1] * ax) * ay
N3 = N3.reshape(-1, 3)
if N3[:, 1].mean() > 0:
    N3 = -N3
P3 = P3.reshape(-1, 3) + N3 * (h * S)[:, None]
# the bottom edge dips a little from panel to panel
low = (1 - vuv[:, 1]) ** 2
of = np.zeros(nv, int)
of[li] = np.repeat(np.tile(np.repeat(np.arange(n), NX), len(ys) - 1), 4 ** 3 * 4)   # panel of every dense vertex
sag, tilt = rng.uniform(-1, 1, n) * 1.3 * s["hem"] / 11, rng.uniform(-1, 1, n) * 1.1 * s["hem"] / 11
P3[:, 2] -= (S * low * (smooth1d(vuv[:, 0] * W, pw * .3) * .7 * s["hem"] / 11 + sag[of] + tilt[of] * (vuv[:, 0] * n - of - .5) * 2) * (vuv[:, 1] < 1 - slit / H)).astype(np.float32)
dense.vertices.foreach_set("co", P3.ravel())
dense.polygons.foreach_set("use_smooth", np.ones(len(dense.polygons), bool))
dense.update()
t = cloth.modifiers.new("thick", "SOLIDIFY")
t.thickness, t.offset = .8 * S * s["hem"] / 11, 0


# --- materials
def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt.nodes, nt.links, nt.nodes["Principled BSDF"]


def image(nodes, links, path, vec):
    im = nodes.new("ShaderNodeTexImage")
    im.image = bpy.data.images.load(str(path))
    im.image.colorspace_settings.name = "Non-Color"
    im.interpolation = "Cubic"
    links.new(vec, im.inputs[0])
    return im.outputs[0]


def mix(nodes, links, fac, a, b, mode="MIX"):
    m = nodes.new("ShaderNodeMix")
    m.data_type, m.blend_type = "RGBA", mode
    for sock, val in ((m.inputs[0], fac), (m.inputs[6], a), (m.inputs[7], b)):
        if hasattr(val, "links"):
            links.new(val, sock)
        else:
            sock.default_value = val
    return m.outputs[2]


def ramp(nodes, links, src, stops):
    r = nodes.new("ShaderNodeValToRGB")
    while len(r.color_ramp.elements) < len(stops):
        r.color_ramp.elements.new(.5)
    for e, (pos, val) in zip(r.color_ramp.elements, stops):
        e.position, e.color = pos, [val, val, val, 1]
    links.new(src, r.inputs[0])
    return r.outputs[0]


def noise_tex(nodes, links, vec, scl, detail=3):
    t = nodes.new("ShaderNodeTexNoise")
    t.inputs["Scale"].default_value, t.inputs["Detail"].default_value = scl, detail
    links.new(vec, t.inputs["Vector"])
    return t.outputs["Fac"]


def mapping(nodes, links, vec, sc):
    m = nodes.new("ShaderNodeMapping")
    m.inputs["Scale"].default_value = sc
    links.new(vec, m.inputs[0])
    return m.outputs[0]


def bump(nodes, links, height, dist, normal=None):
    b = nodes.new("ShaderNodeBump")
    b.inputs["Distance"].default_value = dist
    links.new(height, b.inputs["Height"])
    if normal:
        links.new(normal, b.inputs["Normal"])
    return b.outputs[0]


m, N, L, bsdf = material("dyed cotton")
uv = N.new("ShaderNodeTexCoord").outputs["UV"]
sep = N.new("ShaderNodeSeparateColor")
L.new(image(N, L, work / f"{name}-dye.png", uv), sep.inputs[0])
thread = mapping(N, L, uv, (W / s["tile"], H / s["tile"], 1))
weave_c = image(N, L, here / "textures/Fabric030_1K-JPG_Color.jpg", thread)
weave_h = image(N, L, here / "textures/Fabric030_1K-JPG_Displacement.jpg", thread)
patch = noise_tex(N, L, mapping(N, L, uv, (W / 100, H / 100, 1)), 1.3, 4)
dyed = mix(N, L, patch, lin(CLOTH, 1.60), lin(CLOTH, 1.90))
white = mix(N, L, patch, lin("fcfcfb"), lin("ffffff"))
st = N.new("ShaderNodeMath")
st.operation = "MULTIPLY"
st.inputs[1].default_value = .4
L.new(sep.outputs[1], st.inputs[0])
dyed = mix(N, L, st.outputs[0], dyed, lin(CLOTH, 2.6))
col = mix(N, L, sep.outputs[0], dyed, white)
# the weave photograph scales both colours: bright crowns, dark gaps
gain = mix(N, L, sep.outputs[0], ramp(N, L, weave_c, [(.12, .30), (.62, 1.0)]), ramp(N, L, weave_c, [(.10, .80), (.36, 1.0)]))
col = mix(N, L, 1.0, col, gain, "MULTIPLY")
L.new(col, bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = .95
bsdf.inputs["Specular IOR Level"].default_value = .1
bsdf.inputs["Sheen Weight"].default_value = .02
bsdf.inputs["Sheen Roughness"].default_value = .6
L.new(bump(N, L, sep.outputs[1], .35 * S, bump(N, L, weave_h, .55 * S)), bsdf.inputs["Normal"])
dense.materials.clear()
dense.materials.append(m)

# --- bamboo pole: internodes, swollen nodes, cut ends
px0, px1 = -s["stick"], W + s["stick"]
inner = np.arange(110, W - 60, 128.)
nodes_x = ([-9.5, W + 6.5] if n == 8 else [-1.9, W + 40]) + list(inner + rng.uniform(-14, 14, len(inner)))
xs = np.unique(np.r_[np.linspace(px0, px1, 700), *[np.linspace(a - 4, a + 4, 41) for a in nodes_x]])
xs = xs[(xs >= px0) & (xs <= px1)]
u = R / 8.2
rad = np.full(len(xs), R - .9) + .12 * np.sin(xs / 31)
for a in nodes_x:
    e = (xs - a) / u
    rad += u * (1 if a in nodes_x[:2] else .12) * (.55 * np.exp(-((e + .7) / .55) ** 2) + .38 * np.exp(-((e - .8) / .6) ** 2) - .35 * np.exp(-(e / .28) ** 2))
rad[[0, -1]] -= .35
A = 64
X, T = np.meshgrid(xs, np.linspace(0, 2 * math.pi, A, endpoint=False), indexing="ij")
Rr = rad[:, None] * (1 + .012 * np.cos(2 * T + .6))
pv = to_world(X, R + Rr * np.cos(T), Rr * np.sin(T)).reshape(-1, 3)
pf = [(i * A + j, i * A + (j + 1) % A, (i + 1) * A + (j + 1) % A, (i + 1) * A + j) for i in range(len(xs) - 1) for j in range(A)]
pf += [tuple(range(A)), tuple(range((len(xs) - 1) * A, len(xs) * A))[::-1]]
pm = bpy.data.meshes.new("pole")
pm.from_pydata([tuple(q) for q in pv], [], pf)
pm.polygons.foreach_set("use_smooth", np.array([1] * (len(pf) - 2) + [0, 0], bool))
near = np.min([np.abs(xs - a) for a in nodes_x], 0) / u
pm.attributes.new("node", "FLOAT", "POINT").data.foreach_set("value", np.repeat(np.exp(-(near / .55) ** 2) + .25 * np.exp(-(near / 3) ** 2), A).astype(np.float32))
pole = bpy.data.objects.new("pole", pm)
scene.collection.objects.link(pole)
m, N, L, bsdf = material("bamboo")
obj = N.new("ShaderNodeTexCoord").outputs["Object"]
fibre = noise_tex(N, L, mapping(N, L, obj, (6, 900, 900)), 1, 4)
blotch = noise_tex(N, L, mapping(N, L, obj, (25, 60, 60)), 1, 5)
col = mix(N, L, ramp(N, L, fibre, [(.32, 0.), (.68, 1.)]), lin("b98a4a"), lin("d9b271"))
col = mix(N, L, ramp(N, L, blotch, [(.45, 0.), (.75, .55)]), col, lin("9a6a34"))
an = N.new("ShaderNodeAttribute")
an.attribute_name = "node"
L.new(mix(N, L, an.outputs["Fac"], col, lin("6b4522")), bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = .42
bsdf.inputs["Specular IOR Level"].default_value = .4
L.new(bump(N, L, fibre, .12 * S), bsdf.inputs["Normal"])
pm.materials.append(m)

# --- wall that only keeps the shadow
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 15 * S * (1 if n == 8 else .8), -H / 2 * S), rotation=(math.pi / 2, 0, 0))
wall = bpy.context.object
wall.scale = (W * S * 3, H * S * 6, 1)
wall.is_shadow_catcher = True

# --- light: a tall window up on the left, weak sky fill
sun = bpy.data.objects.new("window", bpy.data.lights.new("window", "AREA"))
way, far = Vector((-1.0, -.85, .62)).normalized(), 13      # metres: far enough to be even, near enough to fall off to the right
sun.data.shape, sun.data.size, sun.data.size_y = "RECTANGLE", 3.2, 4.2
sun.data.energy, sun.data.color = 3.3 * math.pi * far ** 2, (1, .985, .965)
sun.location = way * far + Vector((0, 0, -H / 2 * S))
sun.rotation_euler = (-way).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(sun)
scene.world = bpy.data.worlds.new("sky")
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes["Background"]
bg.inputs[0].default_value, bg.inputs[1].default_value = (.95, .975, 1, 1), .29

# --- camera, straight on
fw, fh = s["frame"]
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type, cam.data.ortho_scale = "ORTHO", fw * S
cam.location = Vector(to_world(fw / 2 - s["left"], fh / 2 - s["top"], 0)) + Vector((0, -4, 0))
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam

r = scene.render
r.engine = "CYCLES"
pref = bpy.context.preferences.addons["cycles"].preferences
pref.compute_device_type = "METAL"
pref.get_devices()
for dev in pref.devices:
    dev.use = dev.type == "METAL"
c = scene.cycles
c.device, c.samples, c.use_denoising, c.denoiser = "GPU", int(samples), True, "OPENIMAGEDENOISE"
c.adaptive_threshold, c.max_bounces, c.pixel_filter_type, c.filter_width = .01, 5, "BLACKMAN_HARRIS", 1.4
r.resolution_x, r.resolution_y = s["px"], round(s["px"] * fh / fw)
r.resolution_percentage = round(float(scale) * 100)
r.film_transparent = True
if len(sys.argv) > sys.argv.index("--") + 5:         # test crop: x0,y0,x1,y1 as fractions, y up
    r.use_border = True
    r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = map(float, sys.argv[-1].split(","))
scene.view_settings.view_transform = "Standard"
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "16"
r.filepath = str(work / f"{name}-raw.png")
bpy.ops.render.render(write_still=True)
# coverage of cloth and pole alone, so finish.py can tell an edge from the shadow behind it
wall.hide_render = True
c.samples, c.use_denoising, c.max_bounces = 32, False, 0
r.filepath = str(work / f"{name}-mask.png")
bpy.ops.render.render(write_still=True)
