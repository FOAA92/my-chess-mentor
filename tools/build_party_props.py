# Build assets/party/props.glb: the minigame props, modelled in code with Blender (bpy), so they can be rebuilt any time.
# Run: python3 tools/build_party_props.py   (needs: pip install bpy). Then compress: node tools/slim_party_props.mjs
# Every object is one node in the file, named as the game asks for it: gem, coin, star, meteor, bomb, chest_base,
# chest_lid, lance, arrow, trophy, item_frame, spikes. Sizes are in game metres (a fighter is about 1.6 tall).
import bpy, bmesh, math, random, os
from mathutils import Vector, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'party', 'props_raw.glb')
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

def mat(name, col, metal=0.0, rough=0.5, emit=None, emit_k=0.0, alpha=1.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = emit_k
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    return m

def srgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

GOLD = mat('gold', srgb(0xffc93c), 1.0, 0.22, srgb(0xb07000), 0.35)
STEEL = mat('steel', srgb(0xd0d4dc), 1.0, 0.25)
DARK = mat('dark_iron', srgb(0x2a2630), 0.9, 0.45)
WOOD = mat('wood', srgb(0x7a4a24), 0.0, 0.7)
WOOD_D = mat('wood_dark', srgb(0x4a2c16), 0.0, 0.75)
GEM = mat('gem', srgb(0x4ee6ff), 0.1, 0.06, srgb(0x18a8c8), 1.2)
ROCK = mat('rock', srgb(0x3a2a22), 0.0, 0.92)
MAGMA = mat('magma', srgb(0xff5a00), 0.0, 0.6, srgb(0xff3c00), 3.0)
BOMB = mat('bomb_shell', srgb(0x15131a), 0.5, 0.35, srgb(0xff2200), 0.0)
FUSE = mat('fuse', srgb(0xc9a26a), 0.0, 0.9)
SPARK = mat('spark', srgb(0xffe08a), 0.0, 0.5, srgb(0xffc060), 8.0)
VIOLET = mat('violet', srgb(0xb266ff), 0.2, 0.35, srgb(0x9b5cff), 1.5)
CYAN = mat('cyan', srgb(0x34d6ff), 0.2, 0.35, srgb(0x34d6ff), 1.5)
WHITE = mat('cloth_white', srgb(0xf2eee6), 0.0, 0.8)
RED = mat('cloth_red', srgb(0xd8324a), 0.0, 0.7)

def obj_from_bm(name, bm, mats):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scn.collection.objects.link(o)
    for m in mats: me.materials.append(m)
    return o

def finish(o, smooth=True, angle=35):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    if smooth: bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    else: bpy.ops.object.shade_flat()
    return o

def join(name, parts):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    for p in parts:
        bpy.context.view_layer.objects.active = p
        for md in list(p.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join(); o = bpy.context.active_object; o.name = name; o.data.name = name
    return o

def prim(kind, mat_, **kw):
    getattr(bpy.ops.mesh, 'primitive_' + kind + '_add')(**kw)
    o = bpy.context.active_object; o.data.materials.append(mat_); return o

def bevel(o, w, seg=2):
    m = o.modifiers.new('bv', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; return o

def place(o, loc):
    o.location = Vector(loc); return o

# ---------- gem: a brilliant cut (table, crown, girdle, pavilion), 0.5 tall ----------
def gem():
    bm = bmesh.new(); n = 8; R = 0.26
    table = [bm.verts.new((math.cos(2 * math.pi * k / n) * R * 0.55, math.sin(2 * math.pi * k / n) * R * 0.55, 0.12)) for k in range(n)]
    gird_t = [bm.verts.new((math.cos(2 * math.pi * (k + 0.5) / (2 * n)) * R, math.sin(2 * math.pi * (k + 0.5) / (2 * n)) * R, 0.02)) for k in range(2 * n)]
    gird_b = [bm.verts.new((v.co.x, v.co.y, -0.02)) for v in gird_t]
    tip = bm.verts.new((0, 0, -0.36))
    bm.faces.new(table)
    for k in range(n):
        a, b = table[k], table[(k + 1) % n]
        g0, g1, g2 = gird_t[2 * k], gird_t[2 * k + 1], gird_t[(2 * k + 2) % (2 * n)]
        bm.faces.new((a, g0, g1)); bm.faces.new((a, g1, b)); bm.faces.new((b, g1, g2))
    for k in range(2 * n):
        bm.faces.new((gird_t[k], gird_b[k], gird_b[(k + 1) % (2 * n)], gird_t[(k + 1) % (2 * n)]))
        bm.faces.new((gird_b[(k + 1) % (2 * n)], gird_b[k], tip))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj_from_bm('gem', bm, [GEM]); o.location.z = 0.36
    return finish(o, smooth=False)

# ---------- coin: rim, sunk field, raised star, 0.5 across ----------
def coin():
    c = prim('cylinder', GOLD, vertices=48, radius=0.25, depth=0.06); bevel(c, 0.012, 2)
    rim = prim('torus', GOLD, major_radius=0.225, minor_radius=0.022, major_segments=48, minor_segments=8)
    bm = bmesh.new(); pts = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5; r = 0.13 if k % 2 == 0 else 0.055
        pts.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, 0.03)))
    f = bm.faces.new(pts); ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, 0.018), verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    star = obj_from_bm('coin_star', bm, [GOLD])
    back = star.copy(); back.data = star.data.copy(); scn.collection.objects.link(back); back.rotation_euler.x = math.pi
    o = join('coin', [c, rim, star, back])
    o.rotation_euler.x = math.pi / 2; bpy.ops.object.transform_apply(rotation=True)
    return finish(o, angle=40)

# ---------- star pickup: chunky bevelled 5-point star ----------
def star():
    bm = bmesh.new(); pts = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5; r = 0.34 if k % 2 == 0 else 0.15
        pts.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, -0.05)))
    f = bm.faces.new(pts); ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, 0.1), verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj_from_bm('star', bm, [GOLD]); bevel(o, 0.03, 3)
    return finish(o, angle=50)

# ---------- meteor: lumpy rock with glowing cracks, 0.9 across ----------
def meteor():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=0.42); o = bpy.context.active_object; o.name = 'meteor'
    me = o.data; me.materials.append(ROCK); me.materials.append(MAGMA)
    for v in me.vertices:
        p = v.co.normalized(); d = noise.noise(p * 2.2) * 0.12 + noise.noise(p * 5.5) * 0.05
        v.co = p * (0.42 + d)
    for f in me.polygons:
        c = f.center.normalized(); n = abs(noise.noise(c * 1.6 + Vector((4, 1, 2)))) + abs(noise.noise(c * 4.0)) * 0.25
        f.material_index = 1 if n < 0.085 else 0
    # pull the crack faces in a little so they read as fissures
    bm = bmesh.new(); bm.from_mesh(me)
    crack = {v for f in bm.faces if f.material_index == 1 for v in f.verts}
    for v in crack: v.co *= 0.95
    bm.to_mesh(me); bm.free()
    return finish(o, smooth=False)

# ---------- bomb: iron shell, cap, fuse with spark ----------
def bomb():
    s = prim('uv_sphere', BOMB, segments=32, ring_count=16, radius=0.32)
    band = prim('torus', DARK, major_radius=0.322, minor_radius=0.018, major_segments=48, minor_segments=6)
    cap = prim('cylinder', DARK, vertices=24, radius=0.09, depth=0.08, location=(0, 0, 0.32)); bevel(cap, 0.01)
    crv = bpy.data.curves.new('fuse', 'CURVE'); crv.dimensions = '3D'; crv.bevel_depth = 0.018; crv.bevel_resolution = 2
    sp = crv.splines.new('BEZIER'); sp.bezier_points.add(2)
    for bp, co in zip(sp.bezier_points, [(0, 0, 0.35), (0.04, 0.02, 0.45), (0.12, 0.0, 0.5)]):
        bp.co = co; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    fo = bpy.data.objects.new('fuse', crv); scn.collection.objects.link(fo); crv.materials.append(FUSE)
    bpy.ops.object.select_all(action='DESELECT'); fo.select_set(True); bpy.context.view_layer.objects.active = fo; bpy.ops.object.convert(target='MESH')
    spark = prim('ico_sphere', SPARK, subdivisions=1, radius=0.035, location=(0.12, 0, 0.5))
    o = join('bomb', [s, band, cap, fo, spark])
    return finish(o, angle=40)

# ---------- treasure chest: base and lid (lid pivot on the hinge so the game can open it) ----------
def chest():
    W, D, H = 0.7, 0.46, 0.34
    box = prim('cube', WOOD, size=1); box.scale = (W, D, H); box.location.z = H / 2; bpy.ops.object.transform_apply(scale=True, location=True); bevel(box, 0.02)
    parts = [box]
    for x in (-W / 2 + 0.06, W / 2 - 0.06):
        b = prim('cube', DARK, size=1); b.scale = (0.05, D + 0.02, H + 0.01); b.location = (x, 0, H / 2); bpy.ops.object.transform_apply(scale=True, location=True); parts.append(b)
    trim = prim('cube', GOLD, size=1); trim.scale = (W + 0.02, D + 0.02, 0.035); trim.location = (0, 0, H - 0.02); bpy.ops.object.transform_apply(scale=True, location=True); parts.append(trim)
    lock = prim('cube', GOLD, size=1); lock.scale = (0.1, 0.03, 0.12); lock.location = (0, -D / 2 - 0.015, H - 0.06); bpy.ops.object.transform_apply(scale=True, location=True); bevel(lock, 0.01); parts.append(lock)
    base = join('chest_base', parts); finish(base, angle=40)
    # lid: a half cylinder along x, built directly so nothing needs rotating; hinge at the back edge (y = +D/2, z = H)
    def half_tube(name, r, x0, x1, m, steps=16):
        bm = bmesh.new(); A = [bm.verts.new((x0, r * math.cos(math.pi * k / steps), r * math.sin(math.pi * k / steps))) for k in range(steps + 1)]
        B = [bm.verts.new((x1, v.co.y, v.co.z)) for v in A]
        for k in range(steps): bm.faces.new((A[k], A[k + 1], B[k + 1], B[k]))
        bm.faces.new(list(reversed(A))); bm.faces.new(B)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return obj_from_bm(name, bm, [m])
    lid = half_tube('lid', D / 2, -W / 2, W / 2, WOOD_D, 20)
    lparts = [lid]
    for x in (-W / 2 + 0.06, W / 2 - 0.06):
        lparts.append(half_tube('band', D / 2 + 0.012, x - 0.026, x + 0.026, DARK, 20))
    lidj = join('chest_lid', lparts)
    for v in lidj.data.vertices: v.co += Vector((0, -D / 2, 0))   # pivot = hinge
    lidj.location = (0, D / 2, H)
    return base, finish(lidj, angle=40)

# ---------- jousting lance: striped shaft, steel guard, grip; points along +y, 1.8 long ----------
def lance():
    parts = []
    L = 1.5
    for k in range(6):
        z0 = 0.25 + k * L / 6; r0 = 0.075 * (1 - (z0 - 0.25) / L * 0.8); r1 = 0.075 * (1 - (z0 + L / 6 - 0.25) / L * 0.8)
        c = prim('cone', WHITE if k % 2 == 0 else RED, vertices=16, radius1=r0, radius2=r1, depth=L / 6, location=(0, 0, z0 + L / 12)); parts.append(c)
    tip = prim('cone', STEEL, vertices=16, radius1=0.02, radius2=0.0, depth=0.08, location=(0, 0, 0.25 + L + 0.04)); parts.append(tip)
    guard = prim('cone', STEEL, vertices=24, radius1=0.05, radius2=0.17, depth=0.18, location=(0, 0, 0.16), rotation=(math.pi, 0, 0)); bevel(guard, 0.005); parts.append(guard)
    grip = prim('cylinder', WOOD_D, vertices=12, radius=0.04, depth=0.3, location=(0, 0, 0.0)); parts.append(grip)
    pom = prim('uv_sphere', GOLD, segments=12, ring_count=8, radius=0.05, location=(0, 0, -0.16)); parts.append(pom)
    o = join('lance', parts); o.rotation_euler.x = -math.pi / 2; bpy.ops.object.transform_apply(rotation=True)
    return finish(o, angle=30)

# ---------- arrow: shaft, broadhead, fletching; points along +y, 0.95 long ----------
def arrow():
    parts = [prim('cylinder', WOOD, vertices=8, radius=0.022, depth=0.8, location=(0, 0, 0))]
    head = prim('cone', STEEL, vertices=4, radius1=0.07, radius2=0, depth=0.18, location=(0, 0, 0.48)); head.scale = (1, 0.3, 1); parts.append(head)
    for k in range(3):
        bm = bmesh.new(); a = k * 2 * math.pi / 3
        vs = [bm.verts.new(p) for p in [(0, 0, -0.4), (0, 0, -0.2), (0.08, 0, -0.26), (0.09, 0, -0.42)]]
        bm.faces.new(vs); f = obj_from_bm('fl', bm, [RED]); f.rotation_euler.z = a
        sol = f.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.008; parts.append(f)
    o = join('arrow', parts); o.rotation_euler.x = -math.pi / 2; bpy.ops.object.transform_apply(rotation=True)
    return finish(o, angle=30)

# ---------- trophy: lathed cup, two handles, stepped base, 0.9 tall ----------
def trophy():
    prof = [(0.0, 0.0), (0.2, 0.0), (0.2, 0.06), (0.15, 0.06), (0.15, 0.12), (0.06, 0.14), (0.04, 0.3), (0.05, 0.38), (0.09, 0.42),
            (0.2, 0.52), (0.25, 0.7), (0.26, 0.86), (0.24, 0.86), (0.23, 0.72), (0.18, 0.56), (0.0, 0.5)]
    bm = bmesh.new(); vs = [bm.verts.new((x, 0, z)) for x, z in prof]
    for a, b in zip(vs, vs[1:]): bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], axis=(0, 0, 1), cent=(0, 0, 0), steps=48, angle=2 * math.pi)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cup = obj_from_bm('cup', bm, [GOLD])
    parts = [cup]
    for s in (-1, 1):
        h = prim('torus', GOLD, major_radius=0.11, minor_radius=0.022, major_segments=24, minor_segments=8, rotation=(math.pi / 2, 0, 0), location=(s * 0.27, 0, 0.66))
        bm = bmesh.new(); bm.from_mesh(h.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(s, 0, 0), clear_inner=True)
        bm.to_mesh(h.data); bm.free(); parts.append(h)
    plate = prim('cube', DARK, size=1); plate.scale = (0.3, 0.3, 0.06); plate.location = (0, 0, -0.03); bpy.ops.object.transform_apply(scale=True, location=True); bevel(plate, 0.01); parts.append(plate)
    o = join('trophy', parts)
    return finish(o, angle=40)

# ---------- power-up frame: a gold cage around the icon cube ----------
def item_frame():
    c = prim('cube', GOLD, size=0.7); bevel(c, 0.04, 2)
    bpy.ops.object.modifier_apply(modifier='bv')
    w = c.modifiers.new('w', 'WIREFRAME'); w.thickness = 0.045; w.use_even_offset = True
    c.name = 'item_frame'; c.data.name = 'item_frame'
    return finish(c, angle=40)

# ---------- spikes: a cluster of steel spikes on an iron plate ----------
def spikes():
    parts = [prim('cylinder', DARK, vertices=24, radius=0.5, depth=0.06, location=(0, 0, 0.03))]
    for k in range(9):
        a = k * 2 * math.pi / 8; r = 0 if k == 8 else 0.3; h = 0.6 if k == 8 else 0.42 + random.random() * 0.12
        parts.append(prim('cone', STEEL, vertices=10, radius1=0.08, radius2=0.004, depth=h, location=(math.cos(a) * r, math.sin(a) * r, h / 2 + 0.05)))
    o = join('spikes', parts)
    return finish(o, angle=30)

made = [gem(), coin(), star(), meteor(), bomb(), *chest(), lance(), arrow(), trophy(), item_frame(), spikes()]
# glTF is y-up; Blender is z-up: the exporter converts. Space the props out so the file opens readably in a viewer.
for k, o in enumerate(made):
    if o.name != 'chest_lid': o.location.x += (k - 6) * 1.2
lid = bpy.data.objects['chest_lid']; base = bpy.data.objects['chest_base']; lid.location.x += base.location.x
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, use_selection=False, export_materials='EXPORT')
print('wrote', OUT, os.path.getsize(OUT), 'bytes;', ', '.join(o.name for o in made))
